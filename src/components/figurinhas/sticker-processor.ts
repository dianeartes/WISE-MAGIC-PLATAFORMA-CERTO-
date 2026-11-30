export interface Sticker {
  id: number;
  dataUrl: string;
  blob: Blob;
  width: number;
  height: number;
}

export interface ProcessOptions {
  onProgress?: (pct: number, message: string) => void;
  minArea?: number;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

async function imageBitmapFromFile(file: File): Promise<ImageBitmap> {
  return await createImageBitmap(file);
}

function canvasFromBitmap(bmp: ImageBitmap): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bmp, 0, 0);
  return canvas;
}

function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))),
      'image/png',
    );
  });
}

// Detecta cor média das bordas da imagem para definir o fundo.
function sampleEdgeStats(data: Uint8ClampedArray, width: number, height: number) {
  let sumL = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let count = 0;
  let brightSamples = 0;

  const addSample = (x: number, y: number) => {
    const off = (y * width + x) * 4;
    const a = data[off + 3];
    if (a < 16) return;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sumL += luma;
    sumR += r;
    sumG += g;
    sumB += b;
    count++;
    if (luma > 230) brightSamples++;
  };

  const step = Math.max(1, Math.round(Math.min(width, height) / 200));
  for (let x = 0; x < width; x += step) {
    addSample(x, 0);
    addSample(x, height - 1);
  }
  for (let y = 0; y < height; y += step) {
    addSample(0, y);
    addSample(width - 1, y);
  }

  const avgLuma = count ? sumL / count : 0;
  const brightRatio = count ? brightSamples / count : 0;
  return {
    avgLuma,
    brightRatio,
    avgR: count ? sumR / count : 0,
    avgG: count ? sumG / count : 0,
    avgB: count ? sumB / count : 0,
  };
}

function sampleTransparencyStats(
  data: Uint8ClampedArray,
  width: number,
  height: number,
) {
  const total = width * height;
  let transparent = 0;
  let edge = 0;
  let edgeTransparent = 0;

  const addEdge = (x: number, y: number) => {
    edge++;
    if (data[(y * width + x) * 4 + 3] < 24) edgeTransparent++;
  };

  for (let i = 0; i < total; i++) {
    if (data[i * 4 + 3] < 24) transparent++;
  }
  for (let x = 0; x < width; x++) {
    addEdge(x, 0);
    addEdge(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    addEdge(0, y);
    addEdge(width - 1, y);
  }

  return {
    transparentRatio: transparent / total,
    edgeTransparentRatio: edge ? edgeTransparent / edge : 0,
  };
}

// Preenchimento a partir das bordas: marca todos pixels alcançáveis
// que "parecem fundo". Assim, tudo o que sobrar é figurinha (inteira,
// com borda branca e nome incluídos).
function floodBackground(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  backgroundIsBright: boolean,
  backgroundColor?: { r: number; g: number; b: number },
): Uint8Array {
  const total = width * height;
  const bg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBgPixel = (idx: number): boolean => {
    const off = idx * 4;
    const a = data[off + 3];
    if (a < 16) return true;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const min = Math.min(r, g, b);
    const max = Math.max(r, g, b);
    const chroma = max - min;

    if (backgroundIsBright) {
      // Fundo claro/branco: só quase-branco puro é fundo, para não comer bordas.
      return luma >= 240 && min >= 225 && chroma <= 18;
    }
    // Fundo escuro: precisa parecer com a cor das bordas da imagem. Isso evita
    // que cabelo, olhos e contornos pretos da própria figurinha sejam comidos.
    const dr = r - (backgroundColor?.r ?? 0);
    const dg = g - (backgroundColor?.g ?? 0);
    const db = b - (backgroundColor?.b ?? 0);
    const distance = Math.sqrt(dr * dr + dg * dg + db * db);
    return luma < 38 && chroma <= 30 && distance < 36;
  };

  const enqueue = (idx: number) => {
    if (bg[idx]) return;
    if (!isBgPixel(idx)) return;
    bg[idx] = 1;
    queue[tail++] = idx;
  };

  for (let x = 0; x < width; x++) {
    enqueue(x);
    enqueue((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    enqueue(y * width);
    enqueue(y * width + width - 1);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % width;
    const y = (idx - x) / width;
    if (x > 0) enqueue(idx - 1);
    if (x + 1 < width) enqueue(idx + 1);
    if (y > 0) enqueue(idx - width);
    if (y + 1 < height) enqueue(idx + width);
  }

  return bg;
}

interface Component {
  id: number;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  area: number;
}

function labelForeground(
  bg: Uint8Array,
  width: number,
  height: number,
  minArea: number,
) {
  const total = width * height;
  const labels = new Int32Array(total);
  const queue = new Int32Array(total);
  const components: Component[] = [];
  let nextId = 1;

  for (let start = 0; start < total; start++) {
    if (bg[start] || labels[start]) continue;

    const id = nextId++;
    let head = 0;
    let tail = 0;
    let area = 0;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;

    labels[start] = id;
    queue[tail++] = start;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;
      area++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      // 8-conectado para não deixar cantos da borda fragmentarem.
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const ni = ny * width + nx;
          if (!bg[ni] && !labels[ni]) {
            labels[ni] = id;
            queue[tail++] = ni;
          }
        }
      }
    }

    if (area >= minArea) {
      components.push({ id, minX, minY, maxX, maxY, area });
    } else {
      for (let i = 0; i < tail; i++) labels[queue[i]] = 0;
    }
  }

  return { labels, components };
}

// Igual a labelForeground, mas com 4-conectividade — evita que bordas
// brancas de figurinhas vizinhas se colem por um único pixel diagonal.
function labelForeground4(
  bg: Uint8Array,
  width: number,
  height: number,
  minArea: number,
) {
  const total = width * height;
  const labels = new Int32Array(total);
  const queue = new Int32Array(total);
  const components: Component[] = [];
  let nextId = 1;

  for (let start = 0; start < total; start++) {
    if (bg[start] || labels[start]) continue;
    const id = nextId++;
    let head = 0;
    let tail = 0;
    let area = 0;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    labels[start] = id;
    queue[tail++] = start;
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % width;
      const y = (idx - x) / width;
      area++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x > 0) {
        const ni = idx - 1;
        if (!bg[ni] && !labels[ni]) { labels[ni] = id; queue[tail++] = ni; }
      }
      if (x + 1 < width) {
        const ni = idx + 1;
        if (!bg[ni] && !labels[ni]) { labels[ni] = id; queue[tail++] = ni; }
      }
      if (y > 0) {
        const ni = idx - width;
        if (!bg[ni] && !labels[ni]) { labels[ni] = id; queue[tail++] = ni; }
      }
      if (y + 1 < height) {
        const ni = idx + width;
        if (!bg[ni] && !labels[ni]) { labels[ni] = id; queue[tail++] = ni; }
      }
    }
    if (area >= minArea) {
      components.push({ id, minX, minY, maxX, maxY, area });
    } else {
      for (let i = 0; i < tail; i++) labels[queue[i]] = 0;
    }
  }
  return { labels, components };
}

function readingOrder(a: Component, b: Component, imageHeight: number) {
  const rowTolerance = Math.max(24, Math.round(imageHeight * 0.03));
  if (Math.abs(a.minY - b.minY) > rowTolerance) return a.minY - b.minY;
  return a.minX - b.minX;
}

function foregroundToBackground(foreground: Uint8Array): Uint8Array {
  const bg = new Uint8Array(foreground.length);
  for (let i = 0; i < foreground.length; i++) bg[i] = foreground[i] ? 0 : 1;
  return bg;
}

function buildAlphaCoreMask(
  data: Uint8ClampedArray,
  total: number,
  alphaThreshold: number,
): Uint8Array {
  const foreground = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    if (data[i * 4 + 3] >= alphaThreshold) foreground[i] = 1;
  }
  return foreground;
}

type PixelBelongs = (idx: number, componentId: number) => boolean;
type ValleyCut = { start: number; end: number; score: number };
type AxisCut = ValleyCut & { axis: 'x' | 'y' };

function isVisualDetailPixel(
  data: Uint8ClampedArray,
  idx: number,
  alphaThreshold: number,
): boolean {
  const off = idx * 4;
  if (data[off + 3] < alphaThreshold) return false;
  const r = data[off];
  const g = data[off + 1];
  const b = data[off + 2];
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  // Exclui a borda branca da busca de corte. Assim, quando duas bordas brancas
  // encostam, o corte ainda é guiado pelo vão real entre os desenhos/textos.
  return luma < 238 || chroma > 18;
}

function componentFromBox(
  id: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  width: number,
  belongs: PixelBelongs,
  minArea: number,
): Component | null {
  let area = 0;
  let realMinX = width;
  let realMinY = Number.MAX_SAFE_INTEGER;
  let realMaxX = 0;
  let realMaxY = 0;

  for (let y = minY; y <= maxY; y++) {
    const row = y * width;
    for (let x = minX; x <= maxX; x++) {
      const idx = row + x;
      if (!belongs(idx, id)) continue;
      area++;
      if (x < realMinX) realMinX = x;
      if (x > realMaxX) realMaxX = x;
      if (y < realMinY) realMinY = y;
      if (y > realMaxY) realMaxY = y;
    }
  }

  if (area < minArea || realMinX > realMaxX || realMinY > realMaxY) return null;

  return {
    id,
    minX: realMinX,
    minY: realMinY,
    maxX: realMaxX,
    maxY: realMaxY,
    area,
  };
}

function findValleyCut(
  c: Component,
  width: number,
  belongs: PixelBelongs,
  axis: 'x' | 'y',
  projectionBelongs: PixelBelongs = belongs,
  aggressive = false,
): ValleyCut | null {
  const boxW = c.maxX - c.minX + 1;
  const boxH = c.maxY - c.minY + 1;
  const major = axis === 'x' ? boxW : boxH;
  const cross = axis === 'x' ? boxH : boxW;
  if (major < 96 || cross < 48) return null;

  const projection = new Int32Array(major);
  const fullProjection = new Int32Array(major);
  for (let y = c.minY; y <= c.maxY; y++) {
    const row = y * width;
    for (let x = c.minX; x <= c.maxX; x++) {
      const idx = row + x;
      const projectedIndex = axis === 'x' ? x - c.minX : y - c.minY;
      if (belongs(idx, c.id)) fullProjection[projectedIndex]++;
      if (projectionBelongs(idx, c.id)) projection[projectedIndex]++;
    }
  }

  const margin = Math.max(8, Math.round(major * 0.06));
  // Em modo agressivo (caixa muito alongada) aceitamos costuras mais largas
  // porque temos certeza estatística que são duas figurinhas encostadas.
  const maxCount = aggressive
    ? Math.max(2, Math.round(cross * 0.3))
    : Math.max(2, Math.round(cross * 0.24));
  const averageFillRatio = c.area / (major * cross);
  const maxFullSeamRatio = aggressive
    ? Math.min(0.18, Math.max(0.07, averageFillRatio * 0.42))
    : Math.min(0.045, Math.max(0.018, averageFillRatio * 0.18));
  let best: ValleyCut | null = null;
  let start = -1;
  let sum = 0;

  const finish = (end: number) => {
    if (start < 0) return;
    const size = end - start + 1;
    const center = (start + end) / 2;
    const leftMajor = start;
    const rightMajor = major - end - 1;
    let fullSum = 0;
    for (let i = start; i <= end; i++) fullSum += fullProjection[i];
    const fullSeamRatio = fullSum / size / cross;
    if (leftMajor < 36 || rightMajor < 36) {
      start = -1;
      sum = 0;
      return;
    }
    if (fullSeamRatio > maxFullSeamRatio) {
      start = -1;
      sum = 0;
      return;
    }
    const avg = sum / size;
    const avgRatio = avg / cross;
    const centerBias = Math.abs(center - major / 2) / major;
    const score = avgRatio + centerBias * 0.015 - Math.min(size, 18) * 0.001;
    const currentBest = best;
    if (!currentBest || score < currentBest.score) best = { start, end, score };
    start = -1;
    sum = 0;
  };

  for (let i = margin; i < major - margin; i++) {
    if (projection[i] <= maxCount) {
      if (start < 0) start = i;
      sum += projection[i];
    } else {
      finish(i - 1);
    }
  }
  finish(major - margin - 1);

  if (aggressive) {
    for (let i = margin; i < major - margin; i++) {
      const detailRatio = projection[i] / cross;
      const fullRatio = fullProjection[i] / cross;
      const sideBalance = Math.min(i, major - i - 1) / major;
      if (detailRatio > 0.18 || fullRatio > 0.2 || sideBalance < 0.2) continue;
      const centerBias = Math.abs(i - major / 2) / major;
      const score = detailRatio + fullRatio * 0.18 + centerBias * 0.012;
      const currentBest = best;
      if (!currentBest || score < currentBest.score) {
        best = { start: i, end: i, score };
      }
    }
  }

  const winner = best as ValleyCut | null;
  if (winner === null) return null;

  const maxScore = aggressive
    ? Math.min(0.32, Math.max(0.14, averageFillRatio * 0.85))
    : Math.min(0.24, Math.max(0.08, averageFillRatio * 0.62));
  if (winner.score > maxScore) return null;
  return winner;
}

function countPixelsInBox(
  c: Component,
  width: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
  belongs: PixelBelongs,
): number {
  let count = 0;
  for (let y = minY; y <= maxY; y++) {
    const row = y * width;
    for (let x = minX; x <= maxX; x++) {
      if (belongs(row + x, c.id)) count++;
    }
  }
  return count;
}

function findNarrowNeckCut(
  c: Component,
  width: number,
  belongs: PixelBelongs,
): ValleyCut | null {
  const boxW = c.maxX - c.minX + 1;
  const boxH = c.maxY - c.minY + 1;
  if (boxH / boxW < 1.55 || boxH / boxW >= 2.2) return null;

  const rows = new Int32Array(boxH);
  for (let y = c.minY; y <= c.maxY; y++) {
    const row = y * width;
    for (let x = c.minX; x <= c.maxX; x++) {
      if (belongs(row + x, c.id)) rows[y - c.minY]++;
    }
  }

  const start = Math.round(boxH * 0.3);
  const end = Math.round(boxH * 0.7);
  let position = start;
  for (let y = start + 1; y <= end; y++) {
    if (rows[y] < rows[position]) position = y;
  }

  const neckRatio = rows[position] / boxW;
  let upperPeak = 0;
  let lowerPeak = 0;
  for (let y = Math.max(0, position - Math.round(boxH * 0.24)); y < position; y++) {
    upperPeak = Math.max(upperPeak, rows[y] / boxW);
  }
  for (let y = position + 1; y <= Math.min(boxH - 1, position + Math.round(boxH * 0.24)); y++) {
    lowerPeak = Math.max(lowerPeak, rows[y] / boxW);
  }

  if (
    neckRatio > 0.46 ||
    upperPeak < 0.44 ||
    lowerPeak < 0.44 ||
    neckRatio > Math.min(upperPeak, lowerPeak) * 0.7
  ) {
    return null;
  }

  const contrast = neckRatio / Math.max(0.01, Math.min(upperPeak, lowerPeak));
  const visualGapOffset = Math.max(2, Math.round(boxH * 0.025));
  const visualGap = Math.min(end, position + visualGapOffset);
  return { start: visualGap, end: visualGap, score: neckRatio * contrast };
}

function splitComponentByValleys(
  c: Component,
  width: number,
  height: number,
  belongs: PixelBelongs,
  minArea: number,
  projectionBelongs: PixelBelongs = belongs,
  depth = 0,
): Component[] {
  if (depth >= 6) return [c];

  const boxW = c.maxX - c.minX + 1;
  const boxH = c.maxY - c.minY + 1;
  const ratio = Math.max(boxW / boxH, boxH / boxW);
  const verticalStackCount = Math.round(boxH / Math.max(1, boxW * 1.28));

  if (boxH / boxW >= 2.2 && verticalStackCount >= 2) {
    const cuts: number[] = [];
    let previous = 0;
    for (let part = 1; part < verticalStackCount; part++) {
      const target = Math.round((boxH * part) / verticalStackCount);
      const radius = Math.max(12, Math.round((boxH / verticalStackCount) * 0.16));
      let bestPosition = target;
      let bestScore = Number.POSITIVE_INFINITY;
      for (
        let position = Math.max(previous + 36, target - radius);
        position <= Math.min(boxH - 37, target + radius);
        position++
      ) {
        let detail = 0;
        let full = 0;
        const y = c.minY + position;
        const row = y * width;
        for (let x = c.minX; x <= c.maxX; x++) {
          const idx = row + x;
          if (belongs(idx, c.id)) full++;
          if (projectionBelongs(idx, c.id)) detail++;
        }
        const score = detail + full * 0.2 + Math.abs(position - target) * 0.03;
        if (score < bestScore) {
          bestScore = score;
          bestPosition = position;
        }
      }
      cuts.push(bestPosition);
      previous = bestPosition;
    }

    const forcedParts: Component[] = [];
    let startY = c.minY;
    for (const relativeEnd of [...cuts, boxH - 1]) {
      const endY = c.minY + relativeEnd;
      const part = componentFromBox(
        c.id,
        c.minX,
        startY,
        c.maxX,
        endY,
        width,
        belongs,
        Math.max(90, Math.round(minArea * 0.28)),
      );
      if (part) forcedParts.push(part);
      startY = endY + 1;
    }
    if (forcedParts.length === verticalStackCount) return forcedParts;
  }

  const aggressive = ratio >= 1.9;

  const vertical = findValleyCut(c, width, belongs, 'x', projectionBelongs, aggressive);
  const horizontalValley = findValleyCut(
    c,
    width,
    belongs,
    'y',
    projectionBelongs,
    aggressive,
  );
  const horizontalNeck = findNarrowNeckCut(c, width, belongs);
  const horizontal =
    horizontalNeck && (!horizontalValley || horizontalNeck.score < horizontalValley.score)
      ? horizontalNeck
      : horizontalValley;
  const wide = boxW / boxH >= 1.18;
  const tall = boxH / boxW >= 1.18;
  const gridLike =
    vertical !== null &&
    horizontal !== null &&
    vertical.score <= (aggressive ? 0.28 : 0.22) &&
    horizontal.score <= (aggressive ? 0.28 : 0.22);
  let cut: AxisCut | null = null;

  const maxAxisScore = aggressive ? 0.32 : 0.24;
  if (wide && vertical && vertical.score <= maxAxisScore) {
    cut = { axis: 'x', start: vertical.start, end: vertical.end, score: vertical.score };
  } else if (tall && horizontal && horizontal.score <= maxAxisScore) {
    cut = { axis: 'y', start: horizontal.start, end: horizontal.end, score: horizontal.score };
  } else if (gridLike && vertical && horizontal) {
    cut =
      vertical.score <= horizontal.score
        ? { axis: 'x', start: vertical.start, end: vertical.end, score: vertical.score }
        : { axis: 'y', start: horizontal.start, end: horizontal.end, score: horizontal.score };
  }

  if (!cut) return [c];

  const minSplitArea = Math.max(90, Math.round(minArea * 0.28));
  const cutMid = Math.round((cut.start + cut.end) / 2);
  const firstBox =
    cut.axis === 'x'
      ? {
          minX: c.minX,
          minY: c.minY,
          maxX: c.minX + cutMid,
          maxY: c.maxY,
        }
      : {
          minX: c.minX,
          minY: c.minY,
          maxX: c.maxX,
          maxY: c.minY + cutMid,
        };
  const secondBox =
    cut.axis === 'x'
      ? {
          minX: c.minX + cutMid + 1,
          minY: c.minY,
          maxX: c.maxX,
          maxY: c.maxY,
        }
      : {
          minX: c.minX,
          minY: c.minY + cutMid + 1,
          maxX: c.maxX,
          maxY: c.maxY,
        };

  const detailTotal = Math.max(
    1,
    countPixelsInBox(
      c,
      width,
      c.minX,
      c.minY,
      c.maxX,
      c.maxY,
      projectionBelongs,
    ),
  );
  const firstDetail = countPixelsInBox(
    c,
    width,
    firstBox.minX,
    firstBox.minY,
    firstBox.maxX,
    firstBox.maxY,
    projectionBelongs,
  );
  const secondDetail = countPixelsInBox(
    c,
    width,
    secondBox.minX,
    secondBox.minY,
    secondBox.maxX,
    secondBox.maxY,
    projectionBelongs,
  );
  const detailFraction = aggressive ? 0.1 : 0.12;
  const minDetailSide = Math.max(24, Math.round(detailTotal * detailFraction));
  if (firstDetail < minDetailSide || secondDetail < minDetailSide) return [c];

  const first = componentFromBox(
    c.id,
    firstBox.minX,
    firstBox.minY,
    firstBox.maxX,
    firstBox.maxY,
    width,
    belongs,
    minSplitArea,
  );
  const second = componentFromBox(
    c.id,
    secondBox.minX,
    secondBox.minY,
    secondBox.maxX,
    secondBox.maxY,
    width,
    belongs,
    minSplitArea,
  );

  if (!first || !second) return [c];

  return [
    ...splitComponentByValleys(
      first,
      width,
      height,
      belongs,
      minArea,
      projectionBelongs,
      depth + 1,
    ),
    ...splitComponentByValleys(
      second,
      width,
      height,
      belongs,
      minArea,
      projectionBelongs,
      depth + 1,
    ),
  ];
}

function splitMergedStickers(
  components: Component[],
  width: number,
  height: number,
  belongs: PixelBelongs,
  minArea: number,
  projectionBelongs: PixelBelongs = belongs,
): Component[] {
  return components
    .flatMap((c) => splitComponentByValleys(c, width, height, belongs, minArea, projectionBelongs))
    .sort((a, b) => readingOrder(a, b, height));
}

function boxGap(a: Component, b: Component) {
  const dx = Math.max(0, Math.max(a.minX, b.minX) - Math.min(a.maxX, b.maxX) - 1);
  const dy = Math.max(0, Math.max(a.minY, b.minY) - Math.min(a.maxY, b.maxY) - 1);
  return { dx, dy, distance: Math.hypot(dx, dy) };
}

function overlapRatio(aMin: number, aMax: number, bMin: number, bMax: number) {
  const overlap = Math.max(0, Math.min(aMax, bMax) - Math.max(aMin, bMin) + 1);
  const smallest = Math.max(1, Math.min(aMax - aMin + 1, bMax - bMin + 1));
  return overlap / smallest;
}

function mergeNearbyStickerParts<T extends Component>(
  components: T[],
  imageWidth: number,
  imageHeight: number,
) {
  const parent = components.map((_, index) => index);
  const find = (index: number): number => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    while (parent[index] !== index) {
      const next = parent[index];
      parent[index] = root;
      index = next;
    }
    return root;
  };
  const unite = (a: number, b: number) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  };

  const imageScale = Math.sqrt(imageWidth * imageHeight);

  for (let i = 0; i < components.length; i++) {
    const a = components[i];
    const aW = a.maxX - a.minX + 1;
    const aH = a.maxY - a.minY + 1;
    const aMaxSide = Math.max(aW, aH);
    for (let j = i + 1; j < components.length; j++) {
      const b = components[j];
      const bW = b.maxX - b.minX + 1;
      const bH = b.maxY - b.minY + 1;
      const bMaxSide = Math.max(bW, bH);
      const smallerArea = Math.min(a.area, b.area);
      const largerArea = Math.max(a.area, b.area);
      const areaRatio = smallerArea / Math.max(1, largerArea);
      const smallerSide = Math.min(aMaxSide, bMaxSide);
      const gap = boxGap(a, b);
      const xOverlap = overlapRatio(a.minX, a.maxX, b.minX, b.maxX);
      const yOverlap = overlapRatio(a.minY, a.maxY, b.minY, b.maxY);
      const closeTinyAccessory =
        areaRatio <= 0.34 &&
        gap.distance <= Math.max(10, Math.min(42, smallerSide * 0.75, imageScale * 0.018));
      const closeLabelOrLooseDetail =
        areaRatio <= 0.52 &&
        gap.distance <= Math.max(8, Math.min(30, imageScale * 0.014)) &&
        ((gap.dy > 0 && gap.dx === 0 && xOverlap >= 0.38) ||
          (gap.dx > 0 && gap.dy === 0 && yOverlap >= 0.55));

      if (closeTinyAccessory || closeLabelOrLooseDetail) unite(i, j);
    }
  }

  const rootToId = new Map<number, number>();
  for (let i = 0; i < components.length; i++) {
    const root = find(i);
    rootToId.set(root, Math.min(rootToId.get(root) ?? components[i].id, components[i].id));
  }

  const groups = new Map<number, Component>();
  const labelMap = new Map<number, number>();
  for (let i = 0; i < components.length; i++) {
    const root = find(i);
    const c = components[i];
    const id = rootToId.get(root) ?? c.id;
    labelMap.set(c.id, id);
    const current = groups.get(id);
    if (!current) {
      groups.set(id, { ...c, id });
    } else {
      current.minX = Math.min(current.minX, c.minX);
      current.minY = Math.min(current.minY, c.minY);
      current.maxX = Math.max(current.maxX, c.maxX);
      current.maxY = Math.max(current.maxY, c.maxY);
      current.area += c.area;
    }
  }

  return {
    components: Array.from(groups.values()).sort((a, b) => readingOrder(a, b, imageHeight)),
    labelMap,
  };
}

export async function processImage(
  file: File,
  opts: ProcessOptions = {},
): Promise<Sticker[]> {
  const { onProgress, minArea = 2500 } = opts;
  onProgress?.(6, 'Preparando imagem...');

  const bmp = await imageBitmapFromFile(file);
  const srcCanvas = canvasFromBitmap(bmp);
  const width = srcCanvas.width;
  const height = srcCanvas.height;
  const ctx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Não foi possível ler a imagem selecionada.');

  const source = ctx.getImageData(0, 0, width, height);
  const data = source.data;
  const total = width * height;

  const transparency = sampleTransparencyStats(data, width, height);
  const hasTransparentBackground =
    transparency.edgeTransparentRatio > 0.35 || transparency.transparentRatio > 0.18;

  if (hasTransparentBackground) {
    onProgress?.(20, 'Separando pela transparência...');

    const visibleAlpha = 20;
    const labelAlpha = 128;
    const labelForegroundMask = buildAlphaCoreMask(data, total, labelAlpha);

    onProgress?.(42, 'Encontrando cada figurinha...');
    const clusterBg = foregroundToBackground(labelForegroundMask);
    const { labels: clusterLabels, components: clusters } = labelForeground4(
      clusterBg,
      width,
      height,
      Math.max(80, Math.round(minArea * 0.35)),
    );

    {
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;
      for (let i = 0; i < total; i++) {
        if (clusterLabels[i]) queue[tail++] = i;
      }
      const neigh = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const;
      while (head < tail) {
        const idx = queue[head++];
        const id = clusterLabels[idx];
        const x = idx % width;
        const y = (idx - x) / width;
        for (const [dx, dy] of neigh) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const ni = ny * width + nx;
          if (clusterLabels[ni]) continue;
          if (data[ni * 4 + 3] < visibleAlpha) continue;
          clusterLabels[ni] = id;
          queue[tail++] = ni;
        }
      }
    }

    type Cluster = Component & { realArea: number; detailArea: number };
    const clusterMap = new Map<number, Cluster>();
    for (const c of clusters) {
      clusterMap.set(c.id, {
        id: c.id,
        minX: width,
        minY: height,
        maxX: 0,
        maxY: 0,
        area: c.area,
        realArea: 0,
        detailArea: 0,
      });
    }

    for (let i = 0; i < total; i++) {
      if (data[i * 4 + 3] < visibleAlpha) continue;
      const clusterId = clusterLabels[i];
      if (!clusterId) continue;
      const cluster = clusterMap.get(clusterId);
      if (!cluster) continue;
      const x = i % width;
      const y = (i - x) / width;
      if (x < cluster.minX) cluster.minX = x;
      if (x > cluster.maxX) cluster.maxX = x;
      if (y < cluster.minY) cluster.minY = y;
      if (y > cluster.maxY) cluster.maxY = y;
      cluster.realArea++;
      const r = data[i * 4];
      const g = data[i * 4 + 1];
      const b = data[i * 4 + 2];
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      if (data[i * 4 + 3] >= 24 && (luma < 235 || chroma > 18)) {
        cluster.detailArea++;
      }
    }

    const largestReal = Array.from(clusterMap.values()).reduce(
      (max, c) => Math.max(max, c.realArea),
      0,
    );
    const noiseThreshold = Math.max(
      150,
      Math.round(largestReal * 0.015),
    );
    const filteredClusters = Array.from(clusterMap.values())
      .filter(
        (c) =>
          c.realArea >= noiseThreshold &&
          c.maxX >= c.minX &&
          c.detailArea >= Math.max(40, Math.round(c.realArea * 0.008)),
      )
      .sort((a, b) => readingOrder(a, b, height));
    const separatedClusters = splitMergedStickers(
      filteredClusters,
      width,
      height,
      (idx, id) =>
        data[idx * 4 + 3] >= visibleAlpha &&
        clusterLabels[idx] === id,
      noiseThreshold,
      (idx, id) =>
        clusterLabels[idx] === id &&
        isVisualDetailPixel(data, idx, 24),
    );
    const finalClusters = separatedClusters.flatMap((cluster) => {
      const clusterWidth = cluster.maxX - cluster.minX + 1;
      const clusterHeight = cluster.maxY - cluster.minY + 1;
      const count = Math.round(clusterHeight / Math.max(1, clusterWidth * 1.28));
      if (clusterHeight / clusterWidth < 2.2 || count < 2) return [cluster];

      const cuts: number[] = [];
      for (let part = 1; part < count; part++) {
        const target = Math.round((clusterHeight * part) / count);
        const radius = Math.max(12, Math.round((clusterHeight / count) * 0.18));
        let bestY = target;
        let bestScore = Number.POSITIVE_INFINITY;
        for (let relativeY = target - radius; relativeY <= target + radius; relativeY++) {
          if (relativeY < 36 || relativeY >= clusterHeight - 36) continue;
          const row = (cluster.minY + relativeY) * width;
          let detail = 0;
          let visible = 0;
          for (let x = cluster.minX; x <= cluster.maxX; x++) {
            const idx = row + x;
            if (clusterLabels[idx] !== cluster.id) continue;
            if (data[idx * 4 + 3] >= visibleAlpha) visible++;
            if (isVisualDetailPixel(data, idx, 24)) detail++;
          }
          const score = detail + visible * 0.2 + Math.abs(relativeY - target) * 0.03;
          if (score < bestScore) {
            bestScore = score;
            bestY = relativeY;
          }
        }
        cuts.push(bestY);
      }

      const parts: Component[] = [];
      const boundaries = [0, ...cuts, clusterHeight];
      for (let part = 0; part < count; part++) {
        const minY = cluster.minY + boundaries[part];
        const maxY = cluster.minY + boundaries[part + 1] - 1;
        const piece = componentFromBox(
          cluster.id,
          cluster.minX,
          minY,
          cluster.maxX,
          maxY,
          width,
          (idx, id) =>
            data[idx * 4 + 3] >= visibleAlpha &&
            clusterLabels[idx] === id,
          Math.max(90, Math.round(noiseThreshold * 0.28)),
        );
        if (piece) parts.push(piece);
      }
      return parts.length === count ? parts : [cluster];
    });

    if (!finalClusters.length) {
      bmp.close?.();
      onProgress?.(100, 'Nenhuma figurinha encontrada');
      return [];
    }

    const stickers: Sticker[] = [];
    onProgress?.(70, 'Recortando figurinhas...');

    for (let i = 0; i < finalClusters.length; i++) {
      const c = finalClusters[i];
      const pad = 3;
      const cropX = clamp(c.minX - pad, 0, width - 1);
      const cropY = clamp(c.minY - pad, 0, height - 1);
      const cropRight = clamp(c.maxX + pad, 0, width - 1);
      const cropBottom = clamp(c.maxY + pad, 0, height - 1);
      const outW = cropRight - cropX + 1;
      const outH = cropBottom - cropY + 1;
      const outPixels = new Uint8ClampedArray(outW * outH * 4);

      for (let yy = 0; yy < outH; yy++) {
        const sourceY = cropY + yy;
        for (let xx = 0; xx < outW; xx++) {
          const sourceX = cropX + xx;
          const sourceIndex = sourceY * width + sourceX;
          const sourceOffset = sourceIndex * 4;
          const outOffset = (yy * outW + xx) * 4;

          if (
            data[sourceOffset + 3] >= visibleAlpha &&
            clusterLabels[sourceIndex] === c.id
          ) {
            outPixels[outOffset] = data[sourceOffset];
            outPixels[outOffset + 1] = data[sourceOffset + 1];
            outPixels[outOffset + 2] = data[sourceOffset + 2];
            outPixels[outOffset + 3] = data[sourceOffset + 3];
          } else {
            outPixels[outOffset + 3] = 0;
          }
        }
      }

      const outCanvas = document.createElement('canvas');
      outCanvas.width = outW;
      outCanvas.height = outH;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) continue;
      outCtx.putImageData(new ImageData(outPixels, outW, outH), 0, 0);
      const blob = await canvasToPngBlob(outCanvas);
      const dataUrl = outCanvas.toDataURL('image/png');

      stickers.push({
        id: stickers.length + 1,
        dataUrl,
        blob,
        width: outW,
        height: outH,
      });

      const pct = 70 + Math.round(((i + 1) / finalClusters.length) * 28);
      onProgress?.(pct, `Recortando figurinha ${stickers.length}...`);
      if (i % 3 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
    }

    bmp.close?.();
    onProgress?.(100, `${stickers.length} figurinha(s) encontrada(s)`);
    return stickers;
  }

  onProgress?.(20, 'Analisando o fundo...');
  const { brightRatio, avgR, avgG, avgB } = sampleEdgeStats(data, width, height);
  const backgroundIsBright = brightRatio > 0.55;

  onProgress?.(38, 'Separando fundo das figurinhas...');
  const bg = floodBackground(data, width, height, backgroundIsBright, {
    r: avgR,
    g: avgG,
    b: avgB,
  });

  onProgress?.(60, 'Encontrando cada figurinha...');
  const clusterBg = bg;
  const { labels: clusterLabels, components: clusters } = labelForeground(
    clusterBg,
    width,
    height,
    minArea,
  );

  if (!clusters.length) {
    bmp.close?.();
    onProgress?.(100, 'Nenhuma figurinha encontrada');
    return [];
  }

  type Cluster = Component & { realArea: number; detailArea: number };
  const clusterMap = new Map<number, Cluster>();
  for (const c of clusters) {
    clusterMap.set(c.id, {
      id: c.id,
      minX: width,
      minY: height,
      maxX: 0,
      maxY: 0,
      area: c.area,
      realArea: 0,
      detailArea: 0,
    });
  }

  for (let i = 0; i < total; i++) {
    if (bg[i]) continue;
    const clusterId = clusterLabels[i];
    if (!clusterId) continue;
    const cluster = clusterMap.get(clusterId);
    if (!cluster) continue;
    const x = i % width;
    const y = (i - x) / width;
    if (x < cluster.minX) cluster.minX = x;
    if (x > cluster.maxX) cluster.maxX = x;
    if (y < cluster.minY) cluster.minY = y;
    if (y > cluster.maxY) cluster.maxY = y;
    cluster.realArea++;
    const off = i * 4;
    const r = data[off];
    const g = data[off + 1];
    const b = data[off + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    if (luma < 235 || chroma > 18) cluster.detailArea++;
  }

  const largestReal = Array.from(clusterMap.values()).reduce(
    (max, c) => Math.max(max, c.realArea),
    0,
  );
  const noiseThreshold = Math.max(minArea, Math.round(largestReal * 0.04));

  const filteredClusters = Array.from(clusterMap.values())
    .filter(
      (c) =>
        c.realArea >= noiseThreshold &&
        c.maxX >= c.minX &&
        c.detailArea >= Math.max(32, Math.round(c.realArea * 0.008)),
    )
    .sort((a, b) => readingOrder(a, b, height));
  const mergedParts = mergeNearbyStickerParts(filteredClusters, width, height);
  const separatedClusters = splitMergedStickers(
    mergedParts.components,
    width,
    height,
    (idx, id) =>
      !bg[idx] &&
      (mergedParts.labelMap.get(clusterLabels[idx]) ?? clusterLabels[idx]) === id,
    noiseThreshold,
    (idx, id) =>
      !bg[idx] &&
      (mergedParts.labelMap.get(clusterLabels[idx]) ?? clusterLabels[idx]) === id &&
      isVisualDetailPixel(data, idx, 1),
  );
  const belongsToMergedCluster = (idx: number, id: number) =>
    !bg[idx] &&
    (mergedParts.labelMap.get(clusterLabels[idx]) ?? clusterLabels[idx]) === id;
  const splitOwner = new Int32Array(total);
  let nextSplitId = Math.max(0, ...separatedClusters.map((cluster) => cluster.id)) + 1;
  const finalClusters = separatedClusters.flatMap((cluster) => {
    const neck = findNarrowNeckCut(cluster, width, belongsToMergedCluster);
    if (!neck) return [cluster];

    const cutY = cluster.minY + Math.round((neck.start + neck.end) / 2);
    const upperId = nextSplitId++;
    const lowerId = nextSplitId++;
    const boundary = new Int32Array(cluster.maxX - cluster.minX + 1);
    const searchRadius = Math.max(10, Math.round((cluster.maxY - cluster.minY + 1) * 0.08));

    for (let x = cluster.minX; x <= cluster.maxX; x++) {
      let bestY = cutY;
      let bestDistance = Number.POSITIVE_INFINITY;
      for (
        let y = Math.max(cluster.minY, cutY - searchRadius);
        y <= Math.min(cluster.maxY, cutY + searchRadius);
        y++
      ) {
        const idx = y * width + x;
        if (!bg[idx]) continue;
        const distance = Math.abs(y - cutY);
        if (distance < bestDistance) {
          bestDistance = distance;
          bestY = y;
        }
      }
      boundary[x - cluster.minX] = bestY;
    }

    for (let pass = 0; pass < 2; pass++) {
      const copy = boundary.slice();
      for (let x = 1; x < boundary.length - 1; x++) {
        boundary[x] = Math.round((copy[x - 1] + copy[x] * 2 + copy[x + 1]) / 4);
      }
    }

    for (let y = cluster.minY; y <= cluster.maxY; y++) {
      const row = y * width;
      for (let x = cluster.minX; x <= cluster.maxX; x++) {
        const idx = row + x;
        if (!belongsToMergedCluster(idx, cluster.id)) continue;
        splitOwner[idx] = y <= boundary[x - cluster.minX] ? upperId : lowerId;
      }
    }

    for (const ownerId of [upperId, lowerId]) {
      const seen = new Uint8Array(total);
      const groups: number[][] = [];
      for (let y = cluster.minY; y <= cluster.maxY; y++) {
        for (let x = cluster.minX; x <= cluster.maxX; x++) {
          const seed = y * width + x;
          if (seen[seed] || splitOwner[seed] !== ownerId) continue;
          const group: number[] = [];
          const queue = [seed];
          seen[seed] = 1;
          for (let head = 0; head < queue.length; head++) {
            const idx = queue[head];
            group.push(idx);
            const px = idx % width;
            const py = (idx - px) / width;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (!dx && !dy) continue;
                const nx = px + dx;
                const ny = py + dy;
                if (
                  nx < cluster.minX || nx > cluster.maxX ||
                  ny < cluster.minY || ny > cluster.maxY
                ) continue;
                const next = ny * width + nx;
                if (!seen[next] && splitOwner[next] === ownerId) {
                  seen[next] = 1;
                  queue.push(next);
                }
              }
            }
          }
          groups.push(group);
        }
      }
      groups.sort((a, b) => b.length - a.length);
      for (let groupIndex = 1; groupIndex < groups.length; groupIndex++) {
        for (const idx of groups[groupIndex]) splitOwner[idx] = 0;
      }
    }

    const minSplitArea = Math.max(90, Math.round(noiseThreshold * 0.28));
    const first = componentFromBox(
      upperId,
      cluster.minX,
      cluster.minY,
      cluster.maxX,
      Math.min(cluster.maxY, cutY + searchRadius),
      width,
      (idx, id) => splitOwner[idx] === id,
      minSplitArea,
    );
    const second = componentFromBox(
      lowerId,
      cluster.minX,
      Math.max(cluster.minY, cutY - searchRadius),
      cluster.maxX,
      cluster.maxY,
      width,
      (idx, id) => splitOwner[idx] === id,
      minSplitArea,
    );
    return first && second ? [first, second] : [cluster];
  });

  if (!finalClusters.length) {
    bmp.close?.();
    onProgress?.(100, 'Nenhuma figurinha encontrada');
    return [];
  }

  const stickers: Sticker[] = [];
  const totalOut = finalClusters.length;

  onProgress?.(74, 'Recortando figurinhas...');

  for (let i = 0; i < finalClusters.length; i++) {
    const c = finalClusters[i];
    const pad = 3;
    const cropX = clamp(c.minX - pad, 0, width - 1);
    const cropY = clamp(c.minY - pad, 0, height - 1);
    const cropRight = clamp(c.maxX + pad, 0, width - 1);
    const cropBottom = clamp(c.maxY + pad, 0, height - 1);
    const outW = cropRight - cropX + 1;
    const outH = cropBottom - cropY + 1;
    const outPixels = new Uint8ClampedArray(outW * outH * 4);

    for (let yy = 0; yy < outH; yy++) {
      const sourceY = cropY + yy;
      for (let xx = 0; xx < outW; xx++) {
        const sourceX = cropX + xx;
        const sourceIndex = sourceY * width + sourceX;
        const sourceOffset = sourceIndex * 4;
        const outOffset = (yy * outW + xx) * 4;

        if (
          !bg[sourceIndex] &&
          (splitOwner[sourceIndex]
            ? splitOwner[sourceIndex] === c.id
            : (mergedParts.labelMap.get(clusterLabels[sourceIndex]) ?? clusterLabels[sourceIndex]) === c.id)
        ) {
          outPixels[outOffset] = data[sourceOffset];
          outPixels[outOffset + 1] = data[sourceOffset + 1];
          outPixels[outOffset + 2] = data[sourceOffset + 2];
          outPixels[outOffset + 3] = data[sourceOffset + 3] || 255;
        } else {
          outPixels[outOffset + 3] = 0;
        }
      }
    }

    const outCanvas = document.createElement('canvas');
    outCanvas.width = outW;
    outCanvas.height = outH;
    const outCtx = outCanvas.getContext('2d');
    if (!outCtx) continue;
    outCtx.putImageData(new ImageData(outPixels, outW, outH), 0, 0);
    const blob = await canvasToPngBlob(outCanvas);
    const dataUrl = outCanvas.toDataURL('image/png');

    stickers.push({
      id: stickers.length + 1,
      dataUrl,
      blob,
      width: outW,
      height: outH,
    });

    const pct = 74 + Math.round(((i + 1) / totalOut) * 24);
    onProgress?.(pct, `Recortando figurinha ${stickers.length}...`);
    if (i % 3 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }

  bmp.close?.();
  onProgress?.(100, `${stickers.length} figurinha(s) encontrada(s)`);
  return stickers;
}
