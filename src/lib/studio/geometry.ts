import type { Project, Pt, Rect, SlotId, Split, Template } from "./types";
import { artboardSize, caixaDuasFolhasPainel } from "./templates";

export interface Region {
  slot: SlotId;
  /** Polygon used to clip the paper (includes bleed expansion). */
  poly: Pt[];
  /** Anchor point of the paper (center of the region, without bleed). */
  cx: number;
  cy: number;
  /** Size used to compute the "cover" scale (region + bleed allowance). */
  coverW: number;
  coverH: number;
  extraRotation: number;
  label: string;
}

export const DEG = Math.PI / 180;

export function rectPoly(r: Rect): Pt[] {
  return [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x + r.w, r.y + r.h],
    [r.x, r.y + r.h],
  ];
}

export function bboxOf(poly: Pt[]): Rect {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const [x, y] of poly) {
    x0 = Math.min(x0, x);
    y0 = Math.min(y0, y);
    x1 = Math.max(x1, x);
    y1 = Math.max(y1, y);
  }
  if (!isFinite(x0)) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Sutherland–Hodgman: keep the part of `poly` where n·p >= c (sign=1) or <= c (sign=-1). */
export function clipHalfPlane(poly: Pt[], nx: number, ny: number, c: number, sign: 1 | -1): Pt[] {
  const inside = (p: Pt) => sign * (nx * p[0] + ny * p[1] - c) >= -1e-9;
  const out: Pt[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const ia = inside(a);
    const ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const da = nx * a[0] + ny * a[1] - c;
      const db = nx * b[0] + ny * b[1] - c;
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

export function regionCount(split: Split, template: Template): number {
  switch (split.mode) {
    case "layers":
      return 3;
    case "single":
      return 1;
    case "half-h":
    case "half-v":
    case "band":
    case "center-square":
    case "center-rect":
    case "front-back":
    case "caixa-tampa":
    case "caixa-duas-folhas":
      return 2;
    case "three":
      return 3;
    case "custom":
      return split.regions;
    case "parts":
      return Math.min(3, template.parts.length);
  }
}

/** Divider configuration for strip-based modes. */
export function stripConfig(split: Split): { angle: number; cuts: number[] } | null {
  switch (split.mode) {
    case "single":
      return { angle: 0, cuts: [] };
    case "half-h":
    case "front-back":
      return { angle: 0, cuts: [split.d1] };
    case "half-v":
      return { angle: 90, cuts: [split.d1] };
    case "three":
      return { angle: 0, cuts: [split.d1, split.d2] };
    case "custom":
      return { angle: split.angle, cuts: split.regions === 3 ? [split.d1, split.d2] : [split.d1] };
    case "band":
      return { angle: 0, cuts: [split.d1, split.d2] };
    default:
      return null;
  }
}

export function normalFor(angleDeg: number): [number, number] {
  return [Math.sin(angleDeg * DEG), Math.cos(angleDeg * DEG)];
}

function projRange(r: Rect, nx: number, ny: number): [number, number] {
  const vals = rectPoly(r).map(([x, y]) => nx * x + ny * y);
  return [Math.min(...vals), Math.max(...vals)];
}

export const SLOT_LABELS = ["Papel 1", "Papel 2", "Papel 3"] as const;

/**
 * Caixa que envolve o molde de verdade (união das partes), na posição em que
 * ele está na folha. As regiões dos papéis, as divisórias e a setinha de
 * girar são ancoradas NESTA caixa — nunca na prancheta na origem (0,0).
 * Antes as regiões usavam a prancheta (0,0,ab.w,ab.h): quando o molde se
 * mexia (centralizar ao abrir, arrastar, girar), a região só acompanhava
 * metade do deslocamento e os papéis 2 e 3 ficavam fora do molde.
 * Com o molde em (0,0) a caixa é igual à prancheta: nada muda.
 */
export function moldBBox(template: Template): Rect {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of template.parts) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x + p.w);
    y1 = Math.max(y1, p.y + p.h);
  }
  if (!isFinite(x0) || !isFinite(y0) || x1 <= x0 || y1 <= y0) return { x: 0, y: 0, w: 0, h: 0 };
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

export function computeRegions(project: Pick<Project, "template" | "split" | "marks">): Region[] {
  const { template, split, marks } = project;
  const ab = artboardSize(template);
  // As regiões seguem o molde onde ele estiver na folha (a prancheta na
  // origem só vale quando o molde ainda está em (0,0), caso em que as duas
  // caixas são iguais).
  const mbb = moldBBox(template);
  const base: Rect = mbb.w > 0 && mbb.h > 0
    ? { x: mbb.x, y: mbb.y, w: mbb.w, h: mbb.h }
    : { x: 0, y: 0, w: ab.w, h: ab.h };
  const bleed = marks.bleed ? marks.bleedMm : 0;
  const allowance = marks.bleedMm * 2;
  const expanded: Rect = { x: base.x - bleed, y: base.y - bleed, w: base.w + 2 * bleed, h: base.h + 2 * bleed };

  if (split.mode === "caixa-tampa") {
    const painel = caixaDuasFolhasPainel(template);
    const tampa = template.parts[0];
    if (painel && tampa) return [
      {
        slot: 0,
        poly: rectPoly({ x: tampa.x - bleed, y: tampa.y - bleed, w: tampa.w + 2 * bleed, h: tampa.h + 2 * bleed }),
        cx: tampa.x + tampa.w / 2,
        cy: tampa.y + tampa.h / 2,
        coverW: tampa.w + allowance,
        coverH: tampa.h + allowance,
        extraRotation: 0,
        label: "Papel 1 · Áreas amarelas da tampa",
      },
      {
        slot: 1,
        poly: rectPoly(painel),
        cx: painel.x + painel.w / 2,
        cy: painel.y + painel.h / 2,
        coverW: painel.w,
        coverH: painel.h,
        extraRotation: 0,
        label: "Papel 2 · Centro rosa da tampa",
      },
    ];
  }

  if (split.mode === "caixa-duas-folhas") {
    const painel = caixaDuasFolhasPainel(template);
    if (painel && template.parts.length === 2) {
      // Papel 1 aparece nas duas folhas e em todas as abas estampáveis.
      // O mesmo ajuste de escala/posição é repetido em cada folha; os dois
      // painéis não são ligados por uma imagem única esticada.
      const fundos = template.parts.map((p) => ({
        slot: 0 as SlotId,
        poly: rectPoly({ x: p.x - bleed, y: p.y - bleed, w: p.w + 2 * bleed, h: p.h + 2 * bleed }),
        cx: p.x + p.w / 2,
        cy: p.y + p.h / 2,
        coverW: p.w + allowance,
        coverH: p.h + allowance,
        extraRotation: 0,
        label: "Papel 1 · Fundo das duas folhas",
      }));
      return [...fundos, {
        slot: 1 as SlotId,
        poly: rectPoly(painel),
        cx: painel.x + painel.w / 2,
        cy: painel.y + painel.h / 2,
        coverW: painel.w,
        coverH: painel.h,
        extraRotation: 0,
        label: "Papel 2 · Retângulo da frente",
      }];
    }
  }

  if (split.mode === "layers") {
    // Free layers: every paper covers the whole mold and is placed freely
    // (move / scale / rotate). Slot 0 is the base, 1 and 2 are drawn on top.
    // O centro é o centro DO MOLDE (base), não da prancheta: com o molde
    // centralizado na folha, o papel abre em cima dele.
    const labels = ["Papel 1 · Base", "Papel 2 · Por cima", "Papel 3 · Por cima"];
    return ([0, 1, 2] as SlotId[]).map((slot) => ({
      slot,
      poly: rectPoly(expanded),
      cx: base.x + base.w / 2,
      cy: base.y + base.h / 2,
      coverW: base.w + allowance,
      coverH: base.h + allowance,
      extraRotation: 0,
      label: labels[slot]!,
    }));
  }

  if (split.mode === "center-rect" || split.mode === "center-square") {
    // Two paper layers: a whole-mold background and a wide horizontal center panel.
    // Legacy center-square projects use the new rectangular shape automatically.
    // Cropping to the actual mold contour is handled by renderDesign; no paper stretch.
    const widthFraction = Math.max(
      split.mode === "center-square" ? 0.85 : 0.4,
      Math.min(1, split.d1 || 0.92),
    );
    const heightFraction = split.mode === "center-square"
      ? 0.38
      : Math.max(0.18, Math.min(0.75, split.d2 || 0.38));
    const width = base.w * widthFraction;
    const height = base.h * heightFraction;
    const rectangle: Rect = {
      x: base.x + (base.w - width) / 2,
      y: base.y + (base.h - height) / 2,
      w: width,
      h: height,
    };
    return [
      {
        slot: 0,
        poly: rectPoly(expanded),
        cx: base.x + base.w / 2,
        cy: base.y + base.h / 2,
        coverW: base.w + allowance,
        coverH: base.h + allowance,
        extraRotation: 0,
        label: "Papel 1 · Fundo inteiro",
      },
      {
        slot: 1,
        poly: rectPoly(rectangle),
        cx: base.x + base.w / 2,
        cy: base.y + base.h / 2,
        coverW: width,
        coverH: height,
        extraRotation: 0,
        label: "Papel 2 · Retângulo central",
      },
    ];
  }

  if (split.mode === "parts") {
    return template.parts.map((p, i) => ({
      slot: Math.min(i, 2) as SlotId,
      poly: rectPoly({ x: p.x - bleed, y: p.y - bleed, w: p.w + 2 * bleed, h: p.h + 2 * bleed }),
      cx: p.x + p.w / 2,
      cy: p.y + p.h / 2,
      coverW: p.w + allowance,
      coverH: p.h + allowance,
      extraRotation: 0,
      label: `${SLOT_LABELS[Math.min(i, 2)]} · ${p.name}`,
    }));
  }

  const cfg = stripConfig(split)!;
  const [nx, ny] = normalFor(cfg.angle);
  const [t0, t1] = projRange(base, nx, ny);
  const cutVals = [...cfg.cuts].sort((a, b) => a - b).map((d) => t0 + d * (t1 - t0));

  const strip = (lo: number | null, hi: number | null, rect: Rect) => {
    let poly = rectPoly(rect);
    if (lo !== null) poly = clipHalfPlane(poly, nx, ny, lo, 1);
    if (hi !== null) poly = clipHalfPlane(poly, nx, ny, hi, -1);
    return poly;
  };

  const make = (
    slot: SlotId,
    lo: number | null,
    hi: number | null,
    extraRotation = 0,
    label?: string,
  ): Region => {
    const inner = strip(lo, hi, base);
    const bb = bboxOf(inner);
    return {
      slot,
      poly: strip(lo, hi, expanded),
      cx: bb.x + bb.w / 2,
      cy: bb.y + bb.h / 2,
      coverW: bb.w + allowance,
      coverH: bb.h + allowance,
      extraRotation,
      label: label ?? SLOT_LABELS[slot],
    };
  };

  if (split.mode === "band") {
    const full = make(0, null, null, 0, "Papel 1 · Fundo");
    const band = make(1, cutVals[0] ?? null, cutVals[1] ?? null, 0, "Papel 2 · Faixa central");
    return [full, band];
  }

  const regions: Region[] = [];
  const bounds: (number | null)[] = [null, ...cutVals, null];
  for (let i = 0; i < bounds.length - 1; i++) {
    const isBack = split.mode === "front-back" && i === 1;
    const label =
      split.mode === "front-back" ? (i === 0 ? "Papel 1 · Frente" : "Papel 2 · Verso") : undefined;
    regions.push(
      make(
        Math.min(i, 2) as SlotId,
        bounds[i] ?? null,
        bounds[i + 1] ?? null,
        isBack ? 180 : 0,
        label,
      ),
    );
  }
  return regions;
}

/**
 * Resize only the central clipping frame. If the paper is present, compensate
 * its cover multiplier so the actual artwork stays the same physical size.
 * Changing frame width or height never stretches or squashes the digital kit.
 */
export function resizeCenterFrame(
  project: Project,
  widthFraction: number,
  heightFraction: number,
  image?: { width: number; height: number } | null,
): void {
  const oldRegion = computeRegions(project).find((r) => r.slot === 1);
  const paper = project.papers[1];
  const canCompensate = image && image.width > 0 && image.height > 0 && paper.fit === "cover";
  const oldCover = canCompensate && oldRegion
    ? Math.max(oldRegion.coverW / image.width, oldRegion.coverH / image.height)
    : 0;

  project.split.mode = "center-rect";
  project.split.d1 = Math.max(0.4, Math.min(1, widthFraction));
  project.split.d2 = Math.max(0.18, Math.min(0.75, heightFraction));

  const newRegion = canCompensate ? computeRegions(project).find((r) => r.slot === 1) : null;
  if (canCompensate && newRegion && oldCover > 0) {
    const newCover = Math.max(newRegion.coverW / image.width, newRegion.coverH / image.height);
    if (newCover > 0) paper.scale *= oldCover / newCover;
  }
}

/** Endpoints of divider lines clipped to the mold (for drawing / dragging). */
export function dividerLines(
  project: Pick<Project, "template" | "split">,
): { index: 0 | 1; a: Pt; b: Pt; mid: Pt }[] {
  const cfg = stripConfig(project.split);
  if (!cfg || cfg.cuts.length === 0) return [];
  const ab = artboardSize(project.template);
  const mbb = moldBBox(project.template);
  const base: Rect = mbb.w > 0 && mbb.h > 0
    ? { x: mbb.x, y: mbb.y, w: mbb.w, h: mbb.h }
    : { x: 0, y: 0, w: ab.w, h: ab.h };
  const [nx, ny] = normalFor(cfg.angle);
  const [t0, t1] = projRange(base, nx, ny);
  const ux = ny;
  const uy = -nx;
  const cx = base.x + base.w / 2;
  const cy = base.y + base.h / 2;
  const L = Math.hypot(base.w, base.h);
  return cfg.cuts.map((d, i) => {
    const c = t0 + d * (t1 - t0);
    const off = c - (nx * cx + ny * cy);
    const px = cx + nx * off;
    const py = cy + ny * off;
    // clip the long segment to the rect via half planes
    let seg: [Pt, Pt] = [
      [px - ux * L, py - uy * L],
      [px + ux * L, py + uy * L],
    ];
    const clipSeg = (s: [Pt, Pt], ax: number, ay: number, cc: number): [Pt, Pt] => {
      const da = ax * s[0][0] + ay * s[0][1] - cc;
      const db = ax * s[1][0] + ay * s[1][1] - cc;
      if (da < 0 && db < 0) return s;
      if (da >= 0 && db >= 0) return [s[0], s[0]];
      const t = da / (da - db);
      const p: Pt = [s[0][0] + (s[1][0] - s[0][0]) * t, s[0][1] + (s[1][1] - s[0][1]) * t];
      return da >= 0 ? [p, s[1]] : [s[0], p];
    };
    seg = clipSeg(seg, -1, 0, -base.x);
    seg = clipSeg(seg, 1, 0, base.x + base.w);
    seg = clipSeg(seg, 0, -1, -base.y);
    seg = clipSeg(seg, 0, 1, base.y + base.h);
    const mid: Pt = [(seg[0][0] + seg[1][0]) / 2, (seg[0][1] + seg[1][1]) / 2];
    return { index: i as 0 | 1, a: seg[0], b: seg[1], mid };
  });
}

/** Converts a point on the mold into a divider fraction for the current split. */
export function fractionAt(
  project: Pick<Project, "template" | "split">,
  x: number,
  y: number,
): number {
  const cfg = stripConfig(project.split);
  if (!cfg) return 0.5;
  const ab = artboardSize(project.template);
  const mbb = moldBBox(project.template);
  const base: Rect = mbb.w > 0 && mbb.h > 0
    ? { x: mbb.x, y: mbb.y, w: mbb.w, h: mbb.h }
    : { x: 0, y: 0, w: ab.w, h: ab.h };
  const [nx, ny] = normalFor(cfg.angle);
  const [t0, t1] = projRange(base, nx, ny);
  return (nx * x + ny * y - t0) / (t1 - t0);
}

export function rotatePoint(x: number, y: number, cx: number, cy: number, deg: number): Pt {
  const r = deg * DEG;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * c - dy * s, cy + dx * s + dy * c];
}

export function boxCorners(cx: number, cy: number, w: number, h: number, deg: number): Pt[] {
  return [
    rotatePoint(cx - w / 2, cy - h / 2, cx, cy, deg),
    rotatePoint(cx + w / 2, cy - h / 2, cx, cy, deg),
    rotatePoint(cx + w / 2, cy + h / 2, cx, cy, deg),
    rotatePoint(cx - w / 2, cy + h / 2, cx, cy, deg),
  ];
}

export function pointInBox(
  px: number,
  py: number,
  cx: number,
  cy: number,
  w: number,
  h: number,
  deg: number,
): boolean {
  const [lx, ly] = rotatePoint(px, py, cx, cy, -deg);
  return Math.abs(lx - cx) <= w / 2 && Math.abs(ly - cy) <= h / 2;
}

export function pointInPoly(px: number, py: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
