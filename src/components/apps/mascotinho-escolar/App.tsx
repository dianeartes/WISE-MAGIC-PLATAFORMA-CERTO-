// ---------------------------------------------------------------------------
// MASCOTINHO ESCOLAR (dentro do botão de Papelaria)
//
// Ideia da Artes: a mãe envia a foto da criança, escolhe um tema
// infantil e o estilo do desenho (3D caricatura realista ou cartoon), e
// a IA transforma a criança num mascotinho naquele tema, mantendo o
// rostinho parecido com a foto, no estilo do prompt da Artes (fundo
// branco, sem cenário atrás do personagem). Aí monta o kit escolar:
// etiquetas de caderno, de livro e de lápis, capa de caderno,
// chaveiro redondinho e capa para garrafinha — cada peça com
// quantidade e tamanho certinho em cm. Cada modelo sai SEPARADO:
// um arquivo PDF/PNG só daquele modelo, montado nas folhas A4 dele,
// com elementos bonitos do tema e o nome da criança. O projeto salva
// na conta da cliente.
//
// Geração pelo servidor (POST /api/gemini/generate-image), com a chave
// do Gemini salva no Admin API — nunca no navegador — e os mesmos
// limites diários dos outros aplicativos de IA. Erro real da IA aparece
// em português, sem imagem falsa.
// ---------------------------------------------------------------------------

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Download,
  FileDown,
  ImagePlus,
  Loader2,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api } from "./api";
import { sessionTokenHeaders } from "../../../lib/space-client";
import "./theme.css";

type StyleId = "3d" | "cartoon";
type PieceId =
  | "etiqueta-caderno"
  | "etiqueta-livro"
  | "etiqueta-lapis"
  | "capa-caderno"
  | "chaveiro"
  | "garrafinha"
  | "folha-dados"
  | "bottons";

interface Piece {
  id: PieceId;
  enabled: boolean;
  quantity: number;
  widthCm: number;
  heightCm: number;
}

interface Theme {
  id: string;
  label: string;
  outfit: string; // só a roupinha/acessórios — sem cenário atrás
  colors: [string, string, string]; // fundo claro, fundo escuro, destaque
  decor: string[]; // elementinhos do tema desenhados nas peças
}

const THEMES: Theme[] = [
  { id: "cowboy", label: "Cowboy / Fazenda", outfit: "cowboy outfit with brown hat, yellow plaid shirt, cow-print vest, red bandana and boots", colors: ["#fff7e6", "#f3d9a4", "#b45309"], decor: ["★", "♥", "✿"] },
  { id: "princesa", label: "Princesa", outfit: "princess dress with tiara and magic wand", colors: ["#fdf2f8", "#fbcfe8", "#db2777"], decor: ["♛", "♥", "✦"] },
  { id: "super-heroi", label: "Super-herói", outfit: "superhero suit with cape and mask", colors: ["#eff6ff", "#bfdbfe", "#1d4ed8"], decor: ["★", "⚡", "✦"] },
  { id: "sereia", label: "Sereia", outfit: "mermaid tail and seashell top", colors: ["#ecfeff", "#a5f3fc", "#0891b2"], decor: ["✿", "♥", "✦"] },
  { id: "dinossauro", label: "Dinossauro", outfit: "cute dinosaur costume with spikes and tail", colors: ["#f0fdf4", "#bbf7d0", "#16a34a"], decor: ["✿", "★", "♥"] },
  { id: "astronauta", label: "Astronauta", outfit: "astronaut spacesuit with helmet", colors: ["#eef2ff", "#c7d2fe", "#4338ca"], decor: ["★", "☾", "✦"] },
  { id: "unicornio", label: "Unicórnio", outfit: "unicorn costume with horn and rainbow mane", colors: ["#faf5ff", "#e9d5ff", "#9333ea"], decor: ["♥", "✦", "✿"] },
  { id: "futebol", label: "Futebol", outfit: "soccer player uniform holding a soccer ball", colors: ["#f0fdf4", "#86efac", "#15803d"], decor: ["★", "⚽", "✦"] },
  { id: "bailarina", label: "Bailarina", outfit: "ballet tutu dress and ballet shoes", colors: ["#fff1f2", "#fecdd3", "#e11d48"], decor: ["♥", "✿", "✦"] },
  { id: "pirata", label: "Pirata", outfit: "pirate outfit with hat and eye patch", colors: ["#fffbeb", "#fde68a", "#92400e"], decor: ["★", "⚓", "✦"] },
  { id: "bombeiro", label: "Bombeiro", outfit: "firefighter uniform with helmet", colors: ["#fef2f2", "#fecaca", "#dc2626"], decor: ["★", "♥", "✦"] },
  { id: "medico", label: "Médica / Médico", outfit: "doctor coat with stethoscope", colors: ["#f0fdfa", "#99f6e4", "#0f766e"], decor: ["✚", "♥", "✦"] },
  { id: "outro", label: "Outro tema…", outfit: "", colors: ["#fdf4ff", "#f5d0fe", "#a21caf"], decor: ["♥", "✦", "✿"] },
];

const PIECE_DEFS: { id: PieceId; label: string; hint: string; quantity: number; widthCm: number; heightCm: number }[] = [
  { id: "etiqueta-caderno", label: "Etiqueta de caderno", hint: "a grande, com nome e ano", quantity: 4, widthCm: 8, heightCm: 4 },
  { id: "etiqueta-livro", label: "Etiqueta de livro", hint: "para livros e pastas", quantity: 4, widthCm: 6, heightCm: 3 },
  { id: "etiqueta-lapis", label: "Etiqueta de lápis", hint: "pequenininha, para lápis e canetas", quantity: 12, widthCm: 3, heightCm: 1.5 },
  { id: "capa-caderno", label: "Capa de caderno", hint: "folha própria, mascotinho bem grande", quantity: 1, widthCm: 20, heightCm: 28 },
  { id: "chaveiro", label: "Chaveiro redondinho", hint: "círculo, o tamanho é o diâmetro", quantity: 2, widthCm: 5, heightCm: 5 },
  { id: "garrafinha", label: "Capa para garrafinha", hint: "envolve a garrafinha de água", quantity: 1, widthCm: 20, heightCm: 8 },
  { id: "folha-dados", label: "Folha de dados pessoais", hint: "página com nome, escola, turma e telefone", quantity: 1, widthCm: 20, heightCm: 28 },
  { id: "bottons", label: "Bottons", hint: "redondinhos, o tamanho é o diâmetro", quantity: 6, widthCm: 5.5, heightCm: 5.5 },
];

const NOTEBOOK_TYPES: { label: string; widthCm: number; heightCm: number }[] = [
  { label: "Universitário / espiral grande", widthCm: 20, heightCm: 28 },
  { label: "Brochura", widthCm: 20, heightCm: 27.5 },
  { label: "Caderno pequeno", widthCm: 14, heightCm: 20 },
  { label: "Desenho", widthCm: 27.5, heightCm: 20 },
  { label: "Meia pauta", widthCm: 20, heightCm: 27.5 },
  { label: "Caligrafia", widthCm: 20, heightCm: 27.5 },
];

const defaultPieces = (): Piece[] =>
  PIECE_DEFS.map((d) => ({
    id: d.id,
    enabled: true,
    quantity: d.quantity,
    widthCm: d.widthCm,
    heightCm: d.heightCm,
  }));

// Folha A4 em 300 dpi: o tamanho em cm sai exato na impressão.
const A4_W_CM = 21;
const A4_H_CM = 29.7;
const PX_PER_CM = 300 / 2.54;
const SHEET_W = Math.round(A4_W_CM * PX_PER_CM);
const SHEET_H = Math.round(A4_H_CM * PX_PER_CM);
const MARGIN_CM = 0.7;
const GAP_CM = 0.35;

interface PlacedPiece {
  piece: Piece;
  xCm: number;
  yCm: number;
}

/** Arruma UM modelo só nas folhas A4 dele (prateleiras, da esquerda
 *  para a direita). Cada modelo sai separado, no arquivo dele: nada
 *  de peças misturadas na mesma folha. A capa de caderno vai sempre
 *  em folha própria. */
function packSheets(piece: Piece): PlacedPiece[][] {
  const sheets: PlacedPiece[][] = [];
  const usableW = A4_W_CM - MARGIN_CM * 2;
  const usableH = A4_H_CM - MARGIN_CM * 2;

  if (piece.id === "capa-caderno" || piece.id === "folha-dados") {
    for (let i = 0; i < piece.quantity; i++) {
      sheets.push([{ piece, xCm: 0, yCm: 0 }]);
    }
    return sheets;
  }

  let sheet: PlacedPiece[] = [];
  let x = 0;
  let y = 0;
  let rowH = 0;
  const flush = () => {
    if (sheet.length) sheets.push(sheet);
    sheet = [];
    x = 0;
    y = 0;
    rowH = 0;
  };
  for (let i = 0; i < piece.quantity; i++) {
    const w = Math.min(piece.widthCm, usableW);
    const h = Math.min(piece.heightCm, usableH);
    if (x + w > usableW + 0.001) {
      x = 0;
      y += rowH + GAP_CM;
      rowH = 0;
    }
    if (y + h > usableH + 0.001) flush();
    sheet.push({ piece, xCm: MARGIN_CM + x, yCm: MARGIN_CM + y });
    x += w + GAP_CM;
    rowH = Math.max(rowH, h);
  }
  flush();
  return sheets;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    img.src = src;
  });
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Desenha a imagem cobrindo a caixa (recorta o excesso, sem esticar). */
function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

/** Texto com tamanho ajustado para caber na largura. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  startPx: number,
  weight = 900,
): number {
  let px = startPx;
  ctx.font = `${weight} ${px}px "Arial Rounded MT Bold", Arial, sans-serif`;
  while (px > 8 && ctx.measureText(text).width > maxWidth) {
    px -= Math.max(1, px * 0.06);
    ctx.font = `${weight} ${px}px "Arial Rounded MT Bold", Arial, sans-serif`;
  }
  return px;
}

interface KitInfo {
  name: string;
  grade: string;
  school: string;
  theme: Theme;
  edit: EditState;
  dataFields: { turma: string; endereco: string; telefone: string; responsavel: string };
}

/** Edição do jeitinho dela: cores, plaquinha, elementinhos, fundo da
 *  capa e onde ficam mascotinho, nome e elementinhos (arrastando). */
interface EditState {
  bgColor: string; // "" = cor do tema
  accentColor: string; // "" = cor do tema
  plaque: "branca" | "colorida" | "sem";
  decorOn: boolean;
  decorSymbol: string; // "" = elementinhos do tema
  capaBg: "tema" | "claro" | "escuro" | "branco";
  mascotScale: number; // 0.6 a 1.5
  mascotDx: number; // fração da largura da peça
  mascotDy: number;
  nameDx: number;
  nameDy: number;
  decorDx: number;
  decorDy: number;
}

const defaultEdit = (): EditState => ({
  bgColor: "",
  accentColor: "",
  plaque: "branca",
  decorOn: true,
  decorSymbol: "",
  capaBg: "tema",
  mascotScale: 1,
  mascotDx: 0,
  mascotDy: 0,
  nameDx: 0,
  nameDy: 0,
  decorDx: 0,
  decorDy: 0,
});

/** Elementinhos do tema (estrelinhas, corações, brilhos) espalhados
 *  ao redor da peça, bem clarinhos, sem cobrir o mascotinho. */
function drawDecor(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: Theme,
  count: number,
  dxOff = 0,
  dyOff = 0,
) {
  const accent = theme.colors[2];
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let i = 0; i < count; i++) {
    const symbol = theme.decor[i % theme.decor.length];
    // Posições fixas (sem sorteio): a prévia sai sempre igual.
    const dx = x + dxOff + (((i * 41 + 13) % 100) / 100) * w;
    const dy = y + dyOff + (((i * 59 + 7) % 100) / 100) * h;
    const size = Math.min(w, h) * (0.07 + ((i * 17) % 5) * 0.014);
    ctx.font = `${size}px Arial, sans-serif`;
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.85)" : accent;
    ctx.globalAlpha = i % 3 === 0 ? 0.9 : 0.32;
    ctx.fillText(symbol, dx, dy);
  }
  ctx.restore();
}

/** Nome bonito: letra grossa com contorno branco e sombrinha. */
function drawPrettyName(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  startPx: number,
  color: string,
) {
  const px = fitText(ctx, text, maxWidth, startPx);
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(0,0,0,0.22)";
  ctx.shadowBlur = px * 0.08;
  ctx.shadowOffsetY = px * 0.05;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = Math.max(3, px * 0.22);
  ctx.strokeText(text, cx, cy);
  ctx.shadowColor = "transparent";
  ctx.fillStyle = color;
  ctx.fillText(text, cx, cy);
  ctx.restore();
  return px;
}

/** Plaquinha arredondada com o ano/escola dentro. */
function drawPill(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  heightPx: number,
  accent: string,
) {
  if (!text) return;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const px = fitText(ctx, text, maxWidth, heightPx * 0.62, 800);
  const tw = Math.min(maxWidth + heightPx * 0.9, ctx.measureText(text).width + heightPx * 0.9);
  roundRect(ctx, cx - tw / 2, cy - heightPx / 2, tw, heightPx, heightPx / 2);
  ctx.fillStyle = "rgba(255,255,255,0.94)";
  ctx.fill();
  ctx.lineWidth = Math.max(2, heightPx * 0.05);
  ctx.strokeStyle = accent;
  ctx.stroke();
  ctx.fillStyle = "#44403c";
  ctx.font = `800 ${px}px "Arial Rounded MT Bold", Arial, sans-serif`;
  ctx.fillText(text, cx, cy + 1);
  ctx.restore();
}

interface MascotArt {
  canvas: HTMLCanvasElement;
  silhouette: HTMLCanvasElement;
}

/** Recorta o fundo branco da geração (só o branco ligado às bordas,
 *  sem comer o branco da roupinha) e prepara a silhueta para o
 *  contorno branco de adesivo ao redor do personagem. */
function processMascot(img: HTMLImageElement): MascotArt | null {
  const scale = Math.min(1, 900 / Math.max(img.width, img.height));
  const w = Math.max(2, Math.round(img.width * scale));
  const h = Math.max(2, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, w, h);
  try {
    const data = ctx.getImageData(0, 0, w, h);
    const px = data.data;
    const isWhite = (i: number) => {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      return Math.min(r, g, b) > 240 && Math.max(r, g, b) - Math.min(r, g, b) < 20;
    };
    const seen = new Uint8Array(w * h);
    const stack: number[] = [];
    for (let x = 0; x < w; x++) { stack.push(x, (h - 1) * w + x); }
    for (let y = 0; y < h; y++) { stack.push(y * w, y * w + w - 1); }
    while (stack.length) {
      const pos = stack.pop() as number;
      if (seen[pos]) continue;
      seen[pos] = 1;
      if (!isWhite(pos * 4)) continue;
      px[pos * 4 + 3] = 0;
      const x = pos % w;
      const y = (pos / w) | 0;
      if (x > 0) stack.push(pos - 1);
      if (x < w - 1) stack.push(pos + 1);
      if (y > 0) stack.push(pos - w);
      if (y < h - 1) stack.push(pos + w);
    }
    ctx.putImageData(data, 0, 0);
  } catch {
    // Se não der para recortar, usa a imagem como veio.
  }
  const silhouette = document.createElement("canvas");
  silhouette.width = w;
  silhouette.height = h;
  const sctx = silhouette.getContext("2d");
  if (sctx) {
    sctx.drawImage(canvas, 0, 0);
    sctx.globalCompositeOperation = "source-in";
    sctx.fillStyle = "#ffffff";
    sctx.fillRect(0, 0, w, h);
  }
  return { canvas, silhouette };
}

/** Mascotinho como adesivo: corpo inteiro, contorno branco ao redor,
 *  sobre o fundo do tema da peça. */
function drawMascotSticker(
  ctx: CanvasRenderingContext2D,
  art: MascotArt,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const scale = Math.min(w / art.canvas.width, h / art.canvas.height);
  const dw = art.canvas.width * scale;
  const dh = art.canvas.height * scale;
  const dx = x + (w - dw) / 2;
  const dy = y + (h - dh) / 2;
  const r = Math.max(3, Math.min(dw, dh) * 0.022);
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.25)";
  ctx.shadowBlur = r * 1.4;
  ctx.shadowOffsetY = r * 0.7;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.drawImage(art.silhouette, dx + Math.cos(a) * r, dy + Math.sin(a) * r, dw, dh);
  }
  ctx.restore();
  ctx.drawImage(art.canvas, dx, dy, dw, dh);
}

function drawPiece(
  ctx: CanvasRenderingContext2D,
  placed: PlacedPiece,
  mascot: MascotArt | null,
  info: KitInfo,
) {
  const { piece } = placed;
  const isCapa = piece.id === "capa-caderno" || piece.id === "folha-dados";
  // A capa ocupa a folha inteira (no tamanho escolhido, centralizada);
  // se passar da folha, encolhe proporcional para caber.
  let wCm = piece.widthCm;
  let hCm = piece.heightCm;
  let xCm = placed.xCm;
  let yCm = placed.yCm;
  if (isCapa) {
    const scale = Math.min(1, A4_W_CM / wCm, A4_H_CM / hCm);
    wCm *= scale;
    hCm *= scale;
    xCm = (A4_W_CM - wCm) / 2;
    yCm = (A4_H_CM - hCm) / 2;
  }
  const x = xCm * PX_PER_CM;
  const y = yCm * PX_PER_CM;
  const w = wCm * PX_PER_CM;
  const h = hCm * PX_PER_CM;
  const edit = info.edit;
  const accent = edit.accentColor || info.theme.colors[2];
  const bgDark = edit.bgColor || info.theme.colors[1];
  const bgLight = edit.bgColor ? "#ffffff" : info.theme.colors[0];
  const decorTheme: Theme = edit.decorSymbol
    ? { ...info.theme, decor: [edit.decorSymbol] }
    : info.theme;
  const mDx = edit.mascotDx * w;
  const mDy = edit.mascotDy * h;
  const nDx = edit.nameDx * w;
  const nDy = edit.nameDy * h;
  const dDx = edit.decorDx * w;
  const dDy = edit.decorDy * h;
  const name = (info.name || "NOME DA CRIANÇA").toUpperCase();
  const grade = info.grade.trim();
  const school = info.school.trim();

  ctx.save();

  if (piece.id === "chaveiro" || piece.id === "bottons") {
    // Círculo: fundo do tema com elementinhos, mascotinho no meio,
    // nome bonito e plaquinha do ano embaixo.
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.min(w, h) / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, bgLight);
    grad.addColorStop(1, bgDark);
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    if (edit.decorOn) drawDecor(ctx, x, y, w, h * 0.72, decorTheme, 9, dDx, dDy);
    if (mascot) drawMascotSticker(ctx, mascot, x + w * 0.08 + mDx - (w * 0.84 * (edit.mascotScale - 1)) / 2, y - h * 0.06 + mDy - (h * 0.82 * (edit.mascotScale - 1)) / 2, w * 0.84 * edit.mascotScale, h * 0.82 * edit.mascotScale);
    drawPrettyName(ctx, name, cx + nDx, y + h * 0.82 + nDy, w * 0.84, h * 0.15, accent);
    if (grade) drawPill(ctx, grade, cx + nDx, y + h * 0.93 + nDy, w * 0.6, h * 0.09, accent);
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(3, w * 0.014);
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, r - Math.max(7, w * 0.035), 0, Math.PI * 2);
    ctx.lineWidth = Math.max(2, w * 0.007);
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Peças retangulares (etiquetas, capa, garrafinha).
  const radius = Math.min(w, h) * (isCapa ? 0.035 : 0.14);
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  if (isCapa && edit.capaBg === "branco") {
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(1, "#ffffff");
  } else if (isCapa && edit.capaBg === "claro") {
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(1, bgLight);
  } else if (isCapa && edit.capaBg === "escuro") {
    grad.addColorStop(0, accent);
    grad.addColorStop(1, bgDark);
  } else {
    grad.addColorStop(0, bgLight);
    grad.addColorStop(0.55, bgDark);
    grad.addColorStop(1, bgLight);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // Bolhas suaves do tema ao fundo.
  ctx.fillStyle = "rgba(255,255,255,0.4)";
  const bubbles = isCapa ? 14 : 5;
  for (let i = 0; i < bubbles; i++) {
    const dx = x + (((i * 37 + 9) % 100) / 100) * w;
    const dy = y + (((i * 53 + 15) % 100) / 100) * h;
    ctx.beginPath();
    ctx.arc(dx, dy, Math.min(w, h) * (0.05 + ((i * 13) % 4) * 0.02), 0, Math.PI * 2);
    ctx.fill();
  }

  if (piece.id === "folha-dados") {
    // Folha de dados pessoais: mascotinho, título bonito e campos
    // com linhazinha para preencher (o que ela digitar já vem escrito).
    if (edit.decorOn) drawDecor(ctx, x, y, w, h, decorTheme, 26, dDx, dDy);
    if (mascot) {
      const mh = h * 0.34 * edit.mascotScale;
      const mw = w * 0.52 * edit.mascotScale;
      drawMascotSticker(ctx, mascot, x + w * 0.04 + mDx, y + h * 0.03 + mDy, mw, mh);
    }
    drawPrettyName(ctx, "MEUS DADOS", x + w * 0.72 + nDx, y + h * 0.13 + nDy, w * 0.5, h * 0.055, accent);
    if (name) drawPill(ctx, name, x + w * 0.72 + nDx, y + h * 0.21 + nDy, w * 0.46, h * 0.045, accent);
    const fields: [string, string][] = [
      ["Nome", info.name],
      ["Escola", school],
      ["Ano / Série", grade],
      ["Turma", info.dataFields.turma],
      ["Endereço", info.dataFields.endereco],
      ["Telefone", info.dataFields.telefone],
      ["Mãe / Pai / Responsável", info.dataFields.responsavel],
    ];
    const fx = x + w * 0.08;
    const fw = w * 0.84;
    let fy = y + h * 0.42;
    const fh = h * 0.078;
    for (const [label, value] of fields) {
      ctx.save();
      roundRect(ctx, fx, fy, fw, fh, fh * 0.28);
      ctx.fillStyle = "rgba(255,255,255,0.94)";
      ctx.fill();
      ctx.lineWidth = Math.max(2, w * 0.004);
      ctx.strokeStyle = accent;
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillStyle = accent;
      fitText(ctx, `${label}:`, fw * 0.42, fh * 0.42, 900);
      ctx.fillText(`${label}:`, fx + fw * 0.035, fy + fh / 2);
      const labelW = ctx.measureText(`${label}:`).width;
      if (value.trim()) {
        ctx.fillStyle = "#292524";
        fitText(ctx, value.trim(), fw - labelW - fw * 0.1, fh * 0.44, 700);
        ctx.fillText(value.trim(), fx + labelW + fw * 0.06, fy + fh / 2);
      } else {
        ctx.strokeStyle = "rgba(120,113,108,0.6)";
        ctx.setLineDash([8, 7]);
        ctx.beginPath();
        ctx.moveTo(fx + labelW + fw * 0.06, fy + fh * 0.68);
        ctx.lineTo(fx + fw * 0.96, fy + fh * 0.68);
        ctx.stroke();
      }
      ctx.restore();
      fy += fh + h * 0.014;
    }
  } else if (isCapa) {
    // Capa bonita: elementos do tema ao redor, nome bem grande e
    // bonito em cima, mascotinho grande no meio, ano e escola em
    // plaquinhas. Nada de fundo liso com nome simples.
    if (edit.decorOn) drawDecor(ctx, x, y, w, h, decorTheme, 34, dDx, dDy);
    if (mascot) {
      const mh = h * 0.8 * edit.mascotScale;
      const mw = w * 0.96 * edit.mascotScale;
      drawMascotSticker(ctx, mascot, x + (w - mw) / 2 + mDx, y + h * 0.03 + mDy - (mh - h * 0.8) / 2, mw, mh);
    }
    // Plaquinha do nome com moldura dupla e elementinhos nas pontas.
    const plaqueW = w * 0.88;
    const plaqueH = h * (grade ? 0.185 : 0.15);
    const plaqueX = x + (w - plaqueW) / 2 + nDx;
    const plaqueY = y + h - plaqueH - h * 0.045 + nDy;
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.18)";
    ctx.shadowBlur = h * 0.012;
    ctx.shadowOffsetY = h * 0.006;
    if (edit.plaque !== "sem") {
      roundRect(ctx, plaqueX, plaqueY, plaqueW, plaqueH, plaqueH * 0.3);
      ctx.fillStyle = edit.plaque === "colorida" ? accent : "rgba(255,255,255,0.95)";
      ctx.fill();
    }
    ctx.restore();
    if (edit.plaque !== "sem") {
      roundRect(ctx, plaqueX, plaqueY, plaqueW, plaqueH, plaqueH * 0.3);
      ctx.lineWidth = Math.max(3, w * 0.007);
      ctx.strokeStyle = edit.plaque === "colorida" ? "#ffffff" : accent;
      ctx.stroke();
      roundRect(ctx, plaqueX + w * 0.014, plaqueY + h * 0.01, plaqueW - w * 0.028, plaqueH - h * 0.02, plaqueH * 0.24);
      ctx.lineWidth = Math.max(2, w * 0.0035);
      ctx.strokeStyle = edit.plaque === "colorida" ? "rgba(255,255,255,0.75)" : bgDark;
      ctx.stroke();
    }
    ctx.save();
    ctx.font = `${plaqueH * 0.34}px Arial, sans-serif`;
    ctx.fillStyle = accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(decorTheme.decor[0], plaqueX + plaqueW * 0.055, plaqueY + plaqueH / 2);
    ctx.fillText(decorTheme.decor[0], plaqueX + plaqueW * 0.945, plaqueY + plaqueH / 2);
    ctx.restore();
    drawPrettyName(
      ctx, name, x + w / 2 + nDx,
      plaqueY + plaqueH * (grade ? 0.38 : 0.52),
      plaqueW * 0.8, h * 0.088, edit.plaque === "colorida" ? "#ffffff" : accent,
    );
    if (grade) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = edit.plaque === "colorida" ? "#ffffff" : "#44403c";
      fitText(ctx, grade, plaqueW * 0.6, h * 0.042, 800);
      ctx.fillText(grade, x + w / 2 + nDx, plaqueY + plaqueH * 0.8);
      ctx.restore();
    }
    if (school) drawPill(ctx, school, x + w / 2, y + h * 0.045, w * 0.72, h * 0.045, accent);
  } else {
    // Etiquetas e garrafinha: elementinhos do tema ao redor,
    // mascotinho de um lado, nome bonito do outro, ano em plaquinha.
    // Painel branco por dentro da moldura, como nas referências.
    roundRect(ctx, x + w * 0.025, y + h * 0.07, w * 0.95, h * 0.86, Math.min(w, h) * 0.1);
    ctx.fillStyle = "rgba(255,255,255,0.94)";
    ctx.fill();
    if (edit.decorOn) drawDecor(ctx, x + w * 0.62, y, w * 0.36, h, decorTheme, piece.id === "etiqueta-lapis" ? 2 : 5, dDx, dDy);
    const small = piece.id === "etiqueta-lapis";
    const mascotW = w * (small ? 0.36 : 0.4);
    if (mascot) {
      drawMascotSticker(ctx, mascot, x + w * 0.01 + mDx - (mascotW * (edit.mascotScale - 1)) / 2, y + h * 0.03 + mDy - (h * 0.94 * (edit.mascotScale - 1)) / 2, mascotW * edit.mascotScale, h * 0.94 * edit.mascotScale);
    }
    const textCx = x + mascotW + (w - mascotW) / 2 + w * 0.015 + nDx;
    const textW = w - mascotW - w * 0.09;
    const showGrade = Boolean(grade);
    const showSchool = Boolean(school) && !small && piece.id !== "etiqueta-livro";
    const nameY = y + h * (showGrade || showSchool ? 0.36 : 0.5) + nDy;
    drawPrettyName(ctx, name, textCx, nameY, textW, h * (small ? 0.4 : 0.36), accent);
    if (showGrade) {
      drawPill(ctx, grade, textCx, y + h * (small ? 0.78 : 0.68) + nDy, textW * 0.85, h * (small ? 0.34 : 0.26), accent);
    }
    if (showSchool) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#44403c";
      fitText(ctx, school, textW, h * 0.2, 700);
      ctx.fillText(school, textCx, y + h * 0.88 + nDy);
      ctx.restore();
    }
  }
  ctx.restore();

  // Moldura dupla da peça + linha de corte discreta.
  ctx.save();
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, radius);
  ctx.lineWidth = Math.max(2.5, Math.min(w, h) * (isCapa ? 0.008 : 0.014));
  ctx.strokeStyle = accent;
  ctx.stroke();
  const inset = Math.max(5, Math.min(w, h) * 0.03);
  roundRect(ctx, x + inset, y + inset, w - inset * 2, h - inset * 2, Math.max(2, radius - inset));
  ctx.lineWidth = Math.max(1.8, Math.min(w, h) * 0.006);
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.stroke();
  if (!isCapa) {
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = "rgba(120,113,108,0.55)";
    roundRect(ctx, x - GAP_CM * PX_PER_CM * 0.32, y - GAP_CM * PX_PER_CM * 0.32, w + GAP_CM * PX_PER_CM * 0.64, h + GAP_CM * PX_PER_CM * 0.64, radius);
    ctx.stroke();
  }
  ctx.restore();
}

async function renderSheet(
  sheet: PlacedPiece[],
  mascot: MascotArt | null,
  info: KitInfo,
): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = SHEET_W;
  canvas.height = SHEET_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível montar a folha.");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, SHEET_W, SHEET_H);
  for (const placed of sheet) drawPiece(ctx, placed, mascot, info);
  return canvas.toDataURL("image/png");
}

/** Comprime a foto enviada (máx. 1024 px, JPEG) para gerar e salvar leve. */
async function compressPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Não foi possível ler a foto.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function readServerError(response: Response): Promise<string> {
  try {
    const data = await response.json();
    return data?.error || data?.message || "Algo deu errado. Tente de novo.";
  } catch {
    return "Algo deu errado. Tente de novo.";
  }
}

interface SavedProject {
  id: number;
  name: string;
  data: {
    photoKey: string | null;
    mascotKey: string | null;
    themeId: string;
    themeText: string;
    style: StyleId;
    childName: string;
    grade: string;
    school: string;
    pieces: Piece[];
    edit?: EditState;
    turma?: string;
    endereco?: string;
    telefone?: string;
    responsavel?: string;
  };
  updatedAt: string;
}

export const MascotinhoEscolarApp: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [photo, setPhoto] = useState("");
  const [photoKey, setPhotoKey] = useState<string | null>(null);
  const [mascot, setMascot] = useState("");
  const [mascotKey, setMascotKey] = useState<string | null>(null);
  const [themeId, setThemeId] = useState("cowboy");
  const [themeText, setThemeText] = useState("");
  const [style, setStyle] = useState<StyleId>("3d");
  const [childName, setChildName] = useState("");
  const [grade, setGrade] = useState("");
  const [school, setSchool] = useState("");
  const [turma, setTurma] = useState("");
  const [endereco, setEndereco] = useState("");
  const [telefone, setTelefone] = useState("");
  const [responsavel, setResponsavel] = useState("");
  const [pieces, setPieces] = useState<Piece[]>(defaultPieces);
  const [edit, setEdit] = useState<EditState>(defaultEdit);
  const [editPieceId, setEditPieceId] = useState<PieceId>("capa-caderno");
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [modelImages, setModelImages] = useState<Partial<Record<PieceId, string[]>>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const theme = useMemo(
    () => THEMES.find((t) => t.id === themeId) ?? THEMES[0],
    [themeId],
  );

  const refreshProjects = useCallback(async () => {
    try {
      const res = await api.listProjects({});
      setProjects(res.projects as SavedProject[]);
    } catch {
      // Sem projetos salvos ainda (ou sessão nova): a lista fica vazia.
    }
  }, []);

  useEffect(() => {
    void refreshProjects();
  }, [refreshProjects]);

  // Prévia separada por modelo: igualzinha ao arquivo que baixa.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const mascotImg = mascot
          ? await loadImage(mascot).then(processMascot).catch(() => null)
          : null;
        const info: KitInfo = { name: childName, grade, school, theme, edit, dataFields: { turma, endereco, telefone, responsavel } };
        const byModel: Partial<Record<PieceId, string[]>> = {};
        for (const piece of pieces) {
          if (!piece.enabled) continue;
          const images: string[] = [];
          for (const sheet of packSheets(piece)) {
            images.push(await renderSheet(sheet, mascotImg, info));
          }
          byModel[piece.id] = images;
        }
        if (!cancelled) setModelImages(byModel);
      } catch {
        if (!cancelled) setModelImages({});
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pieces, mascot, childName, grade, school, theme, edit, turma, endereco, telefone, responsavel]);

  const handlePhoto = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    try {
      const dataUrl = await compressPhoto(file);
      setPhoto(dataUrl);
      setPhotoKey(null);
    } catch {
      setError("Não consegui ler essa foto. Tente outra imagem.");
    }
  };

  const generateMascot = async () => {
    if (!photo) {
      setError("Envie a foto da criança primeiro.");
      return;
    }
    if (themeId === "outro" && !themeText.trim()) {
      setError("Escreva o tema que você quer na caixinha.");
      return;
    }
    setGenerating(true);
    setError("");
    setNotice("");
    try {
      const outfit =
        themeId === "outro"
          ? `roupinha e acessórios deste tema infantil: ${themeText.trim()}`
          : theme.outfit;
      // Prompt de estilo da Artes, igualzinho, adaptando só o que
      // diferencia o 3D caricatura realista do desenho cartoon.
      const stylePrompt =
        style === "3d"
          ? "Ilustração infantil em estilo 3D cartoon, personagem criança muito fofa, com aparência de animação digital de alta qualidade. Caricatura realista fofa: o rostinho tem que ser MUITO parecido com a foto enviada, reconhecível na hora, com a cabeçinha um pouco maior que o corpo, como adesivo colecionável. Rosto arredondado, olhos grandes e brilhantes, bochechas delicadas, sorriso alegre mostrando os dentinhos, proporções infantis e expressão encantadora. Contornos delicados em estilo ilustração digital, cores vibrantes, iluminação suave, acabamento limpo, textura levemente pintada, detalhes bem definidos nas roupas e acessórios. Personagem com aparência de desenho animado colecionável, mistura de ilustração 3D com desenho digital infantil, estética de livro ilustrado para crianças."
          : "Ilustração infantil em estilo desenho cartoon, personagem criança muito fofa, com aparência de desenho animado de alta qualidade. O rostinho tem que ser MUITO parecido com a foto enviada, reconhecível na hora, com a cabeçinha um pouco maior que o corpo, como adesivo colecionável. Rosto arredondado, olhos grandes e brilhantes, bochechas delicadas, sorriso alegre mostrando os dentinhos, proporções infantis e expressão encantadora. Contornos marcados e delicados em estilo ilustração digital, cores vibrantes e chapadas, iluminação suave, acabamento limpo, detalhes bem definidos nas roupas e acessórios. Personagem com aparência de desenho animado colecionável, estética de livro ilustrado para crianças.";
      const prompt = [
        stylePrompt,
        `A criança vestindo ${outfit}, corpo inteiro, em pé, pose alegre olhando para a câmera.`,
        "Manter o rostinho da criança da foto: mesmo formato de rosto, mesmos olhos, mesmo sorriso, mesma cor e mesmo penteado do cabelo, mesmo tom de pele. Não trocar a criança por outra.",
        "Contorno branco grosso de adesivo ao redor de todo o personagem. Fundo branco puro ou transparente, personagem centralizado, corpo inteiro, alta resolução. SEM cenário atrás: nada de castelo, paisagem, cidade, chão ou ambiente, só o personagem no fundo branco. Sem texto, sem letras, sem marca d'água.",
      ].join(" ");
      const base64 = photo.split(",")[1] ?? "";
      const response = await fetch("/api/gemini/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...sessionTokenHeaders() },
        body: JSON.stringify({
          prompt,
          aspectRatio: "3:4",
          imageParts: [{ inlineData: { mimeType: "image/jpeg", data: base64 } }],
        }),
      });
      if (!response.ok) throw new Error(await readServerError(response));
      const result = await response.json();
      let imageUrl: string | undefined = result.imageUrl;
      if (!imageUrl) {
        const part = result?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
        if (part) imageUrl = `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}`;
      }
      if (!imageUrl) throw new Error("A IA não retornou o mascotinho. Tente gerar novamente.");
      setMascot(imageUrl);
      setMascotKey(null);
      setNotice("Mascotinho pronto! Se não gostou, gere de novo ou troque o estilo.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Algo deu errado ao gerar. Tente de novo.");
    } finally {
      setGenerating(false);
    }
  };

  const uploadIfNeeded = async (
    dataUrl: string,
    key: string | null,
  ): Promise<string | null> => {
    if (!dataUrl) return key;
    if (key) return key;
    const [head, base64] = dataUrl.split(",");
    const mimeType = head.includes("image/png") ? "image/png" : "image/jpeg";
    const res = await api.uploadImage({ dataBase64: base64 ?? "", mimeType });
    return res.key;
  };

  const saveProject = async () => {
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const [pKey, mKey] = await Promise.all([
        uploadIfNeeded(photo, photoKey),
        uploadIfNeeded(mascot, mascotKey),
      ]);
      setPhotoKey(pKey);
      setMascotKey(mKey);
      const data = {
        photoKey: pKey,
        mascotKey: mKey,
        themeId,
        themeText,
        style,
        childName,
        grade,
        school,
        pieces,
        edit,
        turma,
        endereco,
        telefone,
        responsavel,
      };
      const name = childName.trim() || "Mascotinho Escolar";
      if (projectId) {
        await api.updateProject({ id: projectId, name, data });
      } else {
        const res = await api.createProject({ name, data });
        setProjectId(res.project.id);
      }
      await refreshProjects();
      setNotice("Projeto salvo na sua conta! Você pode fechar e reabrir quando quiser.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar o projeto.");
    } finally {
      setSaving(false);
    }
  };

  const openProject = async (project: SavedProject) => {
    setError("");
    setNotice("");
    try {
      const d = project.data;
      setProjectId(project.id);
      setThemeId(d.themeId || "cowboy");
      setThemeText(d.themeText || "");
      setStyle(d.style || "3d");
      setChildName(d.childName || "");
      setGrade(d.grade || "");
      setSchool(d.school || "");
      const merged = defaultPieces().map(
        (def) => d.pieces?.find((p) => p.id === def.id) ?? def,
      );
      setPieces(merged);
      setEdit({ ...defaultEdit(), ...(d.edit ?? {}) });
      setTurma(d.turma || "");
      setEndereco(d.endereco || "");
      setTelefone(d.telefone || "");
      setResponsavel(d.responsavel || "");
      setPhotoKey(d.photoKey);
      setMascotKey(d.mascotKey);
      setPhoto(d.photoKey ? (await api.imageUrl({ key: d.photoKey })).url : "");
      setMascot(d.mascotKey ? (await api.imageUrl({ key: d.mascotKey })).url : "");
      setNotice(`Projeto de ${project.name} aberto.`);
    } catch {
      setError("Não foi possível abrir esse projeto.");
    }
  };

  const newProject = () => {
    setProjectId(null);
    setPhoto("");
    setPhotoKey(null);
    setMascot("");
    setMascotKey(null);
    setThemeId("cowboy");
    setThemeText("");
    setStyle("3d");
    setChildName("");
    setGrade("");
    setSchool("");
    setPieces(defaultPieces());
    setEdit(defaultEdit());
    setTurma("");
    setEndereco("");
    setTelefone("");
    setResponsavel("");
    setError("");
    setNotice("");
  };

  const deleteProject = async (id: number) => {
    try {
      await api.deleteProject({ id });
      if (projectId === id) setProjectId(null);
      setConfirmDeleteId(null);
      await refreshProjects();
    } catch {
      setError("Não foi possível excluir esse projeto.");
    }
  };

  const modelFileName = (id: PieceId) =>
    `mascotinho-escolar-${id}${childName.trim() ? `-${childName.trim().toLowerCase().replace(/\s+/g, "-")}` : ""}`;

  const downloadPng = (id: PieceId) => {
    (modelImages[id] ?? []).forEach((src, i, all) => {
      const a = document.createElement("a");
      a.href = src;
      a.download = all.length > 1 ? `${modelFileName(id)}-folha-${i + 1}.png` : `${modelFileName(id)}.png`;
      a.click();
    });
  };

  const downloadPdf = async (id: PieceId) => {
    const images = modelImages[id] ?? [];
    if (!images.length) return;
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    images.forEach((src, i) => {
      if (i > 0) pdf.addPage("a4", "portrait");
      pdf.addImage(src, "PNG", 0, 0, 210, 297);
    });
    pdf.save(`${modelFileName(id)}.pdf`);
  };

  const updatePiece = (id: PieceId, patch: Partial<Piece>) =>
    setPieces((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));

  const updateEdit = (patch: Partial<EditState>) =>
    setEdit((prev) => ({ ...prev, ...patch }));

  // Arrastar livremente: mascotinho, nome e elementinhos vão para
  // onde ela quiser dentro da peça; o que ela posicionar imprime.
  const dragRef = useRef<{ kind: "mascot" | "name" | "decor"; startX: number; startY: number; dx: number; dy: number; w: number; h: number } | null>(null);
  const startDrag = (kind: "mascot" | "name" | "decor") => (e: React.PointerEvent<HTMLButtonElement>) => {
    const box = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect();
    dragRef.current = {
      kind,
      startX: e.clientX,
      startY: e.clientY,
      dx: kind === "mascot" ? edit.mascotDx : kind === "name" ? edit.nameDx : edit.decorDx,
      dy: kind === "mascot" ? edit.mascotDy : kind === "name" ? edit.nameDy : edit.decorDy,
      w: box.width,
      h: box.height,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const moveDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const clamp = (v: number) => Math.max(-0.6, Math.min(0.6, v));
    const dx = clamp(d.dx + (e.clientX - d.startX) / d.w);
    const dy = clamp(d.dy + (e.clientY - d.startY) / d.h);
    if (d.kind === "mascot") updateEdit({ mascotDx: dx, mascotDy: dy });
    else if (d.kind === "name") updateEdit({ nameDx: dx, nameDy: dy });
    else updateEdit({ decorDx: dx, decorDy: dy });
  };
  const endDrag = () => { dragRef.current = null; };

  const inputCls =
    "w-full rounded-xl border border-purple-500/40 bg-[#1b0838] px-4 py-3 text-white placeholder:text-purple-300/60 outline-none focus:border-pink-400";
  const labelCls = "me-small block font-bold text-purple-200 mb-1.5";

  return (
    <div className="mascotinho-escolar-app min-h-screen bg-[#100420] text-white">
      <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
        {/* Cabeçalho */}
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <h1 className="me-title text-3xl font-black tracking-wide">
              Mascotinho <span className="bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">Escolar</span>
            </h1>
            <p className="me-small mt-1 text-purple-200">
              A foto da criança vira mascotinho e sai o kit completo: etiquetas, capa de caderno, chaveiro e garrafinha.
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex shrink-0 items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2.5 font-bold hover:bg-white/20"
          >
            <ArrowLeft className="h-5 w-5" /> Voltar
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-red-400/50 bg-red-950/60 px-4 py-3 font-semibold text-red-100">
            <span>{error}</span>
            <button onClick={() => setError("")} aria-label="Fechar aviso"><X className="h-5 w-5" /></button>
          </div>
        )}
        {notice && (
          <div className="mb-4 flex items-start justify-between gap-3 rounded-2xl border border-emerald-400/50 bg-emerald-950/60 px-4 py-3 font-semibold text-emerald-100">
            <span>{notice}</span>
            <button onClick={() => setNotice("")} aria-label="Fechar aviso"><X className="h-5 w-5" /></button>
          </div>
        )}

        {/* Projetos salvos */}
        {projects.length > 0 && (
          <section className="mb-6 rounded-3xl border border-purple-500/40 bg-[#140628] p-5">
            <h2 className="me-section mb-3 text-2xl font-black">Meus projetos salvos</h2>
            <div className="flex flex-wrap gap-3">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className={`flex items-center gap-2 rounded-2xl border px-4 py-2.5 ${
                    projectId === p.id ? "border-pink-400 bg-pink-500/20" : "border-purple-500/40 bg-[#1b0838]"
                  }`}
                >
                  <button onClick={() => void openProject(p)} className="font-bold hover:text-pink-300">
                    {p.name}
                  </button>
                  {confirmDeleteId === p.id ? (
                    <>
                      <button onClick={() => void deleteProject(p.id)} className="font-bold text-red-300">Apagar mesmo?</button>
                      <button onClick={() => setConfirmDeleteId(null)} className="font-bold text-purple-200">Não</button>
                    </>
                  ) : (
                    <button
                      onClick={() => setConfirmDeleteId(p.id)}
                      className="text-purple-300 hover:text-red-300"
                      title="Excluir projeto"
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  )}
                </div>
              ))}
              <button
                onClick={newProject}
                className="rounded-2xl border border-dashed border-pink-400/70 px-4 py-2.5 font-bold text-pink-300 hover:bg-pink-500/10"
              >
                + Novo projeto
              </button>
            </div>
          </section>
        )}

        {/* Passo 1: foto, tema e estilo */}
        <section className="mb-6 rounded-3xl border border-purple-500/40 bg-[#140628] p-5 sm:p-6">
          <h2 className="me-section mb-4 text-2xl font-black">1. Foto, tema e estilo do desenho</h2>
          <div className="grid gap-6 md:grid-cols-[240px_1fr]">
            <div>
              <span className={labelCls}>Foto da criança</span>
              <button
                onClick={() => fileRef.current?.click()}
                className="flex aspect-[3/4] w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed border-purple-400/60 bg-[#1b0838] text-purple-200 hover:border-pink-400"
              >
                {photo ? (
                  <img src={photo} alt="Foto da criança" className="h-full w-full object-cover" />
                ) : (
                  <>
                    <ImagePlus className="h-10 w-10" />
                    <span className="px-3 text-center font-bold">Enviar a foto da criança</span>
                  </>
                )}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handlePhoto(e.target.files?.[0])}
              />
              {photo && (
                <button
                  onClick={() => fileRef.current?.click()}
                  className="me-small mt-2 font-bold text-pink-300 hover:text-pink-200"
                >
                  Trocar a foto
                </button>
              )}
            </div>

            <div>
              <span className={labelCls}>Tema infantil</span>
              <div className="mb-4 flex flex-wrap gap-2">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setThemeId(t.id)}
                    className={`rounded-full px-4 py-2 font-bold transition ${
                      themeId === t.id
                        ? "bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-[0_6px_20px_rgba(236,72,153,0.5)]"
                        : "border border-purple-500/50 bg-[#1b0838] text-purple-100 hover:border-pink-400"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              {themeId === "outro" && (
                <div className="mb-4">
                  <label className={labelCls} htmlFor="me-theme-text">Qual tema você quer?</label>
                  <input
                    id="me-theme-text"
                    className={inputCls}
                    value={themeText}
                    onChange={(e) => setThemeText(e.target.value)}
                    placeholder="Ex.: patrulha de cachorrinhos, princesa do gelo, homem-aranha…"
                  />
                </div>
              )}

              <span className={labelCls}>Estilo do desenho</span>
              <div className="mb-5 grid gap-3 sm:grid-cols-2">
                <button
                  onClick={() => setStyle("3d")}
                  className={`rounded-2xl border-2 p-4 text-left ${
                    style === "3d" ? "border-pink-400 bg-pink-500/15" : "border-purple-500/40 bg-[#1b0838] hover:border-pink-400/60"
                  }`}
                >
                  <span className="flex items-center gap-2 font-black">
                    {style === "3d" && <Check className="h-5 w-5 text-pink-300" />}
                    3D caricatura realista
                  </span>
                  <span className="me-small mt-1 block text-purple-200">
                    Igual ao da referência: personagem 3D fofo, com volume e brilho.
                  </span>
                </button>
                <button
                  onClick={() => setStyle("cartoon")}
                  className={`rounded-2xl border-2 p-4 text-left ${
                    style === "cartoon" ? "border-pink-400 bg-pink-500/15" : "border-purple-500/40 bg-[#1b0838] hover:border-pink-400/60"
                  }`}
                >
                  <span className="flex items-center gap-2 font-black">
                    {style === "cartoon" && <Check className="h-5 w-5 text-pink-300" />}
                    Desenho cartoon
                  </span>
                  <span className="me-small mt-1 block text-purple-200">
                    Desenho animado, contorno marcado e cores bem vivas.
                  </span>
                </button>
              </div>

              <button
                onClick={() => void generateMascot()}
                disabled={generating}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-500 px-6 py-4 font-black text-white shadow-[0_10px_30px_rgba(236,72,153,0.45)] transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
              >
                {generating ? <Loader2 className="h-6 w-6 animate-spin" /> : mascot ? <RefreshCw className="h-6 w-6" /> : <Sparkles className="h-6 w-6" />}
                {generating ? "Criando o mascotinho…" : mascot ? "Gerar de novo" : "Criar o mascotinho"}
              </button>
            </div>
          </div>

          {mascot && (
            <div className="mt-6 flex flex-col items-center gap-2">
              <span className="me-small font-bold text-purple-200">Seu mascotinho:</span>
              <img
                src={mascot}
                alt="Mascotinho gerado"
                className="max-h-[420px] w-auto rounded-3xl border-2 border-pink-500/60 shadow-[0_12px_40px_rgba(236,72,153,0.35)]"
              />
            </div>
          )}
        </section>

        {/* Passo 2: nome e ano */}
        <section className="mb-6 rounded-3xl border border-purple-500/40 bg-[#140628] p-5 sm:p-6">
          <h2 className="me-section mb-4 text-2xl font-black">2. Nome e ano da criança</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls} htmlFor="me-name">Nome da criança</label>
              <input id="me-name" className={inputCls} value={childName} onChange={(e) => setChildName(e.target.value)} placeholder="Ex.: Leonardo" />
            </div>
            <div>
              <label className={labelCls} htmlFor="me-grade">Ano / série</label>
              <input id="me-grade" className={inputCls} value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="Ex.: 1º ano" />
            </div>
            <div>
              <label className={labelCls} htmlFor="me-school">Escola (se quiser)</label>
              <input id="me-school" className={inputCls} value={school} onChange={(e) => setSchool(e.target.value)} placeholder="Ex.: Escola Girassol" />
            </div>
          </div>
          <p className="me-small mb-3 mt-5 font-bold text-purple-200">
            Para a folha de dados pessoais (preencha só o que quiser; o resto sai com linhazinha para escrever à mão):
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="me-turma">Turma</label>
              <input id="me-turma" className={inputCls} value={turma} onChange={(e) => setTurma(e.target.value)} placeholder="Ex.: Turma A" />
            </div>
            <div>
              <label className={labelCls} htmlFor="me-telefone">Telefone</label>
              <input id="me-telefone" className={inputCls} value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="Ex.: (86) 99999-9999" />
            </div>
            <div>
              <label className={labelCls} htmlFor="me-endereco">Endereço</label>
              <input id="me-endereco" className={inputCls} value={endereco} onChange={(e) => setEndereco(e.target.value)} placeholder="Ex.: Rua das Flores, 123" />
            </div>
            <div>
              <label className={labelCls} htmlFor="me-responsavel">Mãe / Pai / Responsável</label>
              <input id="me-responsavel" className={inputCls} value={responsavel} onChange={(e) => setResponsavel(e.target.value)} placeholder="Ex.: Maria Silva" />
            </div>
          </div>
        </section>

        {/* Passo 3: peças do kit */}
        <section className="mb-6 rounded-3xl border border-purple-500/40 bg-[#140628] p-5 sm:p-6">
          <h2 className="me-section mb-1 text-2xl font-black">3. Peças do kit</h2>
          <p className="me-small mb-4 text-purple-200">
            Ligue só as peças que você quer e ajuste a quantidade e o tamanho certinho em centímetros. Cada modelo sai separado, no arquivo dele.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {PIECE_DEFS.map((def) => {
              const piece = pieces.find((p) => p.id === def.id) ?? {
                id: def.id, enabled: true, quantity: def.quantity, widthCm: def.widthCm, heightCm: def.heightCm,
              };
              const isChaveiro = def.id === "chaveiro" || def.id === "bottons";
              return (
                <div
                  key={def.id}
                  className={`rounded-2xl border p-4 ${piece.enabled ? "border-pink-500/60 bg-[#1b0838]" : "border-purple-500/30 bg-[#140628] opacity-70"}`}
                >
                  <label className="flex cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={piece.enabled}
                      onChange={(e) => updatePiece(def.id, { enabled: e.target.checked })}
                      className="h-6 w-6 accent-pink-500"
                    />
                    <span>
                      <span className="block font-black">{def.label}</span>
                      <span className="me-small block text-purple-300">{def.hint}</span>
                    </span>
                  </label>
                  {piece.enabled && def.id === "capa-caderno" && (
                    <div className="mt-3">
                      <span className={labelCls}>Tipo de caderno</span>
                      <div className="flex flex-wrap gap-2">
                        {NOTEBOOK_TYPES.map((t) => (
                          <button
                            key={t.label}
                            onClick={() => updatePiece(def.id, { widthCm: t.widthCm, heightCm: t.heightCm })}
                            className={`rounded-full px-3 py-1.5 font-bold ${
                              piece.widthCm === t.widthCm && piece.heightCm === t.heightCm
                                ? "bg-gradient-to-r from-purple-600 to-pink-500 text-white"
                                : "border border-purple-500/50 text-purple-100 hover:border-pink-400"
                            }`}
                          >
                            {t.label} ({String(t.widthCm).replace(".", ",")} × {String(t.heightCm).replace(".", ",")} cm)
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {piece.enabled && (
                    <div className="mt-3 grid grid-cols-3 gap-3">
                      <div>
                        <label className={labelCls}>Quantidade</label>
                        <input
                          type="number" min={1} max={200} className={inputCls}
                          value={piece.quantity}
                          onChange={(e) => updatePiece(def.id, { quantity: Math.max(1, Math.min(200, Number(e.target.value) || 1)) })}
                        />
                      </div>
                      <div>
                        <label className={labelCls}>{isChaveiro ? "Diâmetro (cm)" : "Largura (cm)"}</label>
                        <input
                          type="number" min={0.5} max={40} step={0.5} className={inputCls}
                          value={piece.widthCm}
                          onChange={(e) => {
                            const v = Math.max(0.5, Math.min(40, Number(e.target.value) || def.widthCm));
                            updatePiece(def.id, isChaveiro ? { widthCm: v, heightCm: v } : { widthCm: v });
                          }}
                        />
                      </div>
                      {!isChaveiro && (
                        <div>
                          <label className={labelCls}>Altura (cm)</label>
                          <input
                            type="number" min={0.5} max={40} step={0.5} className={inputCls}
                            value={piece.heightCm}
                            onChange={(e) => updatePiece(def.id, { heightCm: Math.max(0.5, Math.min(40, Number(e.target.value) || def.heightCm)) })}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Passo 4: editar do jeitinho dela, arrastando */}
        <section className="mb-6 rounded-3xl border border-purple-500/40 bg-[#140628] p-5 sm:p-6">
          <h2 className="me-section mb-1 text-2xl font-black">4. Editar do seu jeitinho</h2>
          <p className="me-small mb-4 text-purple-200">
            Arraste o mascotinho, o nome e os elementinhos para onde você quiser dentro da peça.
            Mude as cores, a plaquinha e o fundo da capa. O que você editar é o que sai no PDF e no PNG.
          </p>
          <span className={labelCls}>Modelo que você está vendo</span>
          <div className="mb-4 flex flex-wrap gap-2">
            {PIECE_DEFS.filter((def) => pieces.find((piece) => piece.id === def.id)?.enabled).map((def) => (
              <button
                key={def.id}
                onClick={() => setEditPieceId(def.id)}
                className={`rounded-full px-4 py-2 font-bold ${
                  editPieceId === def.id
                    ? "bg-gradient-to-r from-purple-600 to-pink-500 text-white"
                    : "border border-purple-500/50 bg-[#1b0838] text-purple-100 hover:border-pink-400"
                }`}
              >
                {def.label}
              </button>
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <div className="relative mx-auto w-full max-w-[520px] select-none overflow-hidden rounded-2xl border border-purple-500/40 bg-white">
              {modelImages[editPieceId]?.[0] ? (
                <img src={modelImages[editPieceId][0]} alt="Prévia para editar" className="w-full" draggable={false} />
              ) : (
                <p className="p-8 text-center font-semibold text-purple-300">Ligue uma peça e gere o mascotinho para editar aqui.</p>
              )}
              {([
                { kind: "mascot" as const, label: "✋ Mascotinho", left: 18, top: 42, dx: edit.mascotDx, dy: edit.mascotDy },
                { kind: "name" as const, label: "✋ Nome", left: 62, top: 78, dx: edit.nameDx, dy: edit.nameDy },
                { kind: "decor" as const, label: "✋ Elementinhos", left: 72, top: 14, dx: edit.decorDx, dy: edit.decorDy },
              ]).map((chip) => (
                <button
                  key={chip.kind}
                  onPointerDown={startDrag(chip.kind)}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className="absolute -translate-x-1/2 -translate-y-1/2 cursor-grab touch-none rounded-full bg-purple-700/90 px-3 py-1.5 font-black text-white shadow-lg active:cursor-grabbing"
                  style={{
                    left: `${Math.max(6, Math.min(94, chip.left + chip.dx * 60))}%`,
                    top: `${Math.max(5, Math.min(95, chip.top + chip.dy * 60))}%`,
                  }}
                  title="Arraste para onde você quiser"
                >
                  {chip.label}
                </button>
              ))}
            </div>
            <div className="grid content-start gap-4">
              <div>
                <label className={labelCls}>Tamanho do mascotinho</label>
                <input
                  type="range" min={0.6} max={1.5} step={0.05} className="w-full accent-pink-500"
                  value={edit.mascotScale}
                  onChange={(e) => updateEdit({ mascotScale: Number(e.target.value) })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Cor do fundo</label>
                  <input
                    type="color" className="h-12 w-full cursor-pointer rounded-xl border border-purple-500/40 bg-[#1b0838] p-1"
                    value={edit.bgColor || theme.colors[1]}
                    onChange={(e) => updateEdit({ bgColor: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Cor da moldura</label>
                  <input
                    type="color" className="h-12 w-full cursor-pointer rounded-xl border border-purple-500/40 bg-[#1b0838] p-1"
                    value={edit.accentColor || theme.colors[2]}
                    onChange={(e) => updateEdit({ accentColor: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <span className={labelCls}>Plaquinha do nome (na capa)</span>
                <div className="flex flex-wrap gap-2">
                  {([["branca", "Branca"], ["colorida", "Colorida"], ["sem", "Sem plaquinha"]] as const).map(([v, label]) => (
                    <button
                      key={v}
                      onClick={() => updateEdit({ plaque: v })}
                      className={`rounded-full px-3 py-1.5 font-bold ${edit.plaque === v ? "bg-gradient-to-r from-purple-600 to-pink-500 text-white" : "border border-purple-500/50 text-purple-100 hover:border-pink-400"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className={labelCls}>Fundo da capa</span>
                <div className="flex flex-wrap gap-2">
                  {([["tema", "Do tema"], ["claro", "Clarinho"], ["escuro", "Colorido forte"], ["branco", "Branco"]] as const).map(([v, label]) => (
                    <button
                      key={v}
                      onClick={() => updateEdit({ capaBg: v })}
                      className={`rounded-full px-3 py-1.5 font-bold ${edit.capaBg === v ? "bg-gradient-to-r from-purple-600 to-pink-500 text-white" : "border border-purple-500/50 text-purple-100 hover:border-pink-400"}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className={labelCls}>Elementinhos</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => updateEdit({ decorOn: true, decorSymbol: "" })}
                    className={`rounded-full px-3 py-1.5 font-bold ${edit.decorOn && !edit.decorSymbol ? "bg-gradient-to-r from-purple-600 to-pink-500 text-white" : "border border-purple-500/50 text-purple-100 hover:border-pink-400"}`}
                  >
                    Do tema
                  </button>
                  {["♥", "★", "✿", "✦", "☁"].map((symbol) => (
                    <button
                      key={symbol}
                      onClick={() => updateEdit({ decorOn: true, decorSymbol: symbol })}
                      className={`rounded-full px-3 py-1.5 font-bold ${edit.decorOn && edit.decorSymbol === symbol ? "bg-gradient-to-r from-purple-600 to-pink-500 text-white" : "border border-purple-500/50 text-purple-100 hover:border-pink-400"}`}
                    >
                      {symbol}
                    </button>
                  ))}
                  <button
                    onClick={() => updateEdit({ decorOn: false })}
                    className={`rounded-full px-3 py-1.5 font-bold ${!edit.decorOn ? "bg-gradient-to-r from-purple-600 to-pink-500 text-white" : "border border-purple-500/50 text-purple-100 hover:border-pink-400"}`}
                  >
                    Sem elementinhos
                  </button>
                </div>
              </div>
              <button
                onClick={() => setEdit(defaultEdit())}
                className="rounded-2xl border-2 border-purple-400 px-5 py-3 font-black text-purple-100 hover:bg-purple-500/10"
              >
                Voltar ao jeitinho original
              </button>
            </div>
          </div>
        </section>

        {/* Passo 5: cada modelo separado, no arquivo dele */}
        <section className="mb-6 rounded-3xl border border-purple-500/40 bg-[#140628] p-5 sm:p-6">
          <h2 className="me-section mb-1 text-2xl font-black">5. Baixar cada modelo separado</h2>
          <p className="me-small mb-4 text-purple-200">
            Cada modelo sai no arquivo dele: o PDF das etiquetas de caderno só tem etiquetas de caderno,
            o da capa só tem a capa, e assim por diante. Baixe um de cada vez, do jeitinho que você escolheu.
            {mascot ? "" : " Gere o mascotinho no passo 1 para ele aparecer nas peças."}
          </p>
          {pieces.every((piece) => !piece.enabled) ? (
            <p className="font-semibold text-purple-200">Ligue pelo menos uma peça do kit para montar os modelos.</p>
          ) : (
            <div className="grid gap-6">
              {PIECE_DEFS.filter((def) => pieces.find((piece) => piece.id === def.id)?.enabled).map((def) => {
                const images = modelImages[def.id] ?? [];
                return (
                  <div key={def.id} className="rounded-2xl border border-purple-500/40 bg-[#1b0838] p-4">
                    <h3 className="mb-3 font-black">{def.label}</h3>
                    {images.length === 0 ? (
                      <p className="me-small font-semibold text-purple-300">Montando as folhas…</p>
                    ) : (
                      <div className="grid gap-4 sm:grid-cols-2">
                        {images.map((src, i) => (
                          <figure key={i} className="overflow-hidden rounded-2xl border border-purple-500/40 bg-white">
                            <img src={src} alt={`${def.label} — folha ${i + 1}`} className="w-full" />
                            <figcaption className="me-small bg-[#140628] px-4 py-2 font-bold text-purple-200">
                              {def.label} — folha {i + 1} de {images.length} (A4)
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    )}
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        onClick={() => void downloadPdf(def.id)}
                        disabled={!images.length}
                        className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-500 px-5 py-3 font-black text-white shadow-[0_10px_30px_rgba(236,72,153,0.45)] transition hover:brightness-110 disabled:opacity-50"
                      >
                        <FileDown className="h-6 w-6" /> Baixar PDF só de {def.label.toLowerCase()}
                      </button>
                      <button
                        onClick={() => downloadPng(def.id)}
                        disabled={!images.length}
                        className="flex items-center gap-2 rounded-2xl border-2 border-pink-400 px-5 py-3 font-black text-pink-200 transition hover:bg-pink-500/10 disabled:opacity-50"
                      >
                        <Download className="h-6 w-6" /> Baixar PNG só de {def.label.toLowerCase()}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => void saveProject()}
              disabled={saving}
              className="flex items-center gap-2 rounded-2xl border-2 border-purple-400 px-6 py-3.5 font-black text-purple-100 transition hover:bg-purple-500/10 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-6 w-6 animate-spin" /> : <Save className="h-6 w-6" />}
              {saving ? "Salvando…" : "Salvar projeto"}
            </button>
          </div>
          <p className="me-small mt-3 text-purple-300">
            Para imprimir no tamanho certinho, escolha “tamanho real” (100%) nas opções da impressora, sem “ajustar à página”.
          </p>
        </section>
      </div>
    </div>
  );
};

export default MascotinhoEscolarApp;
