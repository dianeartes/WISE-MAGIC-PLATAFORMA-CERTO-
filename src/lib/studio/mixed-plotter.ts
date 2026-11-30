import { exportPdfPages, prepareProject, type ExportPage } from "./exporter";
import { autoArrange, pieceSize, SCALE_CHECK_BOX, SHEETS } from "./layout";
import { drawPrintItem, drawScaleCheck } from "./render";
import type { PrintItem, Project } from "./types";

export type PlotterKind = "plotter60" | "plotter100" | "plotter150";

export interface PlotterChoice {
  projectId: string;
  variantId: string;
  quantity: number;
}

export interface PlotterOptions {
  kind: PlotterKind;
  marginMm: number;
  spacingMm: number;
  cutLines: boolean;
  mirror: boolean;
  scaleCheck: boolean;
}

interface MixedPiece {
  id: string;
  project: Project;
  variantId: string;
  w: number;
  h: number;
}

/** Keep every saved project and original dimension independent in a combined layout. */
export function buildMixedPlotter(
  projects: Project[],
  selected: PlotterChoice[],
  options: PlotterOptions,
): { pages: ExportPage[]; oversize: string[]; pieceCount: number } {
  const sheet = SHEETS[options.kind]!;
  const byId = new Map(projects.map((p) => [p.id, p]));
  const pieces: MixedPiece[] = [];
  for (const choice of selected) {
    const project = byId.get(choice.projectId);
    if (!project) continue;
    const variantId = project.variants.some((v) => v.id === choice.variantId)
      ? choice.variantId
      : project.activeVariantId;
    const size = pieceSize(project, -1);
    for (let i = 0; i < Math.min(50, Math.max(1, Math.floor(choice.quantity))); i++) {
      pieces.push({
        id: `${project.id}:${variantId}:${i}`,
        project,
        variantId,
        w: size.w,
        h: size.h,
      });
    }
  }
  const sizes = pieces.map((p) => ({ id: p.id, w: p.w, h: p.h }));
  if (pieces.length && options.scaleCheck) sizes.unshift({ id: "__check", ...SCALE_CHECK_BOX });
  const result = autoArrange(
    sizes,
    sheet,
    options.marginMm,
    options.spacingMm,
    true,
  );
  const byPiece = new Map(pieces.map((p) => [p.id, p]));
  const byPage = new Map<number, typeof result.placements>();
  for (const placement of result.placements) {
    const arr = byPage.get(placement.sheetIndex) ?? [];
    arr.push(placement);
    byPage.set(placement.sheetIndex, arr);
  }
  const pages: ExportPage[] = [...byPage.entries()]
    .sort(([a], [b]) => a - b)
    .map(([index, placements]) => ({
      w: sheet.w,
      h: sheet.h,
      label: `Plotter ${index + 1}`,
      draw: (ctx: CanvasRenderingContext2D) => {
        ctx.save();
        if (options.mirror) {
          ctx.translate(sheet.w, 0);
          ctx.scale(-1, 1);
        }
        for (const placement of placements) {
          if (placement.id === "__check") {
            drawScaleCheck(ctx, placement.x, placement.y);
            continue;
          }
          const piece = byPiece.get(placement.id);
          if (!piece) continue;
          const printItem: PrintItem = {
            id: piece.id,
            variantId: piece.variantId,
            partIndex: -1,
            sheetIndex: index,
            x: placement.x,
            y: placement.y,
            rotation: placement.rotation,
            scale: 1,
          };
          drawPrintItem(ctx, piece.project, printItem, { cutLines: options.cutLines });
        }
        ctx.restore();
      },
    }));
  return {
    pages,
    oversize: result.oversize.filter((id) => id !== "__check").map((id) => byPiece.get(id)?.project.name ?? id),
    pieceCount: pieces.length,
  };
}

export async function exportMixedPlotterPdf(
  projects: Project[],
  selected: PlotterChoice[],
  options: PlotterOptions,
  dpi: number,
  onProgress?: (done: number, total: number) => void,
): Promise<Blob> {
  const layout = buildMixedPlotter(projects, selected, options);
  if (!layout.pieceCount) throw new Error("Selecione pelo menos um projeto para a plotter.");
  if (layout.oversize.length)
    throw new Error(`Estas artes não cabem sem reduzir: ${layout.oversize.join(", ")}. Selecione uma plotter mais larga.`);
  await Promise.all(projects.filter((p) => selected.some((s) => s.projectId === p.id)).map(prepareProject));
  return exportPdfPages(layout.pages, "Montagem de vários projetos para plotter", dpi, onProgress);
}
