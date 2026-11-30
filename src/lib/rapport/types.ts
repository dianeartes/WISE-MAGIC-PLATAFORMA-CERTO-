/** A loaded picture. `original` is kept untouched for export; `preview` is a lighter copy for editing. */
export interface ImageAsset {
  id: string;
  name: string;
  /** Object URL or remote URL, used for thumbnails. */
  src: string;
  original: HTMLImageElement;
  preview: CanvasImageSource;
  width: number;
  height: number;
}

/** A graphic element. Position is stored as a fraction (0–1) of the module, size in centimetres. */
export interface PatternElement {
  id: string;
  name: string;
  asset: ImageAsset;
  x: number;
  y: number;
  widthCm: number;
  rotation: number;
  opacity: number;
  flipX: boolean;
  flipY: boolean;
  visible: boolean;
  /** Set when the element was created by the automatic batch composition. */
  batchId?: string;
  /** Sheet batches keep the original relative motif sizes on recompose. */
  batchOrigin?: "cartela" | "multiplicado";
  /** Original automatic size, before applying the whole-sheet scale slider. */
  sheetBaseWidthCm?: number;
}

export interface PatternBackground {
  asset: ImageAsset;
  /** Width of one copy of the paper, in cm (height follows the image proportion). */
  widthCm: number;
  rotation: number;
  opacity: number;
  /** Offset as a fraction of the module. */
  offsetX: number;
  offsetY: number;
  flipX: boolean;
  flipY: boolean;
  visible: boolean;
}

export interface PatternSettings {
  moduleW: number;
  moduleH: number;
  cols: number;
  rows: number;
  baseColor: string;
  transparent: boolean;
}

export type Selection = { type: "element"; id: string } | { type: "background" } | null;

export interface PatternDoc {
  settings: PatternSettings;
  elements: PatternElement[];
  background: PatternBackground | null;
  /** Complete artwork to repeat edge-to-edge, as an alternative to the element editor. */
  readyTile: ImageAsset | null;
  /** Number of identical repeats already baked into a ready-made kit (detected, not separated). */
  readyTileSourceRepeats?: number;
  /** Minimal white border trim used only for ready-made kit repetition. */
  readyTileEdgeTrim?: { x: number; y: number };
  /** Module dimensions to restore when leaving the finished-artwork mode. */
  previousModuleSize?: Pick<PatternSettings, "moduleW" | "moduleH" | "cols" | "rows"> | null;
  /** Previous grid/placements, so each extra spacing step can be undone exactly. */
  sheetSpacingHistory?: Array<{
    batchId: string;
    grid: Pick<PatternSettings, "moduleW" | "moduleH" | "cols" | "rows">;
    positions: Array<{ id: string; x: number; y: number; rotation: number }>;
  }>;
}
