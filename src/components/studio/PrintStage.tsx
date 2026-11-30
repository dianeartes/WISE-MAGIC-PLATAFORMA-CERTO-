import { useCallback, useEffect, useMemo, useRef } from "react";
import { create } from "zustand";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAssetsVersion } from "@/lib/studio/assets";
import { clamp, fmtCm } from "@/lib/studio/id";
import { itemBox, pieceSize, SCALE_CHECK_BOX, sheetCount, sheetSize } from "@/lib/studio/layout";
import { drawPrintItem, drawScaleCheck } from "@/lib/studio/render";
import { useEditor } from "@/lib/studio/store";
import type { PrintItem, Project } from "@/lib/studio/types";

export const usePrintView = create<{ sheet: number; setSheet: (n: number) => void }>((set) => ({
  sheet: 0,
  setSheet: (n) => set({ sheet: n }),
}));

const designKeyOf = (p: Project) =>
  JSON.stringify([p.template, p.papers, p.split, p.objects, p.variants, p.marks]);

export function PrintStage() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const cache = useRef(new Map<string, HTMLCanvasElement>());
  const cacheKey = useRef("");
  const view = useRef({ k: 1, ox: 0, oy: 0 });
  const drag = useRef<{ id: string; start: [number, number]; x: number; y: number } | null>(null);
  const raf = useRef(0);

  const project = useEditor((s) => s.project)!;
  const selected = useEditor((s) => s.selectedPrintItem);
  const sheetIdx = usePrintView((s) => s.sheet);
  const setSheet = usePrintView((s) => s.setSheet);
  const assetsV = useAssetsVersion();
  const designKey = useMemo(() => designKeyOf(project), [project]);
  const total = sheetCount(project.print);
  const tiled = project.print.items.filter((i) => i.sheetIndex < 0).length;

  useEffect(() => {
    if (sheetIdx >= total) setSheet(Math.max(0, total - 1));
  }, [sheetIdx, total, setSheet]);

  const pieceBitmap = (p: Project, it: PrintItem, k: number) => {
    const key = `${it.variantId}|${it.partIndex}|${it.scale}|${k.toFixed(3)}`;
    let c = cache.current.get(key);
    if (c) return c;
    const s = pieceSize(p, it.partIndex);
    c = document.createElement("canvas");
    const dpr = size.current.dpr;
    c.width = Math.max(1, Math.round(s.w * it.scale * k * dpr));
    c.height = Math.max(1, Math.round(s.h * it.scale * k * dpr));
    const ctx = c.getContext("2d")!;
    ctx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
    drawPrintItem(ctx, p, { ...it, x: 0, y: 0, rotation: 0 }, { cutLines: p.print.cutLines });
    cache.current.set(key, c);
    return c;
  };

  const draw = useCallback(() => {
    raf.current = 0;
    const c = canvasRef.current;
    const p = useEditor.getState().project;
    if (!c || !p) return;
    const key = designKeyOf(p) + p.print.cutLines;
    if (key !== cacheKey.current) {
      cache.current.clear();
      cacheKey.current = key;
    }
    const { w, h, dpr } = size.current;
    const sheet = sheetSize(p);
    const k = Math.max(0.05, Math.min((w - 48) / sheet.w, (h - 48) / sheet.h));
    const ox = (w - sheet.w * k) / 2;
    const oy = (h - sheet.h * k) / 2;
    view.current = { k, ox, oy };
    const si = usePrintView.getState().sheet;
    const sel = useEditor.getState().selectedPrintItem;

    const ctx = c.getContext("2d")!;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * ox, dpr * oy);

    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.6)";
    ctx.shadowBlur = 30 * dpr;
    ctx.shadowOffsetY = 10 * dpr;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, sheet.w, sheet.h);
    ctx.restore();

    const m = p.print.marginMm;
    ctx.save();
    ctx.strokeStyle = "rgba(124,58,237,0.45)";
    ctx.lineWidth = 1 / k;
    ctx.setLineDash([4 / k, 4 / k]);
    ctx.strokeRect(m, m, sheet.w - 2 * m, sheet.h - 2 * m);
    ctx.restore();

    ctx.save();
    if (p.print.mirror) {
      ctx.translate(sheet.w, 0);
      ctx.scale(-1, 1);
    }
    const items = p.print.items.filter((i) => i.sheetIndex === si);
    for (const it of items) {
      const bmp = pieceBitmap(p, it, k);
      const s = pieceSize(p, it.partIndex);
      const bw = s.w * it.scale;
      const bh = s.h * it.scale;
      ctx.save();
      ctx.translate(it.x, it.y);
      if (it.rotation === 90) {
        ctx.translate(bh, 0);
        ctx.rotate(Math.PI / 2);
      }
      ctx.drawImage(bmp, 0, 0, bw, bh);
      ctx.restore();
    }
    const sc = p.print.scaleCheckPos;
    if (p.print.scaleCheck && sc && sc.sheetIndex === si) drawScaleCheck(ctx, sc.x, sc.y);
    ctx.restore();

    // overlays (not mirrored)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const toS = (x: number, y: number) => [ox + x * k, oy + y * k] as const;
    for (const it of items) {
      const box = itemBox(p, it);
      const x = p.print.mirror ? sheet.w - it.x - box.w : it.x;
      const [sx, sy] = toS(x, it.y);
      const out =
        it.x < m - 0.01 ||
        it.y < m - 0.01 ||
        it.x + box.w > sheet.w - m + 0.01 ||
        it.y + box.h > sheet.h - m + 0.01;
      if (it.id === sel || out) {
        ctx.save();
        ctx.strokeStyle = out ? "#ef4444" : "#f0479b";
        ctx.lineWidth = 2;
        ctx.strokeRect(sx, sy, box.w * k, box.h * k);
        const label = `${fmtCm(box.w)} × ${fmtCm(box.h)}${it.scale !== 1 ? ` · ${Math.round(it.scale * 100)}%` : ""}`;
        ctx.font = `600 11px "JetBrains Mono"`;
        const tw = ctx.measureText(label).width + 10;
        ctx.fillStyle = out ? "#ef4444" : "#f0479b";
        ctx.fillRect(sx, sy - 18, tw, 18);
        ctx.fillStyle = "#fff";
        ctx.textBaseline = "middle";
        ctx.fillText(label, sx + 5, sy - 9);
        ctx.restore();
      }
    }
    if (!items.length) {
      const tiledCount = p.print.items.filter((i) => i.sheetIndex < 0).length;
      ctx.fillStyle = "#7c6aa8";
      ctx.font = `600 13px "Plus Jakarta Sans"`;
      ctx.textAlign = "center";
      const cy = oy + (sheet.h * k) / 2;
      ctx.fillText(tiledCount ? "As peças não cabem nesta folha" : "Folha vazia", w / 2, cy - 10);
      ctx.font = `400 12px "Plus Jakarta Sans"`;
      ctx.fillText(
        tiledCount
          ? "Elas saem divididas em páginas no PDF — toque em Visualizar"
          : "Adicione cópias no painel ao lado",
        w / 2,
        cy + 10,
      );
      ctx.textAlign = "left";
    }
    ctx.fillStyle = "#a99cc8";
    ctx.font = `600 11px "JetBrains Mono"`;
    ctx.textAlign = "center";
    ctx.fillText(`${fmtCm(sheet.w)} × ${fmtCm(sheet.h)}`, w / 2, oy - 8);
  }, []);

  const schedule = useCallback(() => {
    if (!raf.current) raf.current = requestAnimationFrame(draw);
  }, [draw]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const c = canvasRef.current;
    if (!wrap || !c) return;
    const ro = new ResizeObserver(() => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size.current = { w: r.width, h: r.height, dpr };
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      c.style.width = `${r.width}px`;
      c.style.height = `${r.height}px`;
      cache.current.clear();
      schedule();
    });
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [schedule]);

  useEffect(schedule, [project, selected, sheetIdx, assetsV, designKey, schedule]);

  const toMm = (e: React.PointerEvent): [number, number] => {
    const r = canvasRef.current!.getBoundingClientRect();
    const { k, ox, oy } = view.current;
    const p = useEditor.getState().project!;
    const sheet = sheetSize(p);
    let x = (e.clientX - r.left - ox) / k;
    const y = (e.clientY - r.top - oy) / k;
    if (p.print.mirror) x = sheet.w - x;
    return [x, y];
  };

  const onDown = (e: React.PointerEvent) => {
    const st = useEditor.getState();
    const p = st.project!;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const [x, y] = toMm(e);
    const si = usePrintView.getState().sheet;
    const items = p.print.items.filter((i) => i.sheetIndex === si);
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]!;
      const b = itemBox(p, it);
      if (x >= it.x && x <= it.x + b.w && y >= it.y && y <= it.y + b.h) {
        st.selectPrintItem(it.id);
        st.beginGesture();
        drag.current = { id: it.id, start: [x, y], x: it.x, y: it.y };
        return;
      }
    }
    const sc = p.print.scaleCheckPos;
    if (
      p.print.scaleCheck &&
      sc &&
      sc.sheetIndex === si &&
      x >= sc.x &&
      x <= sc.x + SCALE_CHECK_BOX.w &&
      y >= sc.y &&
      y <= sc.y + SCALE_CHECK_BOX.h
    ) {
      st.beginGesture();
      drag.current = { id: "__scale", start: [x, y], x: sc.x, y: sc.y };
      return;
    }
    st.selectPrintItem(null);
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const st = useEditor.getState();
    const p = st.project!;
    const [x, y] = toMm(e);
    const sheet = sheetSize(p);
    st.live((draft) => {
      if (d.id === "__scale") {
        const pos = draft.print.scaleCheckPos!;
        pos.x = clamp(d.x + x - d.start[0], 0, sheet.w - SCALE_CHECK_BOX.w);
        pos.y = clamp(d.y + y - d.start[1], 0, sheet.h - SCALE_CHECK_BOX.h);
        return;
      }
      const it = draft.print.items.find((i) => i.id === d.id);
      if (!it) return;
      const b = itemBox(draft, it);
      it.x = clamp(d.x + x - d.start[0], 0, Math.max(0, sheet.w - b.w));
      it.y = clamp(d.y + y - d.start[1], 0, Math.max(0, sheet.h - b.h));
    });
  };

  const onUp = () => {
    if (drag.current) useEditor.getState().endGesture("Mover peça na folha");
    drag.current = null;
  };

  return (
    <div className="relative flex h-full w-full flex-col bg-stage-glow">
      <div className="flex items-center justify-center gap-2 border-b border-border/60 bg-panel/70 px-3 py-1.5 text-xs">
        <span className="eyebrow">Montagem de impressão</span>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={sheetIdx === 0}
            onClick={() => setSheet(sheetIdx - 1)}
            aria-label="Folha anterior"
          >
            <ChevronLeft />
          </Button>
          <span className="font-mono text-foreground">
            Folha {sheetIdx + 1} de {total}
          </span>
          <Button
            variant="ghost"
            size="icon-sm"
            disabled={sheetIdx >= total - 1}
            onClick={() => setSheet(sheetIdx + 1)}
            aria-label="Próxima folha"
          >
            <ChevronRight />
          </Button>
        </div>
        {tiled > 0 && (
          <span className="rounded bg-warning/15 px-2 py-0.5 text-warning">
            {tiled} peça(s) grande(s) dividida(s) em páginas
          </span>
        )}
      </div>
      <div ref={wrapRef} className="relative min-h-0 flex-1" style={{ touchAction: "none" }}>
        <canvas
          ref={canvasRef}
          className="absolute inset-0"
          style={{ touchAction: "none" }}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          aria-label="Folha de impressão"
          role="img"
        />
      </div>
    </div>
  );
}
