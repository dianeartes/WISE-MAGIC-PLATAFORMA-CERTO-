import { assetFromFile } from "./images";
import { findSheetRegions, groupLetterRegions } from "./sheet-regions";
import type { ImageAsset } from "./types";

function pngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("cartela-recorte")), "image/png");
  });
}

/**
 * Crop each independently connected illustration from an RGBA sheet.
 * Pixels are copied, not resized or re-painted; bouquets stay together when
 * their flowers and leaves touch each other.
 */
export async function separateTransparentSheet(sheet: ImageAsset): Promise<ImageAsset[]> {
  const { width, height } = sheet;
  if (width * height > 25_000_000) throw new Error("cartela-grande");

  const original = document.createElement("canvas");
  original.width = width;
  original.height = height;
  const originalContext = original.getContext("2d", { willReadFrequently: true });
  if (!originalContext) throw new Error("cartela-recorte");
  originalContext.drawImage(sheet.original, 0, 0);

  const pixels = originalContext.getImageData(0, 0, width, height).data;
  // Keep disconnected letters from one phrase together as one movable item.
  const regions = groupLetterRegions(findSheetRegions(pixels, width, height), pixels, width, height);
  if (regions.length > 100) throw new Error("cartela-fragmentada");
  const items: ImageAsset[] = [];

  for (let i = 0; i < regions.length; i++) {
    const region = regions[i]!;
    const padding = Math.max(3, Math.round(Math.min(region.width, region.height) * 0.012));
    const cropped = document.createElement("canvas");
    cropped.width = region.width + padding * 2;
    cropped.height = region.height + padding * 2;
    const context = cropped.getContext("2d");
    if (!context) throw new Error("cartela-recorte");
    const cut = context.createImageData(cropped.width, cropped.height);

    for (const sourcePixel of region.pixels) {
      const x = sourcePixel % width;
      const y = Math.floor(sourcePixel / width);
      const dest = ((y - region.y + padding) * cropped.width + (x - region.x + padding)) * 4;
      const src = sourcePixel * 4;
      cut.data[dest] = pixels[src]!;
      cut.data[dest + 1] = pixels[src + 1]!;
      cut.data[dest + 2] = pixels[src + 2]!;
      cut.data[dest + 3] = pixels[src + 3]!;

      // Preserve the very faint antialiased edge immediately around the solid
      // drawing, without allowing a distant transparent halo to join objects.
      for (let dy = -2; dy <= 2; dy++) {
        const nearY = y + dy;
        if (nearY < 0 || nearY >= height) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nearX = x + dx;
          if (nearX < 0 || nearX >= width) continue;
          const nearSource = (nearY * width + nearX) * 4;
          const alpha = pixels[nearSource + 3]!;
          if (alpha === 0 || alpha >= 16) continue;
          const destX = nearX - region.x + padding;
          const destY = nearY - region.y + padding;
          if (destX < 0 || destY < 0 || destX >= cropped.width || destY >= cropped.height) continue;
          const nearDest = (destY * cropped.width + destX) * 4;
          cut.data[nearDest] = pixels[nearSource]!;
          cut.data[nearDest + 1] = pixels[nearSource + 1]!;
          cut.data[nearDest + 2] = pixels[nearSource + 2]!;
          cut.data[nearDest + 3] = alpha;
        }
      }
    }
    context.putImageData(cut, 0, 0);
    const blob = await pngBlob(cropped);
    const file = new File([blob], `${sheet.name}-elemento-${String(i + 1).padStart(2, "0")}.png`, { type: "image/png" });
    items.push(await assetFromFile(file));
  }
  return items;
}
