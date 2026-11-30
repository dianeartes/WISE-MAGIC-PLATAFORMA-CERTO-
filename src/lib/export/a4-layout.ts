export type A4Artwork = { widthCm: number; heightCm: number };
export type A4Placement = A4Artwork & { xCm: number; yCm: number };

const PAGE_WIDTH_CM = 21;
const PAGE_HEIGHT_CM = 29.7;
const MIN_MARGIN_CM = .4;
const GAP_CM = .2;

/** Actual-size A4 placements; never shrink a sublimation print to make it fit. */
export function layoutArtworksA4(items: readonly A4Artwork[]): A4Placement[] | null {
  if (items.length < 1 || items.length > 4) return null;
  if (items.some(item => !Number.isFinite(item.widthCm) || !Number.isFinite(item.heightCm) || item.widthCm <= 0 || item.heightCm <= 0 || item.widthCm > PAGE_WIDTH_CM - MIN_MARGIN_CM * 2)) return null;
  const usedHeight = items.reduce((sum, item) => sum + item.heightCm, 0) + GAP_CM * (items.length - 1);
  if (usedHeight > PAGE_HEIGHT_CM - MIN_MARGIN_CM * 2) return null;
  let y = (PAGE_HEIGHT_CM - usedHeight) / 2;
  return items.map(item => {
    const placement = { ...item, xCm: (PAGE_WIDTH_CM - item.widthCm) / 2, yCm: y };
    y += item.heightCm + GAP_CM;
    return placement;
  });
}

export function maxSameSizeArtworksA4(widthCm: number, heightCm: number) {
  for (const count of [4, 3, 2, 1]) {
    if (layoutArtworksA4(Array.from({ length: count }, () => ({ widthCm, heightCm })))) return count;
  }
  return 0;
}
