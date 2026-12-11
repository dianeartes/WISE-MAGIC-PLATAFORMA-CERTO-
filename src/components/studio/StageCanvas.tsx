import { useCallback, useEffect, useRef, useState } from "react";
import { getImage, useAssetsVersion } from "@/lib/studio/assets";
import {
  boxCorners,
  computeRegions,
  DEG,
  dividerLines,
  fractionAt,
  moldBBox,
  pointInBox,
  pointInPoly,
  regionCount,
  resizeCenterFrame,
  rotatePoint,
} from "@/lib/studio/geometry";
import { clamp, fmtCm, uid } from "@/lib/studio/id";
import { itemBox, sheetSize } from "@/lib/studio/layout";
import { activeVariant, BLANK_TEMPLATE_ID, paperOrderOf, rotatedPart, scaleProjectMold, type PartRotationOrigin } from "@/lib/studio/project";
import { arrangePrint } from "@/lib/studio/print-actions";
import { toast } from "sonner";
import {
  clearMeasureCache,
  drawPrintItem,
  objectSize,
  paperBox,
  partPath,
  PALETTE,
  renderDesign,
} from "@/lib/studio/render";
import { useEditor } from "@/lib/studio/store";
import { artboardSize } from "@/lib/studio/templates";
import type { Project, SceneObject, SlotId } from "@/lib/studio/types";

const RULER = 22;

// A caixa tem duas planificações autônomas: o editor mostra DUAS folhas,
// jamais um A4 atrás de ambas que sugira uma peça única para colar.
function previewSheets(project: Project) {
  const sheet = sheetSize(project);
  if (project.template.id === "builtin:caixa-duas-folhas") {
    return [
      { x: 0, y: 0, w: sheet.w, h: sheet.h },
      { x: sheet.w + 10, y: 0, w: sheet.w, h: sheet.h },
    ];
  }
  return [{ x: 0, y: 0, w: sheet.w, h: sheet.h }];
}
const UI = {
  sel: "#f0479b",
  paper: "#b57bff",
  handleFill: "#ffffff",
  guide: "#38d9f5",
  snap: "#ffd166",
  divider: "#ffffff",
  rulerBg: "#141127",
  rulerText: "#a99cc8",
  rulerTick: "#4a3f6b",
  grid: "rgba(150,120,220,0.18)",
  dim: "#d9cdf5",
  hint: "rgba(80,60,110,0.75)",
};

type Box = { cx: number; cy: number; w: number; h: number; rotation: number };
type FrameHandle = { at: [number, number]; edgeX: -1 | 0 | 1; edgeY: -1 | 0 | 1 };

function centerFrameHandles(poly: [number, number][]): FrameHandle[] {
  const left = poly[0]?.[0] ?? 0;
  const top = poly[0]?.[1] ?? 0;
  const right = poly[2]?.[0] ?? 0;
  const bottom = poly[2]?.[1] ?? 0;
  const cx = (left + right) / 2;
  const cy = (top + bottom) / 2;
  return [
    { at: [left, top], edgeX: -1, edgeY: -1 },
    { at: [cx, top], edgeX: 0, edgeY: -1 },
    { at: [right, top], edgeX: 1, edgeY: -1 },
    { at: [right, cy], edgeX: 1, edgeY: 0 },
    { at: [right, bottom], edgeX: 1, edgeY: 1 },
    { at: [cx, bottom], edgeX: 0, edgeY: 1 },
    { at: [left, bottom], edgeX: -1, edgeY: 1 },
    { at: [left, cy], edgeX: -1, edgeY: 0 },
  ];
}
type Orig = {
  x: number;
  y: number;
  rotation: number;
  w?: number;
  h?: number;
  fs?: number;
  sw?: number;
  ls?: number;
};

type Drag =
  | { kind: "pan"; sx: number; sy: number; panX: number; panY: number }
  | { kind: "mold-scale"; center: [number, number]; d0: number; scale0: number; pan0: [number, number]; zoom0: number }
  | {
      kind: "frame-resize";
      edgeX: -1 | 0 | 1;
      edgeY: -1 | 0 | 1;
      start: [number, number];
      width0: number;
      height0: number;
      artW: number;
      artH: number;
    }
  | { kind: "move"; start: [number, number]; orig: Map<string, Orig>; box: Box }
  | { kind: "scale"; center: [number, number]; d0: number; orig: Map<string, Orig> }
  | { kind: "rotate"; center: [number, number]; a0: number; orig: Map<string, Orig> }
  | {
      kind: "paper-move";
      slot: SlotId;
      start: [number, number];
      ox: number;
      oy: number;
      /** Papéis acertados no ponto do clique (de cima para baixo). */
      hits: SlotId[];
      /** O papel do clique já estava selecionado antes dele. */
      wasSelected: boolean;
    }
  | {
      kind: "paper-scale";
      slot: SlotId;
      center: [number, number];
      d0: number;
      scale: number;
      tile: number;
    }
  | { kind: "paper-rotate"; slot: SlotId; center: [number, number]; a0: number; rot: number }
  | { kind: "divider"; index: 0 | 1 }
  | { kind: "guide"; id: string; axis: "x" | "y" }
  | {
      kind: "mold-move";
      start: [number, number];
      origParts: Map<string, { x: number; y: number }>;
      origObjs: Map<string, { x: number; y: number }>;
    }
  | {
      kind: "print-item-move";
      id: string;
      start: [number, number];
      ox: number;
      oy: number;
    }
  | {
      kind: "print-item-rotate";
      id: string;
      center: [number, number];
      a0: number;
      rot0: number;
    }
  | {
      kind: "mold-rotate";
      center: [number, number];
      a0: number;
      rot0: number;
      origParts: Map<string, PartRotationOrigin>;
      origObjs: Map<string, { x: number; y: number; rotation: number }>;
      origPaperRotations: number[];
      /** Último passo de 90° já aplicado: sem ele, cada movimento do mouse
       * reinterpretava o caminho gigante do molde e o arrastar travava. */
      lastSteps: number;
    }
  | {
      kind: "pinch";
      target: "view" | "objects" | "paper" | "mold";
      d0: number;
      a0: number;
      mid0: [number, number];
      zoom0: number;
      pan0: [number, number];
      orig: Map<string, Orig>;
      center: [number, number];
      slot: SlotId | null;
      paper0?: { ox: number; oy: number; scale: number; tile: number; rot: number } | undefined;
      moldScale0?: number;
    };

function expandGroups(p: Project, ids: string[]): string[] {
  const out = new Set(ids);
  for (const id of ids) {
    const o = p.objects.find((x) => x.id === id);
    if (o?.groupId) p.objects.forEach((x) => x.groupId === o.groupId && out.add(x.id));
  }
  return [...out];
}

export function selectionBox(p: Project, ids: string[]): Box | null {
  const objs = p.objects.filter((o) => ids.includes(o.id));
  if (!objs.length) return null;
  if (objs.length === 1) {
    const o = objs[0]!;
    const s = objectSize(o);
    return { cx: o.x, cy: o.y, w: s.w, h: s.h, rotation: o.rotation };
  }
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const o of objs) {
    const s = objectSize(o);
    for (const [x, y] of boxCorners(o.x, o.y, s.w, s.h, o.rotation)) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, rotation: 0 };
}

function paperSelBox(p: Project, slot: SlotId): Box | null {
  const v = activeVariant(p);
  const img = getImage(v.papers[slot]);
  const region = computeRegions(p).find((r) => r.slot === slot);
  if (!img || !region) return null;
  return paperBox(p.papers[slot], region, img);
}

function snapshot(o: SceneObject): Orig {
  return o.type === "image"
    ? { x: o.x, y: o.y, rotation: o.rotation, w: o.w, h: o.h }
    : {
        x: o.x,
        y: o.y,
        rotation: o.rotation,
        fs: o.fontSizeMm,
        sw: o.strokeWidthMm,
        ls: o.letterSpacingMm,
      };
}

function applyScale(o: SceneObject, or: Orig, c: [number, number], f: number) {
  o.x = c[0] + (or.x - c[0]) * f;
  o.y = c[1] + (or.y - c[1]) * f;
  if (o.type === "image") {
    o.w = Math.max(1, or.w! * f);
    o.h = Math.max(1, or.h! * f);
  } else {
    o.fontSizeMm = Math.max(1, or.fs! * f);
    o.strokeWidthMm = or.sw! * f;
    o.letterSpacingMm = or.ls! * f;
  }
}

function applyRotate(o: SceneObject, or: Orig, c: [number, number], deg: number) {
  const [x, y] = rotatePoint(or.x, or.y, c[0], c[1], deg);
  o.x = x;
  o.y = y;
  o.rotation = (((or.rotation + deg) % 360) + 360) % 360;
}

export function StageCanvas() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const view = useRef({ zoom: 2, panX: 60, panY: 60 });
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const drag = useRef<Drag | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number; type: string }>());
  const snapLines = useRef<{ x?: number; y?: number }>({});
  const raf = useRef(0);
  const lastTap = useRef({ t: 0, x: 0, y: 0 });
  // Marca do último ciclo entre papéis empilhados: depois que um clique
  // puro passa para o próximo papel da pilha, o clique seguinte no mesmo
  // ponto mantém esse papel (em vez de voltar para o de cima) para a
  // artesã poder arrastá-lo. Vale 5 s e some ao arrastar.
  const paperCycleMark = useRef<{ x: number; y: number; t: number } | null>(null);
  const fitted = useRef(false);
  // A caixa é editada página por página. Um seletor alterna entre as
  // planificações sem exibi-las artificialmente coladas numa folha maior.
  const [boxPage, setBoxPage] = useState<0 | 1>(0);
  const boxPageRef = useRef<0 | 1>(0);

  const project = useEditor((s) => s.project);
  const selection = useEditor((s) => s.selection);
  const selectedSlot = useEditor((s) => s.selectedSlot);
  const powerclip = useEditor((s) => s.powerclip);
  const moldResizeMode = useEditor((s) => s.moldResizeMode);
  const frameResizeMode = useEditor((s) => s.frameResizeMode);
  const showGrid = useEditor((s) => s.showGrid);
  const showRulers = useEditor((s) => s.showRulers);
  const fitTick = useEditor((s) => s.fitTick);
  const zoomCmd = useEditor((s) => s.zoomCmd);
  const assetsV = useAssetsVersion();

  const spacePressed = useRef(false);
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && !e.repeat) spacePressed.current = true;
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === "Space") spacePressed.current = false;
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  const toMm = (sx: number, sy: number): [number, number] => [
    (sx - view.current.panX) / view.current.zoom,
    (sy - view.current.panY) / view.current.zoom,
  ];
  const toScreen = (x: number, y: number): [number, number] => [
    view.current.panX + x * view.current.zoom,
    view.current.panY + y * view.current.zoom,
  ];

  const draw = useCallback(() => {
    raf.current = 0;
    const c = canvasRef.current;
    const st = useEditor.getState();
    const p = st.project;
    if (!c || !p) return;
    const { w, h, dpr } = size.current;
    const ctx = c.getContext("2d")!;
    const { zoom, panX, panY } = view.current;
    const ab = artboardSize(p.template);
    // Caixa do molde onde ele está na folha: moldura, setinha de girar,
    // régua de medida e cantos usam ELA, não a prancheta na origem.
    const mbb0 = moldBBox(p.template);
    const mbb = mbb0.w > 0 && mbb0.h > 0 ? mbb0 : { x: 0, y: 0, w: ab.w, h: ab.h };
    const boxPages = p.template.id === "builtin:caixa-duas-folhas";
    const allSheets = previewSheets(p);
    const sheets = boxPages ? allSheets.slice(boxPageRef.current, boxPageRef.current + 1) : allSheets;
    const variant = activeVariant(p);
    const offset = showRulersRef.current ? RULER : 0;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(dpr * zoom, 0, 0, dpr * zoom, dpr * panX, dpr * panY);

    // A outra planificação não aparece enquanto a artesã trabalha nesta A4.
    // O projeto conserva as duas para exportar/imprimir individualmente.
    ctx.save();
    if (boxPages && sheets[0]) {
      const sheet = sheets[0];
      ctx.beginPath();
      ctx.rect(sheet.x, sheet.y, sheet.w, sheet.h);
      ctx.clip();
    }

    // A physical sheet stays behind the artwork during design. Its dimensions
    // are in millimetres, just like the mold; it does not resize the mold.
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.4)";
    ctx.shadowBlur = 14 / zoom;
    ctx.shadowOffsetY = 4 / zoom;
    ctx.fillStyle = "#fdfcfb";
    for (const page of sheets) ctx.fillRect(page.x, page.y, page.w, page.h);
    ctx.restore();

    const sheetIdx = boxPages ? boxPageRef.current : 0;
    const printItems = p.print.items.filter((i) => i.sheetIndex === sheetIdx);

    if (printItems.length > 1) {
      for (const it of printItems) {
        ctx.save();
        drawPrintItem(ctx, p, it, { cutLines: p.marks.cutLine });
        ctx.restore();
      }
    } else {
      // drop shadow under the mold — fora do arraste: preencher o caminho
      // gigante do molde com sombra a cada quadro travava o arraste.
      if (!drag.current) {
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.55)";
        ctx.shadowBlur = 24 * dpr;
        ctx.shadowOffsetY = 8 * dpr;
        ctx.fillStyle = "#fff";
        for (const [i, part] of p.template.parts.entries()) {
          if (boxPages && i !== boxPageRef.current) continue;
          const path = partPath(part);
          if (path) ctx.fill(path);
          else ctx.fillRect(part.x, part.y, part.w, part.h);
        }
        ctx.restore();
      }

      renderDesign(ctx, p, {
        variant,
        showCut: p.marks.cutLine,
        showSeam: p.marks.seamLine,
        lineMm: 1.4 / zoom,
        whiteBase: true,
        ghostSlot: null,
        outline: "rgba(225,29,116,0.45)",
      });
    }

    // Draw sheet edges on top, even when the mold is larger than A4/A3.
    // These guides are editor-only: PDF/PNG export remains clean.
    ctx.save();
    ctx.lineWidth = 1 / zoom;
    const margin = Math.max(0, p.print.marginMm);
    for (const page of sheets) {
      ctx.setLineDash([7 / zoom, 5 / zoom]);
      ctx.strokeStyle = "#8a5dff";
      ctx.strokeRect(page.x, page.y, page.w, page.h);
      ctx.setLineDash([3 / zoom, 5 / zoom]);
      ctx.strokeStyle = "rgba(138,93,255,0.44)";
      if (page.w > margin * 2 && page.h > margin * 2) {
        ctx.strokeRect(page.x + margin, page.y + margin, page.w - margin * 2, page.h - margin * 2);
      }
    }
    ctx.restore();

    // empty hint
    if (!variant.papers.some(Boolean) && p.objects.length === 0) {
      ctx.save();
      ctx.fillStyle = UI.hint;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const hintPart = p.template.parts[boxPages ? boxPageRef.current : 0];
      const hintW = hintPart?.w ?? ab.w;
      const hintX = hintPart ? hintPart.x + hintPart.w / 2 : ab.w / 2;
      const hintY = hintPart ? hintPart.y + hintPart.h / 2 : ab.h / 2;
      ctx.font = `600 ${Math.max(5, hintW * 0.045)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(
        p.template.id === BLANK_TEMPLATE_ID ? "Escolha um gabarito" : "Escolha um papel digital",
        hintX,
        hintY - hintW * 0.03,
      );
      ctx.font = `400 ${Math.max(3.5, hintW * 0.03)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(
        p.template.id === BLANK_TEMPLATE_ID
          ? "na biblioteca de gabaritos"
          : "em Imagem › 3 Fundos ou Kits Digitais",
        hintX,
        hintY + hintW * 0.03,
      );
      ctx.restore();
    }

    // grid
    if (showGridRef.current) {
      ctx.save();
      ctx.strokeStyle = UI.grid;
      ctx.lineWidth = 1 / zoom;
      ctx.beginPath();
      for (let x = 0; x <= ab.w + 0.01; x += 10) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, ab.h);
      }
      for (let y = 0; y <= ab.h + 0.01; y += 10) {
        ctx.moveTo(0, y);
        ctx.lineTo(ab.w, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore(); // only the active physical A4 was displayed

    // ---------- screen-space overlays ----------
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Cada planificação da caixa é identificada como uma folha A4 distinta.
    ctx.save();
    ctx.font = '700 11px "Plus Jakarta Sans"';
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "#d6c2ff";
    for (const [i, page] of sheets.entries()) {
      const [labelX, labelY] = toScreen(page.x, page.y);
      const visibleIndex = boxPages ? boxPageRef.current : i;
      const prefix = boxPages
        ? `Folha ${visibleIndex + 1} · ${visibleIndex === 0 ? "Tampa" : "Base"} · `
        : "Folha ";
      ctx.fillText(
        `${prefix}${p.print.sheet === "custom" ? "personalizada" : p.print.sheet} · ${fmtCm(page.w)} × ${fmtCm(page.h)}`,
        labelX + 3,
        labelY - 6,
      );
    }
    ctx.restore();

    // dividers
    if (!st.powerclip) {
      for (const d of dividerLines(p)) {
        const a = toScreen(...d.a);
        const b = toScreen(...d.b);
        const m = toScreen(...d.mid);
        ctx.save();
        ctx.strokeStyle = UI.divider;
        ctx.globalAlpha = 0.85;
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(...a);
        ctx.lineTo(...b);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = UI.sel;
        ctx.beginPath();
        ctx.arc(m[0], m[1], 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.font = `700 10px "Plus Jakarta Sans"`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("⇕", m[0], m[1] + 0.5);
        ctx.restore();
      }
    }

    // guides
    ctx.save();
    ctx.strokeStyle = UI.guide;
    ctx.lineWidth = 1;
    for (const g of p.guides) {
      ctx.beginPath();
      if (g.axis === "x") {
        const [sx] = toScreen(g.pos, 0);
        ctx.moveTo(sx, 0);
        ctx.lineTo(sx, h);
      } else {
        const [, sy] = toScreen(0, g.pos);
        ctx.moveTo(0, sy);
        ctx.lineTo(w, sy);
      }
      ctx.stroke();
    }
    ctx.restore();

    // snap lines
    const sl = snapLines.current;
    ctx.save();
    ctx.strokeStyle = UI.snap;
    ctx.setLineDash([4, 4]);
    if (sl.x !== undefined) {
      const [sx] = toScreen(sl.x, 0);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, h);
      ctx.stroke();
    }
    if (sl.y !== undefined) {
      const [, sy] = toScreen(0, sl.y);
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    }
    ctx.restore();

    // Editor-only clipping-frame guide: never exported to PDF or PNG.
    if (p.split.mode === "center-rect" || p.split.mode === "center-square") {
      const frame = computeRegions(p).find((r) => r.slot === 1);
      if (frame) {
        ctx.save();
        ctx.strokeStyle = UI.paper;
        ctx.lineWidth = st.frameResizeMode ? 2.5 : 1.6;
        ctx.setLineDash(st.frameResizeMode ? [] : [6, 4]);
        ctx.beginPath();
        frame.poly.forEach((q, i) =>
          i ? ctx.lineTo(...toScreen(...q)) : ctx.moveTo(...toScreen(...q)),
        );
        ctx.closePath();
        ctx.stroke();
        if (st.frameResizeMode) {
          ctx.setLineDash([]);
          const handleSize = lastPointerType.current === "touch" ? 18 : 12;
          for (const handle of centerFrameHandles(frame.poly)) {
            const [hx, hy] = toScreen(...handle.at);
            ctx.fillStyle = "#ffffff";
            ctx.strokeStyle = UI.paper;
            ctx.lineWidth = 2;
            ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
            ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
          }
        }
        ctx.restore();
      }
    }

    const touch = lastPointerType.current === "touch";
    const drawBox = (box: Box, color: string, label: string, dashed: boolean) => {
      const corners = boxCorners(box.cx, box.cy, box.w, box.h, box.rotation).map((q) =>
        toScreen(...q),
      );
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      if (dashed) ctx.setLineDash([6, 4]);
      ctx.beginPath();
      corners.forEach((q, i) => (i ? ctx.lineTo(...q) : ctx.moveTo(...q)));
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      // rotate handle
      const top = toScreen(
        ...rotatePoint(box.cx, box.cy - box.h / 2, box.cx, box.cy, box.rotation),
      );
      const rh = rotHandle(box);
      ctx.beginPath();
      ctx.moveTo(...top);
      ctx.lineTo(...rh);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(rh[0], rh[1], touch ? 11 : 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `700 ${touch ? 13 : 10}px "Plus Jakarta Sans"`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("↻", rh[0], rh[1] + 0.5);
      const hs = touch ? 14 : 9;
      for (const q of corners) {
        ctx.fillStyle = UI.handleFill;
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.fillRect(q[0] - hs / 2, q[1] - hs / 2, hs, hs);
        ctx.strokeRect(q[0] - hs / 2, q[1] - hs / 2, hs, hs);
      }
      // size label
      const bottom = corners.reduce((a, b) => (b[1] > a[1] ? b : a));
      const txt = `${label}${fmtCm(box.w)} × ${fmtCm(box.h)}`;
      ctx.font = `600 11px "JetBrains Mono"`;
      const tw = ctx.measureText(txt).width + 12;
      const cx = corners.reduce((s, q) => s + q[0], 0) / 4;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(cx - tw / 2, bottom[1] + 10, tw, 20, 6);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText(txt, cx, bottom[1] + 20.5);
      ctx.restore();
    };

    if (st.moldResizeMode && !p.moldLocked) {
      // The four handles surround the *whole* template, never individual segments.
      const corners: [number, number][] = [
        [mbb.x, mbb.y], [mbb.x + mbb.w, mbb.y], [mbb.x + mbb.w, mbb.y + mbb.h], [mbb.x, mbb.y + mbb.h],
      ];
      const pts = corners.map(([x, y]) => toScreen(x, y));
      ctx.save();
      ctx.strokeStyle = UI.sel;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.closePath();
      ctx.stroke();
      ctx.setLineDash([]);
      const handleSize = touch ? 20 : 14;
      for (const [x, y] of pts) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x - handleSize / 2, y - handleSize / 2, handleSize, handleSize);
        ctx.strokeRect(x - handleSize / 2, y - handleSize / 2, handleSize, handleSize);
      }
      ctx.restore();
    }

    // Setinha de rotação do molde: sempre visível quando há um molde na
    // folha (não só no modo "Puxar os cantos") — é ela que gira o desenho
    // e a arte juntos, em passos de 90°. Fica em cima do molde, no meio.
    // Molde travado: sem setinha — mostra o cadeado no lugar dela, para
    // ficar óbvio que o molde não se move.
    if (p.template.id !== BLANK_TEMPLATE_ID && !st.frameResizeMode && p.moldLocked) {
      const lockAt = toScreen(mbb.x + mbb.w / 2, mbb.y - 30 / zoom);
      ctx.save();
      ctx.font = `700 11px "Plus Jakarta Sans"`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = "🔒 Molde travado";
      const tw = ctx.measureText(label).width + 16;
      ctx.fillStyle = "rgba(16,8,29,0.95)";
      ctx.strokeStyle = "#ec4899";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(lockAt[0] - tw / 2, lockAt[1] - 11, tw, 22, 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fbcfe8";
      ctx.fillText(label, lockAt[0], lockAt[1] + 0.5);
      ctx.restore();
    }
    if (p.template.id !== BLANK_TEMPLATE_ID && !st.frameResizeMode && !p.moldLocked) {
      const topCenter = toScreen(mbb.x + mbb.w / 2, mbb.y);
      const rotHandleOffset = 30 / zoom;
      const moldRotHandle = toScreen(mbb.x + mbb.w / 2, mbb.y - rotHandleOffset);
      ctx.save();
      ctx.strokeStyle = UI.sel;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(topCenter[0], topCenter[1]);
      ctx.lineTo(moldRotHandle[0], moldRotHandle[1]);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(moldRotHandle[0], moldRotHandle[1], touch ? 18 : 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = UI.sel;
      ctx.font = `700 ${touch ? 16 : 12}px "Plus Jakarta Sans"`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("↻", moldRotHandle[0], moldRotHandle[1] + 0.5);
      ctx.restore();
    }

    if (!st.moldResizeMode && st.selection.length) {
      const box = selectionBox(p, st.selection);
      if (box) drawBox(box, UI.sel, st.selection.length > 1 ? "Grupo · " : "", false);
    } else if (!st.moldResizeMode && st.selectedSlot !== null) {
      const region = computeRegions(p).find((r) => r.slot === st.selectedSlot);
      if (region && !paperSelBox(p, st.selectedSlot)) {
        ctx.save();
        ctx.strokeStyle = UI.paper;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        region.poly.forEach((q, i) =>
          i ? ctx.lineTo(...toScreen(...q)) : ctx.moveTo(...toScreen(...q)),
        );
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
      {
        const pb = paperSelBox(p, st.selectedSlot);
        const isLocked = p.papers[st.selectedSlot].locked;
        if (pb)
          drawBox(
            pb,
            isLocked ? "#f43f5e" : UI.paper,
            isLocked ? "🔒 Travado · " : (p.papers[st.selectedSlot].fit === "repeat" ? "Tamanho do desenho · " : "Estampa · "),
            !isLocked,
          );
      }
    }

    // Medir CADA molde, não a soma das duas folhas (que não se colam).
    ctx.save();
    ctx.fillStyle = UI.dim;
    ctx.strokeStyle = UI.dim;
    ctx.globalAlpha = 0.85;
    ctx.font = `600 11px "JetBrains Mono"`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const dimensions = p.template.id === "builtin:caixa-duas-folhas"
      ? p.template.parts.map((part) => ({ x: part.x, y: part.y, w: part.w, h: part.h }))
      : [{ x: mbb.x, y: mbb.y, w: mbb.w, h: mbb.h }];
    for (const dim of dimensions) {
      ctx.save();
      const [ax0, ay0] = toScreen(dim.x, dim.y);
      const [ax1, ay1] = toScreen(dim.x + dim.w, dim.y + dim.h);
      const yTop = ay0 - 10;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(ax0, yTop);
      ctx.lineTo(ax1, yTop);
      ctx.moveTo(ax0, yTop - 4);
      ctx.lineTo(ax0, yTop + 4);
      ctx.moveTo(ax1, yTop - 4);
      ctx.lineTo(ax1, yTop + 4);
      ctx.stroke();
      ctx.fillText(fmtCm(dim.w), (ax0 + ax1) / 2, yTop - 3);
      const xL = ax0 - 10;
      ctx.beginPath();
      ctx.moveTo(xL, ay0);
      ctx.lineTo(xL, ay1);
      ctx.moveTo(xL - 4, ay0);
      ctx.lineTo(xL + 4, ay0);
      ctx.moveTo(xL - 4, ay1);
      ctx.lineTo(xL + 4, ay1);
      ctx.stroke();
      ctx.translate(xL - 3, (ay0 + ay1) / 2);
      ctx.rotate(-90 * DEG);
      ctx.fillText(fmtCm(dim.h), 0, 0);
      ctx.restore();
    }
    ctx.restore();

    // rulers
    if (offset) {
      ctx.save();
      ctx.fillStyle = UI.rulerBg;
      ctx.fillRect(0, 0, w, RULER);
      ctx.fillRect(0, 0, RULER, h);
      const pxPerCm = zoom * 10;
      const majorCm = [1, 2, 5, 10, 20, 50].find((m) => m * pxPerCm >= 44) ?? 100;
      const minorMm = pxPerCm >= 80 ? 1 : pxPerCm >= 30 ? 5 : majorCm * 2;
      ctx.strokeStyle = UI.rulerTick;
      ctx.fillStyle = UI.rulerText;
      ctx.font = `500 9px "JetBrains Mono"`;
      ctx.lineWidth = 1;
      const [mx0] = toMm(RULER, 0);
      const [mx1] = toMm(w, 0);
      ctx.beginPath();
      for (let mm = Math.floor(mx0 / minorMm) * minorMm; mm <= mx1; mm += minorMm) {
        const [sx] = toScreen(mm, 0);
        if (sx < RULER) continue;
        const major = Math.abs(mm % (majorCm * 10)) < 1e-6;
        const len = major ? 12 : mm % 10 === 0 ? 8 : 4;
        ctx.moveTo(sx + 0.5, RULER);
        ctx.lineTo(sx + 0.5, RULER - len);
        if (major) {
          ctx.textAlign = "left";
          ctx.textBaseline = "top";
          ctx.fillText(`${Math.round(mm / 10)}`, sx + 2, 1);
        }
      }
      const [, my0] = toMm(0, RULER);
      const [, my1] = toMm(0, h);
      for (let mm = Math.floor(my0 / minorMm) * minorMm; mm <= my1; mm += minorMm) {
        const [, sy] = toScreen(0, mm);
        if (sy < RULER) continue;
        const major = Math.abs(mm % (majorCm * 10)) < 1e-6;
        const len = major ? 12 : mm % 10 === 0 ? 8 : 4;
        ctx.moveTo(RULER, sy + 0.5);
        ctx.lineTo(RULER - len, sy + 0.5);
        if (major) {
          ctx.save();
          ctx.translate(2, sy + 2);
          ctx.rotate(90 * DEG);
          ctx.textAlign = "left";
          ctx.textBaseline = "bottom";
          ctx.fillText(`${Math.round(mm / 10)}`, 0, 0);
          ctx.restore();
        }
      }
      ctx.stroke();
      ctx.fillStyle = UI.rulerBg;
      ctx.fillRect(0, 0, RULER, RULER);
      ctx.fillStyle = UI.rulerText;
      ctx.font = `600 8px "JetBrains Mono"`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("cm", RULER / 2, RULER / 2);
      ctx.restore();
    }
  }, []);

  const showRulersRef = useRef(showRulers);
  const showGridRef = useRef(showGrid);
  const lastPointerType = useRef("mouse");
  showRulersRef.current = showRulers;
  showGridRef.current = showGrid;

  const schedule = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(draw);
  }, [draw]);

  const rotHandle = (box: Box): [number, number] => {
    const off = 26 / view.current.zoom;
    return toScreen(...rotatePoint(box.cx, box.cy - box.h / 2 - off, box.cx, box.cy, box.rotation));
  };

  const fit = useCallback(() => {
    const p = useEditor.getState().project;
    if (!p || !size.current.w) return;
    const ab = artboardSize(p.template);
    const boxPages = p.template.id === "builtin:caixa-duas-folhas";
    const allSheets = previewSheets(p);
    const sheets = boxPages ? allSheets.slice(boxPageRef.current, boxPageRef.current + 1) : allSheets;
    const left = boxPages ? Math.min(...sheets.map((s) => s.x)) : Math.min(0, ...sheets.map((s) => s.x));
    const top = boxPages ? Math.min(...sheets.map((s) => s.y)) : Math.min(0, ...sheets.map((s) => s.y));
    const right = boxPages ? Math.max(...sheets.map((s) => s.x + s.w)) : Math.max(ab.w, ...sheets.map((s) => s.x + s.w));
    const bottom = boxPages ? Math.max(...sheets.map((s) => s.y + s.h)) : Math.max(ab.h, ...sheets.map((s) => s.y + s.h));
    const totalW = right - left;
    const totalH = bottom - top;
    const off = showRulersRef.current ? RULER : 0;
    const padX = Math.min(64, Math.max(14, size.current.w * 0.06));
    const padY = Math.min(64, Math.max(14, size.current.h * 0.08));
    const aw = Math.max(1, size.current.w - off - padX * 2);
    const ah = Math.max(1, size.current.h - off - padY * 2);
    const zoom = Math.max(0.003, Math.min(aw / Math.max(totalW, 1), ah / Math.max(totalH, 1)));
    view.current = {
      zoom,
      panX: off + (size.current.w - off - totalW * zoom) / 2 - left * zoom,
      panY: off + (size.current.h - off - totalH * zoom) / 2 - top * zoom,
    };
    useEditor.getState().setZoomPct(Math.round(zoom * 100));
    schedule();
  }, [schedule]);

  const zoomAt = useCallback(
    (factor: number, sx: number, sy: number) => {
      const v = view.current;
      const next = clamp(v.zoom * factor, 0.05, 60);
      const k = next / v.zoom;
      view.current = { zoom: next, panX: sx - (sx - v.panX) * k, panY: sy - (sy - v.panY) * k };
      useEditor.getState().setZoomPct(Math.round(next * 100));
      schedule();
    },
    [schedule],
  );

  // canvas sizing
  useEffect(() => {
    const wrap = wrapRef.current;
    const c = canvasRef.current;
    if (!wrap || !c) return;
    const ro = new ResizeObserver(() => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const prev = size.current;
      const resized = Math.abs(prev.w - r.width) > 1 || Math.abs(prev.h - r.height) > 1;
      size.current = { w: r.width, h: r.height, dpr };
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      c.style.width = `${r.width}px`;
      c.style.height = `${r.height}px`;
      if (r.width > 0 && r.height > 0 && (!fitted.current || (resized && window.matchMedia("(max-width: 767px)").matches))) {
        fitted.current = true;
        fit();
      }
      schedule();
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [fit, schedule]);

  useEffect(() => {
    if (fitted.current) fit();
  }, [fitTick, fit]);

  // A new sheet may be larger than the mold; keep its full outline visible.
  useEffect(() => {
    if (fitted.current) fit();
  }, [project?.print.sheet, project?.print.orientation, project?.print.customW, project?.print.customH, fit]);

  useEffect(() => {
    if (zoomCmd.tick) zoomAt(zoomCmd.factor, size.current.w / 2, size.current.h / 2);
  }, [zoomCmd, zoomAt]);

  useEffect(schedule, [
    project,
    selection,
    selectedSlot,
    powerclip,
    moldResizeMode,
    frameResizeMode,
    showGrid,
    showRulers,
    assetsV,
    schedule,
  ]);

  useEffect(() => {
    const onFonts = () => {
      clearMeasureCache();
      schedule();
    };
    document.fonts.addEventListener("loadingdone", onFonts);
    return () => document.fonts.removeEventListener("loadingdone", onFonts);
  }, [schedule]);

  // Redesenha ao voltar para a página: o navegador pode descartar o
  // conteúdo do canvas enquanto a aba fica escondida, e nada redesenhava
  // — a artesã voltava e o molde e a arte tinham sumido.
  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden) schedule();
    };
    const onShow = () => schedule();
    const c = canvasRef.current;
    const onCtxRestored = () => schedule();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pageshow", onShow);
    c?.addEventListener("contextrestored", onCtxRestored);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pageshow", onShow);
      c?.removeEventListener("contextrestored", onCtxRestored);
    };
  }, [schedule]);

  // wheel zoom (non-passive so the page never scrolls)
  const wheelRef = useRef<(e: WheelEvent) => void>(() => {});
  wheelRef.current = (e: WheelEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
    if (e.shiftKey && !e.ctrlKey) {
      view.current.panX -= dy;
      view.current.panY -= e.deltaX;
      schedule();
      return;
    }
    zoomAt(Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top);
  };
  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const h = (e: WheelEvent) => {
      e.preventDefault();
      wheelRef.current(e);
    };
    c.addEventListener("wheel", h, { passive: false });
    return () => c.removeEventListener("wheel", h);
  }, []);

  /* ------------------------------ pointer ------------------------------ */

  const local = (e: React.PointerEvent | PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as [number, number];
  };

  const hitBoxHandles = (
    box: Box,
    sx: number,
    sy: number,
    touch: boolean,
  ): "rotate" | "scale" | null => {
    const r = touch ? 22 : 11;
    const rh = rotHandle(box);
    if (Math.hypot(rh[0] - sx, rh[1] - sy) <= r) return "rotate";
    for (const q of boxCorners(box.cx, box.cy, box.w, box.h, box.rotation)) {
      const s = toScreen(...q);
      if (Math.hypot(s[0] - sx, s[1] - sy) <= r) return "scale";
    }
    return null;
  };

  const startPinch = () => {
    const st = useEditor.getState();
    const p = st.project!;
    const pts = [...pointers.current.values()];
    const a = pts[0]!;
    const b = pts[1]!;
    const mid: [number, number] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
    const d0 = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const a0 = Math.atan2(b.y - a.y, b.x - a.x);
    const selIds = st.selection.filter((id) => !p.objects.find((o) => o.id === id)?.locked);
    const orig = new Map<string, Orig>();
    p.objects.filter((o) => selIds.includes(o.id)).forEach((o) => orig.set(o.id, snapshot(o)));
    const box = selectionBox(p, selIds);
    let target: "view" | "objects" | "paper" | "mold" = "view";
    let paper0;
    // Molde travado: o gesto de pinça nunca redimensiona o molde.
    if (st.moldResizeMode && !p.moldLocked) target = "mold";
    else if (orig.size && box) target = "objects";
    else if (st.selectedSlot !== null && !p.papers[st.selectedSlot].locked) {
      target = "paper";
      const s = p.papers[st.selectedSlot];
      paper0 = { ox: s.offsetX, oy: s.offsetY, scale: s.scale, tile: s.tileMm, rot: s.rotation };
    }
    if (target !== "view") st.beginGesture();
    drag.current = {
      kind: "pinch",
      target,
      d0,
      a0,
      mid0: mid,
      zoom0: view.current.zoom,
      pan0: [view.current.panX, view.current.panY],
      orig,
      center: box ? [box.cx, box.cy] : [0, 0],
      slot: st.selectedSlot,
      paper0,
      moldScale0: st.moldResizeMode && !p.moldLocked ? p.moldScale ?? 1 : undefined,
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const st = useEditor.getState();
    const p = st.project;
    if (!p) return;
    lastPointerType.current = e.pointerType;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const [sx, sy] = local(e);
    pointers.current.set(e.pointerId, { x: sx, y: sy, type: e.pointerType });
    if (pointers.current.size === 2) {
      // finish any single-pointer gesture first
      if (drag.current && drag.current.kind !== "pan") st.endGesture(drag.current.kind === "mold-scale" ? "Redimensionar molde" : "Mover");
      startPinch();
      return;
    }
    if (e.button === 1 || e.button === 2 || spacePressed.current) {
      drag.current = { kind: "pan", sx, sy, panX: view.current.panX, panY: view.current.panY };
      return;
    }

    const touch = e.pointerType === "touch";
    const [mx, my] = toMm(sx, sy);

    // double tap / click
    const now = performance.now();
    const isDouble =
      now - lastTap.current.t < 320 &&
      Math.hypot(sx - lastTap.current.x, sy - lastTap.current.y) < 24;
    lastTap.current = { t: now, x: sx, y: sy };

    // rulers → new guide
    if (showRulersRef.current && (sx < RULER || sy < RULER) && !(sx < RULER && sy < RULER)) {
      const axis = sx < RULER ? "x" : "y";
      const id = uid("guide");
      st.beginGesture();
      st.live((d) => {
        d.guides.push({ id, axis, pos: axis === "x" ? mx : my });
      });
      drag.current = { kind: "guide", id, axis };
      return;
    }

    // Corel-style corner resize of the entire physical mold. This mode is explicit
    // so a normal pinch elsewhere keeps its usual canvas-zoom behavior.
    // Molde travado: os cantos não redimensionam nada.
    if (st.moldResizeMode && !p.moldLocked) {
      const ab = artboardSize(p.template);
      const mbbS0 = moldBBox(p.template);
      const mbbS = mbbS0.w > 0 && mbbS0.h > 0 ? mbbS0 : { x: 0, y: 0, w: ab.w, h: ab.h };
      const corners: [number, number][] = [[mbbS.x, mbbS.y], [mbbS.x + mbbS.w, mbbS.y], [mbbS.x + mbbS.w, mbbS.y + mbbS.h], [mbbS.x, mbbS.y + mbbS.h]];
      const nearCorner = corners.some(([x, y]) => {
        const [px, py] = toScreen(x, y);
        return Math.hypot(px - sx, py - sy) <= (touch ? 30 : 18);
      });
      if (nearCorner) {
        const center: [number, number] = [mbbS.x + mbbS.w / 2, mbbS.y + mbbS.h / 2];
        const [cx, cy] = toScreen(...center);
        st.beginGesture();
        drag.current = {
          kind: "mold-scale", center,
          d0: Math.hypot(sx - cx, sy - cy) || 1,
          scale0: p.moldScale ?? 1,
          pan0: [view.current.panX, view.current.panY],
          zoom0: view.current.zoom,
        };
        return;
      }
    }

    // Drag the frame handles independently from the digital paper.
    // Opposite sides expand around the center; the image is never stretched.
    if (st.frameResizeMode) {
      const frame = computeRegions(p).find((r) => r.slot === 1);
      const handle = frame && centerFrameHandles(frame.poly).find((h) => {
        const [hx, hy] = toScreen(...h.at);
        return Math.hypot(hx - sx, hy - sy) <= (touch ? 30 : 18);
      });
      if (frame && handle) {
        const ab = artboardSize(p.template);
        const mbbF0 = moldBBox(p.template);
        const mbbF = mbbF0.w > 0 && mbbF0.h > 0 ? mbbF0 : { x: 0, y: 0, w: ab.w, h: ab.h };
        st.beginGesture();
        drag.current = {
          kind: "frame-resize",
          edgeX: handle.edgeX,
          edgeY: handle.edgeY,
          start: [mx, my],
          width0: frame.coverW,
          height0: frame.coverH,
          // As frações da moldura são relativas ao molde (não à prancheta).
          artW: mbbF.w,
          artH: mbbF.h,
        };
      } else {
        drag.current = { kind: "pan", sx, sy, panX: view.current.panX, panY: view.current.panY };
      }
      return;
    }

    // Handles of the selected paper (scale corners / rotate knob)
    if (st.selectedSlot !== null && activeVariant(p).papers[st.selectedSlot]) {
      const slot = st.selectedSlot;
      const sp = p.papers[slot];
      const pb = paperSelBox(p, slot);
      const hit = pb && !sp.locked ? hitBoxHandles(pb, sx, sy, touch) : null;
      if (pb && hit === "scale") {
        st.beginGesture();
        drag.current = {
          kind: "paper-scale",
          slot,
          center: [pb.cx, pb.cy],
          d0: Math.hypot(mx - pb.cx, my - pb.cy) || 1,
          scale: sp.scale,
          tile: sp.tileMm,
        };
        return;
      }
      if (pb && hit === "rotate") {
        st.beginGesture();
        drag.current = {
          kind: "paper-rotate",
          slot,
          center: [pb.cx, pb.cy],
          a0: Math.atan2(my - pb.cy, mx - pb.cx),
          rot: sp.rotation,
        };
        return;
      }
    }

    // handles of current object selection
    if (st.selection.length) {
      const ids = st.selection.filter((id) => !p.objects.find((o) => o.id === id)?.locked);
      const box = selectionBox(p, ids);
      if (box && ids.length) {
        const hit = hitBoxHandles(box, sx, sy, touch);
        if (hit) {
          const orig = new Map<string, Orig>();
          p.objects.filter((o) => ids.includes(o.id)).forEach((o) => orig.set(o.id, snapshot(o)));
          st.beginGesture();
          drag.current =
            hit === "scale"
              ? {
                  kind: "scale",
                  center: [box.cx, box.cy],
                  d0: Math.hypot(mx - box.cx, my - box.cy) || 1,
                  orig,
                }
              : {
                  kind: "rotate",
                  center: [box.cx, box.cy],
                  a0: Math.atan2(my - box.cy, mx - box.cx),
                  orig,
                };
          return;
        }
      }
    }

    // Setinha de rotação do molde: sempre disponível, não só no modo
    // "Puxar os cantos" — a artesã espera a setinha em cima do molde.
    // Molde travado: a setinha não gira nada.
    const abRot = artboardSize(p.template);
    const mbbRot0 = moldBBox(p.template);
    const mbbRot = mbbRot0.w > 0 && mbbRot0.h > 0 ? mbbRot0 : { x: 0, y: 0, w: abRot.w, h: abRot.h };
    const [rhx, rhy] = toScreen(mbbRot.x + mbbRot.w / 2, mbbRot.y - 30 / view.current.zoom);
    const nearMoldRot = p.template.id !== BLANK_TEMPLATE_ID && !st.frameResizeMode && !p.moldLocked &&
      Math.hypot(rhx - sx, rhy - sy) <= (touch ? 40 : 22);
    if (nearMoldRot) {
      const center: [number, number] = [mbbRot.x + mbbRot.w / 2, mbbRot.y + mbbRot.h / 2];
      st.beginGesture();
      drag.current = {
        kind: "mold-rotate",
        center,
        a0: Math.atan2(my - center[1], mx - center[0]),
        rot0: p.moldRotation ?? 0,
        origParts: new Map(p.template.parts.map((pt) => [pt.id, { x: pt.x, y: pt.y, w: pt.w, h: pt.h, d: pt.d, guideD: pt.guideD, vb: pt.vb }])),
        origObjs: new Map(p.objects.map((o) => [o.id, { x: o.x, y: o.y, rotation: o.rotation }])),
        origPaperRotations: p.papers.map((s) => s.rotation ?? 0),
        lastSteps: 0,
      };
      return;
    }

    // dividers
    for (const d of dividerLines(p)) {
      const m = toScreen(...d.mid);
      if (Math.hypot(m[0] - sx, m[1] - sy) <= (touch ? 22 : 12)) {
        st.beginGesture();
        drag.current = { kind: "divider", index: d.index };
        return;
      }
    }

    // guides
    for (const g of p.guides) {
      const dist =
        g.axis === "x"
          ? Math.abs(toScreen(g.pos, 0)[0] - sx)
          : Math.abs(toScreen(0, g.pos)[1] - sy);
      if (dist <= (touch ? 10 : 5)) {
        st.beginGesture();
        drag.current = { kind: "guide", id: g.id, axis: g.axis };
        return;
      }
    }

    // Check rotation handle of selected print item first
    const boxPagesForHit = p.template.id === "builtin:caixa-duas-folhas";
    const sheetIdxForHit = boxPagesForHit ? boxPageRef.current : 0;
    if (!st.moldResizeMode && st.selectedPrintItem) {
      const selIt = p.print.items.find((i) => i.id === st.selectedPrintItem && i.sheetIndex === sheetIdxForHit);
      if (selIt) {
        const b = itemBox(p, selIt);
        const box: Box = {
          cx: selIt.x + b.w / 2,
          cy: selIt.y + b.h / 2,
          w: b.w,
          h: b.h,
          rotation: selIt.rotation || 0,
        };
        const hit = hitBoxHandles(box, sx, sy, touch);
        if (hit === "rotate") {
          st.beginGesture();
          drag.current = {
            kind: "print-item-rotate",
            id: selIt.id,
            center: [box.cx, box.cy],
            a0: Math.atan2(my - box.cy, mx - box.cx),
            rot0: selIt.rotation || 0,
          };
          return;
        }
      }
    }

    // print items on sheet
    const printItemsForHit = p.print.items.filter((i) => i.sheetIndex === sheetIdxForHit);
    if (printItemsForHit.length > 0) {
      for (let i = printItemsForHit.length - 1; i >= 0; i--) {
        const it = printItemsForHit[i]!;
        const box = itemBox(p, it);
        if (mx >= it.x && mx <= it.x + box.w && my >= it.y && my <= it.y + box.h) {
          st.selectPrintItem(it.id);
          st.beginGesture();
          drag.current = {
            kind: "print-item-move",
            id: it.id,
            start: [mx, my],
            ox: it.x,
            oy: it.y,
          };
          return;
        }
      }
    }

    // objects (top-most first)
    const variant = activeVariant(p);
    const hidden = new Set(variant.hiddenObjects);
    for (let i = p.objects.length - 1; i >= 0; i--) {
      const o = p.objects[i]!;
      if (!o.visible || hidden.has(o.id)) continue;
      const s = objectSize(o);
      const pad = (touch ? 8 : 3) / view.current.zoom;
      if (!pointInBox(mx, my, o.x, o.y, s.w + pad, s.h + pad, o.rotation)) continue;
      let ids = expandGroups(p, [o.id]);
      if (e.shiftKey || e.metaKey || e.ctrlKey) {
        const cur = new Set(st.selection);
        const has = cur.has(o.id);
        ids.forEach((id) => (has ? cur.delete(id) : cur.add(id)));
        ids = [...cur];
      } else if (st.selection.includes(o.id)) {
        ids = expandGroups(p, st.selection);
      }
      st.select(ids);
      if (isDouble && o.type === "text") st.setTab("texto");
      const movable = ids.filter((id) => !p.objects.find((x) => x.id === id)?.locked);
      if (movable.length) {
        const orig = new Map<string, Orig>();
        p.objects.filter((x) => movable.includes(x.id)).forEach((x) => orig.set(x.id, snapshot(x)));
        st.beginGesture();
        drag.current = { kind: "move", start: [mx, my], orig, box: selectionBox(p, movable)! };
      }
      return;
    }

    // Papers in "parts" mode are separate physical cut pieces. The selection
    // must follow each *real* contour: the large body bounding box also spans
    // the lid, so hit-testing only its rectangle selected/moved the wrong art.
    const hitContext = canvasRef.current!.getContext("2d")!;
    const hitPart = (part: (typeof p.template.parts)[number]) => {
      // Rejeitar pela caixa primeiro: testar o ponto no caminho gigante
      // do molde (isPointInPath) para cada clique fora dele é o que
      // deixava o clique lento — a caixa custa quase nada.
      if (mx < part.x || mx > part.x + part.w || my < part.y || my > part.y + part.h) return false;
      const path = partPath(part);
      return path ? hitContext.isPointInPath(path, mx, my) : true;
    };
    const inShape = p.template.parts.some(hitPart);
    const caixaPainel = p.split.mode === "caixa-duas-folhas" || p.split.mode === "caixa-tampa"
      ? computeRegions(p).find((r) => r.slot === 1)
      : null;
    const dentroPainelCaixa = !!caixaPainel && pointInPoly(mx, my, caixaPainel.poly);
    // Last part is visually on top where paths overlap (Frasqueira lid).
    let topPartIndex = -1;
    if (p.split.mode === "parts") {
      for (let i = p.template.parts.length - 1; i >= 0; i--) {
        if (hitPart(p.template.parts[i]!)) {
          topPartIndex = i;
          break;
        }
      }
    }
    const paperHit = (slot: SlotId) => {
      if (!variant.papers[slot]) return false;
      const sp = p.papers[slot];
      if (!sp.visible || sp.locked) return false;
      if (p.split.mode === "caixa-duas-folhas" || p.split.mode === "caixa-tampa")
        return slot === 1 ? dentroPainelCaixa : inShape;
      if (p.split.mode === "parts" && slot !== topPartIndex) return false;
      if ((p.split.mode === "center-rect" || p.split.mode === "center-square") && slot === 1) {
        const square = computeRegions(p).find((r) => r.slot === 1);
        if (!square || !pointInPoly(mx, my, square.poly)) return false;
      }
      // O papel só é clicável onde ele aparece de verdade: dentro da
      // REGIÃO dele no molde. A caixa da imagem (paperSelBox) pode ser
      // bem maior que a parte visível — a imagem é cortada pelo molde e
      // pode ter sido arrastada para fora dele — e clicar nessa caixa
      // invisível, fora do molde, selecionava o papel em vez de tirar a
      // seleção (o conserto do #84: o inShape abaixo garante que clicar
      // fora do molde desseleciona).
      const region = computeRegions(p).find((r) => r.slot === slot);
      if (!region || !inShape || !pointInPoly(mx, my, region.poly)) return false;
      if (sp.fit === "repeat") return true;
      // No modo de camadas livres ("layers") todos os papéis cobrem o
      // molde inteiro, então a região é IGUAL para os três e não
      // distingue um papel do outro: o clique caía sempre no papel de
      // cima e a artesã não conseguia mais trocar de papel clicando
      // (regressão do #84). O que distingue cada papel ali é a caixa da
      // imagem dele — cada um foi arrastado para um lugar — então nesse
      // modo o clique testa também a caixa. Nos outros modos cada papel
      // tem a sua faixa/parte e a região basta.
      if (p.split.mode === "layers") {
        const pb = paperSelBox(p, slot);
        return !!pb && pointInBox(mx, my, pb.cx, pb.cy, pb.w, pb.h, pb.rotation);
      }
      return true;
    };
    const n = regionCount(p.split, p.template);
    // O clique pega primeiro o papel que está por cima na ordem das camadas.
    // Não dar preferência ao papel já selecionado: ele segurava o clique —
    // o repeat dele cobre o molde todo — e a artesã não conseguia mais
    // trocar de papel clicando: clicava no outro e o primeiro é que se mexia.
    const order = [...paperOrderOf(p)].reverse().filter((s) => s < n);
    let hitSlot: SlotId | null = null;
    // Papéis acertados no ponto, de cima para baixo — o ciclo do pointerup
    // precisa da pilha inteira, não só do primeiro.
    let hitSlots: SlotId[] = [];
    if (dentroPainelCaixa && paperHit(1)) hitSlot = 1;
    else if (inShape) {
      hitSlots = order.filter((s) => paperHit(s));
      hitSlot = hitSlots[0] ?? null;
      // Manter o papel ciclado: depois que um clique puro passou para o
      // próximo papel da pilha, o clique seguinte no mesmo ponto mantém
      // esse papel (em vez de voltar para o de cima) para a artesã poder
      // arrastá-lo. Sem isso o papel de baixo nunca seria arrastado: o
      // clique seguinte sempre voltaria a pegar o papel de cima.
      const mark = paperCycleMark.current;
      if (
        hitSlot !== null &&
        st.selectedSlot !== null &&
        hitSlots.includes(st.selectedSlot) &&
        mark !== null &&
        now - mark.t <= 5000 &&
        Math.hypot(sx - mark.x, sy - mark.y) <= 40
      ) {
        hitSlot = st.selectedSlot;
      }
    }
    if (hitSlot !== null) {
      const sp = p.papers[hitSlot];
      const wasSelected = st.selectedSlot === hitSlot;
      st.selectSlot(hitSlot);
      st.setTab("imagem");
      if (sp.locked) {
        drag.current = null;
        return;
      }
      st.beginGesture();
      drag.current = {
        kind: "paper-move",
        slot: hitSlot,
        start: [mx, my],
        ox: sp.offsetX,
        oy: sp.offsetY,
        hits: hitSlots,
        wasSelected,
      };
      return;
    }
    // An empty physical piece is still selectable. Otherwise the artisan
    // cannot click the blank Porta-Canetas berço to choose Papel Digital 2.
    // Keep the Imagem panel open if she is choosing an image.
    if (p.split.mode === "parts" && topPartIndex >= 0 && topPartIndex < 3) {
      st.select([]);
      st.selectSlot(topPartIndex as SlotId);
      st.setTab("imagem");
      drag.current = null;
      return;
    }
    if ((p.split.mode === "caixa-duas-folhas" || p.split.mode === "caixa-tampa") && inShape) {
      st.select([]);
      st.selectSlot(dentroPainelCaixa ? 1 : 0);
      st.setTab("imagem");
      drag.current = null;
      return;
    }
    if (inShape && !p.moldLocked) {
      const origParts = new Map<string, { x: number; y: number }>();
      p.template.parts.forEach((pt) => origParts.set(pt.id, { x: pt.x, y: pt.y }));
      const origObjs = new Map<string, { x: number; y: number }>();
      p.objects.forEach((o) => origObjs.set(o.id, { x: o.x, y: o.y }));
      st.beginGesture();
      drag.current = {
        kind: "mold-move",
        start: [mx, my],
        origParts,
        origObjs,
      };
      return;
    }
    st.select([]);
    // Clicar fora de tudo (fora do molde e da arte) tira também a seleção
    // do papel. Antes o slot ficava selecionado quando a aba era "imagem"
    // — que é justamente a aba que abre ao selecionar um papel — e a caixa
    // tracejada nunca sumia. A aba continua aberta; só a seleção sai, e
    // clicar no papel de novo seleciona ele outra vez.
    st.selectSlot(null);
    if (spacePressed.current) {
      drag.current = { kind: "pan", sx, sy, panX: view.current.panX, panY: view.current.panY };
    } else {
      drag.current = null;
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    const [sx, sy] = local(e);
    pointers.current.set(e.pointerId, { x: sx, y: sy, type: e.pointerType });
    const d = drag.current;
    if (!d) return;
    const st = useEditor.getState();
    const p = st.project!;
    const [mx, my] = toMm(sx, sy);

    switch (d.kind) {
      case "frame-resize": {
        const dx = mx - d.start[0];
        const dy = my - d.start[1];
        const widthFraction = (d.width0 + 2 * d.edgeX * dx) / d.artW;
        const heightFraction = (d.height0 + 2 * d.edgeY * dy) / d.artH;
        const img = getImage(activeVariant(p).papers[1]);
        st.live((draft) => resizeCenterFrame(draft, widthFraction, heightFraction, img));
        schedule();
        return;
      }
      case "mold-scale": {
        const cx = d.pan0[0] + d.center[0] * d.zoom0;
        const cy = d.pan0[1] + d.center[1] * d.zoom0;
        const factor = Math.hypot(sx - cx, sy - cy) / d.d0;
        const next = clamp(d.scale0 * factor, 0.05, 4);
        const actual = next / d.scale0;
        st.live((draft) => scaleProjectMold(draft, next));
        view.current.panX = d.pan0[0] + d.center[0] * d.zoom0 * (1 - actual);
        view.current.panY = d.pan0[1] + d.center[1] * d.zoom0 * (1 - actual);
        schedule();
        return;
      }
      case "mold-rotate": {
        // A setinha gira o molde de verdade, em passos de 90°: o desenho de
        // cada parte gira em torno do centro dela, e a arte gira junto.
        const rawDeg = (Math.atan2(my - d.center[1], mx - d.center[0]) - d.a0) / DEG;
        const deg = Math.round(rawDeg / 90) * 90;
        const steps = Math.round(deg / 90);
        // O giro é em passos de 90°: a maioria dos movimentos do mouse não
        // muda o passo. Reinterpretar o caminho gigante do molde a cada
        // movimento travava o arrastar — só recalcula quando o passo muda.
        if (steps === d.lastSteps) return;
        d.lastSteps = steps;
        const rad = (deg * Math.PI) / 180;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const [cx, cy] = d.center;
        st.live((draft) => {
          draft.moldRotation = (((d.rot0 + deg) % 360) + 360) % 360;
          for (const pt of draft.template.parts) {
            const or = d.origParts.get(pt.id);
            if (!or) continue;
            // 1) o centro da parte orbita em torno do centro do molde.
            const pcx = or.x + or.w / 2;
            const pcy = or.y + or.h / 2;
            const ncx = cx + (pcx - cx) * cos - (pcy - cy) * sin;
            const ncy = cy + (pcx - cx) * sin + (pcy - cy) * cos;
            // 2) o desenho gira em torno do centro da própria parte.
            const rot = rotatedPart(or, steps);
            if (rot) {
              pt.d = rot.d;
              pt.guideD = rot.guideD;
              pt.vb = rot.vb;
              pt.w = rot.w;
              pt.h = rot.h;
            }
            pt.x = ncx - pt.w / 2;
            pt.y = ncy - pt.h / 2;
          }
          // A arte gira junto com o molde.
          draft.papers.forEach((slot, i) => {
            slot.rotation = (((d.origPaperRotations[i] ?? 0) + deg) % 360 + 360) % 360;
          });
          for (const o of draft.objects) {
            const or = d.origObjs.get(o.id);
            if (!or) continue;
            const nx = cx + (or.x - cx) * cos - (or.y - cy) * sin;
            const ny = cy + (or.x - cx) * sin + (or.y - cy) * cos;
            o.x = nx;
            o.y = ny;
            o.rotation = (((or.rotation + deg) % 360) + 360) % 360;
          }
        });
        schedule();
        return;
      }
      case "pan":
        view.current.panX = d.panX + (sx - d.sx);
        view.current.panY = d.panY + (sy - d.sy);
        schedule();
        return;
      case "pinch": {
        if (pointers.current.size < 2) return;
        const pv = [...pointers.current.values()];
        const a = pv[0]!;
        const b = pv[1]!;
        const mid: [number, number] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
        const f = Math.hypot(b.x - a.x, b.y - a.y) / d.d0;
        const da = (Math.atan2(b.y - a.y, b.x - a.x) - d.a0) / DEG;
        if (d.target === "mold" && d.moldScale0) {
          const next = clamp(d.moldScale0 * f, 0.05, 4);
          const actual = next / d.moldScale0;
          st.live((draft) => scaleProjectMold(draft, next));
          view.current.panX = mid[0] - (d.mid0[0] - d.pan0[0]) * actual;
          view.current.panY = mid[1] - (d.mid0[1] - d.pan0[1]) * actual;
          schedule();
        } else if (d.target === "view") {
          const zoom = clamp(d.zoom0 * f, 0.05, 60);
          const k = zoom / d.zoom0;
          view.current = {
            zoom,
            panX: mid[0] - (d.mid0[0] - d.pan0[0]) * k,
            panY: mid[1] - (d.mid0[1] - d.pan0[1]) * k,
          };
          st.setZoomPct(Math.round(zoom * 100));
          schedule();
        } else if (d.target === "objects") {
          const dx = (mid[0] - d.mid0[0]) / view.current.zoom;
          const dy = (mid[1] - d.mid0[1]) / view.current.zoom;
          st.live((draft) => {
            for (const o of draft.objects) {
              const or = d.orig.get(o.id);
              if (!or) continue;
              applyScale(o, or, d.center, f);
              const tmp = { ...or, x: o.x, y: o.y };
              applyRotate(o, tmp, d.center, da);
              o.x += dx;
              o.y += dy;
            }
          });
        } else if (d.target === "paper" && d.slot !== null && d.paper0) {
          const slot = d.slot;
          const p0 = d.paper0;
          st.live((draft) => {
            const s = draft.papers[slot];
            s.offsetX = p0.ox + (mid[0] - d.mid0[0]) / view.current.zoom;
            s.offsetY = p0.oy + (mid[1] - d.mid0[1]) / view.current.zoom;
            if (s.fit === "repeat") s.tileMm = clamp(p0.tile * f, 2, 2000);
            else s.scale = clamp(p0.scale * f, 0.05, 30);
            s.rotation = p0.rot + da;
          });
        }
        return;
      }
      case "move": {
        let dx = mx - d.start[0];
        let dy = my - d.start[1];
        const snapOn = st.snap && !e.altKey;
        snapLines.current = {};
        if (snapOn) {
          const ab = artboardSize(p.template);
          const mbbSn0 = moldBBox(p.template);
          const mbbSn = mbbSn0.w > 0 && mbbSn0.h > 0 ? mbbSn0 : { x: 0, y: 0, w: ab.w, h: ab.h };
          const thr = 7 / view.current.zoom;
          const xs = [
            0,
            mbbSn.x,
            mbbSn.x + mbbSn.w / 2,
            mbbSn.x + mbbSn.w,
            ...p.guides.filter((g) => g.axis === "x").map((g) => g.pos),
          ];
          const ys = [
            0,
            mbbSn.y,
            mbbSn.y + mbbSn.h / 2,
            mbbSn.y + mbbSn.h,
            ...p.guides.filter((g) => g.axis === "y").map((g) => g.pos),
          ];
          const b = d.box;
          const bx = [b.cx - b.w / 2, b.cx, b.cx + b.w / 2].map((v) => v + dx);
          const by = [b.cy - b.h / 2, b.cy, b.cy + b.h / 2].map((v) => v + dy);
          let best = thr;
          let adj = 0;
          for (const c of xs)
            for (const v of bx)
              if (Math.abs(c - v) < best) {
                best = Math.abs(c - v);
                adj = c - v;
                snapLines.current.x = c;
              }
          dx += adj;
          best = thr;
          adj = 0;
          for (const c of ys)
            for (const v of by)
              if (Math.abs(c - v) < best) {
                best = Math.abs(c - v);
                adj = c - v;
                snapLines.current.y = c;
              }
          dy += adj;
        }
        st.live((draft) => {
          for (const o of draft.objects) {
            const or = d.orig.get(o.id);
            if (!or) continue;
            o.x = or.x + dx;
            o.y = or.y + dy;
          }
        });
        return;
      }
      case "scale": {
        const f = clamp(Math.hypot(mx - d.center[0], my - d.center[1]) / d.d0, 0.02, 50);
        st.live((draft) => {
          for (const o of draft.objects) {
            const or = d.orig.get(o.id);
            if (or) applyScale(o, or, d.center, f);
          }
        });
        return;
      }
      case "rotate": {
        let deg = (Math.atan2(my - d.center[1], mx - d.center[0]) - d.a0) / DEG;
        const first = [...d.orig.values()][0];
        const target = (first?.rotation ?? 0) + deg;
        const snapTo = e.shiftKey ? 15 : 45;
        const near = Math.round(target / snapTo) * snapTo;
        if (e.shiftKey || Math.abs(near - target) < 3) deg += near - target;
        st.live((draft) => {
          for (const o of draft.objects) {
            const or = d.orig.get(o.id);
            if (or) applyRotate(o, or, d.center, deg);
          }
        });
        return;
      }
      case "paper-move": {
        const back = computeRegions(p).find((r) => r.slot === d.slot)?.extraRotation === 180;
        void back;
        st.live((draft) => {
          draft.papers[d.slot].offsetX = d.ox + (mx - d.start[0]);
          draft.papers[d.slot].offsetY = d.oy + (my - d.start[1]);
        });
        return;
      }
      case "paper-scale": {
        const f = clamp(Math.hypot(mx - d.center[0], my - d.center[1]) / d.d0, 0.02, 50);
        st.live((draft) => {
          const s = draft.papers[d.slot];
          if (s.fit === "repeat") s.tileMm = clamp(d.tile * f, 2, 2000);
          else s.scale = clamp(d.scale * f, 0.05, 30);
        });
        return;
      }
      case "paper-rotate": {
        let deg = (Math.atan2(my - d.center[1], mx - d.center[0]) - d.a0) / DEG;
        const target = d.rot + deg;
        const near = Math.round(target / 45) * 45;
        if (e.shiftKey || Math.abs(near - target) < 3) deg += near - target;
        st.live((draft) => {
          draft.papers[d.slot].rotation = d.rot + deg;
        });
        return;
      }
      case "divider": {
        const frac = clamp(fractionAt(p, mx, my), 0.05, 0.95);
        st.live((draft) => {
          if (d.index === 0)
            draft.split.d1 =
              draft.split.mode === "band" ||
              draft.split.mode === "three" ||
              (draft.split.mode === "custom" && draft.split.regions === 3)
                ? Math.min(frac, draft.split.d2 - 0.03)
                : frac;
          else draft.split.d2 = Math.max(frac, draft.split.d1 + 0.03);
        });
        return;
      }
      case "guide": {
        st.live((draft) => {
          const g = draft.guides.find((x) => x.id === d.id);
          if (g) g.pos = d.axis === "x" ? mx : my;
        });
        return;
      }
      case "mold-move": {
        const dx = mx - d.start[0];
        const dy = my - d.start[1];
        st.live((draft) => {
          for (const pt of draft.template.parts) {
            const or = d.origParts.get(pt.id);
            if (or) {
              pt.x = or.x + dx;
              pt.y = or.y + dy;
            }
          }
          for (const o of draft.objects) {
            const or = d.origObjs.get(o.id);
            if (or) {
              o.x = or.x + dx;
              o.y = or.y + dy;
            }
          }
        });
        schedule();
        return;
      }
      case "print-item-move": {
        const dx = mx - d.start[0];
        const dy = my - d.start[1];
        st.live((draft) => {
          const it = draft.print.items.find((i) => i.id === d.id);
          if (it) {
            it.x = d.ox + dx;
            it.y = d.oy + dy;
          }
        });
        schedule();
        return;
      }
      case "print-item-rotate": {
        let deg = (Math.atan2(my - d.center[1], mx - d.center[0]) - d.a0) / DEG;
        st.live((draft) => {
          const it = draft.print.items.find((i) => i.id === d.id);
          if (it) {
            it.rotation = (((d.rot0 + deg) % 360) + 360) % 360;
          }
        });
        schedule();
        return;
      }
    }
  };

  const finish = (e: React.PointerEvent) => {
    const had = pointers.current.has(e.pointerId);
    pointers.current.delete(e.pointerId);
    if (!had) return;
    const d = drag.current;
    const st = useEditor.getState();
    snapLines.current = {};
    if (!d) return;
    if (d.kind === "pinch") {
      if (pointers.current.size < 2) {
        if (d.target !== "view") {
          if (d.target === "mold") {
            const changed = useEditor.getState().project?.moldScale !== d.moldScale0;
            if (changed) {
              st.live((draft) => { if (draft.print.items.length && arrangePrint(draft).length) toast.warning("Confira o encaixe das peças na impressão."); });
            }
          }
          st.endGesture(
            d.target === "mold" ? "Redimensionar molde com os dedos" : d.target === "paper" ? "Ajustar estampa (gesto)" : "Ajustar elemento (gesto)",
          );
        }
        drag.current = null;
      }
      schedule();
      return;
    }
    if (pointers.current.size > 0) return;
    drag.current = null;
    const labels: Record<string, string> = {
      "mold-scale": "Redimensionar molde",
      "mold-move": "Mover molde na folha",
      "mold-rotate": "Girar molde",
      "frame-resize": "Ajustar moldura sem esticar a estampa",
      move: "Mover elemento",
      scale: "Aumentar elemento",
      rotate: "Girar elemento",
      "paper-move": "Mover estampa",
      "paper-scale": "Aumentar estampa",
      "paper-rotate": "Girar estampa",
      divider: "Ajustar divisão",
      guide: "Mover guia",
      "print-item-move": "Mover peça na folha",
      "print-item-rotate": "Girar peça na folha",
    };
    if (d.kind === "guide") {
      const [sx, sy] = local(e);
      if (sx < RULER || sy < RULER) {
        st.live((draft) => {
          draft.guides = draft.guides.filter((g) => g.id !== d.id);
        });
        st.endGesture("Remover guia");
        return;
      }
    }
    if (d.kind === "mold-scale") {
      const changed = useEditor.getState().project?.moldScale !== d.scale0;
      if (changed) {
        st.live((draft) => { if (draft.print.items.length && arrangePrint(draft).length) toast.warning("Confira o encaixe das peças na impressão."); });
      }
    }
    if (d.kind === "mold-rotate") {
      const changed = useEditor.getState().project?.moldRotation !== d.rot0;
      if (changed) {
        st.live((draft) => { if (draft.print.items.length && arrangePrint(draft).length) toast.warning("Confira o encaixe das peças na impressão."); });
      }
    }
    // Ciclar entre os papéis empilhados no mesmo ponto: um clique puro
    // (sem arrastar) no papel já selecionado passa para o próximo papel
    // abaixo dele na pilha — é o único jeito de pegar o papel de baixo
    // quando a caixa dele está toda coberta pelas caixas dos de cima.
    // Arrastar não cicla e apaga a marca, para clicar de novo no mesmo
    // lugar e mexer no mesmo papel continuar nele.
    if (d.kind === "paper-move" && e.type === "pointerup") {
      const [ux, uy] = local(e);
      const [dsx, dsy] = toScreen(d.start[0], d.start[1]);
      const dragged = Math.hypot(ux - dsx, uy - dsy) > 12;
      if (!dragged && d.wasSelected && d.hits.length > 1) {
        const i = d.hits.indexOf(d.slot);
        const next = d.hits[(i + 1) % d.hits.length]!;
        st.selectSlot(next);
        paperCycleMark.current = { x: ux, y: uy, t: performance.now() };
      } else {
        paperCycleMark.current = null;
      }
    }
    if (d.kind !== "pan") st.endGesture(labels[d.kind] ?? "Editar");
    schedule();
  };

  return (
    <div
      ref={wrapRef}
      className="relative h-full w-full overflow-hidden bg-stage-glow"
      style={{ touchAction: "none" }}
    >
      {project?.template.id === "builtin:caixa-duas-folhas" && (
        <div className="absolute right-3 top-3 z-10 flex gap-2 rounded-xl bg-[#211a37]/95 p-1.5 shadow-lg" aria-label="Escolher folha A4 da caixa">
          {(["Tampa · A4 1", "Base · A4 2"] as const).map((label, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={boxPage === i}
              className={`rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${boxPage === i ? "bg-fuchsia-600 text-white" : "text-violet-200 hover:bg-white/10"}`}
              onClick={() => {
                const next = i as 0 | 1;
                boxPageRef.current = next;
                setBoxPage(next);
                useEditor.getState().select([]);
                fit();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block select-none"
        style={{ touchAction: "none", cursor: moldResizeMode ? "nwse-resize" : frameResizeMode ? "crosshair" : selectedSlot !== null ? "move" : "default" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={finish}
        onPointerCancel={finish}
        onContextMenu={(e) => e.preventDefault()}
        aria-label="Área de edição da arte"
        role="img"
      />
    </div>
  );
}
