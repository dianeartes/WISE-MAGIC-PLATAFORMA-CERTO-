import type { PrintSettings, Project, SheetKind } from "./types";
import { artboardSize } from "./templates";

export const SHEETS: Record<SheetKind, { label: string; w: number; h: number } | null> = {
  A4: { label: "A4", w: 210, h: 297 },
  A3: { label: "A3", w: 297, h: 420 },
  plotter60: { label: "Plotter 61 × 100 cm", w: 610, h: 1000 },
  plotter100: { label: "Plotter 100 × 140 cm", w: 1000, h: 1400 },
  plotter150: { label: "Bobina 150 × 100 cm", w: 1500, h: 1000 },
  original: null,
  custom: null,
};

export const SCALE_CHECK_MM = 50;
export const SCALE_CHECK_BOX = { w: 50, h: 58 };

/**
 * Folha de cada parte do molde: A4 se a peça cabe na A4 (com 5 mm de margem
 * em cada lado, girando se preciso), senão A3. Cada parte guarda a sua —
 * o corpo da capa de vacina vai na A3 e as outras partes na A4, e a
 * impressão de cada parte usa a folha dela.
 */
export function sheetForPartSize(wMm: number, hMm: number): SheetKind {
  const fits = (sw: number, sh: number) => wMm <= sw - 10 && hMm <= sh - 10;
  const a4 = SHEETS.A4!;
  if (fits(a4.w, a4.h) || fits(a4.h, a4.w)) return "A4";
  return "A3";
}

/** Size (mm) of a printable piece: whole artboard or a single part, plus bleed when enabled. */
export function pieceSize(
  project: Pick<Project, "template" | "marks">,
  partIndex: number,
): { w: number; h: number } {
  const bleed = project.marks.bleed ? project.marks.bleedMm : 0;
  if (partIndex >= 0 && project.template.parts[partIndex]) {
    const p = project.template.parts[partIndex];
    return { w: p.w + 2 * bleed, h: p.h + 2 * bleed };
  }
  const ab = artboardSize(project.template);
  return { w: ab.w + 2 * bleed, h: ab.h + 2 * bleed };
}

export function itemBox(
  project: Pick<Project, "template" | "marks">,
  item: { partIndex: number; rotation: number; scale: number },
): { w: number; h: number } {
  const s = pieceSize(project, item.partIndex);
  const w = s.w * item.scale;
  const h = s.h * item.scale;
  const rad = ((item.rotation || 0) * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    w: w * cos + h * sin,
    h: w * sin + h * cos,
  };
}

/** Centraliza o conjunto REAL de uma folha, sem ampliar, reduzir ou mudar
 * a distância entre as peças. Funciona com uma peça, duas ou várias, mesmo
 * que um projeto antigo tenha sido salvo encostado na margem da A4. */
export function centeredSheetOffset(project: Project, sheetIndex: number): { x: number; y: number } {
  const sheet = sheetSize(project);
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const include = (x: number, y: number, w: number, h: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y) || w <= 0 || h <= 0) return;
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + w);
    bottom = Math.max(bottom, y + h);
  };
  for (const it of project.print.items) {
    if (it.sheetIndex !== sheetIndex) continue;
    const size = itemBox(project, it);
    include(it.x, it.y, size.w, size.h);
  }
  const check = project.print.scaleCheckPos;
  if (project.print.scaleCheck && check?.sheetIndex === sheetIndex)
    include(check.x, check.y, SCALE_CHECK_BOX.w, SCALE_CHECK_BOX.h);
  if (!Number.isFinite(left)) return { x: 0, y: 0 };
  return {
    x: (sheet.w - (right - left)) / 2 - left,
    y: (sheet.h - (bottom - top)) / 2 - top,
  };
}

/** Final sheet dimensions (mm) with orientation applied. */
export function sheetSize(project: Pick<Project, "template" | "marks" | "print">): {
  w: number;
  h: number;
} {
  const pr = project.print;
  if (pr.sheet === "original") {
    let w = 0;
    let h = 0;
    const parts = pr.items.length ? pr.items : [{ partIndex: -1, rotation: 0 as const, scale: 1 }];
    for (const it of parts) {
      const b = itemBox(project, it);
      w = Math.max(w, b.w);
      h = Math.max(h, b.h);
    }
    return { w: w + pr.marginMm * 2, h: h + pr.marginMm * 2 };
  }
  const base = pr.sheet === "custom" ? { w: pr.customW, h: pr.customH } : SHEETS[pr.sheet]!;
  const portrait = base.w <= base.h;
  const wantPortrait = pr.orientation === "portrait";
  return portrait === wantPortrait ? { w: base.w, h: base.h } : { w: base.h, h: base.w };
}

export interface Placement {
  id: string;
  x: number;
  y: number;
  rotation: 0 | 90;
  sheetIndex: number;
}

/**
 * Shelf packing. Pieces are NEVER scaled: anything that does not fit the
 * printable area (in either orientation) is reported as oversize.
 */
export function autoArrange(
  pieces: { id: string; w: number; h: number }[],
  sheet: { w: number; h: number },
  margin: number,
  spacing: number,
  allowRotate: boolean,
): { placements: Placement[]; oversize: string[] } {
  const a = shelfPack(pieces, sheet, margin, spacing, allowRotate, false);
  if (!allowRotate) return a;
  const b = shelfPack(pieces, sheet, margin, spacing, allowRotate, true);
  const sheets = (r: typeof a) => r.placements.reduce((m, p) => Math.max(m, p.sheetIndex), 0);
  return sheets(b) < sheets(a) ? b : a;
}

function shelfPack(
  pieces: { id: string; w: number; h: number }[],
  sheet: { w: number; h: number },
  margin: number,
  spacing: number,
  allowRotate: boolean,
  preferRotated: boolean,
): { placements: Placement[]; oversize: string[] } {
  const pw = sheet.w - margin * 2;
  const ph = sheet.h - margin * 2;
  const placements: Placement[] = [];
  const oversize: string[] = [];
  let sheetIndex = 0;
  let cx = 0;
  let cy = 0;
  let shelf = 0;
  const eps = 1e-6;

  for (const piece of pieces) {
    const opts: { w: number; h: number; rotation: 0 | 90 }[] = [
      { w: piece.w, h: piece.h, rotation: 0 },
    ];
    if (allowRotate && Math.abs(piece.w - piece.h) > eps)
      opts[preferRotated ? "unshift" : "push"]({ w: piece.h, h: piece.w, rotation: 90 });
    const fitsSheet = opts.filter((o) => o.w <= pw + eps && o.h <= ph + eps);
    if (fitsSheet.length === 0) {
      oversize.push(piece.id);
      continue;
    }
    const tryRow = () =>
      fitsSheet.find((o) => cx + o.w <= pw + eps && cy + o.h <= ph + eps) ?? null;
    let o = tryRow();
    if (!o) {
      // new row
      cx = 0;
      cy += shelf + (shelf > 0 ? spacing : 0);
      shelf = 0;
      o = tryRow();
    }
    if (!o) {
      sheetIndex++;
      cx = 0;
      cy = 0;
      shelf = 0;
      o = fitsSheet[0]!;
    }
    placements.push({
      id: piece.id,
      x: margin + cx,
      y: margin + cy,
      rotation: o.rotation,
      sheetIndex,
    });
    cx += o.w + spacing;
    shelf = Math.max(shelf, o.h);
  }
  return { placements, oversize };
}

export interface TilePage {
  col: number;
  row: number;
  /** Area of the piece covered by this page (mm, piece coordinates). */
  sx: number;
  sy: number;
  w: number;
  h: number;
}

/** Splits an oversize piece into pages with overlap for assembly. */
export function tilePages(
  pieceW: number,
  pieceH: number,
  pageW: number,
  pageH: number,
  margin: number,
  overlap: number,
): { cols: number; rows: number; pages: TilePage[] } {
  const pw = pageW - margin * 2;
  const ph = pageH - margin * 2;
  const stepX = Math.max(1, pw - overlap);
  const stepY = Math.max(1, ph - overlap);
  const cols = pieceW <= pw ? 1 : Math.ceil((pieceW - overlap) / stepX);
  const rows = pieceH <= ph ? 1 : Math.ceil((pieceH - overlap) / stepY);
  const pages: TilePage[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sx = c * stepX;
      const sy = r * stepY;
      pages.push({
        col: c,
        row: r,
        sx,
        sy,
        w: Math.min(pw, pieceW - sx),
        h: Math.min(ph, pieceH - sy),
      });
    }
  }
  return { cols, rows, pages };
}

export function sheetCount(print: PrintSettings): number {
  let n = 1;
  for (const it of print.items) n = Math.max(n, it.sheetIndex + 1);
  if (print.scaleCheck && print.scaleCheckPos) n = Math.max(n, print.scaleCheckPos.sheetIndex + 1);
  return n;
}

export function fitsOnSheet(
  project: Pick<Project, "template" | "marks" | "print">,
  partIndex: number,
): boolean {
  const sheet = sheetSize(project);
  const m = project.print.marginMm;
  const s = pieceSize(project, partIndex);
  const pw = sheet.w - 2 * m;
  const ph = sheet.h - 2 * m;
  return (s.w <= pw && s.h <= ph) || (project.print.allowRotate && s.h <= pw && s.w <= ph);
}
