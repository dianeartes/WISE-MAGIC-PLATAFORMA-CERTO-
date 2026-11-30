import type { ImageAsset } from "./types";


/**
 * A finished kit may itself contain a perfectly repeated 2×2, 5×5, etc. layout.
 * Find its smallest trustworthy seamless square using the pixels of the WHOLE
 * flattened image; no illustration is separated or edited. Conservative on
 * purpose: if repetition is uncertain, preserve the uploaded artwork intact.
 */
export function detectReadyTileSourceRepeats(asset: ImageAsset): number {
  try {
    const size = 360;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return 1;
    ctx.drawImage(asset.original, 0, 0, size, size);
    const pixels = ctx.getImageData(0, 0, size, size).data;
    const compare = (dx: number, dy: number) => {
      let error = 0;
      let samples = 0;
      for (let y = 2; y < size - dy; y += 6) {
        for (let x = 2; x < size - dx; x += 6) {
          const a = (y * size + x) * 4;
          const b = ((y + dy) * size + x + dx) * 4;
          error += Math.abs(pixels[a]! - pixels[b]!);
          error += Math.abs(pixels[a + 1]! - pixels[b + 1]!);
          error += Math.abs(pixels[a + 2]! - pixels[b + 2]!);
          error += Math.abs(pixels[a + 3]! - pixels[b + 3]!);
          samples += 4;
        }
      }
      return samples ? error / samples : Infinity;
    };
    const baseline = Math.min(compare(133, 0), compare(0, 133));
    if (baseline < 12) return 1;
    const threshold = Math.min(12, baseline * 0.22);
    let found = 1;
    for (let count = 2; count <= 10; count++) {
      const step = Math.round(size / count);
      if (compare(step, 0) < threshold && compare(0, step) < threshold) {
        found = count;
      }
    }
    return found;
  } catch {
    return 1;
  }
}


/** Small white margins at both edges become bright lines when papers repeat.
 * Detect only conspicuous, nearly-white edge strips; do not cut any illustration.
 * The returned fraction is relative to ONE original repeating tile.
 */
export function detectReadyTileWhiteEdgeTrim(
  asset: ImageAsset,
  sourceRepeats: number,
): { x: number; y: number } {
  const none = { x: 0, y: 0 };
  try {
    const size = 360;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return none;
    ctx.drawImage(asset.original, 0, 0, size, size);
    const px = ctx.getImageData(0, 0, size, size).data;
    const cell = Math.floor(size / Math.max(1, Math.min(10, sourceRepeats)));
    const whiteShare = (axis: "x" | "y", position: number) => {
      let white = 0;
      let total = 0;
      for (let t = 1; t < cell - 1; t += 2) {
        const x = axis === "x" ? position : t;
        const y = axis === "y" ? position : t;
        const i = (y * size + x) * 4;
        const alpha = px[i + 3]! / 255;
        const r = px[i]! * alpha + 255 * (1 - alpha);
        const g = px[i + 1]! * alpha + 255 * (1 - alpha);
        const b = px[i + 2]! * alpha + 255 * (1 - alpha);
        if (r > 247 && g > 247 && b > 247) white++;
        total++;
      }
      return total ? white / total : 0;
    };
    const safeInset = (axis: "x" | "y") => {
      if (whiteShare(axis, 0) < 0.74 || whiteShare(axis, cell - 1) < 0.74) return 0;
      const maxInset = Math.max(1, Math.round(cell * 0.025));
      for (let t = 1; t <= maxInset; t++) {
        if (whiteShare(axis, t) <= 0.55 && whiteShare(axis, cell - 1 - t) <= 0.55) {
          return t / cell;
        }
      }
      return 0;
    };
    return { x: safeInset("x"), y: safeInset("y") };
  } catch {
    return none;
  }
}

export const ACCEPTED_TYPES = "image/png,image/jpeg,image/jpg,image/webp";
const ACCEPTED = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
const PREVIEW_MAX = 1400;

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Wait for the browser to decode the pixels, not just to finish downloading.
 * Otherwise a resized preview canvas may be permanently blank while the
 * original image is still decoding on slower computers. */
function loadImage(src: string, crossOrigin?: boolean) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = async () => {
      try {
        if (typeof img.decode === "function") await img.decode();
        if (!img.naturalWidth || !img.naturalHeight) throw new Error("decode");
        resolve(img);
      } catch {
        reject(new Error("decode"));
      }
    };
    img.onerror = () => reject(new Error("load"));
    img.src = src;
  });
}

/** Lighter copy of a decoded image so editing large batches stays smooth. */
function makePreview(img: HTMLImageElement): CanvasImageSource {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const m = Math.max(w, h);
  if (m <= PREVIEW_MAX) return img;
  const k = PREVIEW_MAX / m;
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const ctx = c.getContext("2d");
  if (!ctx) return img;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return c;
}

const cleanName = (n: string) => n.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim() || "Elemento";

export function isAcceptedFile(file: File) {
  return ACCEPTED.includes(file.type.toLowerCase()) || /\.(png|jpe?g|webp)$/i.test(file.name);
}

export async function assetFromFile(file: File): Promise<ImageAsset> {
  const src = URL.createObjectURL(file);
  try {
    const img = await loadImage(src);
    return {
      id: uid(),
      name: cleanName(file.name),
      src,
      original: img,
      preview: makePreview(img),
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  } catch (error) {
    URL.revokeObjectURL(src);
    throw error;
  }
}

export async function assetFromUrl(url: string): Promise<ImageAsset> {
  const img = await loadImage(url, true);
  // Make sure the picture can be used for export (the site must allow it).
  const test = document.createElement("canvas");
  test.width = 1;
  test.height = 1;
  const tctx = test.getContext("2d")!;
  tctx.drawImage(img, 0, 0, 1, 1);
  tctx.getImageData(0, 0, 1, 1);
  let name = "Imagem do link";
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    if (last) name = cleanName(decodeURIComponent(last));
  } catch {
    /* keep default */
  }
  return {
    id: uid(),
    name,
    src: url,
    original: img,
    preview: makePreview(img),
    width: img.naturalWidth,
    height: img.naturalHeight,
  };
}
