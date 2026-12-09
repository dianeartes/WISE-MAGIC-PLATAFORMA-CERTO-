import html2canvas from "html2canvas";
import jsPDF from "jspdf";

/**
 * O html2canvas 1.4.1 não entende as cores modernas do Tailwind v4
 * (oklch, oklab e color-mix) e aborta a geração do PDF com o erro:
 * "Attempted to parse an unsupported color function 'oklch'".
 *
 * A correção converte essas cores para rgb() SÓ na cópia do elemento
 * que vai para o PDF. A tela do aplicativo não muda nada e nenhuma
 * cor visual do app é alterada.
 */

type RgbaTuple = [number, number, number, number];

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function linearToSrgb(c: number): number {
  const v = clamp01(c);
  return v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

function srgbToLinear(c: number): number {
  const v = clamp01(c);
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** oklab -> rgb (0-255). */
function oklabToRgb(l: number, a: number, b: number): [number, number, number] {
  const l3 = l + 0.3963377774 * a + 0.2158037573 * b;
  const m3 = l - 0.1055613458 * a - 0.0638541728 * b;
  const s3 = l - 0.0894841775 * a - 1.2914855480 * b;
  const lC = l3 ** 3;
  const mC = m3 ** 3;
  const sC = s3 ** 3;
  return [
    Math.round(linearToSrgb(4.0767416621 * lC - 3.3077115913 * mC + 0.2309699292 * sC) * 255),
    Math.round(linearToSrgb(-1.2684380046 * lC + 2.6097574011 * mC - 0.3413193965 * sC) * 255),
    Math.round(linearToSrgb(-0.0041960863 * lC - 0.7034186147 * mC + 1.7076147010 * sC) * 255),
  ];
}

/** rgb (0-255) -> oklab. */
function rgbToOklab(r: number, g: number, b: number): [number, number, number] {
  const lr = srgbToLinear(r / 255);
  const lg = srgbToLinear(g / 255);
  const lb = srgbToLinear(b / 255);
  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;
  const lC = Math.cbrt(l);
  const mC = Math.cbrt(m);
  const sC = Math.cbrt(s);
  return [
    0.2104542553 * lC + 0.7936177850 * mC - 0.0040720468 * sC,
    1.9779984951 * lC - 2.4285922050 * mC + 0.4505937099 * sC,
    0.0259040371 * lC + 0.7827717662 * mC - 0.8086757660 * sC,
  ];
}

/** oklch (L 0-1, C, H em graus) -> rgb (0-255). */
function oklchToRgb(l: number, c: number, hDeg: number): [number, number, number] {
  const h = (hDeg * Math.PI) / 180;
  return oklabToRgb(l, c * Math.cos(h), c * Math.sin(h));
}

const NAMED_COLORS: Record<string, [number, number, number]> = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  red: [255, 0, 0],
  green: [0, 128, 0],
  blue: [0, 0, 255],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  yellow: [255, 255, 0],
  orange: [255, 165, 0],
  purple: [128, 0, 128],
  pink: [255, 192, 203],
  brown: [165, 42, 42],
  cyan: [0, 255, 255],
  magenta: [255, 0, 255],
  lime: [0, 255, 0],
  navy: [0, 0, 128],
  teal: [0, 128, 128],
};

function parseAlpha(token: string | undefined): number {
  if (!token) return 1;
  const t = token.trim();
  if (t.endsWith("%")) return clamp01(parseFloat(t) / 100);
  return clamp01(parseFloat(t));
}

function parseChannel(token: string): number {
  const t = token.trim();
  if (t.endsWith("%")) return (parseFloat(t) / 100) * 255;
  return parseFloat(t);
}

/** Divide uma string no nível superior (ignora parênteses aninhados). */
function splitTopLevel(text: string, separator: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = "";
  for (const ch of text) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === separator && depth === 0) {
      parts.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts.map((p) => p.trim()).filter((p) => p !== "");
}

/** Extrai o conteúdo entre os parênteses de uma chamada "fn(...)". */
function innerOf(call: string): string {
  const start = call.indexOf("(");
  return call.slice(start + 1, call.lastIndexOf(")"));
}

/** "oklch(0.6 0.1 200) 50%" -> ["oklch(0.6 0.1 200)", 50]; "transparent" -> ["transparent", null] */
function parseMixComponent(text: string): [string, number | null] | null {
  const t = text.trim();
  if (!t) return null;
  const match = t.match(/^(.*?)\s+(\d+(?:\.\d+)?%)$/);
  if (match) return [match[1].trim(), parseFloat(match[2])];
  return [t, null];
}

/**
 * Converte uma cor qualquer para [r, g, b, a].
 * Devolve null quando a cor já é um formato que o html2canvas entende
 * (hex, rgb, nome) ou quando não conseguiu interpretar.
 */
function parseColorToTuple(color: string): RgbaTuple | null {
  const c = color.trim().toLowerCase();
  if (!c) return null;
  if (c === "transparent") return [0, 0, 0, 0];

  if (c.startsWith("#")) {
    const hex = c.slice(1);
    const full =
      hex.length === 3 || hex.length === 4
        ? hex.split("").map((ch) => ch + ch).join("")
        : hex;
    if (full.length !== 6 && full.length !== 8) return null;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    const a = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
    if ([r, g, b].some((v) => Number.isNaN(v))) return null;
    return [r, g, b, a];
  }

  if (c.startsWith("rgb(") || c.startsWith("rgba(")) {
    const [colorPart, alphaPart] = splitTopLevel(innerOf(c), "/");
    const nums = colorPart.replace(/,/g, " ").split(/\s+/).filter(Boolean);
    if (nums.length < 3) return null;
    return [
      parseChannel(nums[0]),
      parseChannel(nums[1]),
      parseChannel(nums[2]),
      parseAlpha(alphaPart),
    ];
  }

  if (c.startsWith("oklch(")) {
    const [colorPart, alphaPart] = splitTopLevel(innerOf(c), "/");
    const nums = colorPart.replace(/,/g, " ").split(/\s+/).filter(Boolean);
    if (nums.length < 3) return null;
    const l = nums[0].endsWith("%") ? parseFloat(nums[0]) / 100 : parseFloat(nums[0]);
    const ch = parseFloat(nums[1]);
    const h = parseFloat(nums[2]);
    if ([l, ch, h].some((v) => Number.isNaN(v))) return null;
    const [r, g, b] = oklchToRgb(clamp01(l), ch, h);
    return [r, g, b, parseAlpha(alphaPart)];
  }

  if (c.startsWith("oklab(")) {
    const [colorPart, alphaPart] = splitTopLevel(innerOf(c), "/");
    const nums = colorPart.replace(/,/g, " ").split(/\s+/).filter(Boolean);
    if (nums.length < 3) return null;
    const l = nums[0].endsWith("%") ? parseFloat(nums[0]) / 100 : parseFloat(nums[0]);
    const a = parseFloat(nums[1]);
    const b = parseFloat(nums[2]);
    if ([l, a, b].some((v) => Number.isNaN(v))) return null;
    const [r, g, bl] = oklabToRgb(clamp01(l), a, b);
    return [r, g, bl, parseAlpha(alphaPart)];
  }

  if (c.startsWith("color-mix(")) {
    const parts = splitTopLevel(innerOf(c), ",");
    if (parts.length < 3) return null;
    const space = parts[0].replace(/^in\s+/i, "").trim().toLowerCase();
    const comp1 = parseMixComponent(parts[1]);
    const comp2 = parseMixComponent(parts[2]);
    if (!comp1 || !comp2) return null;
    let [color1, p1] = comp1;
    let [color2, p2] = comp2;
    if (p1 === null && p2 === null) {
      p1 = 50;
      p2 = 50;
    } else if (p1 === null) {
      p1 = 100 - (p2 as number);
    } else if (p2 === null) {
      p2 = 100 - (p1 as number);
    }
    const total = (p1 as number) + (p2 as number);
    if (total <= 0) return null;
    const w1 = (p1 as number) / total;
    const w2 = (p2 as number) / total;
    const alphaScale = Math.min(1, total / 100);
    const t1 = parseColorToTuple(color1);
    const t2 = parseColorToTuple(color2);
    if (!t1 || !t2) return null;
    if (space === "oklab" || space === "oklch") {
      const [l1, a1, b1] = rgbToOklab(t1[0], t1[1], t1[2]);
      const [l2, a2, b2] = rgbToOklab(t2[0], t2[1], t2[2]);
      const [r, g, b] = oklabToRgb(l1 * w1 + l2 * w2, a1 * w1 + a2 * w2, b1 * w1 + b2 * w2);
      return [r, g, b, (t1[3] * w1 + t2[3] * w2) * alphaScale];
    }
    // srgb e demais espaços: mistura direta em rgb (aproximação suficiente p/ o PDF)
    return [
      Math.round(t1[0] * w1 + t2[0] * w2),
      Math.round(t1[1] * w1 + t2[1] * w2),
      Math.round(t1[2] * w1 + t2[2] * w2),
      (t1[3] * w1 + t2[3] * w2) * alphaScale,
    ];
  }

  const named = NAMED_COLORS[c];
  if (named) return [named[0], named[1], named[2], 1];
  return null;
}

function rgbaToCss(t: RgbaTuple): string {
  const [r, g, b, a] = t;
  const ri = Math.round(r);
  const gi = Math.round(g);
  const bi = Math.round(b);
  return a >= 1 ? `rgb(${ri}, ${gi}, ${bi})` : `rgba(${ri}, ${gi}, ${bi}, ${+a.toFixed(3)})`;
}

const UNSUPPORTED_COLOR_FN = ["color-mix(", "oklch(", "oklab("];

/** Troca toda função de cor sem suporte (oklch/oklab/color-mix) por rgb()/rgba(). */
function convertColorValue(value: string): string {
  let out = value;
  for (let pass = 0; pass < 5; pass++) {
    let next = "";
    let i = 0;
    let replaced = false;
    while (i < out.length) {
      let hitAt = -1;
      let hitFn = "";
      for (const fn of UNSUPPORTED_COLOR_FN) {
        const at = out.indexOf(fn, i);
        if (at !== -1 && (hitAt === -1 || at < hitAt)) {
          hitAt = at;
          hitFn = fn;
        }
      }
      if (hitAt === -1) {
        next += out.slice(i);
        break;
      }
      // encontra o ")" que fecha a chamada
      let depth = 0;
      let j = hitAt + hitFn.length;
      while (j < out.length) {
        const ch = out[j];
        if (ch === "(") depth++;
        else if (ch === ")") {
          if (depth === 0) break;
          depth--;
        }
        j++;
      }
      if (j >= out.length) {
        next += out.slice(i);
        break;
      }
      const call = out.slice(hitAt, j + 1);
      const tuple = parseColorToTuple(call);
      if (tuple) {
        next += out.slice(i, hitAt) + rgbaToCss(tuple);
        replaced = true;
      } else {
        next += out.slice(i, j + 1);
      }
      i = j + 1;
    }
    out = next;
    if (!replaced) break;
  }
  return out;
}

const COLOR_PROPS = [
  "color",
  "backgroundColor",
  "borderTopColor",
  "borderRightColor",
  "borderBottomColor",
  "borderLeftColor",
  "outlineColor",
  "textDecorationColor",
  "caretColor",
  "columnRuleColor",
  "fill",
  "stroke",
  "stopColor",
  "floodColor",
  "lightingColor",
] as const;

const SHADOW_PROPS = ["boxShadow", "textShadow"] as const;

const NEEDS_CONVERT = /oklch\(|oklab\(|color-mix\(/;

function toKebab(prop: string): string {
  return prop.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

/**
 * Percorre a árvore e reescreve inline as cores que o html2canvas não
 * entende, usando o estilo computado de cada elemento. Só mexe na cópia
 * que vai virar PDF — a tela continua igual.
 */
function fixColorsInTree(root: HTMLElement): void {
  const els: HTMLElement[] = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))];
  for (const el of els) {
    const cs = getComputedStyle(el);
    for (const prop of COLOR_PROPS) {
      const value = (cs as unknown as Record<string, string>)[prop];
      if (value && NEEDS_CONVERT.test(value)) {
        el.style.setProperty(toKebab(prop), convertColorValue(value));
      }
    }
    for (const prop of SHADOW_PROPS) {
      const value = (cs as unknown as Record<string, string>)[prop];
      if (value && value !== "none" && NEEDS_CONVERT.test(value)) {
        el.style.setProperty(toKebab(prop), convertColorValue(value));
      }
    }
  }
}

/**
 * Converts an image src to base64 Data URL to eliminate CORS/taint issues in html2canvas.
 */
export async function convertImgToDataUrl(src: string): Promise<string> {
  if (!src || src.startsWith("data:")) return src;

  try {
    const res = await fetch(src);
    const blob = await res.blob();
    return await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === "string" ? reader.result : src);
      };
      reader.onerror = () => resolve(src);
      reader.readAsDataURL(blob);
    });
  } catch (err) {
    console.warn("Falha ao converter imagem para DataURL:", src, err);
    return src;
  }
}

/**
 * Inlines all <img> tags inside an element to base64 data URLs.
 */
export async function inlineAllImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll("img"));
  await Promise.all(
    imgs.map(async (img) => {
      if (!img.src || img.src.startsWith("data:")) return;
      const dataUrl = await convertImgToDataUrl(img.src);
      if (dataUrl && dataUrl.startsWith("data:")) {
        img.src = dataUrl;
      }
    })
  );
}

export interface DownloadPdfOptions {
  targetWidthPx?: number;
  scale?: number;
}

/**
 * Generates and downloads a clean, multi-page or single-page A4 PDF from a DOM element
 * using an off-screen container to completely isolate the element from modal transforms,
 * dialog scrolling, and mobile viewport constraints.
 */
export async function downloadElementAsPdf(
  element: HTMLElement,
  fileName: string,
  options?: DownloadPdfOptions
): Promise<void> {
  const targetWidthPx = options?.targetWidthPx || 800;
  const scale = options?.scale || 2;

  // Clone element into an isolated offscreen container
  const clone = element.cloneNode(true) as HTMLElement;
  const container = document.createElement("div");
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.style.top = "0";
  container.style.width = `${targetWidthPx}px`;
  container.style.maxWidth = `${targetWidthPx}px`;
  container.style.minWidth = `${targetWidthPx}px`;
  container.style.backgroundColor = "#ffffff";
  container.style.color = "#1e3836";
  container.style.zIndex = "-9999";
  container.style.overflow = "visible";
  container.style.boxSizing = "border-box";
  container.setAttribute("data-pdf-offscreen", "true");
  container.appendChild(clone);
  document.body.appendChild(container);

  try {
    // Convert all images to base64 in the clone
    await inlineAllImages(clone);

    // O html2canvas não entende oklch (Tailwind v4): converte as cores
    // da cópia para rgb() antes de desenhar. A tela não muda.
    fixColorsInTree(clone);

    // Wait for layout and images to be painted
    await new Promise((resolve) => setTimeout(resolve, 80));

    const canvas = await html2canvas(clone, {
      scale: scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: "#ffffff",
      width: targetWidthPx,
      windowWidth: targetWidthPx,
      scrollX: 0,
      scrollY: 0,
      logging: false,
      imageTimeout: 8000,
      onclone: (clonedDoc) => {
        // Converte de novo no documento clonado pelo html2canvas,
        // caso alguma cor tenha escapado da primeira conversão.
        const offscreen = clonedDoc.querySelector('[data-pdf-offscreen="true"]');
        const target = offscreen?.firstElementChild as HTMLElement | null;
        if (target) fixColorsInTree(target);
      },
    });

    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = 210;
    const pdfHeight = 297;
    const imgWidth = pdfWidth;
    const totalImgHeightMm = (canvas.height * imgWidth) / canvas.width;

    if (totalImgHeightMm <= pdfHeight) {
      // Single page PDF
      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      pdf.addImage(imgData, "JPEG", 0, 0, imgWidth, totalImgHeightMm);
    } else {
      // Multi-page clean slicing
      const pageHeightPx = (canvas.width * pdfHeight) / imgWidth;
      let renderedHeightPx = 0;

      while (renderedHeightPx < canvas.height) {
        const sliceHeightPx = Math.min(pageHeightPx, canvas.height - renderedHeightPx);
        const sliceCanvas = document.createElement("canvas");
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = sliceHeightPx;
        const ctx = sliceCanvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, sliceHeightPx);
          ctx.drawImage(
            canvas,
            0,
            renderedHeightPx,
            canvas.width,
            sliceHeightPx,
            0,
            0,
            canvas.width,
            sliceHeightPx
          );
        }

        const sliceImgData = sliceCanvas.toDataURL("image/jpeg", 0.95);
        const sliceHeightMm = (sliceHeightPx * imgWidth) / canvas.width;

        if (renderedHeightPx > 0) {
          pdf.addPage();
        }
        pdf.addImage(sliceImgData, "JPEG", 0, 0, imgWidth, sliceHeightMm);

        renderedHeightPx += sliceHeightPx;
      }
    }

    const safeFileName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
    pdf.save(safeFileName);
  } finally {
    container.remove();
  }
}
