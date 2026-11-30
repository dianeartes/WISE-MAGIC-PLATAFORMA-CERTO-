/** ZIP simples, sem recompressão: ideal para empacotar PNGs já comprimidos. */
const crcTable = Uint32Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (value & 1 ? 0xedb88320 : 0);
  return value >>> 0;
});

function checksum(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255]!;
  return (crc ^ 0xffffffff) >>> 0;
}

/** Create a standard ZIP whose entries keep their exact original image bytes. */
export function createZip(files: { name: string; bytes: Uint8Array }[]): Blob {
  if (files.length === 0 || files.length > 65535) throw new Error("zip-file-count");

  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const directoryParts: Uint8Array[] = [];
  let offset = 0;
  let directorySize = 0;

  for (const file of files) {
    const name = encoder.encode(file.name);
    const size = file.bytes.byteLength;
    if (name.byteLength > 65535 || size > 0xffffffff) throw new Error("zip-file-size");
    const crc = checksum(file.bytes);

    const local = new Uint8Array(30 + name.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true);
    l.setUint16(4, 20, true);
    l.setUint16(6, 0x0800, true); // UTF-8 filenames
    l.setUint32(14, crc, true);
    l.setUint32(18, size, true);
    l.setUint32(22, size, true);
    l.setUint16(26, name.length, true);
    local.set(name, 30);
    localParts.push(local, file.bytes);

    const directory = new Uint8Array(46 + name.length);
    const d = new DataView(directory.buffer);
    d.setUint32(0, 0x02014b50, true);
    d.setUint16(4, 20, true);
    d.setUint16(6, 20, true);
    d.setUint16(8, 0x0800, true);
    d.setUint32(16, crc, true);
    d.setUint32(20, size, true);
    d.setUint32(24, size, true);
    d.setUint16(28, name.length, true);
    d.setUint32(42, offset, true);
    directory.set(name, 46);
    directoryParts.push(directory);

    offset += local.length + size;
    directorySize += directory.length;
  }

  if (offset + directorySize > 0xffffffff) throw new Error("zip-too-large");
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, directorySize, true);
  e.setUint32(16, offset, true);

  const output = new Uint8Array(offset + directorySize + end.length);
  let at = 0;
  for (const part of [...localParts, ...directoryParts, end]) {
    output.set(part, at);
    at += part.length;
  }
  return new Blob([output.buffer], { type: "application/zip" });
}
