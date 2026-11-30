/** Small overlapping tiles keep PDF creation below browser canvas memory limits. */
export interface PdfTile {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function pdfTiles(width: number, height: number, size = 2048, overlap = 2): PdfTile[] {
  if (width <= 0 || height <= 0 || size <= 0) return [];
  const tiles: PdfTile[] = [];
  for (let y = 0; y < height; y += size) {
    for (let x = 0; x < width; x += size) {
      const left = Math.max(0, x - overlap);
      const top = Math.max(0, y - overlap);
      const right = Math.min(width, x + size + overlap);
      const bottom = Math.min(height, y + size + overlap);
      tiles.push({ x: left, y: top, width: right - left, height: bottom - top });
    }
  }
  return tiles;
}
