// Importação de moldes enviados pela artesã (PDF ou SVG) como gabarito EDITÁVEL.
//
// Regra central: só vira molde o que tem contorno VETORIAL. O contorno é
// extraído dos operadores de caminho do PDF (pdf.js) ou dos elementos de
// desenho do SVG e vira o `d` da TemplatePart — igual aos moldes prontos
// (ex.: Bolsa Baú), então dá para colocar papel e arte dentro do contorno,
// mudar o tamanho e imprimir. Foto escaneada, PDF em branco ou arquivo sem
// vetor NÃO vira molde: a função lança um erro em pt-BR e nenhum gabarito
// é criado. Não há fallback para imagem/máscara neste caminho.

import { layoutParts } from "./templates";
import { sheetForPartSize } from "./layout";
import { uid } from "./id";
import type { Template, TemplatePart } from "./types";

export interface VectorOutline {
  /** Contorno vetorial da peça (path SVG). */
  d: string;
  /** Linhas internas (vincos, marcações) — desenhadas, nunca recortam. */
  guideD?: string | undefined;
  /** viewBox [x, y, w, h] do `d`. */
  vb: [number, number, number, number];
  /** Proporção do contorno (largura / altura). */
  aspect: number;
  /**
   * Tamanho real do desenho no arquivo, em cm — medido no contorno da peça,
   * nunca na página. PDF: o contorno está em pontos (1/72 de polegada);
   * SVG: em px a 96 dpi. É o tamanho que o diálogo preenche sozinho.
   */
  realWcm: number;
  realHcm: number;
}

export interface VectorPartInput {
  name: string;
  outline: VectorOutline;
  /** Largura real da peça, em mm (digitada pela artesã). */
  wMm: number;
  /** Altura real da peça, em mm (digitada pela artesã). */
  hMm: number;
}

export type Matrix = [number, number, number, number, number, number];
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

/** Compõe duas matrizes: aplica `m2` primeiro e `m1` depois. x' = a*x + c*y + e. */
function mulMatrix(m1: Matrix, m2: Matrix): Matrix {
  const [a1, b1, c1, d1, e1, f1] = m1;
  const [a2, b2, c2, d2, e2, f2] = m2;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

function applyMatrix(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

function applyVector(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y, m[1] * x + m[3] * y];
}

const fmt = (n: number) => {
  const r = Math.round(n * 10000) / 10000;
  return Object.is(r, -0) ? "0" : String(r);
};

/** Caixa exata de um path SVG (inclui curvas), medida no navegador. */
function measurePath(d: string): [number, number, number, number] {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("style", "position:absolute;left:-9999px;top:-9999px;width:1px;height:1px");
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", d);
  svg.appendChild(p);
  document.body.appendChild(svg);
  try {
    const b = p.getBBox();
    return [b.x, b.y, b.width || 1, b.height || 1];
  } finally {
    svg.remove();
  }
}

interface RawSubpath {
  d: string;
  closed: boolean;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const subArea = (s: RawSubpath) => Math.max(0, s.maxX - s.minX) * Math.max(0, s.maxY - s.minY);

const containedIn = (inner: RawSubpath, outer: RawSubpath) => {
  const tolX = Math.max(1, (outer.maxX - outer.minX) * 0.01);
  const tolY = Math.max(1, (outer.maxY - outer.minY) * 0.01);
  return (
    inner.minX >= outer.minX - tolX &&
    inner.minY >= outer.minY - tolY &&
    inner.maxX <= outer.maxX + tolX &&
    inner.maxY <= outer.maxY + tolY
  );
};

/**
 * Escolhe o contorno da peça entre os subtraçados coletados.
 * - 1 peça: o maior subtraçado fechado vira o contorno; o resto vira guia.
 * - 0 peças: erro — não há vetor para transformar em molde.
 * - 2+ peças separadas: erro — enviar uma peça por vez.
 */
function selectOutline(subs: RawSubpath[]): { d: string; guideD?: string } {
  const closed = subs.filter((s) => s.closed && subArea(s) > 0);
  if (closed.length === 0) {
    throw new Error(
      "Não encontrei um contorno neste arquivo. Pode ser um PDF em branco ou uma foto escaneada — sem o desenho vetorial da peça não dá para transformar em molde editável.",
    );
  }
  const sorted = [...closed].sort((a, b) => subArea(b) - subArea(a));
  const biggest = sorted[0]!;
  const others = sorted.filter(
    (s) => s !== biggest && subArea(s) >= 0.4 * subArea(biggest) && !containedIn(s, biggest),
  );
  if (others.length > 0) {
    throw new Error(
      `Este arquivo tem mais de uma peça (${others.length + 1} contornos). Envie uma peça por vez, cada uma no seu próprio arquivo.`,
    );
  }
  const guide = subs
    .filter((s) => s !== biggest)
    .map((s) => s.d)
    .join(" ")
    .trim();
  return { d: biggest.d, guideD: guide || undefined };
}

/** Fecha o contorno da peça e mede o tamanho real do desenho no arquivo. */
function finishOutline(subs: RawSubpath[], unitToCm: number): VectorOutline {
  const { d, guideD } = selectOutline(subs);
  const vb = measurePath(d);
  if (vb[2] <= 0 || vb[3] <= 0) {
    throw new Error("O contorno encontrado está vazio. Envie o arquivo da peça de novo.");
  }
  return {
    d,
    guideD,
    vb,
    aspect: vb[2] / vb[3],
    realWcm: vb[2] * unitToCm,
    realHcm: vb[3] * unitToCm,
  };
}

/* ------------------------------------------------------------------ */
/* PDF: extrai os traçados vetoriais da lista de operadores (pdf.js)  */
/* ------------------------------------------------------------------ */

interface PathBuilder {
  cmds: string[];
  closed: boolean;
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  /** Ponto atual no espaço do usuário do PDF (antes da matriz e da virada). */
  pdfCurX: number;
  pdfCurY: number;
  pdfStartX: number;
  pdfStartY: number;
}

async function extractFromPdf(file: File): Promise<VectorOutline> {
  const pdfjsLib = await import("pdfjs-dist");
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;
  let pdf: Awaited<ReturnType<typeof pdfjsLib.getDocument>["promise"]>;
  try {
    pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
  } catch {
    throw new Error("Não foi possível abrir este PDF. Confira se o arquivo não está corrompido.");
  }
  if (pdf.numPages > 1) {
    throw new Error(
      "Este PDF tem mais de uma página. Envie um arquivo com uma só peça (uma página por vez).",
    );
  }
  const page = await pdf.getPage(1);
  if (page.rotate !== 0) {
    throw new Error(
      "Esta página do PDF está girada. Exporte o molde sem rotação e envie de novo.",
    );
  }
  // O PDF usa Y para cima; o SVG usa Y para baixo — vira na altura da página.
  const pageH = page.getViewport({ scale: 1 }).height;
  let opList: { fnArray: number[]; argsArray: unknown[][] };
  try {
    opList = await page.getOperatorList();
  } catch {
    throw new Error("Não foi possível ler o conteúdo deste PDF.");
  }

  const OPS = pdfjsLib.OPS;
  const subs: RawSubpath[] = [];
  let ctm: Matrix = [...IDENTITY];
  const ctmStack: Matrix[] = [];
  let cur: PathBuilder | null = null;

  // Ponto do PDF (espaço do usuário) -> ponto SVG (Y virado).
  const pt = (x: number, y: number): [number, number] => {
    const [tx, ty] = applyMatrix(ctm, x, y);
    return [tx, pageH - ty];
  };
  const track = (x: number, y: number) => {
    if (!cur) return;
    if (x < cur.minX) cur.minX = x;
    if (y < cur.minY) cur.minY = y;
    if (x > cur.maxX) cur.maxX = x;
    if (y > cur.maxY) cur.maxY = y;
  };
  const beginSubpath = (x: number, y: number, pdfX = x, pdfY = y) => {
    if (cur) subs.push(finishBuilder(cur));
    cur = {
      cmds: [`M${fmt(x)} ${fmt(y)}`],
      closed: false,
      minX: x,
      minY: y,
      maxX: x,
      maxY: y,
      startX: x,
      startY: y,
      curX: x,
      curY: y,
      pdfCurX: pdfX,
      pdfCurY: pdfY,
      pdfStartX: pdfX,
      pdfStartY: pdfY,
    };
  };
  const finishBuilder = (b: PathBuilder): RawSubpath => ({
    d: b.cmds.join(" "),
    closed: b.closed,
    minX: b.minX,
    minY: b.minY,
    maxX: b.maxX,
    maxY: b.maxY,
  });
  const flushPainted = () => {
    if (cur) {
      subs.push(finishBuilder(cur));
      cur = null;
    }
  };
  /** Ponto atual em coords do PDF (ou null sem traçado aberto). */
  const currentPdfPoint = (): [number, number] | null =>
    cur ? [cur.pdfCurX, cur.pdfCurY] : null;
  const discardPath = () => {
    cur = null;
  };
  const lineTo = (x: number, y: number) => {
    const [px, py] = pt(x, y);
    if (!cur) {
      beginSubpath(px, py, x, y);
      return;
    }
    cur.cmds.push(`L${fmt(px)} ${fmt(py)}`);
    track(px, py);
    cur.curX = px;
    cur.curY = py;
    cur.pdfCurX = x;
    cur.pdfCurY = y;
  };
  const curveTo = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    const [p1x, p1y] = pt(x1, y1);
    const [p2x, p2y] = pt(x2, y2);
    const [p3x, p3y] = pt(x3, y3);
    if (!cur) {
      beginSubpath(p1x, p1y, x1, y1);
    }
    cur!.cmds.push(`C${fmt(p1x)} ${fmt(p1y)} ${fmt(p2x)} ${fmt(p2y)} ${fmt(p3x)} ${fmt(p3y)}`);
    track(p1x, p1y);
    track(p2x, p2y);
    track(p3x, p3y);
    cur!.curX = p3x;
    cur!.curY = p3y;
    cur!.pdfCurX = x3;
    cur!.pdfCurY = y3;
  };
  const closeCurrent = () => {
    if (!cur || cur.closed) return;
    cur.cmds.push("Z");
    cur.closed = true;
    cur.curX = cur.startX;
    cur.curY = cur.startY;
    cur.pdfCurX = cur.pdfStartX;
    cur.pdfCurY = cur.pdfStartY;
  };
  const rectangle = (x: number, y: number, w: number, h: number) => {
    const [ax, ay] = pt(x, y);
    const [bx, by] = pt(x + w, y);
    const [cx, cy] = pt(x + w, y + h);
    const [dx, dy] = pt(x, y + h);
    beginSubpath(ax, ay, x, y);
    cur!.cmds.push(`L${fmt(bx)} ${fmt(by)} L${fmt(cx)} ${fmt(cy)} L${fmt(dx)} ${fmt(dy)} Z`);
    track(bx, by);
    track(cx, cy);
    track(dx, dy);
    cur!.closed = true;
    cur!.curX = ax;
    cur!.curY = ay;
    cur!.pdfCurX = x;
    cur!.pdfCurY = y;
  };
  // Um `constructPath` do pdf.js empacota vários operadores de caminho.
  const runConstructPath = (ops: number[], coords: number[]) => {
    let j = 0;
    for (const op of ops) {
      if (op === OPS.rectangle) {
        rectangle(coords[j]!, coords[j + 1]!, coords[j + 2]!, coords[j + 3]!);
        j += 4;
      } else if (op === OPS.moveTo) {
        const [px, py] = pt(coords[j]!, coords[j + 1]!);
        beginSubpath(px, py, coords[j]!, coords[j + 1]!);
        j += 2;
      } else if (op === OPS.lineTo) {
        lineTo(coords[j]!, coords[j + 1]!);
        j += 2;
      } else if (op === OPS.curveTo) {
        curveTo(coords[j]!, coords[j + 1]!, coords[j + 2]!, coords[j + 3]!, coords[j + 4]!, coords[j + 5]!);
        j += 6;
      } else if (op === OPS.curveTo2) {
        // Primeiro ponto de controle é o ponto atual (em coords do PDF).
        if (cur) curveTo(cur.pdfCurX, cur.pdfCurY, coords[j]!, coords[j + 1]!, coords[j + 2]!, coords[j + 3]!);
        j += 4;
      } else if (op === OPS.curveTo3) {
        curveTo(coords[j]!, coords[j + 1]!, coords[j + 2]!, coords[j + 3]!, coords[j + 2]!, coords[j + 3]!);
        j += 4;
      } else if (op === OPS.closePath) {
        closeCurrent();
      }
    }
  };

  const { fnArray, argsArray } = opList;
  for (let i = 0; i < fnArray.length; i++) {
    const fn = fnArray[i]!;
    const args = argsArray[i]! as number[];
    if (fn === OPS.save) {
      ctmStack.push(ctm);
    } else if (fn === OPS.restore) {
      ctm = ctmStack.pop() ?? [...IDENTITY];
    } else if (fn === OPS.transform) {
      // Operador `cm`: a matriz nova aplica antes da atual.
      ctm = mulMatrix(ctm, args as unknown as Matrix);
    } else if (fn === OPS.moveTo) {
      const [px, py] = pt(args[0]!, args[1]!);
      beginSubpath(px, py, args[0]!, args[1]!);
    } else if (fn === OPS.lineTo) {
      lineTo(args[0]!, args[1]!);
    } else if (fn === OPS.curveTo) {
      curveTo(args[0]!, args[1]!, args[2]!, args[3]!, args[4]!, args[5]!);
    } else if (fn === OPS.curveTo2) {
      // Primeiro ponto de controle é o ponto atual (em coords do PDF).
      const p = currentPdfPoint();
      if (p) curveTo(p[0], p[1], args[0]!, args[1]!, args[2]!, args[3]!);
    } else if (fn === OPS.curveTo3) {
      curveTo(args[0]!, args[1]!, args[2]!, args[3]!, args[2]!, args[3]!);
    } else if (fn === OPS.rectangle) {
      rectangle(args[0]!, args[1]!, args[2]!, args[3]!);
    } else if (fn === OPS.closePath) {
      closeCurrent();
    } else if (
      fn === OPS.stroke ||
      fn === OPS.fill ||
      fn === OPS.eoFill ||
      fn === OPS.fillStroke ||
      fn === OPS.eoFillStroke
    ) {
      flushPainted();
    } else if (
      fn === OPS.closeStroke ||
      fn === OPS.closeFillStroke ||
      fn === OPS.closeEOFillStroke
    ) {
      closeCurrent();
      flushPainted();
    } else if (fn === OPS.endPath) {
      discardPath();
    } else if (fn === OPS.constructPath) {
      runConstructPath(args[0] as unknown as number[], args[1] as unknown as number[]);
    }
    // O resto (texto, imagens, cores, recortes) não desenha contorno vetorial.
  }

  return finishOutline(subs, 2.54 / 72); // PDF: contorno em pontos (1/72 de polegada).
}

/* ------------------------------------------------------------------ */
/* SVG: extrai os elementos de desenho (com transformações)           */
/* ------------------------------------------------------------------ */

function parseTransformList(attr: string | null): Matrix {
  let acc: Matrix = [...IDENTITY];
  if (!attr) return acc;
  const re = /(\w+)\(([^)]*)\)/g;
  let m: RegExpExecArray | null;
  const nums = (s: string) => s.trim().split(/[\s,]+/).filter(Boolean).map(Number);
  while ((m = re.exec(attr))) {
    const name = m[1]!;
    const a = nums(m[2]!);
    let t: Matrix | null = null;
    if (name === "matrix" && a.length === 6) {
      t = [a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!];
    } else if (name === "translate") {
      t = [1, 0, 0, 1, a[0] ?? 0, a[1] ?? 0];
    } else if (name === "scale") {
      t = [a[0] ?? 1, 0, 0, a[1] ?? a[0] ?? 1, 0, 0];
    } else if (name === "rotate") {
      const rad = ((a[0] ?? 0) * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const r: Matrix = [cos, sin, -sin, cos, 0, 0];
      if (a.length >= 3) {
        const cx = a[1]!;
        const cy = a[2]!;
        t = mulMatrix(mulMatrix([1, 0, 0, 1, cx, cy], r), [1, 0, 0, 1, -cx, -cy]);
      } else {
        t = r;
      }
    } else if (name === "skewX") {
      t = [1, 0, Math.tan(((a[0] ?? 0) * Math.PI) / 180), 1, 0, 0];
    } else if (name === "skewY") {
      t = [1, Math.tan(((a[0] ?? 0) * Math.PI) / 180), 0, 1, 0, 0];
    }
    if (t) acc = mulMatrix(acc, t);
  }
  return acc;
}

/** Matriz acumulada do elemento até a raiz do SVG (transformações de grupo). */
function accumulatedTransform(el: Element, root: Element): Matrix {
  let acc: Matrix = [...IDENTITY];
  let node: Element | null = el;
  while (node && node !== root) {
    const own = parseTransformList(node.getAttribute("transform"));
    acc = mulMatrix(own, acc);
    node = node.parentElement;
  }
  return acc;
}

function shapeToPath(el: Element): string | null {
  const n = (a: string) => parseFloat(el.getAttribute(a) || "0");
  switch (el.tagName.toLowerCase()) {
    case "path":
      return el.getAttribute("d");
    case "rect": {
      const x = n("x");
      const y = n("y");
      const w = n("width");
      const h = n("height");
      return `M${x} ${y} H${x + w} V${y + h} H${x} Z`;
    }
    case "circle": {
      return ellipsePath(n("cx"), n("cy"), n("r"), n("r"));
    }
    case "ellipse": {
      return ellipsePath(n("cx"), n("cy"), n("rx"), n("ry"));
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
      return el.tagName.toLowerCase() === "polygon" ? d + " Z" : d;
    }
  }
  return null;
}

/** Elipse como 4 curvas Bézier (a transformação afim preserva as curvas). */
function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  const k = 0.5522847498;
  const kx = rx * k;
  const ky = ry * k;
  return (
    `M${cx - rx} ${cy} ` +
    `C${cx - rx} ${cy - ky} ${cx - kx} ${cy - ry} ${cx} ${cy - ry} ` +
    `C${cx + kx} ${cy - ry} ${cx + rx} ${cy - ky} ${cx + rx} ${cy} ` +
    `C${cx + rx} ${cy + ky} ${cx + kx} ${cy + ry} ${cx} ${cy + ry} ` +
    `C${cx - kx} ${cy + ry} ${cx - rx} ${cy + ky} ${cx - rx} ${cy} Z`
  );
}

const NUM_RE = /-?(?:\d*\.\d+|\d+)(?:[eE][-+]?\d+)?/g;

/** Aplica uma matriz afim aos dados de um path (vira tudo absoluto). */
export function transformPathData(d: string, m: Matrix): string {
  const sx = Math.hypot(m[0], m[1]);
  const sy = Math.hypot(m[2], m[3]);
  const out: string[] = [];
  // Ponto atual em coords originais (ocx/ocy) e transformadas (cx/cy). O
  // H/V absoluto precisa da coordenada fixa ORIGINAL: a transformada já
  // inclui a translação e aplicá-la de novo dobraria o deslocamento.
  let cx = 0;
  let cy = 0;
  let ocx = 0;
  let ocy = 0;
  let sx0 = 0;
  let sy0 = 0;
  let osx0 = 0;
  let osy0 = 0;
  const cmdRe = /([MLHVCSQTAZmlhvcsqtaz])([^MLHVCSQTAZmlhvcsqtaz]*)/g;
  let cm: RegExpExecArray | null;
  while ((cm = cmdRe.exec(d))) {
    const cmd = cm[1]!;
    const rel = cmd === cmd.toLowerCase();
    const nums = [...(cm[2] ?? "").matchAll(NUM_RE)].map((g) => parseFloat(g[0]));
    const P = (i: number): [number, number] => {
      const x = nums[i]!;
      const y = nums[i + 1]!;
      return rel ? applyVector(m, x, y) : applyMatrix(m, x, y);
    };
    const abs = (i: number): [number, number] => {
      const [vx, vy] = P(i);
      return rel ? [cx + vx, cy + vy] : [vx, vy];
    };
    const oabs = (i: number): [number, number] => {
      const x = nums[i]!;
      const y = nums[i + 1]!;
      return rel ? [ocx + x, ocy + y] : [x, y];
    };
    const move = (x: number, y: number, ox: number, oy: number) => {
      cx = x;
      cy = y;
      ocx = ox;
      ocy = oy;
    };
    switch (cmd.toUpperCase()) {
      case "M": {
        for (let i = 0; i + 1 < nums.length; i += 2) {
          const [x, y] = abs(i);
          const [ox, oy] = oabs(i);
          out.push(`${i === 0 ? "M" : "L"}${fmt(x)} ${fmt(y)}`);
          move(x, y, ox, oy);
          if (i === 0) {
            sx0 = x;
            sy0 = y;
            osx0 = ox;
            osy0 = oy;
          }
        }
        break;
      }
      case "L": {
        for (let i = 0; i + 1 < nums.length; i += 2) {
          const [x, y] = abs(i);
          const [ox, oy] = oabs(i);
          out.push(`L${fmt(x)} ${fmt(y)}`);
          move(x, y, ox, oy);
        }
        break;
      }
      case "H": {
        for (const v of nums) {
          // H com matriz geral vira linha até o ponto transformado.
          const [x, y] = rel
            ? [cx + m[0] * v, cy + m[1] * v]
            : applyMatrix(m, v, ocy);
          move(x, y, rel ? ocx + v : v, ocy);
          out.push(`L${fmt(x)} ${fmt(y)}`);
        }
        break;
      }
      case "V": {
        for (const v of nums) {
          const [x, y] = rel
            ? [cx + m[2] * v, cy + m[3] * v]
            : applyMatrix(m, ocx, v);
          move(x, y, ocx, rel ? ocy + v : v);
          out.push(`L${fmt(x)} ${fmt(y)}`);
        }
        break;
      }
      case "C": {
        for (let i = 0; i + 5 < nums.length; i += 6) {
          const [x1, y1] = abs(i);
          const [x2, y2] = abs(i + 2);
          const [x3, y3] = abs(i + 4);
          const [ox3, oy3] = oabs(i + 4);
          out.push(`C${fmt(x1)} ${fmt(y1)} ${fmt(x2)} ${fmt(y2)} ${fmt(x3)} ${fmt(y3)}`);
          move(x3, y3, ox3, oy3);
        }
        break;
      }
      case "S": {
        for (let i = 0; i + 3 < nums.length; i += 4) {
          const [x2, y2] = abs(i);
          const [x3, y3] = abs(i + 2);
          const [ox3, oy3] = oabs(i + 2);
          out.push(`S${fmt(x2)} ${fmt(y2)} ${fmt(x3)} ${fmt(y3)}`);
          move(x3, y3, ox3, oy3);
        }
        break;
      }
      case "Q": {
        for (let i = 0; i + 3 < nums.length; i += 4) {
          const [x1, y1] = abs(i);
          const [x2, y2] = abs(i + 2);
          const [ox2, oy2] = oabs(i + 2);
          out.push(`Q${fmt(x1)} ${fmt(y1)} ${fmt(x2)} ${fmt(y2)}`);
          move(x2, y2, ox2, oy2);
        }
        break;
      }
      case "T": {
        for (let i = 0; i + 1 < nums.length; i += 2) {
          const [x, y] = abs(i);
          const [ox, oy] = oabs(i);
          out.push(`T${fmt(x)} ${fmt(y)}`);
          move(x, y, ox, oy);
        }
        break;
      }
      case "A": {
        for (let i = 0; i + 6 < nums.length; i += 7) {
          const rx = nums[i]! * sx;
          const ry = nums[i + 1]! * sy;
          // A rotação da matriz gira o eixo da elipse junto.
          const rot = nums[i + 2]! + (Math.atan2(m[1], m[0]) * 180) / Math.PI;
          const large = nums[i + 3]!;
          const sweep = nums[i + 4]!;
          const [x, y] = abs(i + 5);
          const [ox, oy] = oabs(i + 5);
          out.push(`A${fmt(rx)} ${fmt(ry)} ${fmt(rot)} ${large} ${sweep} ${fmt(x)} ${fmt(y)}`);
          move(x, y, ox, oy);
        }
        break;
      }
      case "Z": {
        out.push("Z");
        cx = sx0;
        cy = sy0;
        ocx = osx0;
        ocy = osy0;
        break;
      }
    }
  }
  return out.join(" ");
}

/** Divide um path em subtraçados (cada `M` começa um novo). */
function splitSubpaths(d: string): { d: string; closed: boolean }[] {
  return d
    .split(/(?=[Mm])/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => ({ d: s, closed: /[Zz]/.test(s) }));
}

async function extractFromSvg(file: File): Promise<VectorOutline> {
  const text = await file.text();
  const doc = new DOMParser().parseFromString(text, "image/svg+xml");
  if (doc.querySelector("parsererror")) {
    throw new Error("Não foi possível ler este SVG. Confira se o arquivo está completo.");
  }
  const root = doc.documentElement;
  const shapes = [...root.querySelectorAll("path,rect,circle,ellipse,polygon,polyline")].filter(
    (s) => !s.closest("defs,clipPath,mask"),
  );
  if (shapes.length === 0) {
    throw new Error(
      "Não encontrei nenhum desenho vetorial neste SVG. Envie a peça como PDF ou como SVG com o contorno da peça.",
    );
  }
  const subs: RawSubpath[] = [];
  for (const el of shapes) {
    const raw = shapeToPath(el);
    if (!raw) continue;
    const d = transformPathData(raw, accumulatedTransform(el, root));
    for (const sub of splitSubpaths(d)) {
      const vb = measurePath(sub.d);
      subs.push({
        d: sub.d,
        closed: sub.closed,
        minX: vb[0],
        minY: vb[1],
        maxX: vb[0] + vb[2],
        maxY: vb[1] + vb[3],
      });
    }
  }
  if (subs.length === 0) {
    throw new Error(
      "Não encontrei um contorno neste SVG. Envie a peça como PDF ou como SVG com o contorno da peça.",
    );
  }
  return finishOutline(subs, 2.54 / 96); // SVG: contorno em px a 96 dpi.
}

/* ------------------------------------------------------------------ */
/* Entrada pública                                                     */
/* ------------------------------------------------------------------ */

/**
 * Lê o arquivo de UMA peça (PDF ou SVG) e devolve o contorno vetorial.
 * Lança erro em pt-BR quando não há vetor para virar molde — nunca
 * devolve foto/máscara no lugar do contorno.
 */
export async function parseVectorMoldFile(file: File): Promise<VectorOutline> {
  const isPdf = /\.pdf$/i.test(file.name) || file.type === "application/pdf";
  const isSvg = /\.svg$/i.test(file.name) || file.type === "image/svg+xml";
  if (isPdf) return extractFromPdf(file);
  if (isSvg) return extractFromSvg(file);
  throw new Error("Envie a peça como PDF ou SVG. Outros formatos não viram molde editável.");
}

// Palavras que não carregam significado sozinhas no nome de um molde.
const CONNECTOR_WORDS = new Set([
  "de", "do", "da", "dos", "das", "e", "em", "com", "para", "por",
  "ao", "aos", "o", "a", "os", "as", "um", "uma",
]);

function wordsOf(name: string): string[] {
  return name
    .toUpperCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function containsWordSeq(haystack: string[], seq: string[]): boolean {
  for (let i = 0; i + seq.length <= haystack.length; i++) {
    if (seq.every((w, j) => haystack[i + j] === w)) return true;
  }
  return false;
}

function titleCasePt(words: string[]): string {
  return words
    .map((w, i) => {
      const lower = w.toLowerCase();
      if (i > 0 && CONNECTOR_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/**
 * Nome da parte a partir do nome do arquivo (ex.: "CORPO CAPA DE VACINA
 * 35X25.pdf" → "CORPO CAPA DE VACINA"): tira a extensão, troca "_" por
 * espaço e tira a medida que vem no fim do nome — a medida já aparece no
 * cartão. Sem nome útil no arquivo, devolve null e o diálogo usa "Peça N".
 * É o que impede que um envio novo perca os nomes reais das partes (o
 * diálogo antigo guardava "Peça 1..6" e os nomes dos arquivos se perdiam).
 */
export function partNameFromFile(fileName: string): string | null {
  const base = fileName
    .replace(/\.[^.]+$/, "")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const withoutSize = base.replace(/\s*\d+\s*[xX×]\s*\d+\s*$/, "").trim();
  return withoutSize || null;
}

/**
 * Descobre o nome do molde pelas palavras em comum nos nomes das partes
 * (ex.: "CORPO CAPA DE VACINA" e "LATERAL CAPA DE VACINA" → "Capa de Vacina"):
 * é a maior sequência de palavras que aparece em todos os nomes, com pelo
 * menos uma palavra que não seja conector ("de", "do", "da"...). Devolve null
 * quando as partes não têm palavras em comum.
 */
export function deriveMoldName(partNames: string[]): string | null {
  const all = partNames.map(wordsOf).filter((w) => w.length > 0);
  if (all.length < 2) return null;
  const first = all[0]!;
  for (let len = first.length; len >= 1; len--) {
    for (let start = 0; start + len <= first.length; start++) {
      const seq = first.slice(start, start + len);
      if (!seq.some((w) => !CONNECTOR_WORDS.has(w.toLowerCase()))) continue;
      if (all.every((ws) => containsWordSeq(ws, seq))) return titleCasePt(seq);
    }
  }
  return null;
}

/** Nome sem acento, minúsculo e sem espaço sobrando — para comparar nomes genéricos. */
function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ");
}

/**
 * O nome genérico que o envio antigo deixava para trás: a artesã digitava o
 * nome do molde à mão e, sem saber o que pôr, digitava "Peça" — e as partes
 * sem nome viravam "Peça 1", "Peça 2"... ("PEÇA", "Peça" e "Peca" são o
 * mesmo genérico). "Peça 1" e "Peça única" (molde pronto) NÃO são o genérico.
 */
export function isGenericPecaName(name: string): boolean {
  return normalizeName(name) === "peca";
}

/** Parte sem nome real do envio antigo: "Peça" ou "Peça N". */
export function isPecaPartName(name: string): boolean {
  return /^peca( \d+)?$/.test(normalizeName(name));
}

// Palavras que não dizem qual é o molde — um nome derivado só com elas
// ("Molde", "Peça") não é nome real, é outro genérico.
const GENERIC_MOLD_WORDS = new Set(["molde", "peca", "parte", "gabarito"]);

/**
 * Renomeia o genérico "Peça" para o nome real do molde, quando dá para
 * saber: o nome vem das palavras em comum nas partes (ex.: "CORPO CAPA DE
 * VACINA" e "LATERAL CAPA DE VACINA" → "Capa de Vacina"); quando as partes
 * também são só "Peça N", o genérico é da Capa de Vacina — foi o único molde
 * enviado pelo fluxo antigo sem nomear as partes. Cartões "Peça 1..6" NÃO
 * mudam aqui: o nome real de cada parte se perdeu no envio e só a artesã
 * sabe qual é qual — ela renomeia com o lápis em "Meus gabaritos". Devolve
 * nome e categoria (iguais aos atuais quando não há o que renomear).
 */
export function fixGenericPecaNames(t: Template): { name: string; category: string } {
  const derived = deriveMoldName(t.parts.map((p) => p.name));
  const realName =
    derived &&
    wordsOf(derived).some(
      (w) => !GENERIC_MOLD_WORDS.has(normalizeName(w)) && !CONNECTOR_WORDS.has(normalizeName(w)),
    )
      ? derived
      : null;
  const allPartsGeneric = t.parts.length > 0 && t.parts.every((p) => isPecaPartName(p.name));
  const nextName =
    isGenericPecaName(t.name) && (realName || allPartsGeneric) ? (realName ?? "Capa de Vacina") : t.name;
  const nextCategory =
    isGenericPecaName(t.category) && (realName || allPartsGeneric)
      ? (realName ?? "Capa de Vacina")
      : t.category;
  return { name: nextName, category: nextCategory };
}

/** O nome da parte já traz o nome do molde? (ex.: "CORPO CAPA DE VACINA" já tem "Capa de Vacina".) */
function partNameHasMold(partName: string, moldName: string): boolean {
  const moldWords = wordsOf(moldName);
  return moldWords.length > 0 && containsWordSeq(wordsOf(partName), moldWords);
}

/**
 * Monta os gabaritos com as partes enviadas — UM gabarito por parte, como a
 * Bolsa Baú (Corpo, Fundo e Laterais são cartões separados na categoria
 * "Bolsa Baú"). Cada parte vira um cartão próprio na categoria com o nome do
 * molde, e abre sozinha no editor. Nada de juntar as partes numa prancheta só.
 * O cartão leva o nome da parte + o nome do molde, mas sem repetir: se o nome
 * da parte já traz o nome do molde (ex.: "CORPO CAPA DE VACINA"), o cartão é
 * só o nome da parte. Com uma parte só, o comportamento continua como antes:
 * um gabarito com o nome do molde na categoria "Personalizados".
 */
export function buildTemplatesFromVectorParts(name: string, parts: VectorPartInput[]): Template[] {
  const toPart = (p: VectorPartInput): TemplatePart => {
    const part: TemplatePart = {
      id: uid("part"),
      name: p.name,
      d: p.outline.d,
      vb: p.outline.vb,
      w: p.wMm,
      h: p.hMm,
      x: 0,
      y: 0,
    };
    if (p.outline.guideD) part.guideD = p.outline.guideD;
    return part;
  };
  if (parts.length <= 1) {
    const p = parts[0]!;
    return [
      {
        id: uid("tpl"),
        name,
        category: "Personalizados",
        createdAt: Date.now(),
        sheet: sheetForPartSize(p.wMm, p.hMm),
        parts: layoutParts([toPart(p)]),
      },
    ];
  }
  return parts.map((p) => ({
    id: uid("tpl"),
    // A parte já traz o nome do molde no nome (ex.: "CORPO CAPA DE VACINA"):
    // o cartão é só o nome da parte, sem repetir o molde no fim.
    name: partNameHasMold(p.name, name) ? p.name : `${p.name} ${name}`,
    category: name,
    createdAt: Date.now(),
    sheet: sheetForPartSize(p.wMm, p.hMm),
    parts: layoutParts([toPart(p)]),
  }));
}
