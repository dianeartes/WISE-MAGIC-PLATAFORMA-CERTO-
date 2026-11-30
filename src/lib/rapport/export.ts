import { setJpegDpi, setPngDpi } from "./dpi";
import { pdfTiles } from "./pdf-tiles";
import { prepareElementForExport, renderPattern } from "./render";
import type { PatternDoc } from "./types";

export type ExportFormat = "png" | "jpg" | "pdf";
export type ExportMode = "module" | "stamp" | "full";

export interface ExportOptions {
  format: ExportFormat;
  mode: ExportMode;
  dpi: number;
  /** final size in cm (stamp mode) */
  widthCm: number;
  heightCm: number;
}

export const MAX_SIDE = 16384;
export const MAX_AREA = 200_000_000;
/** Full-image JPEG/PNG encoding requires a large contiguous bitmap in memory. */
export const MAX_RASTER_SIDE = 8192;
// A 6,201 × 6,201 print at 300 DPI needs ~38.5 MP. It fits under the
// browser's practical 8,192px side limit, unlike the 100cm+ rasters that
// previously exhausted memory. Keep a margin for encoding/canvas copies.
export const MAX_RASTER_AREA = 48_000_000;

/**
 * A cropped rectangle is not a rapport unless BOTH sides contain complete
 * repeating modules. Pick the closest whole-number grid to the requested
 * print aspect ratio. Its final height follows the exact grid ratio rather
 * than stretching motifs or cutting them in half at the exported border.
 */
export function seamlessStampGrid(doc: PatternDoc, widthCm: number, heightCm: number) {
  const W = doc.settings.moduleW;
  const H = doc.settings.moduleH;
  const wantedCols = Math.max(1, widthCm / W);
  const wantedRows = Math.max(1, heightCm / H);
  const aspect = widthCm / heightCm;
  const maxCols = Math.min(64, Math.max(8, Math.ceil(wantedCols) + 3));
  const maxRows = Math.min(64, Math.max(8, Math.ceil(wantedRows) + 3));
  let best = { cols: 1, rows: 1, score: Infinity };

  for (let cols = 1; cols <= maxCols; cols++) {
    for (let rows = 1; rows <= maxRows; rows++) {
      const cellAspect = (W * cols) / (H * rows);
      const ratioError = Math.abs(Math.log(cellAspect / aspect));
      const sizePenalty = Math.abs(Math.log(cols / wantedCols)) + Math.abs(Math.log(rows / wantedRows));
      const score = ratioError * 16 + sizePenalty * 0.32 + cols * rows * 0.002;
      if (score < best.score) best = { cols, rows, score };
    }
  }

  return { cols: best.cols, rows: best.rows, w: best.cols * W, h: best.rows * H };
}

export function exportPixelSize(doc: PatternDoc, o: ExportOptions) {
  const wcm = o.mode === "module" ? doc.settings.moduleW : o.widthCm;
  const world = exportWorldSize(doc, o);
  // The entire preview fits the chosen print width without cropping or
  // stretching its motifs. Stamp mode also ends on complete repeat boundaries.
  const hcm = o.mode === "module"
    ? doc.settings.moduleH
    : (wcm * world.h) / world.w;
  const ppc = o.dpi / 2.54;
  return { wcm, hcm, ppc, w: Math.max(1, Math.round(wcm * ppc)), h: Math.max(1, Math.round(hcm * ppc)) };
}

/** The world area used for rendering, distinct from the printed size for full preview. */
export function exportWorldSize(doc: PatternDoc, o: ExportOptions) {
  if (o.mode === "full") {
    return {
      w: doc.settings.moduleW * doc.settings.cols,
      h: doc.settings.moduleH * doc.settings.rows,
    };
  }
  if (o.mode === "stamp") {
    const grid = seamlessStampGrid(doc, o.widthCm, o.heightCm);
    return { w: grid.w, h: grid.h };
  }
  return { w: doc.settings.moduleW, h: doc.settings.moduleH };
}

export function exportTooLarge(w: number, h: number, format: ExportFormat = "png") {
  if (w > MAX_SIDE || h > MAX_SIDE || w * h > MAX_AREA) return true;
  return format !== "pdf" && (w > MAX_RASTER_SIDE || h > MAX_RASTER_SIDE || w * h > MAX_RASTER_AREA);
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("blob"))), type, quality),
  );
}

/** Renders the pattern at the physical size × DPI (no screenshot, no editor guides). */
export async function exportPattern(doc: PatternDoc, o: ExportOptions): Promise<{ blob: Blob; filename: string }> {
  const { wcm, hcm, w, h } = exportPixelSize(doc, o);
  if (exportTooLarge(w, h, o.format)) throw new Error("too-large");
  const world = exportWorldSize(doc, o);
  const ppc = w / world.w; // full mode fits the entire multi-repeat preview
  const printPpc = w / wcm; // physical print density for PDF page placement

  const base = `rapport-${o.mode === "module" ? "modulo" : o.mode === "full" ? "estampa-inteira" : "estampa"}-${fmt(wcm)}x${fmt(hcm)}cm-${o.dpi}dpi`;

  if (o.format === "pdf") {
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({
      unit: "cm",
      format: [wcm, hcm],
      orientation: wcm >= hcm ? "landscape" : "portrait",
      compress: true,
      precision: 12,
    });

    // Each tile is rendered directly from the original full-quality elements.
    // Avoids making one gigantic JPEG/canvas, a common reason browsers crash or
    // leave a black page when the user exports a large repeat at 300+ DPI.
    const tileCanvas = document.createElement("canvas");
    for (const tile of pdfTiles(w, h)) {
      tileCanvas.width = tile.width;
      tileCanvas.height = tile.height;
      const tileContext = tileCanvas.getContext("2d");
      if (!tileContext) throw new Error("canvas");
      renderPattern(tileContext, doc, {
        ppc,
        rect: {
          x0: tile.x / ppc,
          y0: tile.y / ppc,
          x1: (tile.x + tile.width) / ppc,
          y1: (tile.y + tile.height) / ppc,
        },
        quality: "export",
        forceOpaque: true,
      });
      const jpegData = tileCanvas.toDataURL("image/jpeg", 0.98);
      pdf.addImage(jpegData, "JPEG", tile.x / printPpc, tile.y / printPpc, tile.width / printPpc, tile.height / printPpc);
    }
    return { blob: pdf.output("blob"), filename: `${base}.pdf` };
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");

  // Keep the progressive high-quality resize for typical exports, but do not
  // allocate dozens of huge intermediate element canvases for very large JPGs.
  const prepared = new Map<string, HTMLCanvasElement>();
  const visible = doc.elements.filter((el) => el.visible);
  const preparedArea = visible.reduce((total, el) => {
    const width = el.widthCm * ppc;
    const height = width * el.asset.height / el.asset.width;
    return total + width * height;
  }, 0);
  // At 38–48 MP, favour one final bitmap rather than retaining additional
  // prepared canvases alongside it. Rendering uses the original assets.
  if (w * h <= 24_000_000 && preparedArea <= 8_000_000) {
    for (const el of visible) prepared.set(el.id, prepareElementForExport(el, ppc));
  }

  renderPattern(ctx, doc, {
    ppc,
    rect: { x0: 0, y0: 0, x1: world.w, y1: world.h },
    quality: "export",
    forceOpaque: o.format !== "png",
    prepared,
  });

  if (o.format === "png") {
    const blob = await canvasToBlob(canvas, "image/png");
    const bytes = setPngDpi(new Uint8Array(await blob.arrayBuffer()), o.dpi);
    return { blob: new Blob([bytes as BlobPart], { type: "image/png" }), filename: `${base}.png` };
  }

  const jpg = await canvasToBlob(canvas, "image/jpeg", 1);
  const jpgBytes = setJpegDpi(new Uint8Array(await jpg.arrayBuffer()), o.dpi);
  return { blob: new Blob([jpgBytes as BlobPart], { type: "image/jpeg" }), filename: `${base}.jpg` };
}

const fmt = (n: number) => String(Math.round(n * 100) / 100).replace(".", ",");

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
