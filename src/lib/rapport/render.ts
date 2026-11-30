import { boundingRadius, periodicOffsets, type Rect } from "./geometry";
import type { ImageAsset, PatternBackground, PatternDoc, PatternElement } from "./types";

export type ImageSourceFor = (el: PatternElement) => { img: CanvasImageSource; flipped?: boolean };

export const elementSize = (el: PatternElement) => ({
  w: el.widthCm,
  h: (el.widthCm * el.asset.height) / el.asset.width,
});

export const backgroundSize = (bg: PatternBackground) => ({
  w: bg.widthCm,
  h: (bg.widthCm * bg.asset.height) / bg.asset.width,
});

/** At high zoom, edit directly from the original instead of enlarging a small preview. */
function imageForSize(asset: ImageAsset, quality: "preview" | "export", widthPx: number, heightPx: number) {
  if (quality === "export") return asset.original;
  const preview = asset.preview as HTMLImageElement | HTMLCanvasElement;
  // A preview is optional. Never paint a zero-sized or undecoded source: it
  // can leave a white screen with only the selection rectangles visible.
  if (!preview.width || !preview.height) return asset.original;
  if (typeof HTMLImageElement !== "undefined" && preview instanceof HTMLImageElement &&
      (!preview.complete || !preview.naturalWidth)) return asset.original;
  if (widthPx > preview.width || heightPx > preview.height) return asset.original;
  return preview;
}

/** Keep any automatically trimmed ready-paper edges continuous as well as white-line-free. */
const readyTrimCache = new WeakMap<ImageAsset, Map<string, HTMLCanvasElement>>();

function preparedReadyTile(
  asset: ImageAsset,
  source: HTMLImageElement | HTMLCanvasElement,
  repeats: number,
  insetX: number,
  insetY: number,
  quality: "preview" | "export",
): HTMLCanvasElement {
  const key = `${quality}:${source.width}x${source.height}:${repeats}:${insetX}:${insetY}`;
  let cache = readyTrimCache.get(asset);
  if (!cache) {
    cache = new Map();
    readyTrimCache.set(asset, cache);
  }
  const reused = cache.get(key);
  if (reused) return reused;

  const unitW = source.width / repeats;
  const unitH = source.height / repeats;
  const tile = document.createElement("canvas");
  tile.width = Math.max(1, Math.round(unitW));
  tile.height = Math.max(1, Math.round(unitH));
  const tctx = tile.getContext("2d", { willReadFrequently: true })!;
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = "high";
  tctx.drawImage(
    source,
    unitW * insetX,
    unitH * insetY,
    unitW * (1 - 2 * insetX),
    unitH * (1 - 2 * insetY),
    0, 0, tile.width, tile.height,
  );

  // Feather the two opposing strips towards the same seam colours. This
  // repairs the discontinuity that cutting a narrow white margin could cause.
  const feather = (axis: "x" | "y") => {
    const horizontal = axis === "y";
    const length = horizontal ? tile.height : tile.width;
    const across = horizontal ? tile.width : tile.height;
    const band = Math.min(32, Math.max(2, Math.round(length * 0.025)));
    if (band * 2 >= length) return;
    const first = horizontal
      ? tctx.getImageData(0, 0, across, band)
      : tctx.getImageData(0, 0, band, across);
    const last = horizontal
      ? tctx.getImageData(0, length - band, across, band)
      : tctx.getImageData(length - band, 0, band, across);
    const width = horizontal ? across : band;
    for (let depth = 0; depth < band; depth++) {
      const strength = (1 - depth / band) * 0.5;
      for (let other = 0; other < across; other++) {
        const firstIndex = horizontal ? (depth * width + other) * 4 : (other * width + depth) * 4;
        const lastIndex = horizontal ? ((band - 1 - depth) * width + other) * 4 : (other * width + band - 1 - depth) * 4;
        for (let channel = 0; channel < 4; channel++) {
          const a = first.data[firstIndex + channel]!;
          const b = last.data[lastIndex + channel]!;
          first.data[firstIndex + channel] = a * (1 - strength) + b * strength;
          last.data[lastIndex + channel] = b * (1 - strength) + a * strength;
        }
      }
    }
    if (horizontal) {
      tctx.putImageData(first, 0, 0);
      tctx.putImageData(last, 0, length - band);
    } else {
      tctx.putImageData(first, 0, 0);
      tctx.putImageData(last, length - band, 0);
    }
  };
  if (insetY > 0) feather("y");
  if (insetX > 0) feather("x");
  cache.set(key, tile);
  return tile;
}

/** Width (cm) that makes the paper cover the whole module. */
export function coverWidth(assetW: number, assetH: number, W: number, H: number) {
  const aspect = assetW / assetH;
  return Math.max(W, H * aspect);
}

/**
 * Fills one module cell (already translated so the cell starts at 0,0) with the digital paper.
 * The paper repeats inside the cell as a pattern; every cell shows the same crop.
 */
function backgroundPattern(
  ctx: CanvasRenderingContext2D,
  bg: PatternBackground,
  img: CanvasImageSource & { width: number; height: number },
  W: number,
  H: number,
  ppc: number,
) {
  const pattern = ctx.createPattern(img, "repeat");
  if (!pattern) return null;
  const { w, h } = backgroundSize(bg);
  const m = new DOMMatrix()
    .translate((W / 2 + bg.offsetX * W) * ppc, (H / 2 + bg.offsetY * H) * ppc)
    .rotate(bg.rotation)
    .scale(((bg.flipX ? -1 : 1) * w * ppc) / img.width, ((bg.flipY ? -1 : 1) * h * ppc) / img.height)
    .translate(-img.width / 2, -img.height / 2);
  pattern.setTransform(m);
  return pattern;
}

export interface RenderOptions {
  /** pixels per centimetre */
  ppc: number;
  /** area to render, in cm (world coordinates) */
  rect: Rect;
  /** use original full-quality pictures (export) instead of preview copies */
  quality: "preview" | "export";
  /** fill with white when the base is transparent (JPG / PDF) */
  forceOpaque?: boolean;
  /** pre-rendered element pictures for export, already flipped and sized */
  prepared?: Map<string, HTMLCanvasElement>;
}

/**
 * Renders the repeat over `rect`. The canvas origin maps to rect.x0/rect.y0.
 * Every element is drawn at all its periodic positions (period = module size), so the
 * parts that cross one border reappear on the opposite border and corners.
 */
export function renderPattern(ctx: CanvasRenderingContext2D, doc: PatternDoc, opts: RenderOptions) {
  const { settings, elements, background } = doc;
  const W = settings.moduleW;
  const H = settings.moduleH;
  const { ppc, rect } = opts;
  const pw = (rect.x1 - rect.x0) * ppc;
  const ph = (rect.y1 - rect.y0) * ppc;

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, pw, ph);
  ctx.clip();
  ctx.translate(-rect.x0 * ppc, -rect.y0 * ppc);

  // 1. base colour
  if (!settings.transparent || opts.forceOpaque) {
    ctx.fillStyle = settings.transparent ? "#ffffff" : settings.baseColor;
    ctx.fillRect(rect.x0 * ppc, rect.y0 * ppc, pw, ph);
  }

  // Option 3: tile the complete artwork directly, with no gaps or individual layers.
  // Rounded shared cell edges prevent hairline gaps; drawImage preserves source colours.
  if (doc.readyTile) {
    const asset = doc.readyTile;
    // If the uploaded kit already includes an exact 5×5 (or 2×2) repeat,
    // reuse just ONE whole repeating cell. This changes every drawing's
    // apparent size together while keeping the printable paper dimensions.
    const sourceRepeats = Math.max(1, Math.min(10, doc.readyTileSourceRepeats ?? 1));
    const img = imageForSize(asset, opts.quality, W * ppc * sourceRepeats, H * ppc * sourceRepeats);
    const source = img as HTMLImageElement | HTMLCanvasElement;
    const unitWidth = source.width / sourceRepeats;
    const unitHeight = source.height / sourceRepeats;
    const edgeX = Math.max(0, Math.min(0.03, doc.readyTileEdgeTrim?.x ?? 0));
    const edgeY = Math.max(0, Math.min(0.03, doc.readyTileEdgeTrim?.y ?? 0));
    const srcX = unitWidth * edgeX;
    const srcY = unitHeight * edgeY;
    const srcWidth = unitWidth * (1 - 2 * edgeX);
    const srcHeight = unitHeight * (1 - 2 * edgeY);
    const joinedTile = edgeX > 0 || edgeY > 0
      ? preparedReadyTile(asset, source, sourceRepeats, edgeX, edgeY, opts.quality)
      : null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    const colStart = Math.floor(rect.x0 / W);
    const colEnd = Math.ceil(rect.x1 / W);
    const rowStart = Math.floor(rect.y0 / H);
    const rowEnd = Math.ceil(rect.y1 / H);
    for (let row = rowStart; row < rowEnd; row++) {
      const top = Math.round(row * H * ppc);
      const bottom = Math.round((row + 1) * H * ppc);
      for (let col = colStart; col < colEnd; col++) {
        const left = Math.round(col * W * ppc);
        const right = Math.round((col + 1) * W * ppc);
        if (joinedTile) {
          ctx.drawImage(joinedTile, left, top, right - left, bottom - top);
        } else {
          ctx.drawImage(img, srcX, srcY, srcWidth, srcHeight, left, top, right - left, bottom - top);
        }
      }
    }
    ctx.restore();
    return;
  }

  // 2. digital paper, one copy per module cell
  if (background && background.visible) {
    const bgSize = backgroundSize(background);
    const img = imageForSize(background.asset, opts.quality, bgSize.w * ppc, bgSize.h * ppc);
    const c0 = Math.floor(rect.x0 / W);
    const c1 = Math.ceil(rect.x1 / W);
    const r0 = Math.floor(rect.y0 / H);
    const r1 = Math.ceil(rect.y1 / H);
    const pattern = backgroundPattern(ctx, background, img, W, H, ppc);
    if (pattern) for (let r = r0; r < r1; r++) {
      for (let c = c0; c < c1; c++) {
        ctx.save();
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.translate(c * W * ppc, r * H * ppc);
        ctx.globalAlpha = background.opacity;
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, W * ppc, H * ppc);
        ctx.restore();
      }
    }
  }

  // 3. elements, bottom to top, each at every periodic position
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (const el of elements) {
    if (!el.visible) continue;
    const { w, h } = elementSize(el);
    const cx = el.x * W;
    const cy = el.y * H;
    const r = boundingRadius(w, h);
    const prepared = opts.prepared?.get(el.id);
    const img = prepared ?? imageForSize(el.asset, opts.quality, w * ppc, h * ppc);
    ctx.save();
    ctx.globalAlpha = el.opacity;
    for (const [i, j] of periodicOffsets(cx, cy, r, W, H, rect)) {
      ctx.save();
      ctx.translate((cx + i * W) * ppc, (cy + j * H) * ppc);
      ctx.rotate((el.rotation * Math.PI) / 180);
      if (!prepared) ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
      ctx.drawImage(img, (-w / 2) * ppc, (-h / 2) * ppc, w * ppc, h * ppc);
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * High-quality resize of an element picture to its exact export size (flip applied).
 * Halving steps avoid the aliasing of a single big downscale.
 */
export function prepareElementForExport(el: PatternElement, ppc: number): HTMLCanvasElement {
  const { w, h } = elementSize(el);
  const tw = Math.max(1, Math.round(w * ppc));
  const th = Math.max(1, Math.round(h * ppc));
  let src: CanvasImageSource = el.asset.original;
  let sw = el.asset.width;
  let sh = el.asset.height;
  while (sw / 2 > tw && sh / 2 > th) {
    const c = document.createElement("canvas");
    c.width = Math.round(sw / 2);
    c.height = Math.round(sh / 2);
    const cx = c.getContext("2d")!;
    cx.imageSmoothingQuality = "high";
    cx.drawImage(src, 0, 0, c.width, c.height);
    src = c;
    sw = c.width;
    sh = c.height;
  }
  const out = document.createElement("canvas");
  out.width = tw;
  out.height = th;
  const octx = out.getContext("2d")!;
  octx.imageSmoothingQuality = "high";
  octx.translate(el.flipX ? tw : 0, el.flipY ? th : 0);
  octx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1);
  octx.drawImage(src, 0, 0, tw, th);
  return out;
}
