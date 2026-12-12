// ---------------------------------------------------------------------------
// MASCOTINHO ESCOLAR (dentro do botão de Papelaria)
//
// Ideia da Artes: a mãe envia a foto da criança, escolhe um tema
// infantil e o estilo do desenho (3D caricatura realista ou cartoon), e
// a IA transforma a criança num mascotinho naquele tema, mantendo o
// rostinho parecido com a foto. Aí monta o kit escolar com o
// mascotinho: etiquetas de caderno, de livro e de lápis, capa de
// caderno, chaveiro redondinho e capa para garrafinha — cada peça com
// quantidade e tamanho certinho em cm, montado nas folhas A4 para
// baixar/imprimir em PNG e PDF. O projeto salva na conta da cliente.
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
  | "garrafinha";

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
  outfit: string;
  colors: [string, string, string]; // fundo claro, fundo escuro, destaque
}

const THEMES: Theme[] = [
  { id: "cowboy", label: "Cowboy / Fazenda", outfit: "cowboy outfit with brown hat, yellow plaid shirt, cow-print vest, red bandana and boots, farm background with wooden fence", colors: ["#fff7e6", "#f3d9a4", "#b45309"] },
  { id: "princesa", label: "Princesa", outfit: "princess dress with tiara and magic wand, castle background with sparkles", colors: ["#fdf2f8", "#fbcfe8", "#db2777"] },
  { id: "super-heroi", label: "Super-herói", outfit: "superhero suit with cape and mask, city skyline background", colors: ["#eff6ff", "#bfdbfe", "#1d4ed8"] },
  { id: "sereia", label: "Sereia", outfit: "mermaid tail and seashell top, under-the-sea background with bubbles and coral", colors: ["#ecfeff", "#a5f3fc", "#0891b2"] },
  { id: "dinossauro", label: "Dinossauro", outfit: "cute dinosaur costume with spikes and tail, prehistoric jungle background", colors: ["#f0fdf4", "#bbf7d0", "#16a34a"] },
  { id: "astronauta", label: "Astronauta", outfit: "astronaut spacesuit with helmet, outer space background with planets and stars", colors: ["#eef2ff", "#c7d2fe", "#4338ca"] },
  { id: "unicornio", label: "Unicórnio", outfit: "unicorn costume with horn and rainbow mane, rainbow and clouds background", colors: ["#faf5ff", "#e9d5ff", "#9333ea"] },
  { id: "futebol", label: "Futebol", outfit: "soccer player uniform holding a soccer ball, stadium background", colors: ["#f0fdf4", "#86efac", "#15803d"] },
  { id: "bailarina", label: "Bailarina", outfit: "ballet tutu dress and ballet shoes, theater stage background", colors: ["#fff1f2", "#fecdd3", "#e11d48"] },
  { id: "pirata", label: "Pirata", outfit: "pirate outfit with hat, eye patch and treasure map, ship and sea background", colors: ["#fffbeb", "#fde68a", "#92400e"] },
  { id: "bombeiro", label: "Bombeiro", outfit: "firefighter uniform with helmet and hose, fire truck background", colors: ["#fef2f2", "#fecaca", "#dc2626"] },
  { id: "medico", label: "Médica / Médico", outfit: "doctor coat with stethoscope, friendly hospital background", colors: ["#f0fdfa", "#99f6e4", "#0f766e"] },
  { id: "outro", label: "Outro tema…", outfit: "", colors: ["#fdf4ff", "#f5d0fe", "#a21caf"] },
];

const PIECE_DEFS: { id: PieceId; label: string; hint: string; quantity: number; widthCm: number; heightCm: number }[] = [
  { id: "etiqueta-caderno", label: "Etiqueta de caderno", hint: "a grande, com nome e ano", quantity: 4, widthCm: 8, heightCm: 4 },
  { id: "etiqueta-livro", label: "Etiqueta de livro", hint: "para livros e pastas", quantity: 4, widthCm: 6, heightCm: 3 },
  { id: "etiqueta-lapis", label: "Etiqueta de lápis", hint: "pequenininha, para lápis e canetas", quantity: 12, widthCm: 3, heightCm: 1.5 },
  { id: "capa-caderno", label: "Capa de caderno", hint: "folha própria, mascotinho bem grande", quantity: 1, widthCm: 20, heightCm: 28 },
  { id: "chaveiro", label: "Chaveiro redondinho", hint: "círculo, o tamanho é o diâmetro", quantity: 2, widthCm: 5, heightCm: 5 },
  { id: "garrafinha", label: "Capa para garrafinha", hint: "envolve a garrafinha de água", quantity: 1, widthCm: 20, heightCm: 8 },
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

/** Arruma as peças nas folhas A4 (prateleiras, da esquerda para a
 *  direita). A capa de caderno vai sempre em folha própria. */
function packSheets(pieces: Piece[]): PlacedPiece[][] {
  const sheets: PlacedPiece[][] = [];
  const usableW = A4_W_CM - MARGIN_CM * 2;
  const usableH = A4_H_CM - MARGIN_CM * 2;

  const items: Piece[] = [];
  for (const p of pieces) {
    if (!p.enabled || p.id === "capa-caderno") continue;
    for (let i = 0; i < p.quantity; i++) items.push(p);
  }
  // Peças maiores primeiro: a folha aproveita melhor.
  items.sort((a, b) => b.heightCm * b.widthCm - a.heightCm * a.widthCm);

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
  for (const item of items) {
    const w = Math.min(item.widthCm, usableW);
    const h = Math.min(item.heightCm, usableH);
    if (x + w > usableW + 0.001) {
      x = 0;
      y += rowH + GAP_CM;
      rowH = 0;
    }
    if (y + h > usableH + 0.001) flush();
    sheet.push({ piece: item, xCm: MARGIN_CM + x, yCm: MARGIN_CM + y });
    x += w + GAP_CM;
    rowH = Math.max(rowH, h);
  }
  flush();

  const capa = pieces.find((p) => p.id === "capa-caderno" && p.enabled);
  if (capa) {
    for (let i = 0; i < capa.quantity; i++) {
      sheets.push([{ piece: capa, xCm: 0, yCm: 0 }]);
    }
  }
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
}

function drawPiece(
  ctx: CanvasRenderingContext2D,
  placed: PlacedPiece,
  mascot: HTMLImageElement | null,
  info: KitInfo,
) {
  const { piece } = placed;
  const isCapa = piece.id === "capa-caderno";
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
  const [bgLight, bgDark, accent] = info.theme.colors;
  const name = (info.name || "NOME DA CRIANÇA").toUpperCase();
  const grade = info.grade.trim();
  const school = info.school.trim();

  ctx.save();

  if (piece.id === "chaveiro") {
    // Círculo: fundo do tema, mascotinho no meio, nome embaixo.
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
    if (mascot) drawCover(ctx, mascot, x, y - h * 0.08, w, h * 1.05);
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    ctx.fillRect(x, y + h * 0.74, w, h * 0.26);
    ctx.fillStyle = accent;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    fitText(ctx, name, w * 0.86, h * 0.15);
    ctx.fillText(name, cx, y + h * 0.83);
    if (grade) {
      ctx.fillStyle = "#44403c";
      fitText(ctx, grade, w * 0.7, h * 0.1, 700);
      ctx.fillText(grade, cx, y + h * 0.93);
    }
    ctx.restore();
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.lineWidth = Math.max(3, w * 0.012);
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Peças retangulares (etiquetas, capa, garrafinha).
  const radius = Math.min(w, h) * (isCapa ? 0.03 : 0.14);
  roundRect(ctx, x, y, w, h, radius);
  ctx.clip();
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, bgLight);
  grad.addColorStop(1, bgDark);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
  // Bolinhas decorativas do tema, bem clarinhas.
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  const dots = isCapa ? 26 : 8;
  for (let i = 0; i < dots; i++) {
    const dx = x + ((i * 37) % 100) / 100 * w;
    const dy = y + ((i * 53) % 100) / 100 * h;
    ctx.beginPath();
    ctx.arc(dx, dy, Math.min(w, h) * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isCapa) {
    // Nome grande em cima, mascotinho bem grande embaixo.
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.92)";
    const plaqueH = h * 0.17;
    roundRect(ctx, x + w * 0.07, y + h * 0.045, w * 0.86, plaqueH, plaqueH * 0.32);
    ctx.fill();
    ctx.lineWidth = Math.max(3, w * 0.006);
    ctx.strokeStyle = accent;
    ctx.stroke();
    ctx.fillStyle = accent;
    fitText(ctx, name, w * 0.78, h * 0.085);
    ctx.fillText(name, x + w / 2, y + h * 0.045 + plaqueH * (grade ? 0.4 : 0.52));
    if (grade) {
      ctx.fillStyle = "#44403c";
      fitText(ctx, grade, w * 0.6, h * 0.045, 700);
      ctx.fillText(grade, x + w / 2, y + h * 0.045 + plaqueH * 0.78);
    }
    if (mascot) {
      const mh = h * 0.74;
      const mw = w * 0.94;
      ctx.save();
      roundRect(ctx, x + (w - mw) / 2, y + h - mh - h * 0.03, mw, mh, mw * 0.05);
      ctx.clip();
      drawCover(ctx, mascot, x + (w - mw) / 2, y + h - mh - h * 0.03, mw, mh);
      ctx.restore();
    }
    if (school) {
      ctx.fillStyle = accent;
      fitText(ctx, school, w * 0.8, h * 0.035, 700);
      ctx.fillText(school, x + w / 2, y + h * 0.975);
    }
  } else {
    // Etiquetas e garrafinha: mascotinho de um lado, nome do outro.
    const small = piece.id === "etiqueta-lapis";
    const mascotW = w * (small ? 0.34 : 0.38);
    if (mascot) {
      ctx.save();
      roundRect(ctx, x + w * 0.02, y + h * 0.06, mascotW, h * 0.88, Math.min(w, h) * 0.12);
      ctx.clip();
      drawCover(ctx, mascot, x + w * 0.02, y + h * 0.06, mascotW, h * 0.88);
      ctx.restore();
    }
    const textX = x + mascotW + w * 0.07;
    const textW = x + w - textX - w * 0.04;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = accent;
    const namePx = fitText(ctx, name, textW, h * (small ? 0.42 : 0.34));
    const lines = [name];
    if (grade && !small) lines.push(grade);
    if (school && !small && piece.id !== "etiqueta-livro") lines.push(school);
    const lineH = namePx * 1.18;
    let ty = y + h / 2 - ((lines.length - 1) * lineH) / 2;
    lines.forEach((line, i) => {
      if (i === 0) {
        ctx.fillStyle = accent;
        fitText(ctx, line, textW, h * (small ? 0.42 : 0.34));
      } else {
        ctx.fillStyle = "#44403c";
        fitText(ctx, line, textW, h * 0.24, 700);
      }
      ctx.fillText(line, textX, ty);
      ty += lineH;
    });
    if (small && grade) {
      ctx.fillStyle = "#44403c";
      fitText(ctx, grade, textW, h * 0.3, 700);
      // Ano pequenininho no cantinho da etiqueta de lápis.
      ctx.textAlign = "right";
      ctx.fillText(grade, x + w - w * 0.04, y + h * 0.8);
    }
  }
  ctx.restore();

  // Moldura da peça + linha de corte discreta.
  ctx.save();
  roundRect(ctx, x + 1, y + 1, w - 2, h - 2, radius);
  ctx.lineWidth = Math.max(2.5, Math.min(w, h) * 0.012);
  ctx.strokeStyle = accent;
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
  mascot: HTMLImageElement | null,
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
  const [pieces, setPieces] = useState<Piece[]>(defaultPieces);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [sheetImages, setSheetImages] = useState<string[]>([]);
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

  // Prévia das folhas: igualzinha ao que baixa/imprime.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const sheets = packSheets(pieces);
        if (!sheets.length) {
          if (!cancelled) setSheetImages([]);
          return;
        }
        const mascotImg = mascot ? await loadImage(mascot).catch(() => null) : null;
        const info: KitInfo = { name: childName, grade, school, theme };
        const images: string[] = [];
        for (const sheet of sheets) images.push(await renderSheet(sheet, mascotImg, info));
        if (!cancelled) setSheetImages(images);
      } catch {
        if (!cancelled) setSheetImages([]);
      }
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [pieces, mascot, childName, grade, school, theme]);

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
          ? `costume and background of this children's theme: ${themeText.trim()}`
          : theme.outfit;
      const styleText =
        style === "3d"
          ? "3D realistic caricature style, like a cute 3D animated movie character, soft studio light, detailed and adorable"
          : "cute cartoon drawing style, bold clean outlines, flat vibrant colors, children's book illustration";
      const prompt = [
        "Transform the child in the reference photo into an adorable full-body mascot character for school labels.",
        `Style: ${styleText}.`,
        `Theme: the child wearing ${outfit}.`,
        "Keep the child's face clearly recognizable from the photo: same face shape, same eyes, same smile, same hair color and hairstyle, same skin tone.",
        "Full body visible from head to feet, standing, happy pose, looking at the camera, centered, clean simple background matching the theme, bright cheerful colors, high quality, no text, no letters, no watermark.",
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

  const downloadPng = () => {
    sheetImages.forEach((src, i) => {
      const a = document.createElement("a");
      a.href = src;
      a.download = `mascotinho-escolar-folha-${i + 1}.png`;
      a.click();
    });
  };

  const downloadPdf = async () => {
    if (!sheetImages.length) return;
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
    sheetImages.forEach((src, i) => {
      if (i > 0) pdf.addPage("a4", "portrait");
      pdf.addImage(src, "PNG", 0, 0, 210, 297);
    });
    pdf.save("mascotinho-escolar.pdf");
  };

  const updatePiece = (id: PieceId, patch: Partial<Piece>) =>
    setPieces((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));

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
        </section>

        {/* Passo 3: peças do kit */}
        <section className="mb-6 rounded-3xl border border-purple-500/40 bg-[#140628] p-5 sm:p-6">
          <h2 className="me-section mb-1 text-2xl font-black">3. Peças do kit</h2>
          <p className="me-small mb-4 text-purple-200">
            Ligue só as peças que você quer e ajuste a quantidade e o tamanho certinho em centímetros.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {PIECE_DEFS.map((def) => {
              const piece = pieces.find((p) => p.id === def.id) ?? {
                id: def.id, enabled: true, quantity: def.quantity, widthCm: def.widthCm, heightCm: def.heightCm,
              };
              const isChaveiro = def.id === "chaveiro";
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

        {/* Passo 4: folhas e impressão */}
        <section className="mb-6 rounded-3xl border border-purple-500/40 bg-[#140628] p-5 sm:p-6">
          <h2 className="me-section mb-1 text-2xl font-black">4. Folhas prontas para imprimir</h2>
          <p className="me-small mb-4 text-purple-200">
            As peças já vêm arrumadinhas nas folhas A4, nos tamanhos que você escolheu, com a linhazinha de corte.
            {mascot ? "" : " Gere o mascotinho no passo 1 para ele aparecer nas peças."}
          </p>
          {sheetImages.length === 0 ? (
            <p className="font-semibold text-purple-200">Ligue pelo menos uma peça do kit para montar as folhas.</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {sheetImages.map((src, i) => (
                <figure key={i} className="overflow-hidden rounded-2xl border border-purple-500/40 bg-white">
                  <img src={src} alt={`Folha ${i + 1} do kit`} className="w-full" />
                  <figcaption className="me-small bg-[#1b0838] px-4 py-2 font-bold text-purple-200">
                    Folha {i + 1} de {sheetImages.length} (A4)
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={downloadPdf}
              disabled={!sheetImages.length}
              className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-500 px-6 py-3.5 font-black text-white shadow-[0_10px_30px_rgba(236,72,153,0.45)] transition hover:brightness-110 disabled:opacity-50"
            >
              <FileDown className="h-6 w-6" /> Baixar PDF
            </button>
            <button
              onClick={downloadPng}
              disabled={!sheetImages.length}
              className="flex items-center gap-2 rounded-2xl border-2 border-pink-400 px-6 py-3.5 font-black text-pink-200 transition hover:bg-pink-500/10 disabled:opacity-50"
            >
              <Download className="h-6 w-6" /> Baixar PNG
            </button>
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
