import { addAssetFromBlob, getAssetBlob } from "./assets";
import { uid } from "./id";
import { layoutParts } from "./templates";
import type { Template, TemplatePart } from "./types";

export interface ParsedShape {
  d?: string | undefined;
  vb: [number, number, number, number];
  mask?: Blob | undefined;
  aspect: number; // w / h
}

function shapeToPath(el: Element): string | null {
  const n = (a: string) => parseFloat(el.getAttribute(a) || "0");
  switch (el.tagName.toLowerCase()) {
    case "path":
      return el.getAttribute("d");
    case "rect": {
      const x = n("x"),
        y = n("y"),
        w = n("width"),
        h = n("height");
      return `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
    }
    case "circle": {
      const cx = n("cx"),
        cy = n("cy"),
        r = n("r");
      return `M${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} Z`;
    }
    case "ellipse": {
      const cx = n("cx"),
        cy = n("cy"),
        rx = n("rx"),
        ry = n("ry");
      return `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
    }
    case "polygon":
    case "polyline": {
      const pts = (el.getAttribute("points") || "")
        .trim()
        .split(/[\s,]+/)
        .map(Number);
      if (pts.length < 4) return null;
      let d = `M${pts[0]} ${pts[1]}`;
      for (let i = 2; i < pts.length; i += 2) d += ` L${pts[i]} ${pts[i + 1]}`;
      return d + " Z";
    }
  }
  return null;
}

function hasTransform(el: Element, root: Element) {
  let cur: Element | null = el;
  while (cur && cur !== root) {
    if (cur.getAttribute("transform")) return true;
    cur = cur.parentElement;
  }
  return false;
}

function bboxOfPath(d: string): [number, number, number, number] {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("style", "position:absolute;left:-9999px;top:-9999px;width:1px;height:1px");
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", d);
  svg.appendChild(p);
  document.body.appendChild(svg);
  const b = p.getBBox();
  svg.remove();
  return [b.x, b.y, b.width || 1, b.height || 1];
}

/** Crops a transparent image to its visible pixels and returns it as PNG. */
async function trimToAlpha(
  img: CanvasImageSource,
  w: number,
  h: number,
): Promise<{ blob: Blob; w: number; h: number }> {
  const scale = Math.min(1, 2400 / Math.max(w, h));
  const W = Math.max(1, Math.round(w * scale));
  const H = Math.max(1, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.drawImage(img, 0, 0, W, H);
  const data = ctx.getImageData(0, 0, W, H).data;
  let x0 = W,
    y0 = H,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (data[(y * W + x) * 4 + 3]! > 20) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) throw new Error("A imagem está toda transparente.");
  const cw = x1 - x0 + 1;
  const ch = y1 - y0 + 1;
  const out = document.createElement("canvas");
  out.width = cw;
  out.height = ch;
  out.getContext("2d")!.drawImage(c, x0, y0, cw, ch, 0, 0, cw, ch);
  const blob = await new Promise<Blob>((res, rej) =>
    out.toBlob((b) => (b ? res(b) : rej(new Error("Falha"))), "image/png"),
  );
  return { blob, w: cw, h: ch };
}

const loadImg = (url: string) =>
  new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("Não foi possível ler o arquivo."));
    i.src = url;
  });

export async function parseMoldFile(file: File): Promise<ParsedShape> {
  if (/\.pdf$/i.test(file.name) || file.type === "application/pdf") {
    try {
      const pdfjsLib = await import("pdfjs-dist");
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdfDoc = await loadingTask.promise;
      const page = await pdfDoc.getPage(1);
      const viewport = page.getViewport({ scale: 3.0 });
      const canvas = document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas context failed");
      await page.render({ canvasContext: ctx, viewport }).promise;

      const t = await trimToAlpha(canvas, viewport.width, viewport.height);
      return { mask: t.blob, vb: [0, 0, t.w, t.h], aspect: t.w / t.h };
    } catch (err) {
      console.error("PDF parse error in parseMoldFile:", err);
      throw new Error("Não foi possível ler o arquivo PDF do molde.");
    }
  }
  if (/\.svg$/i.test(file.name) || file.type === "image/svg+xml") {
    const text = await file.text();
    const doc = new DOMParser().parseFromString(text, "image/svg+xml");
    const root = doc.documentElement;
    const shapes = [...root.querySelectorAll("path,rect,circle,ellipse,polygon,polyline")].filter(
      (s) => !s.closest("defs,clipPath,mask"),
    );
    const only = shapes[0];
    if (shapes.length === 1 && only && !hasTransform(only, root)) {
      const d = shapeToPath(only);
      if (d) {
        const vb = bboxOfPath(d);
        return { d, vb, aspect: vb[2] / vb[3] };
      }
    }
    // complex SVG → rasterize into a transparent mask
    const url = URL.createObjectURL(new Blob([text], { type: "image/svg+xml" }));
    const img = await loadImg(url);
    const w = img.naturalWidth || 1000;
    const h = img.naturalHeight || 1000;
    const big = 2400 / Math.max(w, h);
    const t = await trimToAlpha(img, w * big, h * big);
    URL.revokeObjectURL(url);
    return { mask: t.blob, vb: [0, 0, t.w, t.h], aspect: t.w / t.h };
  }
  const url = URL.createObjectURL(file);
  const img = await loadImg(url);
  const t = await trimToAlpha(img, img.naturalWidth, img.naturalHeight);
  URL.revokeObjectURL(url);
  return { mask: t.blob, vb: [0, 0, t.w, t.h], aspect: t.w / t.h };
}

export async function templateFromParsed(
  parsed: ParsedShape,
  name: string,
  category: string,
  wMm: number,
  hMm: number,
): Promise<Template> {
  const part: TemplatePart = {
    id: uid("part"),
    name: "Peça única",
    vb: parsed.vb,
    w: wMm,
    h: hMm,
    x: 0,
    y: 0,
  };
  if (parsed.d) part.d = parsed.d;
  if (parsed.mask) part.maskAssetId = (await addAssetFromBlob(parsed.mask, `${name} (molde)`)).id;
  return { id: uid("tpl"), name, category, createdAt: Date.now(), parts: layoutParts([part]) };
}

/* ------------------------------- share ------------------------------- */

const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.readAsDataURL(b);
  });

export async function exportTemplateJson(t: Template): Promise<Blob> {
  const masks: Record<string, string> = {};
  for (const p of t.parts) {
    if (!p.maskAssetId) continue;
    const b = await getAssetBlob(p.maskAssetId);
    if (b) masks[p.maskAssetId] = await blobToDataUrl(b);
  }
  return new Blob(
    [JSON.stringify({ app: "studio-de-moldes", kind: "gabarito", template: t, masks }, null, 2)],
    { type: "application/json" },
  );
}

export async function importTemplateJson(file: File): Promise<Template> {
  const data = JSON.parse(await file.text()) as {
    kind?: string;
    template?: Template;
    masks?: Record<string, string>;
  };
  if (!data.template?.parts?.length) throw new Error("Arquivo de gabarito inválido.");
  for (const [id, url] of Object.entries(data.masks ?? {})) {
    const blob = await (await fetch(url)).blob();
    await addAssetFromBlob(blob, "Molde importado", id);
  }
  return { ...data.template, id: uid("tpl"), builtin: false, createdAt: Date.now() };
}
