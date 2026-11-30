import { uid } from "./id";
import { autoArrange, centeredSheetOffset, pieceSize, SCALE_CHECK_BOX, sheetSize } from "./layout";
import type { Project } from "./types";

/** Re-packs every print item on the sheets. Never changes item scale. Returns ids that need tiling. */
export function arrangePrint(d: Project): string[] {
  const sheet = sheetSize(d);
  const pr = d.print;
  const pieces = pr.items.map((it) => {
    const s = pieceSize(d, it.partIndex);
    return { id: it.id, w: s.w * it.scale, h: s.h * it.scale };
  });
  if (pr.scaleCheck) pieces.unshift({ id: "__scale", ...SCALE_CHECK_BOX });
  const allowRotate = pr.allowRotate && pr.sheet !== "original";
  const { placements, oversize } = autoArrange(
    pieces,
    sheet,
    pr.marginMm,
    pr.spacingMm,
    allowRotate,
  );
  for (const pl of placements) {
    if (pl.id === "__scale") {
      pr.scaleCheckPos = { sheetIndex: pl.sheetIndex, x: pl.x, y: pl.y };
      continue;
    }
    const it = pr.items.find((i) => i.id === pl.id);
    if (!it) continue;
    it.x = pl.x;
    it.y = pl.y;
    it.rotation = pl.rotation;
    it.sheetIndex = pl.sheetIndex;
  }
  for (const id of oversize) {
    const it = pr.items.find((i) => i.id === id);
    if (it) {
      it.sheetIndex = -1;
      it.rotation = 0;
      it.x = pr.marginMm;
      it.y = pr.marginMm;
    }
  }
  if (!pr.scaleCheck) pr.scaleCheckPos = null;
  // A organização calcula primeiro quantas peças cabem em cada folha.
  // Depois centraliza o conjunto (1, 2 ou várias) sem alterar a escala,
  // a rotação escolhida pelo encaixe ou o espaçamento entre elas.
  const pages = new Set(pr.items.filter((it) => it.sheetIndex >= 0).map((it) => it.sheetIndex));
  if (pr.scaleCheck && pr.scaleCheckPos) pages.add(pr.scaleCheckPos.sheetIndex);
  for (const sheetIndex of pages) {
    const delta = centeredSheetOffset(d, sheetIndex);
    for (const item of pr.items) {
      if (item.sheetIndex !== sheetIndex) continue;
      item.x += delta.x;
      item.y += delta.y;
    }
    if (pr.scaleCheck && pr.scaleCheckPos?.sheetIndex === sheetIndex) {
      pr.scaleCheckPos.x += delta.x;
      pr.scaleCheckPos.y += delta.y;
    }
  }
  return oversize;
}

/**
 * Two small copies can fit an A4 landscape sheet even when the default 5 mm
 * separation or 8 mm margin makes the shelf pack put them on separate pages.
 * Only an explicit "add / duplicate / organize" action calls this helper:
 * changing margins by hand must NEVER silently reset the user's choice.
 * The physical size and scale of every piece are left untouched.
 */
export function optimizeA4Copies(d: Project): boolean {
  const pr = d.print;
  if (pr.sheet !== "A4" || pr.items.length < 2 || pr.scaleCheck) return false;

  const pieces = pr.items.map((it) => {
    const s = pieceSize(d, it.partIndex);
    return { id: it.id, w: s.w * it.scale, h: s.h * it.scale };
  });
  const first = pieces[0]!;
  // Preserve the user's layout when the sheet contains different types/sizes.
  if (pieces.some((p) => Math.abs(p.w - first.w) > 0.01 || Math.abs(p.h - first.h) > 0.01))
    return false;

  const countPages = (r: ReturnType<typeof autoArrange>) =>
    r.oversize.length ? Infinity : Math.max(1, ...r.placements.map((p) => p.sheetIndex + 1));
  const baseline = autoArrange(
    pieces,
    sheetSize(d),
    pr.marginMm,
    pr.spacingMm,
    pr.allowRotate,
  );
  const currentPages = countPages(baseline);

  // A 2 mm border and gap are sufficient for a 14.5 × 20 cm mold twice on
  // landscape A4 (29.7 × 21 cm). Never use negative margins or resize an art.
  const candidates = [
    { orientation: pr.orientation, margin: pr.marginMm, spacing: Math.min(pr.spacingMm, 2) },
    { orientation: pr.orientation, margin: Math.min(pr.marginMm, 2), spacing: pr.spacingMm },
    { orientation: pr.orientation, margin: Math.min(pr.marginMm, 2), spacing: Math.min(pr.spacingMm, 2) },
    { orientation: "landscape" as const, margin: pr.marginMm, spacing: pr.spacingMm },
    { orientation: "landscape" as const, margin: pr.marginMm, spacing: Math.min(pr.spacingMm, 2) },
    { orientation: "landscape" as const, margin: Math.min(pr.marginMm, 2), spacing: pr.spacingMm },
    { orientation: "landscape" as const, margin: Math.min(pr.marginMm, 2), spacing: Math.min(pr.spacingMm, 2) },
  ];

  let best: (typeof candidates)[number] | null = null;
  let bestPages = currentPages;
  let bestRotations = Infinity;
  for (const candidate of candidates) {
    const page = sheetSize({ ...d, print: { ...pr, orientation: candidate.orientation } });
    const arranged = autoArrange(pieces, page, candidate.margin, candidate.spacing, pr.allowRotate);
    const pages = countPages(arranged);
    const allFit = arranged.placements.every((p) => p.sheetIndex === 0);
    const rotations = arranged.placements.filter((p) => p.rotation === 90).length;
    if (allFit && pages <= bestPages &&
        (pages < bestPages || (pages === bestPages && rotations < bestRotations))) {
      bestPages = pages;
      bestRotations = rotations;
      best = candidate;
    }
  }
  if (!best) return false;
  pr.orientation = best.orientation;
  pr.marginMm = best.margin;
  pr.spacingMm = best.spacing;
  return true;
}

export function addPrintCopies(
  d: Project,
  variantIds: string[],
  partIndexes: number[],
  qty: number,
) {
  for (const variantId of variantIds)
    for (const partIndex of partIndexes)
      for (let i = 0; i < qty; i++)
        d.print.items.push({
          id: uid("pi"),
          variantId,
          partIndex,
          sheetIndex: 0,
          x: d.print.marginMm,
          y: d.print.marginMm,
          rotation: 0,
          scale: 1,
        });
}

/** Ensures there is something to print: one full Frasqueira, or other parts separately. */
export function ensurePrintItems(d: Project) {
  if (d.print.items.length) return false;
  const parts = d.template.id === "builtin:frasqueira-a3"
    ? [-1] // Corpo e tampa têm papéis independentes, mas formam um mesmo A3.
    : d.template.parts.length > 1 ? d.template.parts.map((_, i) => i) : [-1];
  addPrintCopies(d, [d.activeVariantId], parts, 1);
  arrangePrint(d);
  return true;
}
