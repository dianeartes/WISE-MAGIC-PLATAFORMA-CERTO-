// Single Canvas2D renderer shared by the editor, thumbnails and print/export.
// The caller sets ctx's transform so that 1 unit = 1 mm on the artboard.

import { getImage } from "./assets";
import { BLANK_TEMPLATE_ID, paperOrderOf } from "./project";
import { computeRegions, moldBBox, DEG, type Region } from "./geometry";
import { artboardSize, caixaDuasFolhasAbasBrancas, caixaPresenteFlapZones } from "./templates";
import { centeredSheetOffset, itemBox, pieceSize, sheetSize, SCALE_CHECK_MM, type TilePage } from "./layout";
import type {
  ImageObject,
  ObjectEffects,
  PaperSlot,
  PrintItem,
  Project,
  SceneObject,
  SlotId,
  TemplatePart,
  TextObject,
  Variant,
} from "./types";

export const PALETTE = {
  cut: "#e11d74",
  seam: "#7c3aed",
  outline: "rgba(255,255,255,0.55)",
  base: "#ffffff",
  ghostAlpha: 0.32,
  registration: "#111111",
};

/* ------------------------------------------------------------------ */
/* Scratch canvases                                                    */
/* ------------------------------------------------------------------ */

const scratch: HTMLCanvasElement[] = [];
function getScratch(i: number, w: number, h: number): HTMLCanvasElement {
  let c = scratch[i];
  if (!c) {
    c = document.createElement("canvas");
    scratch[i] = c;
  }
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
}

/* ------------------------------------------------------------------ */
/* Template paths                                                      */
/* ------------------------------------------------------------------ */

const basePathCache = new Map<string, Path2D>();
const translatedPathCache = new Map<string, Path2D>();

/**
 * Caminho já interpretado, SEM a posição na folha: o `d` (que nos moldes
 * enviados por PDF pode ter milhares de segmentos) é interpretado uma só
 * vez por geometria (desenho + tamanho). Mover o molde muda só x/y e não
 * reinterpreta o desenho — antes, cada movimento do mouse errava o cache
 * (a chave incluía x|y) e o caminho gigante era reinterpretado a cada
 * quadro, e o arrastar travava.
 */
function basePartPath(part: TemplatePart): Path2D | null {
  if (!part.d) return null;
  const key = `${part.d}|${part.vb.join(",")}|${part.w}|${part.h}`;
  let b = basePathCache.get(key);
  if (!b) {
    const m = new DOMMatrix()
      .scaleSelf(part.w / part.vb[2], part.h / part.vb[3])
      .translateSelf(-part.vb[0], -part.vb[1]);
    b = new Path2D();
    b.addPath(new Path2D(part.d), m);
    if (basePathCache.size > 300) basePathCache.clear();
    basePathCache.set(key, b);
  }
  return b;
}

export function partPath(part: TemplatePart): Path2D | null {
  const base = basePartPath(part);
  if (!base) return null;
  if (part.x === 0 && part.y === 0) return base;
  // O caminho DESLOCADO também é guardado: sem isso, cada clique e cada
  // quadro do redesenho copiavam o caminho gigante do molde do zero
  // (new Path2D + addPath) e o clique na arte demorava para responder.
  // A chave inclui a posição, então mover o molde gera outra entrada.
  const key = `${part.d}|${part.vb.join(",")}|${part.w}|${part.h}|${part.x}|${part.y}`;
  let p = translatedPathCache.get(key);
  if (!p) {
    p = new Path2D();
    p.addPath(base, new DOMMatrix().translateSelf(part.x, part.y));
    if (translatedPathCache.size > 300) translatedPathCache.clear();
    translatedPathCache.set(key, p);
  }
  return p;
}

/** Internal marks stay separate from the silhouette to preserve PowerClip geometry. */
function partGuidePath(part: TemplatePart): Path2D | null {
  return part.guideD ? partPath({ ...part, d: part.guideD }) : null;
}

function partsFor(project: Project, partIndex?: number): TemplatePart[] {
  if (partIndex !== undefined && partIndex >= 0) {
    const p = project.template.parts[partIndex];
    return p ? [p] : [];
  }
  return project.template.parts;
}

function fillShapes(ctx: CanvasRenderingContext2D, parts: TemplatePart[], bleed: number) {
  for (const part of parts) {
    if (part.maskAssetId) {
      const img = getImage(part.maskAssetId);
      if (!img) continue;
      ctx.drawImage(img, part.x, part.y, part.w, part.h);
      if (bleed > 0) {
        for (let a = 0; a < 360; a += 45) {
          const dx = Math.cos(a * DEG) * bleed;
          const dy = Math.sin(a * DEG) * bleed;
          ctx.drawImage(img, part.x + dx, part.y + dy, part.w, part.h);
        }
      }
      continue;
    }
    const path = partPath(part);
    if (!path) continue;
    ctx.fill(path);
    if (bleed > 0) {
      ctx.lineJoin = "round";
      ctx.lineWidth = bleed * 2;
      ctx.stroke(path);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Papers                                                              */
/* ------------------------------------------------------------------ */

export function coverScale(img: { width: number; height: number }, region: Region) {
  return Math.max(region.coverW / img.width, region.coverH / img.height);
}

/** Box of the paper image (cover) or a single tile (repeat), in mm. */
export function paperBox(
  slot: PaperSlot,
  region: Region,
  img: { width: number; height: number },
): { cx: number; cy: number; w: number; h: number; rotation: number } {
  const rotation = slot.rotation + region.extraRotation;
  const cx = region.cx + slot.offsetX;
  const cy = region.cy + slot.offsetY;
  if (slot.fit === "repeat") {
    const k = slot.tileMm / img.width;
    return { cx, cy, w: img.width * k, h: img.height * k, rotation };
  }
  const s = coverScale(img, region) * slot.scale;
  return { cx, cy, w: img.width * s, h: img.height * s, rotation };
}

/** Effective print resolution (DPI) of a paper slot. */
export function paperDpi(slot: PaperSlot, region: Region, img: { width: number; height: number }) {
  const box = paperBox(slot, region, img);
  return img.width / (box.w / 25.4);
}

function drawPaper(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  slot: PaperSlot,
  region: Region,
  repeatSides = false,
) {
  const box = paperBox(slot, region, img);
  const fx = slot.flipX ? -1 : 1;
  const fy = slot.flipY ? -1 : 1;
  if (slot.fit === "repeat") {
    const pat = ctx.createPattern(img, "repeat");
    if (!pat) return;
    const k = slot.tileMm / img.width;
    const m = new DOMMatrix()
      .translateSelf(box.cx, box.cy)
      .rotateSelf(box.rotation)
      .scaleSelf(k * fx, k * fy)
      .translateSelf(-img.width / 2, -img.height / 2);
    pat.setTransform(m);
    ctx.fillStyle = pat;
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity;
    for (const [x, y] of region.poly) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
    ctx.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
    return;
  }
  ctx.translate(box.cx, box.cy);
  ctx.rotate(box.rotation * DEG);
  ctx.scale(fx, fy);
  if (repeatSides && box.w > 0) {
    // Repetições justapostas na horizontal, com largura física idêntica à
    // primeira estampa. As bordas encostam sem sobreposição nem deformação.
    const angle = box.rotation * DEG;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const localX = region.poly.map(([x, y]) =>
      ((x - box.cx) * c + (y - box.cy) * s) * fx,
    );
    const start = Math.ceil((Math.min(...localX) - box.w / 2) / box.w);
    const end = Math.floor((Math.max(...localX) + box.w / 2) / box.w);
    // A seleção normal exige só 2-6 cópias; o limite evita travar a tela
    // em reduções extremas, sem impor um tamanho fixo aos desenhos.
    for (let i = start; i <= Math.min(end, start + 180); i++) {
      ctx.drawImage(img, -box.w / 2 + i * box.w, -box.h / 2, box.w, box.h);
    }
  } else {
    ctx.drawImage(img, -box.w / 2, -box.h / 2, box.w, box.h);
  }
}

function clipPoly(ctx: CanvasRenderingContext2D, poly: [number, number][]) {
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.clip();
}

/* ------------------------------------------------------------------ */
/* Text                                                                */
/* ------------------------------------------------------------------ */

const F = 10; // text supersampling factor (font px per mm)
let measureCtx: CanvasRenderingContext2D | null = null;
const measureCache = new Map<string, { w: number; h: number }>();

export function fontString(
  t: Pick<TextObject, "italic" | "bold" | "fontSizeMm" | "fontFamily">,
  factor = F,
) {
  return `${t.italic ? "italic " : ""}${t.bold ? "700 " : "400 "}${t.fontSizeMm * factor}px "${t.fontFamily}", sans-serif`;
}

const supportsLetterSpacing = () =>
  typeof CanvasRenderingContext2D !== "undefined" &&
  "letterSpacing" in CanvasRenderingContext2D.prototype;

export function clearMeasureCache() {
  measureCache.clear();
}

/** Curvatura em milímetros, independente da resolução da tela ou exportação. */
export function textCurveBend(t: TextObject): number {
  return t.curve && t.curve !== "none"
    ? Math.max(0, Math.min(80, t.curveAmountMm ?? 12))
    : 0;
}

/** Posição e inclinação tangente de uma letra sobre o arco. */
export function curveTextAt(x: number, width: number, bend: number, direction: "up" | "down") {
  const u = width > 0 ? Math.max(-1, Math.min(1, (2 * x) / width)) : 0;
  const sign = direction === "up" ? -1 : 1;
  return {
    y: sign * bend * (1 - u * u),
    angle: Math.atan2(-4 * sign * bend * u, Math.max(width, 1)),
  };
}

function glyphLineWidth(ctx: CanvasRenderingContext2D, line: string, spacing: number): number {
  const chars = Array.from(line || " ");
  return (
    chars.reduce((total, char) => total + ctx.measureText(char).width, 0) +
    Math.max(0, chars.length - 1) * spacing
  );
}

export function measureText(t: TextObject): { w: number; h: number } {
  const outline = t.strokeEnabled === false ? 0 : t.strokeWidthMm;
  const bend = textCurveBend(t);
  const curved = bend > 0;
  const key = `${t.text}|${fontString(t)}|${t.letterSpacingMm}|${t.lineHeight}|${outline}|${t.curve}|${bend}`;
  const hit = measureCache.get(key);
  if (hit) return hit;
  if (!measureCtx) {
    if (typeof document === "undefined") return { w: 10, h: 10 };
    measureCtx = document.createElement("canvas").getContext("2d");
  }
  const ctx = measureCtx!;
  ctx.font = fontString(t);
  if (supportsLetterSpacing())
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      curved ? "0px" : `${t.letterSpacingMm * F}px`;
  const lines = t.text.split("\n");
  let maxW = 0;
  for (const line of lines) {
    maxW = Math.max(
      maxW,
      curved
        ? glyphLineWidth(ctx, line, t.letterSpacingMm * F)
        : ctx.measureText(line || " ").width,
    );
  }
  const res = {
    w: Math.max(2, maxW / F + outline * 2 + 1 + (curved ? t.fontSizeMm * 1.2 : 0)),
    h: Math.max(
      2,
      lines.length * t.fontSizeMm * t.lineHeight +
        outline * 2 +
        (curved ? 2 * bend + t.fontSizeMm * 0.5 : 0),
    ),
  };
  measureCache.set(key, res);
  return res;
}

export const DEFAULT_EFFECTS: ObjectEffects = {
  stretchX: 1,
  stretchY: 1,
  brightness: 1,
  contrast: 1,
  blurMm: 0,
  motionMm: 0,
  motionAngle: 0,
  hue: 0,
  tone: "normal",
  shadowBlurMm: 0,
  shadowX: 0,
  shadowY: 0,
  shadowAlpha: 0,
  shadowColor: "#000000",
  blend: "source-over",
};

export const effectsOf = (o: SceneObject): ObjectEffects => ({ ...DEFAULT_EFFECTS, ...o.effects });

export function objectSize(o: SceneObject): { w: number; h: number } {
  const fx = effectsOf(o);
  const base = o.type === "image" ? { w: o.w, h: o.h } : measureText(o);
  return { w: base.w * fx.stretchX, h: base.h * fx.stretchY };
}

function hexToRgba(hex: string, a: number) {
  const m = hex.replace("#", "");
  const n = parseInt(
    m.length === 3
      ? m
          .split("")
          .map((c) => c + c)
          .join("")
      : m,
    16,
  );
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function drawText(ctx: CanvasRenderingContext2D, t: TextObject) {
  const { w } = measureText(t);
  const m = ctx.getTransform();
  const devPerMm = Math.hypot(m.a, m.b);
  const outline = t.strokeEnabled === false ? 0 : t.strokeWidthMm;
  const bendMm = textCurveBend(t);
  const curved = bendMm > 0 && t.curve !== "none";
  ctx.scale(1 / F, 1 / F);
  ctx.font = fontString(t);
  if (supportsLetterSpacing())
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      curved ? "0px" : `${t.letterSpacingMm * F}px`;
  ctx.textBaseline = "middle";
  ctx.textAlign = t.align;
  const lines = t.text.split("\n");
  const lh = t.fontSizeMm * t.lineHeight * F;
  const total = lh * lines.length;
  const innerW = (w - outline * 2 - 1 - (curved ? t.fontSizeMm * 1.2 : 0)) * F;
  const x = t.align === "left" ? -innerW / 2 : t.align === "right" ? innerW / 2 : 0;
  const setShadow = (on: boolean) => {
    if (!t.shadow) return;
    if (on) {
      ctx.shadowColor = t.shadowColor;
      ctx.shadowBlur = t.shadowBlurMm * devPerMm;
      ctx.shadowOffsetX = t.shadowOffsetMm * devPerMm;
      ctx.shadowOffsetY = t.shadowOffsetMm * devPerMm;
    } else {
      ctx.shadowColor = "transparent";
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    }
  };

  const paintArc = (line: string, y: number, stroke: boolean) => {
    const chars = Array.from(line);
    if (!chars.length) return;
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const spacing = t.letterSpacingMm * F;
    const lineW = Math.max(
      1,
      widths.reduce((sum, v) => sum + v, 0) + Math.max(0, chars.length - 1) * spacing,
    );
    const left =
      t.align === "left"
        ? -innerW / 2
        : t.align === "right"
          ? innerW / 2 - lineW
          : -lineW / 2;
    let offset = 0;
    ctx.textAlign = "center";
    chars.forEach((char, i) => {
      const center = offset + widths[i]! / 2;
      const pos = curveTextAt(
        center - lineW / 2,
        lineW,
        chars.length > 1 ? bendMm * F : 0,
        t.curve === "down" ? "down" : "up",
      );
      ctx.save();
      ctx.translate(left + center, y + pos.y);
      ctx.rotate(pos.angle);
      if (stroke) ctx.strokeText(char, 0, 0);
      else ctx.fillText(char, 0, 0);
      ctx.restore();
      offset += widths[i]! + spacing;
    });
  };

  lines.forEach((line, i) => {
    const y = -total / 2 + lh * (i + 0.5);
    if (outline > 0) {
      setShadow(true);
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      ctx.lineWidth = outline * 2 * F;
      ctx.strokeStyle = t.strokeColor;
      if (curved) paintArc(line, y, true);
      else ctx.strokeText(line, x, y);
    }
    setShadow(outline <= 0);
    ctx.fillStyle = t.color;
    if (curved) paintArc(line, y, false);
    else ctx.fillText(line, x, y);
  });
  setShadow(false);
}

/** Alpha do PNG colorido, sem pintar a área transparente nem criar um retângulo. */
const alphaColorCache = new WeakMap<HTMLImageElement, Map<string, HTMLCanvasElement>>();

function alphaColorImage(img: HTMLImageElement, color: string): HTMLCanvasElement | null {
  let colors = alphaColorCache.get(img);
  if (!colors) {
    colors = new Map();
    alphaColorCache.set(img, colors);
  }
  const hit = colors.get(color);
  if (hit) return hit;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return null;
  // Limite de memória do cache, sem perda perceptível na borda fina.
  const factor = Math.min(1, 2048 / Math.max(iw, ih));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(iw * factor));
  canvas.height = Math.max(1, Math.round(ih * factor));
  const c = canvas.getContext("2d");
  if (!c) return null;
  c.drawImage(img, 0, 0, canvas.width, canvas.height);
  c.globalCompositeOperation = "source-in";
  c.fillStyle = color;
  c.fillRect(0, 0, canvas.width, canvas.height);
  if (colors.size >= 4) colors.delete(colors.keys().next().value!);
  colors.set(color, canvas);
  return canvas;
}

function drawImageElement(ctx: CanvasRenderingContext2D, img: HTMLImageElement, o: ImageObject) {
  const left = -o.w / 2;
  const top = -o.h / 2;
  const width = o.outlineEnabled ? Math.max(0, Math.min(5, o.outlineWidthMm ?? 0.6)) : 0;
  if (width > 0) {
    const alpha = alphaColorImage(img, o.outlineColor ?? "#ffffff");
    if (alpha) {
      // Duas coroas de deslocamentos formam uma linha contínua ao redor do alfa visível.
      const rings = width > 0.8 ? [0.5, 1] : [1];
      for (const ring of rings) {
        for (let i = 0; i < 24; i++) {
          const angle = (i * Math.PI * 2) / 24;
          const dx = Math.cos(angle) * width * ring;
          const dy = Math.sin(angle) * width * ring;
          ctx.drawImage(alpha, left + dx, top + dy, o.w, o.h);
        }
      }
    }
  }
  const recolored = o.tintEnabled
    ? alphaColorImage(img, o.tintColor ?? "#ffffff")
    : null;
  ctx.drawImage(recolored ?? img, left, top, o.w, o.h);
}

export function drawObject(ctx: CanvasRenderingContext2D, o: SceneObject) {
  const fx = effectsOf(o);
  const m = ctx.getTransform();
  const devPerMm = Math.hypot(m.a, m.b);
  ctx.save();
  ctx.globalAlpha *= o.opacity;
  ctx.globalCompositeOperation = fx.blend;
  const filters: string[] = [];
  if (fx.tone === "white") filters.push("brightness(0)", "invert(1)");
  else {
    if (fx.brightness !== 1) filters.push(`brightness(${fx.brightness})`);
    if (fx.contrast !== 1) filters.push(`contrast(${fx.contrast})`);
    if (fx.hue) filters.push(`hue-rotate(${fx.hue}deg)`);
    if (fx.tone === "bw") filters.push("grayscale(1)");
  }
  if (fx.blurMm > 0) filters.push(`blur(${(fx.blurMm * devPerMm).toFixed(2)}px)`);
  if (filters.length && "filter" in ctx) ctx.filter = filters.join(" ");
  if (fx.shadowAlpha > 0) {
    ctx.shadowColor = hexToRgba(fx.shadowColor, fx.shadowAlpha);
    ctx.shadowBlur = fx.shadowBlurMm * devPerMm;
    ctx.shadowOffsetX = fx.shadowX * devPerMm;
    ctx.shadowOffsetY = fx.shadowY * devPerMm;
  }
  const paint = (dx: number, dy: number) => {
    ctx.save();
    ctx.translate(o.x + dx, o.y + dy);
    ctx.rotate(o.rotation * DEG);
    ctx.scale((o.flipX ? -1 : 1) * fx.stretchX, (o.flipY ? -1 : 1) * fx.stretchY);
    if (o.type === "image") {
      const img = getImage(o.assetId);
      if (img) drawImageElement(ctx, img, o);
    } else {
      drawText(ctx, o);
    }
    ctx.restore();
  };
  if (fx.motionMm > 0) {
    const N = 12;
    const ux = Math.cos(fx.motionAngle * DEG);
    const uy = Math.sin(fx.motionAngle * DEG);
    const base = ctx.globalAlpha;
    for (let i = 0; i < N; i++) {
      const t = (i / (N - 1) - 0.5) * fx.motionMm;
      ctx.globalAlpha = base * (i === Math.floor(N / 2) ? 0.6 : 2.2 / N);
      paint(ux * t, uy * t);
    }
  } else paint(0, 0);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Design                                                              */
/* ------------------------------------------------------------------ */

export interface DesignRenderOptions {
  variant: Variant;
  partIndex?: number;
  showCut: boolean;
  showSeam: boolean;
  /** Line width in mm for cut/seam lines. */
  lineMm?: number;
  /** Paint the mold white below the papers (editor / thumbnails). */
  whiteBase?: boolean;
  /** Editor: show the hidden part of this paper slot faintly (PowerClip). */
  ghostSlot?: SlotId | null;
  /** Editor: draw a subtle outline even when the cut line is off. */
  outline?: string | null;
}

export function variantObjects(project: Project, variant: Variant): SceneObject[] {
  const hidden = new Set(variant.hiddenObjects);
  return project.objects.filter((o) => o.visible && !hidden.has(o.id));
}

/** On independent mold pieces, a PNG/text belongs inside ONE real vector
 * contour, not the bounding rectangle and not the union of all pieces.
 * This keeps label elements inside the Frasqueira's rounded lid (PowerClip)
 * without leaking into the body when they cross its curved lower edge. */
function drawClippedObjectOnItsSide(
  ctx: CanvasRenderingContext2D,
  project: Project,
  object: SceneObject,
  bleed: number,
) {
  if ((project.split.mode !== "parts" && project.split.mode !== "caixa-duas-folhas") || project.template.parts.length < 2) {
    drawObject(ctx, object);
    return;
  }
  const parts = project.template.parts;
  // An explicit target chosen by the artisan takes precedence. Otherwise,
  // use the actual closed contours (topmost first), not approximate centers.
  let index = Number.isInteger(object.clipPartIndex) &&
    object.clipPartIndex! >= 0 && object.clipPartIndex! < parts.length
    ? object.clipPartIndex!
    : -1;
  if (index < 0) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const path = partPath(parts[i]!);
      if (path && ctx.isPointInPath(path, object.x, object.y)) {
        index = i;
        break;
      }
    }
  }
  if (index < 0) {
    index = parts.reduce((best, candidate, i) => {
      const dist = (p: TemplatePart) =>
        Math.hypot(object.x - (p.x + p.w / 2), object.y - (p.y + p.h / 2));
      return dist(candidate) < dist(parts[best]!) ? i : best;
    }, 0);
  }
  const part = parts[index]!;
  ctx.save();
  const path = partPath(part);
  if (path) ctx.clip(path);
  else {
    ctx.beginPath();
    ctx.rect(part.x - bleed, part.y - bleed, part.w + 2 * bleed, part.h + 2 * bleed);
    ctx.clip();
  }
  drawObject(ctx, object);
  ctx.restore();
}

export function renderDesign(
  ctx: CanvasRenderingContext2D,
  project: Project,
  opts: DesignRenderOptions,
) {
  const T = ctx.getTransform();
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const parts = partsFor(project, opts.partIndex);
  const bleed = project.marks.bleed ? project.marks.bleedMm : 0;
  const regions = computeRegions(project);
  // Os papéis são desenhados de trás para frente na ordem das camadas
  // (paperOrder): o Papel 1 é a base e os papéis 2 e 3 ficam por cima, salvo
  // quando a artesã muda a ordem com PARA FRENTE / PARA TRÁS.
  const order = paperOrderOf(project);
  regions.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));
  const objects = variantObjects(project, opts.variant);
  const ab = artboardSize(project.template);
  // Caixa do molde (onde ele está na folha); o espelho gira em torno
  // do centro dela, não da prancheta.
  const mbb0 = moldBBox(project.template);
  const mbb = mbb0.w > 0 && mbb0.h > 0 ? mbb0 : { x: 0, y: 0, w: ab.w, h: ab.h };
  // The optional mirrored duplication always applies to digital paper only,
  // never to separate PNG/text objects. On independent pieces it acts only
  // inside the selected physical contour, leaving all other pieces intact.
  // Duplicação para baixo (mirrorDown) ou para cima (mirrorUp): só uma por
  // vez — os botões desligam a outra ao ligar.
  const mirrorDownPartSlot = project.mirrorDownSlot ?? 0;
  const mirrorDownPart = project.mirrorDown && project.split.mode === "parts"
    ? project.template.parts[mirrorDownPartSlot]
    : null;
  const mirrorDownBackground = !!project.mirrorDown && project.split.mode !== "parts";
  const mirrorUpPartSlot = project.mirrorUpSlot ?? 0;
  const mirrorUpPart = project.mirrorUp && project.split.mode === "parts"
    ? project.template.parts[mirrorUpPartSlot]
    : null;
  const mirrorUpBackground = !!project.mirrorUp && project.split.mode !== "parts";
  const mirrorPart = mirrorDownPart ?? mirrorUpPart;
  const mirrorPartSlot = mirrorDownPart ? mirrorDownPartSlot : mirrorUpPartSlot;
  const mirrorBackground = mirrorDownBackground || mirrorUpBackground;
  const mirrorUp = !!mirrorUpPart || mirrorUpBackground;

  // Ghost of the paper being edited (outside the mold, faint)
  if (opts.ghostSlot !== undefined && opts.ghostSlot !== null) {
    const slot = project.papers[opts.ghostSlot];
    const img = getImage(opts.variant.papers[opts.ghostSlot]);
    const region = regions.find((r) => r.slot === opts.ghostSlot);
    if (img && region && slot.visible) {
      ctx.save();
      ctx.globalAlpha = PALETTE.ghostAlpha;
      if (slot.fit === "repeat") {
        const big: Region = {
          ...region,
          poly: [
            [-ab.w, -ab.h],
            [ab.w * 2, -ab.h],
            [ab.w * 2, ab.h * 2],
            [-ab.w, ab.h * 2],
          ],
        };
        drawPaper(ctx, img, slot, big);
      } else drawPaper(ctx, img, slot, region);
      ctx.restore();
    }
  }

  const layer = getScratch(0, W, H);
  const l = layer.getContext("2d")!;
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.clearRect(0, 0, W, H);
  l.setTransform(T);
  l.imageSmoothingQuality = "high";

  if (opts.whiteBase) {
    l.fillStyle = PALETTE.base;
    l.fillRect(-bleed - 1, -bleed - 1, ab.w + bleed * 2 + 2, ab.h + bleed * 2 + 2);
  }

  const drawClippedPapers = (onlySlot?: SlotId, skipPartClip = false) => {
    for (const region of regions) {
      if (onlySlot !== undefined && region.slot !== onlySlot) continue;
      const slot = project.papers[region.slot];
      if (!slot.visible) continue;
      const img = getImage(opts.variant.papers[region.slot]);
      const color = opts.variant.paperColors?.[region.slot];
      if (!img && !color) continue;
      l.save();
      clipPoly(l, region.poly);
      // Molde com áreas independentes (ex.: corpo e tampa da Frasqueira):
      // a estampa do corpo não pode vazar para a tampa ainda sem arte.
      if (project.split.mode === "parts" && !skipPartClip) {
        const part = project.template.parts[region.slot];
        if (part?.d) l.clip(partPath(part)!);
      }
      // Cor lisa do Papel Digital: sozinha, preenche a região do molde;
      // com estampa, fica por baixo dela (a arte transparente ou menor
      // mostra a cor ao redor). Como este é o renderizador compartilhado,
      // a mesma cor aparece no editor, na miniatura e no PDF/impressão.
      if (color) {
        let x0 = Infinity,
          y0 = Infinity,
          x1 = -Infinity,
          y1 = -Infinity;
        for (const [x, y] of region.poly) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
        l.fillStyle = color;
        l.fillRect(x0 - 1, y0 - 1, x1 - x0 + 2, y1 - y0 + 2);
      }
      if (img) drawPaper(l, img, slot, region, !!project.repeatSides?.[region.slot]);
      l.restore();
    }
  };
  const drawClippedObjects = () => {
    for (const o of objects) if (o.clip) drawClippedObjectOnItsSide(l, project, o, bleed);
  };

  if (mirrorPart) {
    // Frasqueira, Porta-Canetas, Porta-Celular etc. can repeat whichever
    // digital paper is being edited. Draw each piece in its original order.
    // Mirroring uses the chosen part's center, NOT the whole artboard center.
    for (const region of regions) {
      if (region.slot !== mirrorPartSlot) {
        drawClippedPapers(region.slot);
        continue;
      }
      const midY = mirrorPart.y + mirrorPart.h / 2;
      // Para baixo: metade de cima normal, metade de baixo ESPELHADA
      // (reflexo na vertical, não girada 180° — girar deixava a estampa
      // de cabeça para baixo, e a artesã achou que não tinha espelhado).
      // Para cima: o contrário — metade de baixo normal, metade de cima
      // espelhada em torno do centro da parte.
      const topNormal = !mirrorUp;
      l.save();
      l.beginPath();
      l.rect(mirrorPart.x - bleed - 1, mirrorPart.y - bleed - 1,
        mirrorPart.w + bleed * 2 + 2, mirrorPart.h / 2 + bleed + 1);
      l.clip();
      if (topNormal) {
        drawClippedPapers(region.slot);
      } else {
        if (mirrorPart.d) l.clip(partPath(mirrorPart)!);
        l.translate(0, mirrorPart.y * 2 + mirrorPart.h);
        l.scale(1, -1);
        // Destination contour was clipped before mirroring; don't clip again
        // to the original upper-half silhouette (asymmetric flaps would vanish).
        drawClippedPapers(region.slot, true);
      }
      l.restore();

      l.save();
      l.beginPath();
      l.rect(mirrorPart.x - bleed - 1, midY,
        mirrorPart.w + bleed * 2 + 2, mirrorPart.h / 2 + bleed + 1);
      l.clip();
      if (topNormal) {
        if (mirrorPart.d) l.clip(partPath(mirrorPart)!);
        l.translate(0, mirrorPart.y * 2 + mirrorPart.h);
        l.scale(1, -1);
        // Destination contour was clipped before mirroring; don't clip again
        // to the original upper-half silhouette (asymmetric flaps would vanish).
        drawClippedPapers(region.slot, true);
      } else {
        drawClippedPapers(region.slot);
      }
      l.restore();
    }
  } else if (mirrorBackground) {
    // Apenas o papel escolhido é duplicado, ESPELHADO na vertical.
    // Para baixo (mirrorDownSlot), metade de cima normal e metade de
    // baixo espelhada; para cima (mirrorUpSlot), o contrário. Os outros
    // papéis (ex.: moldura, faixa central, estampa 2) mantêm sua posição
    // própria e independente.
    // A ordem das camadas vale aqui também: o papel espelhado é desenhado na
    // posição dele na ordem (por padrão embaixo, como base). Antes ele era
    // sempre desenhado por último, por cima dos papéis 2 e 3 — por isso as
    // estampas de cima "não vinham para frente".
    const mirrorSlot = (mirrorUp ? mirrorUpPartSlot : mirrorDownPartSlot) as SlotId;
    const halfH = mbb.h / 2;
    const topNormal = !mirrorUp;
    for (const region of regions) {
      if (region.slot !== mirrorSlot) {
        drawClippedPapers(region.slot);
        continue;
      }
      // Duplica apenas o papel selecionado, espelhado na vertical em
      // torno do centro do molde: para baixo, a metade de cima fica
      // normal e a de baixo espelha; para cima, a metade de baixo fica
      // normal e a de cima espelha.
      l.save();
      l.beginPath();
      l.rect(mbb.x - bleed - 1, mbb.y - bleed - 1, mbb.w + bleed * 2 + 2, halfH + bleed + 1);
      l.clip();
      if (topNormal) drawClippedPapers(mirrorSlot);
      else {
        l.translate(0, mbb.y * 2 + mbb.h);
        l.scale(1, -1);
        drawClippedPapers(mirrorSlot);
      }
      l.restore();

      l.save();
      l.beginPath();
      l.rect(mbb.x - bleed - 1, mbb.y + halfH, mbb.w + bleed * 2 + 2, halfH + bleed + 1);
      l.clip();
      if (topNormal) {
        l.translate(0, mbb.y * 2 + mbb.h);
        l.scale(1, -1);
        drawClippedPapers(mirrorSlot);
      } else drawClippedPapers(mirrorSlot);
      l.restore();
    }
  } else {
    drawClippedPapers();
  }
  // O modelo em duas folhas tem abas brancas de encaixe, sem impressão.
  // Elas são desenhadas sobre o Papel 1, mas abaixo dos elementos PNG.
  for (const aba of caixaDuasFolhasAbasBrancas(project.template)) {
    l.save();
    l.fillStyle = "#ffffff";
    l.beginPath();
    aba.points.forEach(([x, y], i) => {
      if (i === 0) l.moveTo(x, y);
      else l.lineTo(x, y);
    });
    l.closePath();
    l.fill();
    l.restore();
  }
  // Nas caixas de presente, papel e abas são acabamentos independentes.
  // A estampa fica nos painéis, e o preenchimento liso cobre apenas as abas
  // de fechamento e de colagem (como o vermelho na caixa de referência).
  // Os PNGs decorativos entram DEPOIS e podem enfeitar essas abas também.
  const flapZones = caixaPresenteFlapZones(project.template);
  if (flapZones && project.flapColorEnabled !== false) {
    const z = flapZones;
    l.save();
    l.fillStyle = project.flapColor || "#be1830";
    l.fillRect(z.x - bleed - 1, z.y - bleed - 1,
      z.w + bleed * 2 + 2, z.top + bleed + 1);
    l.fillRect(z.x - bleed - 1, z.y + z.h - z.bottom,
      z.w + bleed * 2 + 2, z.bottom + bleed + 1);
    l.fillRect(z.x - bleed - 1, z.y + z.top,
      z.glue + bleed + 1, z.h - z.top - z.bottom);
    l.restore();
  }
  // Exactly one rendering pass for each independently placed PNG/text.
  drawClippedObjects();

  // Real PowerClip: keep only what is inside the mold (+ bleed).
  // IMPORTANT: overlapping/independent parts must form a UNION, not an
  // intersection. Multiple destination-in fills on the same layer cause the
  // first part to be cut away by the next one (Frasqueira body + lid => blank).
  // First paint all shapes together on a transparent mask, then apply
  // destination-in exactly once to the art layer.
  if (project.template.id === BLANK_TEMPLATE_ID) {
    l.save();
    l.globalCompositeOperation = "destination-in";
    l.fillStyle = "#000";
    l.fillRect(0, 0, ab.w, ab.h);
    l.restore();
  } else {
    const mask = getScratch(2, W, H);
    const mc = mask.getContext("2d")!;
    mc.setTransform(1, 0, 0, 1, 0, 0);
    mc.clearRect(0, 0, W, H);
    mc.setTransform(T);
    mc.fillStyle = "#000";
    mc.strokeStyle = "#000";
    fillShapes(mc, parts, bleed);

    l.save();
    l.setTransform(1, 0, 0, 1, 0, 0);
    l.globalCompositeOperation = "destination-in";
    l.drawImage(mask, 0, 0);
    l.restore();
  }

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0);
  ctx.restore();

  // Unclipped objects also stay where the user placed them: once, not twice.
  for (const o of objects) if (!o.clip) drawObject(ctx, o);

  const lineMm = opts.lineMm ?? 0.25;
  const pathParts = parts.filter((p) => p.d);
  const guideParts = parts.filter((p) => p.guideD);

  if (opts.outline && !opts.showCut) {
    ctx.save();
    ctx.strokeStyle = opts.outline;
    ctx.lineWidth = lineMm;
    for (const p of pathParts) ctx.stroke(partPath(p)!);
    if (project.template.category === "Papelaria Criativa") ctx.setLineDash([2, 1.5]);
    for (const p of guideParts) ctx.stroke(partGuidePath(p)!);
    ctx.restore();
  }

  if (opts.showSeam && project.marks.seamMarginMm > 0) {
    const s = getScratch(1, W, H);
    const sc = s.getContext("2d")!;
    sc.setTransform(1, 0, 0, 1, 0, 0);
    sc.clearRect(0, 0, W, H);
    sc.setTransform(T);
    const m = project.marks.seamMarginMm;
    for (const p of pathParts) {
      const path = partPath(p)!;
      sc.save();
      sc.clip(path);
      sc.lineJoin = "round";
      sc.strokeStyle = PALETTE.seam;
      sc.setLineDash([lineMm * 10, lineMm * 7]);
      sc.lineWidth = 2 * m + lineMm;
      sc.stroke(path);
      sc.globalCompositeOperation = "destination-out";
      sc.setLineDash([]);
      sc.lineWidth = Math.max(0.01, 2 * m - lineMm);
      sc.stroke(path);
      sc.restore();
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(s, 0, 0);
    ctx.restore();
  }

  if (opts.showCut && project.template.id !== BLANK_TEMPLATE_ID) {
    ctx.save();
    ctx.strokeStyle = PALETTE.cut;
    ctx.lineWidth = lineMm;
    ctx.lineJoin = "round";
    for (const p of pathParts) ctx.stroke(partPath(p)!);
    for (const p of parts.filter((pp) => !pp.d)) ctx.strokeRect(p.x, p.y, p.w, p.h);
    // Keep original interior lines visible on the printed gabarito.
    ctx.strokeStyle = "#555555";
    if (project.template.category === "Papelaria Criativa") ctx.setLineDash([2, 1.5]);
    for (const p of guideParts) ctx.stroke(partGuidePath(p)!);
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* Print sheets                                                        */
/* ------------------------------------------------------------------ */

export interface SheetRenderOptions {
  cutLines: boolean;
  mirror: boolean;
  /** Editor preview: draw item frames + labels. */
  frames?: boolean;
  selectedItem?: string | null;
}

function placePiece(ctx: CanvasRenderingContext2D, project: Project, partIndex: number) {
  const bleed = project.marks.bleed ? project.marks.bleedMm : 0;
  if (partIndex >= 0 && project.template.parts[partIndex]) {
    const p = project.template.parts[partIndex];
    ctx.translate(-(p.x - bleed), -(p.y - bleed));
  } else {
    ctx.translate(bleed, bleed);
  }
}

export function drawPrintItem(
  ctx: CanvasRenderingContext2D,
  project: Project,
  item: PrintItem,
  opts: { cutLines: boolean },
) {
  const variant = (project.variants.find((v) => v.id === item.variantId) ?? project.variants[0])!;
  const box = itemBox(project, item);
  const piece = pieceSize(project, item.partIndex);
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.beginPath();
  ctx.rect(0, 0, box.w, box.h);
  ctx.clip();
  if (item.rotation) {
    ctx.translate(box.w / 2, box.h / 2);
    ctx.rotate(item.rotation * DEG);
    ctx.translate(-piece.w / 2, -piece.h / 2);
  }
  ctx.scale(item.scale, item.scale);
  placePiece(ctx, project, item.partIndex);
  renderDesign(ctx, project, {
    variant,
    partIndex: item.partIndex,
    showCut: opts.cutLines,
    showSeam: project.marks.seamLine,
    lineMm: 0.25 / item.scale,
  });
  ctx.restore();
}

export function drawScaleCheck(ctx: CanvasRenderingContext2D, x: number, y: number) {
  ctx.save();
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 0.3;
  ctx.strokeRect(x, y, SCALE_CHECK_MM, SCALE_CHECK_MM);
  ctx.beginPath();
  for (let i = 10; i < SCALE_CHECK_MM; i += 10) {
    ctx.moveTo(x + i, y);
    ctx.lineTo(x + i, y + 3);
    ctx.moveTo(x, y + i);
    ctx.lineTo(x + 3, y + i);
  }
  ctx.stroke();
  ctx.fillStyle = "#111";
  ctx.font = `600 4px "Plus Jakarta Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("5 × 5 cm", x + SCALE_CHECK_MM / 2, y + SCALE_CHECK_MM / 2);
  ctx.font = `400 2.6px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText("confira com a régua", x + SCALE_CHECK_MM / 2, y + SCALE_CHECK_MM / 2 + 5);
  ctx.restore();
}

/** Draws a full print sheet. ctx transform: 1 unit = 1 mm on the sheet. */
export function renderSheet(
  ctx: CanvasRenderingContext2D,
  project: Project,
  sheetIndex: number,
  opts: SheetRenderOptions,
) {
  const sheet = sheetSize(project);
  ctx.save();
  if (opts.mirror) {
    ctx.translate(sheet.w, 0);
    ctx.scale(-1, 1);
  }
  // Também centraliza projetos salvos antes desta correção. O PNG e o PDF
  // compartilham este desenho, portanto ambos recebem a mesma posição.
  const offset = centeredSheetOffset(project, sheetIndex);
  ctx.translate(offset.x, offset.y);
  const items = project.print.items.filter((i) => i.sheetIndex === sheetIndex);
  for (const it of items) drawPrintItem(ctx, project, it, { cutLines: opts.cutLines });
  const sc = project.print.scaleCheckPos;
  if (project.print.scaleCheck && sc && sc.sheetIndex === sheetIndex)
    drawScaleCheck(ctx, sc.x, sc.y);
  ctx.restore();
}

/** Draws one page of a tiled (oversize) piece, with alignment marks. */
export function renderTilePage(
  ctx: CanvasRenderingContext2D,
  project: Project,
  item: PrintItem,
  page: TilePage,
  margin: number,
  overlap: number,
  totals: { cols: number; rows: number },
  opts: { cutLines: boolean; mirror: boolean; pageW: number },
) {
  ctx.save();
  if (opts.mirror) {
    ctx.translate(opts.pageW, 0);
    ctx.scale(-1, 1);
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(margin, margin, page.w, page.h);
  ctx.clip();
  ctx.translate(margin - page.sx, margin - page.sy);
  drawPrintItem(ctx, project, { ...item, x: 0, y: 0 }, { cutLines: opts.cutLines });
  ctx.restore();

  // alignment marks at the page corners + overlap zone
  ctx.strokeStyle = PALETTE.registration;
  ctx.lineWidth = 0.2;
  const cross = (x: number, y: number) => {
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x + 4, y);
    ctx.moveTo(x, y - 4);
    ctx.lineTo(x, y + 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2, 0, Math.PI * 2);
    ctx.stroke();
  };
  const x0 = margin;
  const y0 = margin;
  const x1 = margin + page.w;
  const y1 = margin + page.h;
  cross(x0, y0);
  cross(x1, y0);
  cross(x0, y1);
  cross(x1, y1);
  ctx.setLineDash([1.5, 1.5]);
  if (page.col < totals.cols - 1) {
    ctx.strokeRect(x1 - overlap, y0, overlap, page.h);
  }
  if (page.row < totals.rows - 1) {
    ctx.strokeRect(x0, y1 - overlap, page.w, overlap);
  }
  ctx.setLineDash([]);
  ctx.fillStyle = PALETTE.registration;
  ctx.font = `600 3px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = "bottom";
  ctx.fillText(
    `Página linha ${page.row + 1} · coluna ${page.col + 1} de ${totals.rows}×${totals.cols} — sobreponha ${overlap} mm`,
    margin,
    margin - 1.2,
  );
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Thumbnails                                                          */
/* ------------------------------------------------------------------ */

export function renderDesignToCanvas(
  project: Project,
  variant: Variant,
  maxPx: number,
  opts: Partial<DesignRenderOptions> = {},
): HTMLCanvasElement {
  const ab = artboardSize(project.template);
  const k = maxPx / Math.max(ab.w, ab.h);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(ab.w * k));
  c.height = Math.max(1, Math.round(ab.h * k));
  const ctx = c.getContext("2d")!;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  renderDesign(ctx, project, {
    variant,
    showCut: false,
    showSeam: false,
    whiteBase: true,
    outline: "rgba(225,29,116,0.6)",
    lineMm: 1.2 / k,
    ...opts,
  });
  return c;
}
