import { useCallback, useMemo, useRef, useState } from "react";
import { autoCompose, balancedRepeatGrid, boundingRadius, composeCopies, findFreeSpot, mod, mulberry32, scatterFixedSize, spreadRepeatGrid, tightenRepeatGrid, variedRotations } from "@/lib/rapport/geometry";
import { uid } from "@/lib/rapport/images";
import { coverWidth, elementSize } from "@/lib/rapport/render";
import type {
  ImageAsset,
  PatternBackground,
  PatternDoc,
  PatternElement,
  PatternSettings,
  Selection,
} from "@/lib/rapport/types";

export const DEFAULT_SETTINGS: PatternSettings = {
  moduleW: 2,
  moduleH: 2,
  cols: 5,
  rows: 5,
  baseColor: "#ffffff",
  transparent: false,
};

/** Initial width for a new single element: the first one fills more of the module. */
export function initialElementWidth(asset: ImageAsset, W: number, H: number, isFirst: boolean) {
  const target = (isFirst ? 0.6 : 0.4) * Math.min(W, H);
  const aspect = asset.width / asset.height;
  // fit the longer side to target
  return aspect >= 1 ? target : target * aspect;
}

/** Places a new element in the freest region of the module, never touching the others. */
export function placeNewElement(asset: ImageAsset, existing: PatternElement[], W: number, H: number): PatternElement {
  const widthCm = initialElementWidth(asset, W, H, existing.length === 0);
  const h = (widthCm * asset.height) / asset.width;
  const placed = existing
    .filter((e) => e.visible)
    .map((e) => {
      const s = elementSize(e);
      return { x: e.x * W, y: e.y * H, r: boundingRadius(s.w, s.h) * 0.7 };
    });
  const spot = findFreeSpot(placed, W, H, boundingRadius(widthCm, h) * 0.7);
  return {
    id: uid(),
    name: asset.name,
    asset,
    x: spot.x / W,
    y: spot.y / H,
    widthCm,
    rotation: 0,
    opacity: 1,
    flipX: false,
    flipY: false,
    visible: true,
  };
}

function backToEditor(d: PatternDoc): PatternDoc {
  if (!d.readyTile) return d;
  return {
    ...d,
    readyTile: null,
    readyTileSourceRepeats: undefined,
    readyTileEdgeTrim: undefined,
    previousModuleSize: null,
    settings: d.previousModuleSize ? { ...d.settings, ...d.previousModuleSize } : d.settings,
  };
}

/** A small accent from a sheet should remain smaller than a large illustration. */
function sheetItems(assets: ImageAsset[]) {
  const areas = assets.map((a) => a.width * a.height);
  const ordered = [...areas].sort((a, b) => a - b);
  const middle = ordered[Math.floor(ordered.length / 2)] || 1;
  return assets.map((a, i) => ({
    aspect: a.width / a.height,
    weight: Math.max(0.3, Math.min(4, Math.pow(areas[i]! / middle, 0.75))),
  }));
}

export function useRapport() {
  const [doc, setDoc] = useState<PatternDoc>({ settings: DEFAULT_SETTINGS, elements: [], background: null, readyTile: null });
  const [selection, setSelection] = useState<Selection>(null);
  // Controls whether the selected handle resizes every copy or only one copy.
  const [scaleScope, setScaleScope] = useState<"all" | "single">("all");
  const [pendingBatch, setPendingBatch] = useState<ImageAsset[]>([]);
  const [lastBatchId, setLastBatchId] = useState<string | null>(null);
  // Overall multiplier for separately uploaded images, whether added one by
  // one or through the batch picker. Single-image edits remain independent.
  const [batchScale, setBatchScaleValue] = useState(1);
  const batchScaleRef = useRef(1);

  /** Completely clear the current artwork and return to the starting editor. */
  function newCollection() {
    setDoc({
      settings: { ...DEFAULT_SETTINGS },
      elements: [],
      background: null,
      readyTile: null,
      readyTileSourceRepeats: undefined,
    readyTileEdgeTrim: undefined,
      previousModuleSize: null,
      sheetSpacingHistory: [],
    });
    setPendingBatch([]);
    setLastBatchId(null);
    batchScaleRef.current = 1;
    setBatchScaleValue(1);
    setSelection(null);
    setScaleScope("all");
  }

  const setSettings = useCallback((patch: Partial<PatternSettings>) => {
    setDoc((d) => {
      const settings = { ...d.settings, ...patch };
      // A finished digital kit must never be stretched when resizing its module.
      if (d.readyTile && (patch.moduleW !== undefined || patch.moduleH !== undefined)) {
        const ratio = d.readyTile.width / d.readyTile.height;
        if (patch.moduleW !== undefined) settings.moduleH = settings.moduleW / ratio;
        else settings.moduleW = settings.moduleH * ratio;
      }
      return { ...d, settings };
    });
  }, []);

  /** Option 3: a complete digital paper must enter ONCE, never into 25 tiny default cells. */
  const setReadyTile = useCallback((asset: ImageAsset, detectedSourceRepeats = 1, edgeTrim = { x: 0, y: 0 }) => {
    setDoc((d) => {
      const old = d.settings;
      const sourceRepeats = Math.max(1, Math.min(10, Math.round(detectedSourceRepeats)));
      // If no smaller repeat was found, still begin with a gentle 2×2 tiling.
      // The customer can enlarge back to one whole tile or shrink further.
      const initialRepeats = Math.max(2, sourceRepeats);
      // Files exported by the app name their true physical size (e.g. 40x40cm).
      // Respect that size, even if another editor mode left a custom grid behind.
      const dimensions = asset.name.match(/(\d+(?:[.,]\d+)?)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*cm/i);
      const namedWidth = dimensions ? Number(dimensions[1]!.replace(",", ".")) : NaN;
      const importedWidth = Number.isFinite(namedWidth) && namedWidth >= 0.1 && namedWidth <= 300
        ? namedWidth
        : old.moduleW * old.cols;
      return {
        ...d,
        readyTile: asset,
        readyTileSourceRepeats: sourceRepeats,
        readyTileEdgeTrim: edgeTrim,
        previousModuleSize: d.readyTile
          ? d.previousModuleSize
          : { moduleW: old.moduleW, moduleH: old.moduleH, cols: old.cols, rows: old.rows },
        settings: {
          ...old,
          // The whole paper keeps its physical size; the repeating sub-tile
          // reproduces the original printed arrangement at its natural scale.
          moduleW: importedWidth / initialRepeats,
          moduleH: ((importedWidth * asset.height) / asset.width) / initialRepeats,
          cols: initialRepeats,
          rows: initialRepeats,
        },
      };
    });
    setSelection(null);
  }, []);

  /** More repeats mean smaller illustrations; fewer repeats enlarge the WHOLE flattened artwork. */
  const setReadyTileRepeats = useCallback((requested: number) => {
    const repetitions = Math.max(1, Math.min(10, Math.round(requested)));
    if (!Number.isFinite(repetitions)) return;
    setDoc((d) => {
      if (!d.readyTile) return d;
      const fullWidth = d.settings.moduleW * d.settings.cols;
      const singleWidth = fullWidth / repetitions;
      return {
        ...d,
        settings: {
          ...d.settings,
          moduleW: singleWidth,
          moduleH: (singleWidth * d.readyTile.height) / d.readyTile.width,
          cols: repetitions,
          rows: repetitions,
        },
      };
    });
  }, []);

  const removeReadyTile = useCallback(() => {
    setDoc(backToEditor);
    setSelection(null);
  }, []);

  /** Option 1: add one element; it joins the existing composition without moving anything. */
  const addElement = useCallback((asset: ImageAsset) => {
    const id = uid();
    setDoc((d) => {
      const editor = backToEditor(d);
      const el = { ...placeNewElement(asset, editor.elements, editor.settings.moduleW, editor.settings.moduleH), id };
      return { ...editor, elements: [...editor.elements, el] };
    });
    setSelection({ type: "element", id });
  }, []);

  const updateElement = useCallback((id: string, patch: Partial<PatternElement>) => {
    setDoc((d) => ({
      ...d,
      elements: d.elements.map((e) => {
        if (e.id !== id) return e;
        const next = { ...e, ...patch };
        next.x = mod(next.x, 1);
        next.y = mod(next.y, 1);
        return next;
      }),
    }));
  }, []);

  /** Resize exactly the copies belonging to the selected single-motif batch. */
  const resizeMultipliedGroup = useCallback((id: string, widthCm: number) => {
    if (!Number.isFinite(widthCm) || widthCm <= 0) return;
    setDoc((d) => {
      const selected = d.elements.find((element) => element.id === id);
      if (!selected || selected.batchOrigin !== "multiplicado" || !selected.batchId || selected.widthCm <= 0) return d;
      const ratio = Math.max(0.01, Math.min(10, widthCm / selected.widthCm));
      return {
        ...d,
        elements: d.elements.map((element) =>
          element.batchOrigin === "multiplicado" && element.batchId === selected.batchId
            ? { ...element, widthCm: Math.max(0.02, element.widthCm * ratio) }
            : element),
      };
    });
  }, []);

  const removeElement = useCallback((id: string) => {
    setDoc((d) => ({ ...d, elements: d.elements.filter((e) => e.id !== id) }));
    setSelection((s) => (s?.type === "element" && s.id === id ? null : s));
  }, []);

  const duplicateElement = useCallback((id: string) => {
    const newId = uid();
    setDoc((d) => {
      const idx = d.elements.findIndex((e) => e.id === id);
      if (idx < 0) return d;
      const src = d.elements[idx];
      if (!src) return d;
      const { batchId: _omit, batchOrigin: _origin, sheetBaseWidthCm: _baseWidth, ...rest } = src;
      void _omit;
      void _origin;
      void _baseWidth;
      const copy: PatternElement = {
        ...rest,
        id: newId,
        name: `${src.name} (cópia)`,
        x: mod(src.x + 0.25, 1),
        y: mod(src.y + 0.25, 1),
      };
      const elements = [...d.elements];
      elements.splice(idx + 1, 0, copy);
      return { ...d, elements };
    });
    setSelection({ type: "element", id: newId });
  }, []);

  /** Turn one selected image into an independently editable, automatically rotated collection. */
  const multiplyElement = useCallback((id: string, requestedCount: number) => {
    const count = Math.max(50, Math.min(200, Math.round(requestedCount)));
    if (!Number.isFinite(count)) return;
    const batchId = uid();
    const seed = Math.floor(Math.random() * 1e9);
    setDoc((d) => {
      const editor = backToEditor(d);
      const source = editor.elements.find((element) => element.id === id);
      if (!source) return d;

      // A second click replaces that motif's previous automatic copies; it does
      // not keep adding another 20 images on top of the existing 20.
      const previousGroupId = source.batchOrigin === "multiplicado" ? source.batchId : null;
      const others = editor.elements.filter((element) => element.id !== id &&
        !(previousGroupId && element.batchOrigin === "multiplicado" && element.batchId === previousGroupId));

      // With a brand-new single motif, compose across the full visible canvas
      // instead of putting 20 tiny copies into EACH of the default 5x5 cells.
      // The physical print dimensions stay exactly the same; other artwork
      // and all existing cartela workflows keep their previous layout.
      const grid = editor.settings;
      const allW = grid.moduleW * grid.cols;
      const allH = grid.moduleH * grid.rows;
      const useWholeCanvas = others.length === 0 && (grid.cols > 1 || grid.rows > 1) && allW <= 300 && allH <= 300;
      const settings = useWholeCanvas
        ? { ...grid, moduleW: allW, moduleH: allH, cols: 1, rows: 1 }
        : grid;
      const W = settings.moduleW;
      const H = settings.moduleH;
      const obstacles = others.filter((element) => element.visible).map((element) => {
        const size = elementSize(element);
        return { x: element.x * W, y: element.y * H, r: boundingRadius(size.w, size.h) * 0.8 };
      });
      const positions = composeCopies(source.asset.width / source.asset.height, count, W, H, mulberry32(seed), obstacles);
      const { batchId: _previousBatch, batchOrigin: _previousOrigin, sheetBaseWidthCm: _previousWidth, ...base } = source;
      void _previousBatch;
      void _previousOrigin;
      void _previousWidth;
      const copies: PatternElement[] = positions.map((placement, i) => ({
        ...base,
        id: i === 0 ? id : uid(),
        name: i === 0 ? source.name : `${source.name} (cópia ${i + 1})`,
        ...placement,
        visible: true,
        batchId,
        batchOrigin: "multiplicado",
      }));
      return { ...editor, settings, elements: [...others, ...copies] };
    });
    setLastBatchId(batchId);
    batchScaleRef.current = 1;
    setBatchScaleValue(1);
    setScaleScope("all");
    // Start with the complete composition visible, not with resize handles
    // on one motif (which previously invited accidental giant copies).
    setSelection(null);
  }, []);

  /** dir = +1 brings forward (up), -1 sends backward. */
  const moveLayer = useCallback((id: string, dir: 1 | -1) => {
    setDoc((d) => {
      const idx = d.elements.findIndex((e) => e.id === id);
      const to = idx + dir;
      if (idx < 0 || to < 0 || to >= d.elements.length) return d;
      const elements = [...d.elements];
      const a = elements[idx]!;
      elements[idx] = elements[to]!;
      elements[to] = a;
      return { ...d, elements };
    });
  }, []);

  const setBackground = useCallback((asset: ImageAsset) => {
    setDoc((d) => {
      const editor = backToEditor(d);
      const prev = editor.background;
      const bg: PatternBackground = {
        asset,
        widthCm: coverWidth(asset.width, asset.height, editor.settings.moduleW, editor.settings.moduleH),
        rotation: prev?.rotation ?? 0,
        opacity: prev?.opacity ?? 1,
        offsetX: 0,
        offsetY: 0,
        flipX: prev?.flipX ?? false,
        flipY: prev?.flipY ?? false,
        visible: true,
      };
      return { ...editor, background: bg };
    });
    setSelection({ type: "background" });
  }, []);

  const updateBackground = useCallback((patch: Partial<PatternBackground>) => {
    setDoc((d) => {
      if (!d.background) return d;
      const next = { ...d.background, ...patch };
      next.offsetX = mod(next.offsetX + 0.5, 1) - 0.5;
      next.offsetY = mod(next.offsetY + 0.5, 1) - 0.5;
      return { ...d, background: next };
    });
  }, []);

  const removeBackground = useCallback(() => {
    setDoc((d) => ({ ...d, background: null }));
    setSelection((s) => (s?.type === "background" ? null : s));
  }, []);

  /** Option 2 */
  const addToBatch = useCallback((assets: ImageAsset[]) => {
    setPendingBatch((p) => [...p, ...assets]);
  }, []);

  const removeFromBatch = useCallback((id: string) => {
    setPendingBatch((p) => p.filter((a) => a.id !== id));
  }, []);

  const createComposition = useCallback(() => {
    if (pendingBatch.length === 0) return;
    const batchId = uid();
    const seed = Math.floor(Math.random() * 1e9);
    setDoc((d) => {
      const editor = backToEditor(d);
      const W = editor.settings.moduleW;
      const H = editor.settings.moduleH;
      const existing = editor.elements
        .filter((e) => e.visible)
        .map((e) => {
          const s = elementSize(e);
          return { x: e.x * W, y: e.y * H, r: boundingRadius(s.w, s.h) * 0.8 };
        });
      const fill = editor.elements.length > 0 ? 0.35 : 0.5;
      const placements = autoCompose(
        pendingBatch.map((a) => ({ aspect: a.width / a.height })),
        W,
        H,
        mulberry32(seed),
        existing,
        fill,
      );
      const created: PatternElement[] = pendingBatch.map((asset, i) => ({
        id: uid(),
        name: asset.name,
        asset,
        ...placements[i]!,
        opacity: 1,
        flipX: false,
        flipY: false,
        visible: true,
        batchId,
      }));
      return { ...editor, elements: [...editor.elements, ...created] };
    });
    setLastBatchId(batchId);
    batchScaleRef.current = 1;
    setBatchScaleValue(1);
    setPendingBatch([]);
    setSelection(null);
  }, [pendingBatch]);

  /** Resize all separately uploaded motifs without touching a transparent cartela. */
  const setBatchScale = useCallback((value: number) => {
    const nextScale = Math.max(0.3, Math.min(3, Math.round(value * 100) / 100));
    if (!Number.isFinite(nextScale)) return;
    const ratio = nextScale / batchScaleRef.current;
    batchScaleRef.current = nextScale;
    setDoc((d) => ({
      ...d,
      elements: d.elements.map((e) => e.batchOrigin !== "cartela"
        ? { ...e, widthCm: Math.max(0.02, e.widthCm * ratio) }
        : e),
    }));
    setBatchScaleValue(nextScale);
  }, []);

  /** A transparent sticker sheet enters Option 2 as a delicate ready composition. */
  const composeSheet = useCallback((assets: ImageAsset[]) => {
    if (!assets.length) return;
    const batchId = uid();
    const seed = Math.floor(Math.random() * 1e9);
    setDoc((d) => {
      const editor = backToEditor(d);
      // The initial 2 × 2 cm module is much too small for a whole sticker sheet.
      // Expand only an untouched default module; respect dimensions set by the user.
      const expandDefault = editor.elements.length === 0 &&
        editor.settings.moduleW === DEFAULT_SETTINGS.moduleW &&
        editor.settings.moduleH === DEFAULT_SETTINGS.moduleH;
      const suggestedSize = Math.max(12, Math.min(24, Math.round(Math.sqrt(assets.length) * 3.5)));
      const baseW = expandDefault ? suggestedSize : editor.settings.moduleW;
      const baseH = expandDefault ? suggestedSize : editor.settings.moduleH;
      const originalSettings = { ...editor.settings, moduleW: baseW, moduleH: baseH };
      // Start in a balanced 4×4 layout. Five repeats looked crowded, while
      // spreading repeatedly all the way to 1×1 looked far too sparse.
      // Only change the grid when no other illustration would be affected.
      const space = editor.elements.length === 0
        ? spreadRepeatGrid(baseW, baseH, originalSettings.cols, originalSettings.rows, 1)
        : originalSettings;
      const settings = { ...originalSettings, ...space };
      const W = settings.moduleW;
      const H = settings.moduleH;
      const background = (W !== editor.settings.moduleW || H !== editor.settings.moduleH) && editor.background
        ? { ...editor.background, widthCm: coverWidth(editor.background.asset.width, editor.background.asset.height, W, H) }
        : editor.background;
      const existing = editor.elements
        .filter((e) => e.visible)
        .map((e) => {
          const s = elementSize(e);
          return { x: e.x * W, y: e.y * H, r: boundingRadius(s.w, s.h) * 0.8 };
        });
      // Determine physical illustration sizes from the original module. Their size
      // must NOT increase just because we created more empty space between them.
      const originalSizes = autoCompose(sheetItems(assets), baseW, baseH, mulberry32(seed), [], existing.length ? 0.38 : 0.60);
      const widths = originalSizes.map((placement) => placement.widthCm * 1.3);
      const placements = scatterFixedSize(
        assets.map((a, i) => ({ aspect: a.width / a.height, widthCm: widths[i]! })),
        W,
        H,
        mulberry32(seed + 1),
        existing,
      );
      const elements: PatternElement[] = assets.map((asset, i) => ({
        id: uid(),
        name: asset.name,
        asset,
        ...placements[i]!,
        sheetBaseWidthCm: widths[i]! / 1.3,
        opacity: 1,
        flipX: false,
        flipY: false,
        visible: true,
        batchId,
        batchOrigin: "cartela",
      }));
      return { ...editor, settings, background, elements: [...editor.elements, ...elements], sheetSpacingHistory: [] };
    });
    setLastBatchId(batchId);
    batchScaleRef.current = 1;
    setBatchScaleValue(1);
    setSelection(null);
  }, []);

  /** Resize every item from the latest sheet together, preserving its proportions. */
  const setSheetScale = useCallback((value: number) => {
    const scale = Math.max(0.7, Math.min(3, Math.round(value * 10) / 10));
    setDoc((d) => {
      if (d.readyTile) return d;
      const id = [...d.elements].reverse().find((e) => e.batchOrigin === "cartela" && e.batchId)?.batchId;
      if (!id) return d;
      return {
        ...d,
        elements: d.elements.map((e) => e.batchId === id && e.batchOrigin === "cartela"
          ? { ...e, sheetBaseWidthCm: e.sheetBaseWidthCm ?? e.widthCm, widthCm: (e.sheetBaseWidthCm ?? e.widthCm) * scale }
          : e),
      };
    });
  }, []);

  /** Move all sheet motifs apart or closer without changing their real size. */
  function changeSheetSpacing(direction: "spread" | "tighten" | "balanced") {
    const seed = Math.floor(Math.random() * 1e9);
    setDoc((d) => {
      if (d.readyTile) return d;
      const latest = [...d.elements].reverse().find((e) => e.batchOrigin === "cartela" && e.batchId);
      if (!latest || d.elements.some((e) => e.batchId !== latest.batchId)) return d;
      const layout = direction === "spread"
        ? spreadRepeatGrid(d.settings.moduleW, d.settings.moduleH, d.settings.cols, d.settings.rows)
        : direction === "tighten"
          ? tightenRepeatGrid(d.settings.moduleW, d.settings.moduleH, d.settings.cols, d.settings.rows)
          : balancedRepeatGrid(d.settings.moduleW, d.settings.moduleH, d.settings.cols, d.settings.rows);
      if (layout.cols === d.settings.cols && layout.rows === d.settings.rows) return d;
      const placements = scatterFixedSize(
        d.elements.map((e) => ({ aspect: e.asset.width / e.asset.height, widthCm: e.widthCm })),
        layout.moduleW,
        layout.moduleH,
        mulberry32(seed),
      );
      const background = d.background
        ? { ...d.background, widthCm: coverWidth(d.background.asset.width, d.background.asset.height, layout.moduleW, layout.moduleH) }
        : null;
      const snapshot = {
        batchId: latest.batchId!,
        grid: {
          moduleW: d.settings.moduleW,
          moduleH: d.settings.moduleH,
          cols: d.settings.cols,
          rows: d.settings.rows,
        },
        positions: d.elements.map((e) => ({ id: e.id, x: e.x, y: e.y, rotation: e.rotation })),
      };
      return {
        ...d,
        settings: { ...d.settings, ...layout },
        background,
        elements: d.elements.map((e, i) => ({ ...e, x: placements[i]!.x, y: placements[i]!.y, rotation: placements[i]!.rotation })),
        sheetSpacingHistory: [...(d.sheetSpacingHistory ?? []).slice(-14), snapshot],
      };
    });
    setSelection(null);
  }

  function spreadSheet() {
    changeSheetSpacing("spread");
  }

  /** Lets the user recover even when no prior undo snapshot exists. */
  function tightenSheet() {
    changeSheetSpacing("tighten");
  }

  /** Restore a balanced four-repeat layout from any previous spacing limit. */
  function resetSheetSpacing() {
    changeSheetSpacing("balanced");
  }

  /** Restore one spacing step, including the previous positions and print grid. */
  function undoSheetSpacing() {
    setDoc((d) => {
      const history = d.sheetSpacingHistory ?? [];
      const previous = history[history.length - 1];
      if (!previous || d.readyTile) return d;
      const lastSheet = [...d.elements].reverse().find((e) => e.batchOrigin === "cartela" && e.batchId);
      if (lastSheet?.batchId !== previous.batchId) return { ...d, sheetSpacingHistory: [] };
      const positions = new Map(previous.positions.map((p) => [p.id, p]));
      const background = d.background
        ? { ...d.background, widthCm: coverWidth(d.background.asset.width, d.background.asset.height, previous.grid.moduleW, previous.grid.moduleH) }
        : null;
      return {
        ...d,
        settings: { ...d.settings, ...previous.grid },
        background,
        elements: d.elements.map((e) => {
          const pos = positions.get(e.id);
          return pos ? { ...e, x: pos.x, y: pos.y, rotation: pos.rotation } : e;
        }),
        sheetSpacingHistory: history.slice(0, -1),
      };
    });
    setSelection(null);
  }

  /** New distribution of the last batch; pictures and other elements stay untouched. */
  const regenerateComposition = useCallback(() => {
    if (!lastBatchId) return;
    const seed = Math.floor(Math.random() * 1e9);
    setDoc((d) => {
      const W = d.settings.moduleW;
      const H = d.settings.moduleH;
      const batch = d.elements.filter((e) => e.batchId === lastBatchId);
      if (batch.length === 0) return d;
      const others = d.elements
        .filter((e) => e.batchId !== lastBatchId && e.visible)
        .map((e) => {
          const s = elementSize(e);
          return { x: e.x * W, y: e.y * H, r: boundingRadius(s.w, s.h) * 0.8 };
        });
      const rand = mulberry32(seed);
      const placements = scatterFixedSize(
        batch.map((e) => ({ aspect: e.asset.width / e.asset.height, widthCm: e.widthCm })),
        W, H, rand, others,
      );
      const newAngles = batch.some((e) => e.batchOrigin === "multiplicado")
        ? variedRotations(batch.length, rand)
        : null;
      const byId = new Map(batch.map((e, i) => [e.id, {
        ...placements[i]!,
        ...(newAngles ? { rotation: newAngles[i]! } : {}),
      }]));
      return {
        ...d,
        elements: d.elements.map((e) => (byId.has(e.id) ? { ...e, ...byId.get(e.id)! } : e)),
      };
    });
  }, [lastBatchId]);

  const hasBatch = useMemo(
    () => !doc.readyTile && !!lastBatchId && doc.elements.some((e) => e.batchId === lastBatchId),
    [lastBatchId, doc.elements, doc.readyTile],
  );
  const hasSeparateBatch = !doc.readyTile && doc.elements.filter((e) => e.batchOrigin !== "cartela").length > 1;

  const lastSheet = [...doc.elements].reverse().find((e) => e.batchOrigin === "cartela" && e.batchId);
  const hasSheet = !doc.readyTile && !!lastSheet;
  const canChangeSheetSpacing = hasSheet && !!lastSheet && doc.elements.every((e) => e.batchId === lastSheet.batchId);
  const spreadLayout = spreadRepeatGrid(doc.settings.moduleW, doc.settings.moduleH, doc.settings.cols, doc.settings.rows);
  const canSpreadSheet = canChangeSheetSpacing &&
    (spreadLayout.cols !== doc.settings.cols || spreadLayout.rows !== doc.settings.rows);
  const canTightenSheet = canChangeSheetSpacing &&
    (doc.settings.cols < 5 || doc.settings.rows < 5);
  const canResetSheetSpacing = canChangeSheetSpacing &&
    (doc.settings.cols !== 4 || doc.settings.rows !== 4);
  const spacingHistory = doc.sheetSpacingHistory ?? [];
  const canUndoSheetSpacing = hasSheet && (doc.sheetSpacingHistory?.length ?? 0) > 0 &&
    spacingHistory[spacingHistory.length - 1]?.batchId === lastSheet?.batchId;
  const sheetScale = lastSheet ? lastSheet.widthCm / (lastSheet.sheetBaseWidthCm ?? lastSheet.widthCm) : 1;

  const selectedElement =
    selection?.type === "element" ? (doc.elements.find((e) => e.id === selection.id) ?? null) : null;

  return {
    doc,
    newCollection,
    selection,
    setSelection,
    selectedElement,
    scaleScope,
    setScaleScope,
    setSettings,
    addElement,
    updateElement,
    resizeMultipliedGroup,
    removeElement,
    duplicateElement,
    multiplyElement,
    moveLayer,
    setBackground,
    updateBackground,
    removeBackground,
    setReadyTile,
    setReadyTileRepeats,
    removeReadyTile,
    pendingBatch,
    addToBatch,
    removeFromBatch,
    createComposition,
    composeSheet,
    setSheetScale,
    spreadSheet,
    tightenSheet,
    resetSheetSpacing,
    undoSheetSpacing,
    sheetScale,
    batchScale,
    setBatchScale,
    hasSeparateBatch,
    hasSheet,
    canSpreadSheet,
    canTightenSheet,
    canResetSheetSpacing,
    canUndoSheetSpacing,
    regenerateComposition,
    hasBatch,
  };
}

export type RapportStore = ReturnType<typeof useRapport>;
