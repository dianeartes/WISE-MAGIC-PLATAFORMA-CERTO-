/** A contiguous, opaque drawing found in a transparent element sheet. */
export interface SheetRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Original pixel positions, to crop this drawing without neighbouring drawings. */
  pixels: Uint32Array;
}

/**
 * Find separate drawings using 8-neighbour connected components in the alpha
 * channel. Ignore almost-invisible alpha (under 16/255) during recognition:
 * transparent PNGs often contain a faint halo connecting unrelated drawings.
 * No AI required, and no pixel colour is interpreted or changed.
 */
export function findSheetRegions(rgba: Uint8ClampedArray, width: number, height: number): SheetRegion[] {
  const length = width * height;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      length > 25_000_000 || rgba.length !== length * 4) {
    throw new Error("cartela-grande");
  }

  let transparent = 0;
  for (let i = 0; i < length; i++) if (rgba[i * 4 + 3] === 0) transparent++;
  if (transparent / length < 0.03) throw new Error("cartela-sem-transparencia");

  const visited = new Uint8Array(length);
  const queue = new Uint32Array(length);
  const regions: SheetRegion[] = [];
  const minArea = Math.max(60, Math.floor(length * 0.00008));

  for (let start = 0; start < length; start++) {
    if (visited[start] || rgba[start * 4 + 3]! < 16) continue;
    visited[start] = 1;
    queue[0] = start;
    let head = 0;
    let tail = 1;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;

    while (head < tail) {
      const index = queue[head++]!;
      const x = index % width;
      const y = Math.floor(index / width);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if ((dx === 0 && dy === 0) || nx < 0 || nx >= width) continue;
          const neighbour = ny * width + nx;
          if (visited[neighbour] || rgba[neighbour * 4 + 3]! < 16) continue;
          visited[neighbour] = 1;
          queue[tail++] = neighbour;
        }
      }
    }

    // Tiny isolated specks are noise, not useful printable elements.
    if (tail < minArea) continue;
    regions.push({
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
      pixels: queue.slice(0, tail),
    });
    // Text can contain dozens of disconnected letters. Let the grouping pass
    // join them before enforcing the printable-element limit.
    if (regions.length > 300) throw new Error("cartela-fragmentada");
  }

  if (regions.length < 2) throw new Error("cartela-sem-elementos-separados");
  return regions.sort((a, b) => (a.y - b.y) || (a.x - b.x));
}

/**
 * A letter's transparent spaces split it into many connected components. Keep
 * neighbouring glyphs on the same baseline together before the sheet is
 * scattered. This is deliberately conservative: colourful illustrations are
 * not combined, and the original pixels remain untouched. No OCR is needed.
 */
export function groupLetterRegions(
  regions: SheetRegion[],
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
): SheetRegion[] {
  if (regions.length < 2) return regions;

  const stats = regions.map((region) => {
    // Sampling instead of scanning every pixel twice keeps large sticker
    // sheets responsive. Use RGB variability to exclude multicolour motifs.
    const step = Math.max(1, Math.floor(region.pixels.length / 320));
    let r = 0, g = 0, b = 0, rr = 0, gg = 0, bb = 0, n = 0;
    for (let i = 0; i < region.pixels.length; i += step) {
      const idx = region.pixels[i]! * 4;
      const cr = rgba[idx]!, cg = rgba[idx + 1]!, cb = rgba[idx + 2]!;
      r += cr; g += cg; b += cb;
      rr += cr * cr; gg += cg * cg; bb += cb * cb;
      n++;
    }
    const mean = [r / n, g / n, b / n];
    const variation = Math.sqrt(Math.max(0, (rr + gg + bb) / (3 * n) -
      (mean[0]! ** 2 + mean[1]! ** 2 + mean[2]! ** 2) / 3));
    const fill = region.pixels.length / (region.width * region.height);
    const likelyLetter = region.height <= Math.max(70, height * 0.16) &&
      region.width <= width * 0.47 && fill < 0.63 &&
      variation < 46 && (mean[0]! + mean[1]! + mean[2]!) / 3 < 205;
    return { mean, likelyLetter };
  });

  const parent = regions.map((_, i) => i);
  const root = (index: number): number => {
    while (parent[index] !== index) {
      parent[index] = parent[parent[index]!]!;
      index = parent[index]!;
    }
    return index;
  };

  for (let i = 0; i < regions.length; i++) {
    const a = regions[i]!;
    if (!stats[i]!.likelyLetter) continue;
    for (let j = i + 1; j < regions.length; j++) {
      const b = regions[j]!;
      if (!stats[j]!.likelyLetter) continue;
      const meanA = stats[i]!.mean;
      const meanB = stats[j]!.mean;
      const colourDifference = Math.hypot(
        meanA[0]! - meanB[0]!, meanA[1]! - meanB[1]!, meanA[2]! - meanB[2]!,
      );
      if (colourDifference > 48) continue;

      const heightMax = Math.max(a.height, b.height);
      const heightMin = Math.min(a.height, b.height);
      if (heightMin / heightMax < 0.37) continue;
      const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (overlapY < heightMin * 0.45) continue;
      const baselineDifference = Math.abs(a.y + a.height - b.y - b.height);
      if (baselineDifference > heightMax * 0.38) continue;

      const gapX = Math.max(0, a.x - b.x - b.width, b.x - a.x - a.width);
      if (gapX > heightMax * 1.05) continue;
      // Glyphs should be side by side, not one opaque drawing inside another.
      const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      if (overlapX > Math.min(a.width, b.width) * 0.55) continue;
      parent[root(j)] = root(i);
    }
  }

  const merged = new Map<number, SheetRegion[]>();
  regions.forEach((region, i) => {
    const key = root(i);
    const group = merged.get(key) ?? [];
    group.push(region);
    merged.set(key, group);
  });
  return [...merged.values()].map((group) => {
    if (group.length === 1) return group[0]!;
    const x = Math.min(...group.map((r) => r.x));
    const y = Math.min(...group.map((r) => r.y));
    const right = Math.max(...group.map((r) => r.x + r.width));
    const bottom = Math.max(...group.map((r) => r.y + r.height));
    const pixels = new Uint32Array(group.reduce((sum, r) => sum + r.pixels.length, 0));
    let start = 0;
    for (const region of group) {
      pixels.set(region.pixels, start);
      start += region.pixels.length;
    }
    return { x, y, width: right - x, height: bottom - y, pixels };
  }).sort((a, b) => (a.y - b.y) || (a.x - b.x));
}
