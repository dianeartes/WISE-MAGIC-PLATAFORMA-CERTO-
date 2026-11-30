/**
 * Pure geometry for the rapport (seamless repeat) system.
 * World coordinates are centimetres, origin at the top-left of the first module.
 */

export interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const mod = (a: number, n: number) => ((a % n) + n) % n;

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Half of the diagonal: radius of the circle containing a rotated w×h box. */
export const boundingRadius = (w: number, h: number) => Math.hypot(w, h) / 2;

/**
 * Every periodic copy (period W×H) of a shape centred on (cx, cy) with bounding radius r
 * that can touch `rect`. Each copy is returned as integer offsets (i, j) in modules.
 */
export function periodicOffsets(
  cx: number,
  cy: number,
  r: number,
  W: number,
  H: number,
  rect: Rect,
): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const i0 = Math.ceil((rect.x0 - r - cx) / W);
  const i1 = Math.floor((rect.x1 + r - cx) / W);
  const j0 = Math.ceil((rect.y0 - r - cy) / H);
  const j1 = Math.floor((rect.y1 + r - cy) / H);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) out.push([i, j]);
  return out;
}

/** Is point (px, py) inside a w×h box centred at (cx, cy) rotated by `rotDeg`? */
export function pointInRotatedRect(
  px: number,
  py: number,
  cx: number,
  cy: number,
  w: number,
  h: number,
  rotDeg: number,
) {
  const a = (-rotDeg * Math.PI) / 180;
  const dx = px - cx;
  const dy = py - cy;
  const lx = dx * Math.cos(a) - dy * Math.sin(a);
  const ly = dx * Math.sin(a) + dy * Math.cos(a);
  return Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2;
}

/** Shortest distance between two points on a torus of size W×H (the repeat). */
export function torusDistance(ax: number, ay: number, bx: number, by: number, W: number, H: number) {
  let dx = Math.abs(ax - bx) % W;
  let dy = Math.abs(ay - by) % H;
  dx = Math.min(dx, W - dx);
  dy = Math.min(dy, H - dy);
  return Math.hypot(dx, dy);
}

export interface Placed {
  /** centre in cm, inside the module */
  x: number;
  y: number;
  r: number;
}

/**
 * Best free spot inside a W×H module for a new shape of radius r, keeping the repeat in mind.
 * Returns the centre in cm. With no existing shapes, returns the module centre.
 */
export function findFreeSpot(existing: Placed[], W: number, H: number, r: number, steps = 16) {
  if (existing.length === 0) return { x: W / 2, y: H / 2 };
  let best = { x: W / 2, y: H / 2 };
  let bestScore = -Infinity;
  for (let j = 0; j < steps; j++) {
    for (let i = 0; i < steps; i++) {
      const x = ((i + 0.5) / steps) * W;
      const y = ((j + 0.5) / steps) * H;
      let score = Infinity;
      for (const p of existing) {
        score = Math.min(score, torusDistance(x, y, p.x, p.y, W, H) - p.r - r);
      }
      if (score > bestScore + 1e-9) {
        bestScore = score;
        best = { x, y };
      }
    }
  }
  return best;
}

/** Deterministic pseudo-random generator so a composition can be reproduced in tests. */
export function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ComposeItem {
  /** width / height of the picture */
  aspect: number;
  /** Optional relative area, to keep small sheet stickers smaller than large ones. */
  weight?: number;
}

export interface ComposePlacement {
  x: number; // fraction of module
  y: number; // fraction of module
  widthCm: number;
  rotation: number;
}

/**
 * Automatic distribution of a batch inside the module.
 * Sizes are chosen so the batch covers roughly `fill` of the module area,
 * then each piece is placed by best-candidate sampling on the torus to avoid heavy overlaps.
 */
export function autoCompose(
  items: ComposeItem[],
  W: number,
  H: number,
  rand: () => number,
  existing: Placed[] = [],
  fill = 0.5,
): ComposePlacement[] {
  const n = items.length;
  if (n === 0) return [];
  const totalWeight = items.reduce((sum, it) => sum + (it.weight ?? 1), 0);
  const targetArea = (fill * W * H) / totalWeight;
  // Larger pieces first so they get the best room.
  const order = items
    .map((it, idx) => {
      const variation = 0.85 + rand() * 0.3;
      const area = targetArea * (it.weight ?? 1) * variation * variation;
      const w = Math.min(Math.sqrt(area * it.aspect), W * 0.9);
      const h = w / it.aspect;
      const hClamped = Math.min(h, H * 0.9);
      const wFinal = hClamped * it.aspect;
      return { idx, w: wFinal, h: hClamped };
    })
    .sort((a, b) => b.w * b.h - a.w * a.h);

  const placed: Placed[] = [...existing];
  const result: ComposePlacement[] = new Array(n);
  const candidates = 40;
  for (const it of order) {
    const r = boundingRadius(it.w, it.h) * 0.8;
    let best = { x: rand() * W, y: rand() * H };
    let bestScore = -Infinity;
    for (let c = 0; c < candidates; c++) {
      const x = rand() * W;
      const y = rand() * H;
      let score = Infinity;
      for (const p of placed) score = Math.min(score, torusDistance(x, y, p.x, p.y, W, H) - p.r - r);
      if (placed.length === 0) score = 0;
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
    }
    placed.push({ x: best.x, y: best.y, r });
    result[it.idx] = {
      x: best.x / W,
      y: best.y / H,
      widthCm: it.w,
      rotation: Math.round((rand() - 0.5) * 60),
    };
  }
  return result;
}

/**
 * Distribute rotations over the whole circle instead of the subtle +/-30 degrees
 * used by ordinary sticker-sheet composition. With 5+ copies there are bows
 * pointing up, sideways and upside down, not just slightly tilted duplicates.
 */
export function variedRotations(count: number, rand: () => number): number[] {
  const directions = Array.from({ length: count }, (_, i) => (i % 8) * 45);
  for (let i = directions.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [directions[i], directions[j]] = [directions[j]!, directions[i]!];
  }
  return directions.map((angle) => {
    const jitter = Math.round((rand() - 0.5) * 24);
    return mod(angle + jitter + 180, 360) - 180;
  });
}

/** Copies of ONE image: exact same artwork, distributed across the seamless torus. */
export function composeCopies(
  aspect: number,
  count: number,
  W: number,
  H: number,
  rand: () => number,
  existing: Placed[] = [],
): ComposePlacement[] {
  const total = clamp(Math.round(count), 2, 200);
  // Copies of the same illustration must start at the SAME physical size.
  // A variation in autoCompose made some bows much larger than their siblings.
  const safeAspect = Math.max(0.01, aspect);
  // More negative space keeps rotated motifs from touching their neighbours.
  const targetArea = (0.22 * W * H) / total;
  const widthCm = Math.max(0.01, Math.min(
    Math.sqrt(targetArea * safeAspect), W * 0.9, H * 0.9 * safeAspect,
  ));
  // Preserve the obstacle-aware mode for other possible callers.
  if (existing.length) {
    const placed = scatterFixedSize(
      Array.from({ length: total }, () => ({ aspect: safeAspect, widthCm })),
      W, H, rand, existing,
    );
    const rotations = variedRotations(total, rand);
    return placed.map((placement, i) => ({ ...placement, rotation: rotations[i]! }));
  }
  // Organized half-drop print: alternating staggered rows, equal spacing and
  // minimal natural jitter. Only single-motif multiplication uses this layout.
  const rows = Math.max(1, Math.round(Math.sqrt((total * H) / W)));
  const colsByRow = Array.from({ length: rows }, () => Math.floor(total / rows));
  const extra = total % rows;
  for (let i = 0; i < extra; i++) {
    const targetRow = Math.floor(((i + 0.5) * rows) / extra);
    colsByRow[targetRow] = (colsByRow[targetRow] ?? 0) + 1;
  }
  const rowHeight = H / rows;
  const placements: ComposePlacement[] = [];
  for (let row = 0; row < rows; row++) {
    const countInRow = colsByRow[row]!;
    const colWidth = W / countInRow;
    for (let col = 0; col < countInRow; col++) {
      const shift = (row % 2) * colWidth * 0.5;
      const x = mod((col + 0.5) * colWidth + shift + (rand() - 0.5) * colWidth * 0.04, W);
      const y = mod((row + 0.5) * rowHeight + (rand() - 0.5) * rowHeight * 0.02, H);
      placements.push({ x: x / W, y: y / H, widthCm, rotation: 0 });
    }
  }
  const rotations = variedRotations(total, rand);
  return placements.map((placement, i) => ({ ...placement, rotation: rotations[i]! }));
}

/**
 * Distribute elements at their existing physical sizes, instead of changing their
 * scale to fill the available space. This lets a sticker sheet breathe when its
 * repeat module grows; the outer edges still join seamlessly on the torus.
 */
export function scatterFixedSize(
  items: Array<{ aspect: number; widthCm: number }>,
  W: number,
  H: number,
  rand: () => number,
  existing: Placed[] = [],
): ComposePlacement[] {
  const order = items
    .map((item, idx) => {
      const w = Math.max(0.01, item.widthCm);
      const h = w / Math.max(0.01, item.aspect);
      return { idx, w, h, r: boundingRadius(w, h) * 0.78 };
    })
    .sort((a, b) => b.w * b.h - a.w * a.h);
  const placed: Placed[] = [...existing];
  const result: ComposePlacement[] = new Array(items.length);

  for (const item of order) {
    let best = { x: rand() * W, y: rand() * H };
    let bestScore = -Infinity;
    // With a full illustrated sheet, the extra samples noticeably reduce
    // clusters and awkward tangencies between neighbouring illustrations.
    for (let candidate = 0; candidate < 160; candidate++) {
      const x = rand() * W;
      const y = rand() * H;
      let clearance = Infinity;
      for (const other of placed) {
        clearance = Math.min(clearance, torusDistance(x, y, other.x, other.y, W, H) - other.r - item.r);
      }
      if (clearance > bestScore) {
        bestScore = clearance;
        best = { x, y };
      }
    }
    placed.push({ ...best, r: item.r });
    result[item.idx] = {
      x: best.x / W,
      y: best.y / H,
      widthCm: item.w,
      rotation: Math.round((rand() - 0.5) * 24),
    };
  }
  return result;
}

/** More room per motif while preserving the overall physical print dimensions. */
export function spreadRepeatGrid(W: number, H: number, cols: number, rows: number, steps = 1) {
  const printW = W * cols;
  const printH = H * rows;
  const nextCols = Math.max(Math.ceil(printW / 300), cols - steps, 1);
  const nextRows = Math.max(Math.ceil(printH / 300), rows - steps, 1);
  return {
    moduleW: printW / nextCols,
    moduleH: printH / nextRows,
    cols: nextCols,
    rows: nextRows,
  };
}

/** Move motifs closer by restoring repeat columns/rows, without resizing them. */
export function tightenRepeatGrid(W: number, H: number, cols: number, rows: number, steps = 1) {
  const printW = W * cols;
  const printH = H * rows;
  // The default canvas uses at most five repeats. Do not unexpectedly shrink
  // existing grids that a user has manually configured above that amount.
  const nextCols = Math.min(Math.max(5, cols), cols + steps);
  const nextRows = Math.min(Math.max(5, rows), rows + steps);
  return {
    moduleW: printW / nextCols,
    moduleH: printH / nextRows,
    cols: nextCols,
    rows: nextRows,
  };
}

/** Recover a readable middle-ground layout regardless of previous spacing steps. */
export function balancedRepeatGrid(W: number, H: number, cols: number, rows: number) {
  return {
    moduleW: (W * cols) / 4,
    moduleH: (H * rows) / 4,
    cols: 4,
    rows: 4,
  };
}
