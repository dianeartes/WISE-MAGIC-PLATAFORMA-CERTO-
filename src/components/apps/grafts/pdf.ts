/* Gerador de PDF próprio (texto + imagens JPEG), sem dependências externas.
   Monta um PDF 1.4 válido com fontes padrão Helvetica/Helvetica-Bold
   (codificação WinAnsi, que cobre o português) e imagens embutidas. */

export interface PdfImageData {
  bytes: Uint8Array;
  w: number;
  h: number;
}

/** Baixa a imagem da URL e converte para JPEG (máx. 900px no maior lado). */
export async function fetchAsJpeg(
  url: string,
): Promise<PdfImageData | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error("image load failed"));
        el.src = objUrl;
      });
      const scale = Math.min(1, 900 / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const cx = canvas.getContext("2d");
      if (!cx) return null;
      cx.fillStyle = "#ffffff";
      cx.fillRect(0, 0, w, h);
      cx.drawImage(img, 0, 0, w, h);
      const out = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.85),
      );
      if (!out) return null;
      const bytes = new Uint8Array(await out.arrayBuffer());
      return { bytes, w, h };
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  } catch {
    return null;
  }
}

/* ---------- base ---------- */

const PAGE_W = 595.28;
const PAGE_H = 841.89;
export const PDF_MARGIN = 42;
export const PDF_CONTENT_W = PAGE_W - PDF_MARGIN * 2;

const WINANSI_EXTRA: Record<string, number> = {
  "–": 0x96,
  "—": 0x97,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "…": 0x85,
  "€": 0x80,
};

/** Converte o texto para uma string de bytes WinAnsi (1 char = 1 byte). */
function winAnsi(s: string): string {
  let out = "";
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 63;
    if (code < 256) out += ch;
    else if (WINANSI_EXTRA[ch] !== undefined)
      out += String.fromCharCode(WINANSI_EXTRA[ch]);
    else out += "?";
  }
  return out;
}

function escapePdfText(s: string): string {
  return winAnsi(s)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/** Codifica uma string Latin-1 (1 char = 1 byte) para bytes. */
function latin1Bytes(s: string): Uint8Array {
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}

/** Largura aproximada do texto em Helvetica (suficiente para layout). */
export function textWidth(s: string, size: number, bold = false): number {
  return s.length * size * (bold ? 0.54 : 0.5);
}

export function truncateToWidth(
  s: string,
  maxW: number,
  size: number,
  bold = false,
): string {
  if (textWidth(s, size, bold) <= maxW) return s;
  let out = s;
  while (out.length > 1 && textWidth(`${out}…`, size, bold) > maxW)
    out = out.slice(0, -1);
  return `${out}…`;
}

export function wrapText(s: string, maxW: number, size: number): string[] {
  const words = s.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (textWidth(test, size) > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export const COLOR_ACCENT: RGB = { r: 0.486, g: 0.227, b: 0.929 };
export const COLOR_PINK: RGB = { r: 0.859, g: 0.153, b: 0.616 };
export const COLOR_TEXT: RGB = { r: 0.165, g: 0.129, b: 0.251 };
export const COLOR_DIM: RGB = { r: 0.478, g: 0.435, b: 0.588 };
export const COLOR_BORDER: RGB = { r: 0.89, g: 0.863, b: 0.961 };
export const COLOR_SOFT: RGB = { r: 0.929, g: 0.914, b: 0.996 };
export const COLOR_WHITE: RGB = { r: 1, g: 1, b: 1 };

class PageBuilder {
  ops: string[] = [];
  imageNames: string[] = [];

  constructor(private doc: PdfDocument) {}

  private color(c: RGB): string {
    return `${c.r.toFixed(3)} ${c.g.toFixed(3)} ${c.b.toFixed(3)}`;
  }

  /** y medido a partir do topo da página. */
  text(
    s: string,
    x: number,
    yTop: number,
    size: number,
    opts: { bold?: boolean; color?: RGB; align?: "left" | "right" | "center"; maxW?: number } = {},
  ): void {
    let str = s;
    if (opts.maxW !== undefined)
      str = truncateToWidth(str, opts.maxW, size, opts.bold);
    const w = textWidth(str, size, opts.bold);
    let tx = x;
    if (opts.align === "right") tx = x - w;
    if (opts.align === "center") tx = x - w / 2;
    const c = opts.color ?? COLOR_TEXT;
    this.ops.push(
      `BT /${opts.bold ? "F2" : "F1"} ${size} Tf ${this.color(c)} rg ${tx.toFixed(1)} ${(PAGE_H - yTop).toFixed(1)} Td (${escapePdfText(str)}) Tj ET`,
    );
  }

  rect(x: number, yTop: number, w: number, h: number, fill: RGB): void {
    this.ops.push(
      `${this.color(fill)} rg ${x.toFixed(1)} ${(PAGE_H - yTop - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f`,
    );
  }

  strokeRect(x: number, yTop: number, w: number, h: number, stroke: RGB): void {
    this.ops.push(
      `1 w ${this.color(stroke)} RG ${x.toFixed(1)} ${(PAGE_H - yTop - h).toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re S`,
    );
  }

  line(x1: number, yTop: number, x2: number, stroke: RGB): void {
    this.ops.push(
      `1 w ${this.color(stroke)} RG ${x1.toFixed(1)} ${(PAGE_H - yTop).toFixed(1)} m ${x2.toFixed(1)} ${(PAGE_H - yTop).toFixed(1)} l S`,
    );
  }

  /** Desenha a imagem cabendo na caixa (preserva proporção, centraliza). */
  image(img: PdfImageData, x: number, yTop: number, boxW: number, boxH: number): void {
    const name = this.doc.registerImage(img);
    if (!this.imageNames.includes(name)) this.imageNames.push(name);
    const scale = Math.min(boxW / img.w, boxH / img.h);
    const w = img.w * scale;
    const h = img.h * scale;
    const dx = x + (boxW - w) / 2;
    const dy = PAGE_H - yTop - (boxH - h) / 2 - h;
    this.ops.push(
      `q ${w.toFixed(1)} 0 0 ${h.toFixed(1)} ${dx.toFixed(1)} ${dy.toFixed(1)} cm /${name} Do Q`,
    );
  }
}

export class PdfDocument {
  pages: PageBuilder[] = [];
  private images: PdfImageData[] = [];
  private imageNameByKey = new Map<string, string>();

  newPage(): PageBuilder {
    const p = new PageBuilder(this);
    this.pages.push(p);
    return p;
  }

  registerImage(img: PdfImageData): string {
    const key = `${img.bytes.length}-${img.w}x${img.h}`;
    const existing = this.imageNameByKey.get(key);
    if (existing) return existing;
    const name = `Im${this.images.length}`;
    this.images.push(img);
    this.imageNameByKey.set(key, name);
    return name;
  }

  build(footerLabel: string): Uint8Array {
    // Numeração: 1=Catalog, 2=Pages, 3=F1, 4=F2, depois imagens, páginas e conteúdos.
    const imageObjNums: number[] = [];
    let next = 5;
    for (let i = 0; i < this.images.length; i++) imageObjNums.push(next++);
    const pageObjNums: number[] = [];
    const contentObjNums: number[] = [];
    for (let i = 0; i < this.pages.length; i++) {
      pageObjNums.push(next++);
      contentObjNums.push(next++);
    }

    type Part = string | Uint8Array;
    const objects: { num: number; parts: Part[] }[] = [];
    const textObj = (num: number, body: string) =>
      objects.push({ num, parts: [body] });
    textObj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    textObj(
      2,
      `<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageObjNums.length} >>`,
    );
    textObj(
      3,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    );
    textObj(
      4,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    );
    this.images.forEach((img, i) => {
      const num = imageObjNums[i] ?? 0;
      objects.push({
        num,
        parts: [
          `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} ` +
            `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`,
          img.bytes,
          "\nendstream",
        ],
      });
    });
    this.pages.forEach((page, i) => {
      const pageNum = pageObjNums[i] ?? 0;
      const contentNum = contentObjNums[i] ?? 0;
      const footer = `BT /F1 8 Tf ${COLOR_DIM.r} ${COLOR_DIM.g} ${COLOR_DIM.b} rg 1 0 0 1 ${(PAGE_W / 2 - textWidth(`${footerLabel} — página ${i + 1} de ${this.pages.length}`, 8) / 2).toFixed(1)} 24 Tm (${escapePdfText(`${footerLabel} — página ${i + 1} de ${this.pages.length}`)}) Tj ET`;
      const content = [...page.ops, footer].join("\n");
      const xobjects = page.imageNames
        .map((name) => {
          const idx = Number(name.slice(2));
          return `/${name} ${imageObjNums[idx] ?? 0} 0 R`;
        })
        .join(" ");
      objects.push({
        num: pageNum,
        parts: [
          `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
            `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> ${xobjects ? `/XObject << ${xobjects} >>` : ""} >> ` +
            `/Contents ${contentNum} 0 R >>`,
        ],
      });
      objects.push({
        num: contentNum,
        parts: [
          `<< /Length ${winAnsi(content).length} >>\nstream\n${content}\nendstream`,
        ],
      });
    });

    objects.sort((a, b) => a.num - b.num);
    const chunks: Uint8Array[] = [];
    let total = 0;
    const pushText = (s: string) => {
      const b = latin1Bytes(s);
      chunks.push(b);
      total += b.length;
    };
    const offsets = new Map<number, number>();
    pushText("%PDF-1.4\n");
    for (const obj of objects) {
      offsets.set(obj.num, total);
      pushText(`${obj.num} 0 obj\n`);
      for (const part of obj.parts) {
        if (typeof part === "string") pushText(part);
        else {
          chunks.push(part);
          total += part.length;
        }
      }
      pushText("\nendobj\n");
    }
    const xrefPos = total;
    const maxNum = Math.max(...objects.map((o) => o.num));
    let tail = `xref\n0 ${maxNum + 1}\n0000000000 65535 f \n`;
    for (let n = 1; n <= maxNum; n++) {
      tail += `${String(offsets.get(n) ?? 0).padStart(10, "0")} 00000 n \n`;
    }
    tail += `trailer\n<< /Size ${maxNum + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
    pushText(tail);
    const out = new Uint8Array(total);
    let pos = 0;
    for (const c of chunks) {
      out.set(c, pos);
      pos += c.length;
    }
    return out;
  }
}

export function downloadPdfBytes(filename: string, bytes: Uint8Array): void {
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/pdf",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Faixa superior lilás com a logo (se houver) e o nome do negócio/app. Retorna o y livre abaixo dela. */
export function drawHeaderBand(
  page: PageBuilder,
  brand: string,
  right: string,
  logo?: PdfImageData | null,
): number {
  page.rect(0, 0, PAGE_W, 56, COLOR_ACCENT);
  let brandX = PDF_MARGIN;
  if (logo) {
    const logoH = 40;
    const logoW = Math.min(130, (logo.w / Math.max(1, logo.h)) * logoH);
    page.rect(PDF_MARGIN, 8, logoW + 8, logoH, COLOR_WHITE);
    page.image(logo, PDF_MARGIN + 4, 8, logoW, logoH);
    brandX = PDF_MARGIN + logoW + 18;
  }
  page.text(brand, brandX, 36, 17, {
    bold: true,
    color: COLOR_WHITE,
    maxW: PAGE_W - PDF_MARGIN - brandX - 90,
  });
  if (right)
    page.text(right, PAGE_W - PDF_MARGIN, 36, 10, {
      color: COLOR_WHITE,
      align: "right",
    });
  return 78;
}

/* ---------- Documento genérico: relatórios, recibos, fichas ---------- */

export interface DocTable {
  title?: string;
  head: string[];
  rows: string[][];
  weights?: number[];
}

export interface DocSpec {
  brand: string;
  logo?: PdfImageData | null;
  title: string;
  subtitle?: string;
  lines?: [string, string][];
  tables?: DocTable[];
  note?: string;
  image?: PdfImageData | null;
  totalLine?: [string, string];
}

const BOTTOM = PAGE_H - 56;

export function saveDocPdf(filename: string, spec: DocSpec): void {
  const doc = new PdfDocument();
  let page = doc.newPage();
  let y = drawHeaderBand(page, spec.brand, spec.subtitle ?? "", spec.logo);
  page.text(spec.title, PDF_MARGIN, y + 8, 18, { bold: true });
  y += 30;

  if (spec.image) {
    const boxW = 150;
    const boxH = 110;
    page.strokeRect(PAGE_W - PDF_MARGIN - boxW, y - 6, boxW, boxH, COLOR_BORDER);
    page.image(spec.image, PAGE_W - PDF_MARGIN - boxW, y - 6, boxW, boxH);
  }
  const linesW = spec.image ? PDF_CONTENT_W - 166 : PDF_CONTENT_W;
  for (const [label, value] of spec.lines ?? []) {
    page.text(label, PDF_MARGIN, y + 10, 10, { color: COLOR_DIM });
    page.text(value, PDF_MARGIN + 150, y + 10, 10, {
      bold: true,
      maxW: linesW - 150,
    });
    y += 17;
  }
  if (spec.image) y = Math.max(y, 78 + 30 + 110 + 8);
  y += 6;

  const ensure = (h: number) => {
    if (y + h > BOTTOM) {
      page = doc.newPage();
      y = drawHeaderBand(page, spec.brand, spec.title, spec.logo) + 4;
    }
  };

  for (const table of spec.tables ?? []) {
    const weights =
      table.weights ?? table.head.map(() => 1);
    const totalW = weights.reduce((a, b) => a + b, 0);
    const colW = weights.map((w) => (w / totalW) * PDF_CONTENT_W);
    if (table.title) {
      ensure(30);
      page.text(table.title, PDF_MARGIN, y + 12, 12.5, {
        bold: true,
        color: COLOR_ACCENT,
      });
      y += 24;
    }
    const drawHead = () => {
      ensure(18);
      page.rect(PDF_MARGIN, y, PDF_CONTENT_W, 17, COLOR_SOFT);
      let x = PDF_MARGIN;
      table.head.forEach((hcell, ci) => {
        page.text(hcell, x + 4, y + 12.5, 9, {
          bold: true,
          maxW: (colW[ci] ?? 60) - 8,
        });
        x += colW[ci] ?? 60;
      });
      y += 17;
    };
    drawHead();
    for (const row of table.rows) {
      ensure(16);
      let x = PDF_MARGIN;
      row.forEach((cell, ci) => {
        page.text(cell, x + 4, y + 11.5, 9, { maxW: (colW[ci] ?? 60) - 8 });
        x += colW[ci] ?? 60;
      });
      y += 15;
      page.line(PDF_MARGIN, y, PDF_MARGIN + PDF_CONTENT_W, COLOR_BORDER);
      if (y + 16 > BOTTOM && row !== table.rows[table.rows.length - 1]) {
        page = doc.newPage();
        y = drawHeaderBand(page, spec.brand, spec.title, spec.logo) + 4;
        drawHead();
      }
    }
    y += 12;
  }

  if (spec.totalLine) {
    ensure(30);
    page.line(PDF_MARGIN, y + 2, PDF_MARGIN + PDF_CONTENT_W, COLOR_ACCENT);
    page.text(spec.totalLine[0], PDF_MARGIN, y + 22, 13, { bold: true });
    page.text(spec.totalLine[1], PDF_MARGIN + PDF_CONTENT_W, y + 22, 13, {
      bold: true,
      color: COLOR_ACCENT,
      align: "right",
    });
    y += 34;
  }

  if (spec.note) {
    for (const lineText of wrapText(spec.note, PDF_CONTENT_W, 9.5)) {
      ensure(14);
      page.text(lineText, PDF_MARGIN, y + 10, 9.5, { color: COLOR_DIM });
      y += 14;
    }
  }

  downloadPdfBytes(filename, doc.build(spec.brand));
}

/* ---------- Catálogo de produtos com fotos ---------- */

export interface CatalogItem {
  name: string;
  category: string;
  description: string;
  priceLabel: string;
  image: PdfImageData | null;
}

export function saveCatalogPdf(
  filename: string,
  brand: string,
  dateLabel: string,
  items: CatalogItem[],
  logo?: PdfImageData | null,
): void {
  const doc = new PdfDocument();
  const COLS = 2;
  const GAP = 16;
  const cardW = (PDF_CONTENT_W - GAP) / COLS;
  const cardH = 208;
  const rowStep = cardH + 14;
  let page = doc.newPage();
  let y = drawHeaderBand(page, brand, dateLabel, logo);
  page.text("Catálogo de produtos", PDF_MARGIN, y + 8, 18, { bold: true });
  y += 34;
  const rowsPerPage = Math.max(
    1,
    Math.floor((BOTTOM - y + 14) / rowStep),
  );
  let idx = 0;
  let rowInPage = 0;
  for (const item of items) {
    if (rowInPage >= rowsPerPage) {
      page = doc.newPage();
      y = drawHeaderBand(page, brand, "Catálogo de produtos", logo);
      rowInPage = 0;
    }
    const col = idx % COLS;
    const x = PDF_MARGIN + col * (cardW + GAP);
    const top = y + rowInPage * rowStep;
    page.strokeRect(x, top, cardW, cardH, COLOR_BORDER);
    const imgH = 112;
    if (item.image) {
      page.image(item.image, x + 6, top + 6, cardW - 12, imgH);
    } else {
      page.rect(x + 6, top + 6, cardW - 12, imgH, COLOR_SOFT);
      page.text(
        item.name.slice(0, 1).toUpperCase() || "•",
        x + cardW / 2,
        top + 78,
        34,
        { bold: true, color: COLOR_ACCENT, align: "center" },
      );
    }
    let ty = top + imgH + 26;
    page.text(item.name, x + 10, ty, 12, { bold: true, maxW: cardW - 20 });
    ty += 15;
    if (item.category)
      page.text(item.category.toUpperCase(), x + 10, ty, 8, {
        color: COLOR_PINK,
        bold: true,
        maxW: cardW - 20,
      });
    ty += 13;
    for (const dl of wrapText(item.description, cardW - 20, 9).slice(0, 2)) {
      page.text(dl, x + 10, ty, 9, { color: COLOR_DIM, maxW: cardW - 20 });
      ty += 12;
    }
    page.text(item.priceLabel, x + 10, top + cardH - 12, 14, {
      bold: true,
      color: COLOR_ACCENT,
    });
    idx++;
    if (col === COLS - 1) rowInPage++;
  }
  downloadPdfBytes(filename, doc.build(brand));
}
