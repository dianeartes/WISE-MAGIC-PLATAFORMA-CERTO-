/** Writes physical resolution (DPI) into exported PNG and JPEG files. */

let crcTable: Uint32Array | null = null;
function crc32(bytes: Uint8Array) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/** Inserts (or replaces) the pHYs chunk right after IHDR. */
export function setPngDpi(png: Uint8Array, dpi: number): Uint8Array {
  const ppm = Math.round(dpi / 0.0254);
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  // signature (8) + IHDR chunk (4 len + 4 type + 13 data + 4 crc) = 33
  const ihdrEnd = 33;
  // Remove an existing pHYs chunk if present.
  const parts: Uint8Array[] = [png.subarray(0, ihdrEnd)];
  let offset = ihdrEnd;
  const rest: Uint8Array[] = [];
  while (offset < png.length) {
    const len = view.getUint32(offset);
    const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8));
    const end = offset + 12 + len;
    if (type !== "pHYs") rest.push(png.subarray(offset, end));
    offset = end;
  }
  const chunk = new Uint8Array(21);
  const cv = new DataView(chunk.buffer);
  cv.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  cv.setUint32(8, ppm);
  cv.setUint32(12, ppm);
  chunk[16] = 1; // unit: metre
  cv.setUint32(17, crc32(chunk.subarray(4, 17)));
  parts.push(chunk, ...rest);
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Reads the DPI stored in a PNG pHYs chunk, or null. */
export function readPngDpi(png: Uint8Array): number | null {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let offset = 8;
  while (offset < png.length) {
    const len = view.getUint32(offset);
    const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8));
    if (type === "pHYs") {
      const ppm = view.getUint32(offset + 8);
      return png[offset + 16] === 1 ? Math.round(ppm * 0.0254) : null;
    }
    offset += 12 + len;
  }
  return null;
}

/** Sets the JFIF density of a JPEG (written by browsers right after SOI). */
export function setJpegDpi(jpg: Uint8Array, dpi: number): Uint8Array {
  const out = new Uint8Array(jpg);
  // SOI FFD8, APP0 FFE0, length(2), "JFIF\0"(5), version(2), units(1), Xdensity(2), Ydensity(2)
  const isJfif =
    out[2] === 0xff &&
    out[3] === 0xe0 &&
    out[6] === 0x4a &&
    out[7] === 0x46 &&
    out[8] === 0x49 &&
    out[9] === 0x46;
  if (!isJfif) return out;
  const d = Math.round(dpi);
  out[13] = 1; // dots per inch
  out[14] = (d >> 8) & 0xff;
  out[15] = d & 0xff;
  out[16] = (d >> 8) & 0xff;
  out[17] = d & 0xff;
  return out;
}
