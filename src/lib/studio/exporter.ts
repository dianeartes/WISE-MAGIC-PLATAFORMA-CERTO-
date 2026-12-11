import { addAssetFromBlob, getAssetBlob, isBuiltinAsset, loadImages } from "./assets";
import { fontsDb } from "./db";
import { ensureFonts, storeFontRecord } from "./fonts";
import { uid } from "./id";
import { itemBox, pieceSize, sheetCount, sheetSize, tilePages } from "./layout";
import { activeVariant, migrateProject, projectAssetIds, projectFonts } from "./project";
import {
  clearMeasureCache,
  drawPrintItem,
  renderDesign,
  renderSheet,
  renderTilePage,
} from "./render";
import { setPngDpi } from "./png-dpi";
import { artboardSize } from "./templates";
import type { PrintItem, Project, StoredProject, Variant } from "./types";

const MM_PER_IN = 25.4;
// Each PDF image is kept below browser canvas / GPU dimension limits. Even a
// plotter-width page can be rendered safely using multiple small rectangles.
const MAX_TILE_SIDE_PX = 3000;
const MAX_TILE_PIXELS = 6_000_000;

export async function prepareProject(p: Project) {
  await Promise.all([loadImages(projectAssetIds(p)), ensureFonts(projectFonts(p))]);
  clearMeasureCache();
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export const safeName = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase() || "arte";

function canvasToBlob(c: HTMLCanvasElement, type: string, q?: number): Promise<Blob> {
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? res(b) : rej(new Error("Falha ao gerar imagem"))), type, q),
  );
}

async function pngWithDpi(c: HTMLCanvasElement, dpi: number): Promise<Blob> {
  const blob = await canvasToBlob(c, "image/png");
  const bytes = new Uint8Array(await blob.arrayBuffer());
  return new Blob([setPngDpi(bytes, dpi) as BlobPart], { type: "image/png" });
}

/** Render at real size in bounded 2D tiles, including very wide plotter pages. */
async function renderTiles(
  wMm: number,
  hMm: number,
  dpi: number,
  background: string | null,
  draw: (ctx: CanvasRenderingContext2D) => void,
  onTile: (
    c: HTMLCanvasElement,
    xMm: number,
    yMm: number,
    wMm: number,
    hMm: number,
    xPx: number,
    yPx: number,
  ) => Promise<void> | void,
) {
  const k = dpi / MM_PER_IN;
  const W = Math.round(wMm * k);
  const H = Math.round(hMm * k);
  const tileW = Math.min(MAX_TILE_SIDE_PX, W);
  const tileH = Math.min(MAX_TILE_SIDE_PX, H, Math.max(1, Math.floor(MAX_TILE_PIXELS / tileW)));
  const c = document.createElement("canvas");
  for (let y = 0; y < H; y += tileH) {
    for (let x = 0; x < W; x += tileW) {
      const w = Math.min(tileW, W - x);
      const h = Math.min(tileH, H - y);
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d")!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (background) {
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, w, h);
      } else ctx.clearRect(0, 0, w, h);
      ctx.setTransform(k, 0, 0, k, -x, -y);
      draw(ctx);
      await onTile(c, x / k, y / k, w / k, h / k, x, y);
      await new Promise((r) => setTimeout(r, 0));
    }
  }
}

async function renderFull(
  wMm: number,
  hMm: number,
  dpi: number,
  background: string | null,
  draw: (ctx: CanvasRenderingContext2D) => void,
): Promise<HTMLCanvasElement> {
  const k = dpi / MM_PER_IN;
  const W = Math.round(wMm * k);
  const H = Math.round(hMm * k);
  if (W * H > 120_000_000)
    throw new Error("Imagem grande demais para PNG. Use o PDF ou uma resolução menor.");
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const octx = out.getContext("2d")!;
  await renderTiles(wMm, hMm, dpi, background, draw, (c, _xMm, _yMm, _wMm, _hMm, xPx, yPx) => {
    octx.drawImage(c, xPx, yPx);
  });
  return out;
}

/* ---------------------------------------------------------------- */
/* Pages model (sheets + tiled oversize pieces)                      */
/* ---------------------------------------------------------------- */

export interface ExportPage {
  w: number;
  h: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
  label: string;
}

export function buildPages(
  project: Project,
  opts: { cutLines: boolean; mirror: boolean; tiled: PrintItem[] },
): ExportPage[] {
  const sheet = sheetSize(project);
  const pages: ExportPage[] = [];
  const n = sheetCount(project.print);
  for (let i = 0; i < n; i++) {
    const hasItems =
      project.print.items.some((it) => it.sheetIndex === i) ||
      project.print.scaleCheckPos?.sheetIndex === i;
    if (!hasItems) continue;
    pages.push({
      w: sheet.w,
      h: sheet.h,
      label: `Folha ${i + 1}`,
      draw: (ctx) => renderSheet(ctx, project, i, { cutLines: opts.cutLines, mirror: opts.mirror }),
    });
  }
  for (const item of opts.tiled) {
    const box = itemBox(project, item);
    // Safety guard: If exporting to A4, do NOT slice into 2x2 tiles with overlap text. Fit cleanly on A4!
    if (project.print.sheet === "A4") {
      const isLandscape = box.w >= box.h;
      const pw = isLandscape ? 297 : 210;
      const ph = isLandscape ? 210 : 297;
      const maxW = pw - 6;
      const maxH = ph - 6;
      const fitScale = Math.min(maxW / box.w, maxH / box.h, 1);
      const fitW = box.w * fitScale;
      const fitH = box.h * fitScale;
      const cx = (pw - fitW) / 2;
      const cy = (ph - fitH) / 2;
      pages.push({
        w: pw,
        h: ph,
        label: "Molde centralizado em A4",
        draw: (ctx) => {
          ctx.save();
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, pw, ph);
          if (opts.mirror) {
            ctx.translate(pw, 0);
            ctx.scale(-1, 1);
          }
          ctx.translate(cx, cy);
          if (fitScale < 1) ctx.scale(fitScale, fitScale);
          drawPrintItem(ctx, project, item, { cutLines: opts.cutLines });
          ctx.restore();
        },
      });
      continue;
    }

    const m = project.print.marginMm;
    const ov = project.print.tileOverlapMm;
    const t = tilePages(box.w, box.h, sheet.w, sheet.h, m, ov);
    for (const page of t.pages) {
      pages.push({
        w: sheet.w,
        h: sheet.h,
        label: `Peça grande · L${page.row + 1} C${page.col + 1}`,
        draw: (ctx) =>
          renderTilePage(ctx, project, item, page, m, ov, t, {
            cutLines: opts.cutLines,
            mirror: opts.mirror,
            pageW: sheet.w,
          }),
      });
    }
  }
  return pages;
}

/** Exactly two A4 landscape pages: full-width upper and lower halves of ONE
 * finished mold, cut at its horizontal center. No scaling or overlap. */
export function buildHorizontalA4Pages(
  project: Project,
  opts: { cutLines: boolean; mirror: boolean },
): ExportPage[] {
  const variant = activeVariant(project);
  
  // Base piece size (with bleed if active)
  const baseSize = pieceSize(project, -1);
  const pageW = 297;
  const pageH = 210;
  
  // Horizontal cut: always keep natural horizontal orientation.
  // "Se ele for maior um pouco do que a folha A4, deixe ele no tamanho da A4."
  const maxW = pageW - 6;
  const scale = baseSize.w > maxW ? maxW / baseSize.w : 1;
  
  const item: PrintItem = {
    id: "export-two-halves",
    variantId: variant.id,
    partIndex: -1,
    sheetIndex: 0,
    x: 0,
    y: 0,
    rotation: 0,
    scale,
  };
  const box = itemBox(project, item);
  
  const halfH = box.h / 2;
  const x = Math.max(0, (pageW - box.w) / 2);
  const y = Math.max(0, (pageH - halfH) / 2);

  return (["Parte de cima", "Parte de baixo"] as const).map((label, index) => ({
    w: pageW,
    h: pageH,
    label: `${label} (Folha ${index + 1} de 2)`,
    draw: (ctx) => {
      ctx.save();
      // Ensure clean white background on the physical page
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, pageW, pageH);

      if (opts.mirror) {
        ctx.translate(pageW, 0);
        ctx.scale(-1, 1);
      }

      // Clip strictly to this half's area at 100% scale (no resize, no overlap)
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, box.w, halfH);
      ctx.clip();
      ctx.translate(x, y - index * halfH);
      drawPrintItem(ctx, project, item, { cutLines: opts.cutLines });
      ctx.restore();

      // Linha de emenda no meio, na horizontal: onde juntar as duas folhas
      // A4. Desenha sempre — não só com as linhas de corte ligadas — para a
      // cliente com impressora A4 saber onde colar as metades.
      ctx.save();
      ctx.strokeStyle = "#e11d74";
      ctx.lineWidth = 0.5;
      ctx.setLineDash([4, 3]);
      const seamY = index === 0 ? y + halfH : y;
      ctx.beginPath();
      ctx.moveTo(Math.max(5, x - 10), seamY);
      ctx.lineTo(Math.min(pageW - 5, x + box.w + 10), seamY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = `700 8px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const label = "EMENDA — junte aqui";
      const tw = ctx.measureText(label).width + 8;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(pageW / 2 - tw / 2, seamY - 6, tw, 12);
      ctx.fillStyle = "#e11d74";
      ctx.fillText(label, pageW / 2, seamY + 0.5);
      ctx.restore();

      ctx.restore();
    },
  }));
}

export async function exportPdf(
  project: Project,
  opts: { cutLines: boolean; mirror: boolean; dpi: number; tiled: PrintItem[] },
  onProgress?: (done: number, total: number) => void,
): Promise<Blob> {
  await prepareProject(project);
  const pages = buildPages(project, opts);
  return exportPdfPages(pages, project.name, opts.dpi, onProgress);
}

/** Export pages from one or several projects using the same physical-mm renderer. */
export async function exportPdfPages(
  pages: ExportPage[],
  title: string,
  dpi: number,
  onProgress?: (done: number, total: number) => void,
): Promise<Blob> {
  if (!pages.length) throw new Error("A montagem de impressão está vazia.");
  const { jsPDF } = await import("jspdf");
  let pdf: InstanceType<typeof jsPDF> | null = null;
  let done = 0;
  for (const page of pages) {
    const orientation = page.w > page.h ? "landscape" : "portrait";
    if (!pdf)
      pdf = new jsPDF({ unit: "mm", format: [page.w, page.h], orientation, compress: true });
    else pdf.addPage([page.w, page.h], orientation);
    await renderTiles(page.w, page.h, dpi, "#ffffff", page.draw, (c, xMm, yMm, wMm, hMm) => {
      // Lossless PNG keeps print colors, transparent motifs and fine cut lines.
      // A corrupt/oversized canvas is rejected rather than saved as a black PDF.
      const data = c.toDataURL("image/png");
      if (!data.startsWith("data:image/png;base64,"))
        throw new Error("A imagem não pôde ser processada. Tente exportar novamente.");
      pdf!.addImage(data, "PNG", xMm, yMm, wMm, hMm, undefined, "FAST");
    });
    onProgress?.(++done, pages.length);
  }
  pdf!.setProperties({ title, creator: "Studio de Moldes" });
  return pdf!.output("blob");
}

/** PNG of a single piece (whole artboard or one part) at real size. */
export async function exportPiecePng(
  project: Project,
  variant: Variant,
  opts: {
    dpi: number;
    transparent: boolean;
    mirror: boolean;
    partIndex: number;
    cutLines: boolean;
  },
): Promise<Blob> {
  await prepareProject(project);
  const item: PrintItem = {
    id: "x",
    variantId: variant.id,
    partIndex: opts.partIndex,
    sheetIndex: 0,
    x: 0,
    y: 0,
    rotation: 0,
    scale: 1,
  };
  const box = itemBox(project, item);
  const c = await renderFull(box.w, box.h, opts.dpi, opts.transparent ? null : "#ffffff", (ctx) => {
    if (opts.mirror) {
      ctx.translate(box.w, 0);
      ctx.scale(-1, 1);
    }
    drawPrintItem(ctx, project, item, { cutLines: opts.cutLines });
  });
  return pngWithDpi(c, opts.dpi);
}

export async function exportPagePng(
  page: ExportPage,
  dpi: number,
  transparent: boolean,
): Promise<Blob> {
  const c = await renderFull(page.w, page.h, dpi, transparent ? null : "#ffffff", page.draw);
  return pngWithDpi(c, dpi);
}

export function pixelSize(wMm: number, hMm: number, dpi: number) {
  const k = dpi / MM_PER_IN;
  return { w: Math.round(wMm * k), h: Math.round(hMm * k) };
}

export async function zipBlobs(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  for (const f of files) zip.file(f.name, f.blob);
  return zip.generateAsync({ type: "blob" });
}

/* ---------------------------------------------------------------- */
/* Thumbnails                                                        */
/* ---------------------------------------------------------------- */

export function makeThumbnail(project: Project, maxPx = 320): string {
  const ab = artboardSize(project.template);
  const k = maxPx / Math.max(ab.w, ab.h);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(ab.w * k));
  c.height = Math.max(1, Math.round(ab.h * k));
  const ctx = c.getContext("2d")!;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  renderDesign(ctx, project, {
    variant: activeVariant(project),
    showCut: false,
    showSeam: false,
    whiteBase: true,
    outline: "rgba(225,29,116,0.7)",
    lineMm: 1.5 / k,
  });
  return c.toDataURL("image/webp", 0.8);
}

/* ---------------------------------------------------------------- */
/* Project package (.zip) — editable on another device               */
/* ---------------------------------------------------------------- */

const extFor = (type: string) =>
  type.includes("png")
    ? "png"
    : type.includes("webp")
      ? "webp"
      : type.includes("svg")
        ? "svg"
        : "jpg";

export async function exportProjectPackage(project: Project): Promise<Blob> {
  const { default: JSZip } = await import("jszip");
  const zip = new JSZip();
  const assets: Record<string, string> = {};
  for (const id of projectAssetIds(project)) {
    if (isBuiltinAsset(id)) continue;
    const blob = await getAssetBlob(id);
    if (!blob) continue;
    const name = `assets/${id}.${extFor(blob.type)}`;
    zip.file(name, blob);
    assets[id] = name;
  }
  const families = new Set(projectFonts(project));
  const fonts = (await fontsDb.list()).filter((f) => families.has(f.family));
  const fontIndex = fonts.map((f) => {
    const name = `fonts/${f.id}`;
    zip.file(name, f.blob);
    return { id: f.id, family: f.family, file: name };
  });
  zip.file(
    "projeto.json",
    JSON.stringify(
      { app: "studio-de-moldes", format: 1, project, assets, fonts: fontIndex },
      null,
      2,
    ),
  );
  return zip.generateAsync({ type: "blob", compression: "DEFLATE" });
}

export async function importProjectPackage(file: Blob): Promise<StoredProject> {
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(file);
  const manifestFile = zip.file("projeto.json");
  if (!manifestFile) throw new Error("Este arquivo não é um projeto do Studio de Moldes.");
  const manifest = JSON.parse(await manifestFile.async("string")) as {
    project: Project;
    assets: Record<string, string>;
    fonts: { id: string; family: string; file: string }[];
  };
  for (const [id, path] of Object.entries(manifest.assets ?? {})) {
    const f = zip.file(path);
    if (!f) continue;
    const blob = await f.async("blob");
    const typed = new Blob([blob], {
      type: `image/${path.split(".").pop() === "jpg" ? "jpeg" : path.split(".").pop()}`,
    });
    await addAssetFromBlob(typed, id, id);
  }
  for (const fo of manifest.fonts ?? []) {
    const f = zip.file(fo.file);
    if (!f) continue;
    await storeFontRecord({
      id: fo.id,
      family: fo.family,
      blob: await f.async("blob"),
      createdAt: Date.now(),
    });
  }
  const p = migrateProject(manifest.project);
  return { ...p, id: uid("prj"), updatedAt: Date.now() };
}

