// Physical-size helpers for print exports.

export const CM_PER_INCH = 2.54;

/** Pixels needed to cover `cm` at `dpi`. */
export function cmToPx(cm: number, dpi: number): number {
  return Math.round((cm / CM_PER_INCH) * dpi);
}

/** Effective DPI of an image of `px` pixels printed across `cm`. */
export function effectiveDpi(px: number, cm: number): number {
  if (cm <= 0) return 0;
  return px / (cm / CM_PER_INCH);
}

export type QualityLevel = "otima" | "boa" | "baixa";

export function qualityFromDpi(dpi: number): QualityLevel {
  if (dpi >= 220) return "otima";
  if (dpi >= 150) return "boa";
  return "baixa";
}

export const PAPER_SIZES = {
  A4: { name: "A4", widthCm: 21, heightCm: 29.7 },
  A3: { name: "A3", widthCm: 29.7, heightCm: 42 },
  Carta: { name: "Carta", widthCm: 21.59, heightCm: 27.94 },
} as const;
export type PaperId = keyof typeof PAPER_SIZES | "arte";

export interface PaperFit {
  fits: boolean;
  landscape: boolean;
  pageWidthCm: number;
  pageHeightCm: number;
}

/**
 * Checks whether an art of w×h cm (plus crop-mark room) fits the paper, trying
 * both orientations. `markRoomCm` is the extra space reserved on each side.
 */
export function fitOnPaper(
  artWcm: number,
  artHcm: number,
  paper: PaperId,
  markRoomCm = 0,
  marginCm = 0.5,
): PaperFit {
  const needW = artWcm + 2 * markRoomCm;
  const needH = artHcm + 2 * markRoomCm;
  if (paper === "arte") {
    return { fits: true, landscape: needW > needH, pageWidthCm: needW + 2 * marginCm, pageHeightCm: needH + 2 * marginCm };
  }
  const p = PAPER_SIZES[paper];
  const usableW = p.widthCm - 2 * marginCm;
  const usableH = p.heightCm - 2 * marginCm;
  if (needW <= usableW && needH <= usableH)
    return { fits: true, landscape: false, pageWidthCm: p.widthCm, pageHeightCm: p.heightCm };
  if (needW <= usableH && needH <= usableW)
    return { fits: true, landscape: true, pageWidthCm: p.heightCm, pageHeightCm: p.widthCm };
  return { fits: false, landscape: false, pageWidthCm: p.widthCm, pageHeightCm: p.heightCm };
}

// ---------- DPI metadata ----------

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Inserts (or replaces) a pHYs chunk so the PNG declares the given DPI. */
export function setPngDpi(png: Uint8Array, dpi: number): Uint8Array {
  const ppm = Math.round(dpi / 0.0254);
  const chunk = new Uint8Array(21);
  const dv = new DataView(chunk.buffer);
  dv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  dv.setUint32(8, ppm);
  dv.setUint32(12, ppm);
  chunk[16] = 1; // unit: metre
  dv.setUint32(17, crc32(chunk.subarray(4, 17)));

  // Walk chunks: drop existing pHYs, insert ours right after IHDR.
  const out: Uint8Array[] = [png.subarray(0, 8)];
  let off = 8;
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  while (off < png.length) {
    const len = view.getUint32(off);
    const type = String.fromCharCode(png[off + 4]!, png[off + 5]!, png[off + 6]!, png[off + 7]!);
    const end = off + 12 + len;
    if (type !== "pHYs") out.push(png.subarray(off, end));
    if (type === "IHDR") out.push(chunk);
    off = end;
  }
  const total = out.reduce((s, a) => s + a.length, 0);
  const res = new Uint8Array(total);
  let p = 0;
  for (const a of out) {
    res.set(a, p);
    p += a.length;
  }
  return res;
}

/** Reads DPI from a PNG pHYs chunk (null if missing). */
export function readPngDpi(png: Uint8Array): number | null {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let off = 8;
  while (off < png.length) {
    const len = view.getUint32(off);
    const type = String.fromCharCode(png[off + 4]!, png[off + 5]!, png[off + 6]!, png[off + 7]!);
    if (type === "pHYs") {
      const ppm = view.getUint32(off + 8);
      return Math.round(ppm * 0.0254);
    }
    off += 12 + len;
  }
  return null;
}

/** Sets the JFIF APP0 density of a JPEG to the given DPI (in place copy). */
export function setJpegDpi(jpg: Uint8Array, dpi: number): Uint8Array {
  const out = new Uint8Array(jpg);
  // SOI FFD8, APP0 FFE0, length(2), "JFIF\0"(5), version(2), units(1), Xd(2), Yd(2)
  if (out[0] === 0xff && out[1] === 0xd8 && out[2] === 0xff && out[3] === 0xe0) {
    const isJfif = out[6] === 0x4a && out[7] === 0x46 && out[8] === 0x49 && out[9] === 0x46;
    if (isJfif) {
      out[13] = 1;
      out[14] = (dpi >> 8) & 0xff;
      out[15] = dpi & 0xff;
      out[16] = (dpi >> 8) & 0xff;
      out[17] = dpi & 0xff;
    }
  }
  return out;
}

