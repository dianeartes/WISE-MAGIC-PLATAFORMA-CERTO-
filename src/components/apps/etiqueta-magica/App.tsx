import "./theme.css";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ChangeEvent, type PointerEvent as RPointerEvent } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim, fileToBase64, queryClient } from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import type { Actions } from "../../../../server/apps/etiqueta-magica/actions";
import { api, type ApiResponse } from "./api";

const FIELDS = actionFields<typeof Actions>();

type Project = ApiResponse<typeof api, "listProjects">["projects"][number];
type Design = Project["design"];
type Layer = Design["layers"][number];
type FontId = Layer["font"];

const ASSETS: Record<string, string> = {
  // Artes prontas do app: arquivos em public/images/etiqueta/ (enviados
  // pela web do GitHub, como as imagens do Convite no PR #2 — o conector
  // não empurra binários).
  rosas: "/images/etiqueta/fundo-rosas.webp",
  maquina: "/images/etiqueta/maquina-costura.webp",
  coracao: "/images/etiqueta/coracao.webp",
  lampada: "/images/etiqueta/logo-lampada.webp",
  aquarela: "/images/etiqueta/flores-aquarela.webp",
  novelos: "/images/etiqueta/novelos-croche.webp",
  kitcostura: "/images/etiqueta/kit-costura.webp",
  moldura: "/images/etiqueta/moldura-floral.webp",
  maqrosa: "/images/etiqueta/maquina-rosa.webp",
  maqlilas: "/images/etiqueta/maquina-lilas.webp",
  maqturquesa: "/images/etiqueta/maquina-turquesa.webp",
  maqvermelha: "/images/etiqueta/maquina-vermelha.webp",
  maqamarela: "/images/etiqueta/maquina-amarela.webp",
  floralsuave: "/images/etiqueta/fundo-floral-suave.webp",
  listradosuave: "/images/etiqueta/fundo-listrado-suave.webp",
  poasuave: "/images/etiqueta/fundo-poa-suave.webp",
  tecidos: "/images/etiqueta/fundo-tecidos.webp",
};

// Cor fixa da margem de costura: ela NUNCA muda. Quem muda de cor e de
// fundo é só o centro da etiqueta (a área de impressão).
const SEAM_COLOR = "#edeae6";

const FONTS: { id: FontId; label: string; family: string }[] = [
  { id: "padrao", label: "Padrão", family: "'Sora', system-ui, sans-serif" },
  { id: "manuscrita", label: "Manuscrita", family: "'Great Vibes', cursive" },
  { id: "classica", label: "Clássica", family: "'Playfair Display', serif" },
  { id: "redonda", label: "Redondinha", family: "'Baloo 2', system-ui, sans-serif" },
];

function fontFamily(id: FontId): string {
  return FONTS.find((f) => f.id === id)?.family ?? FONTS[0]!.family;
}

// ---------------------------------------------------------------------------
// Fontes enviadas pela pessoa: o arquivo (TTF/OTF/WOFF/WOFF2) fica salvo
// como blob e é registrado no navegador com a FontFace API sob um nome de
// família derivado da chave — o mesmo nome vale na prévia e na exportação.
// ---------------------------------------------------------------------------

function customFontFamily(key: string): string {
  return `FonteEnviada-${key.replace(/[^a-zA-Z0-9]/g, "")}`;
}

function layerFontFamily(layer: Pick<Layer, "font" | "fontBlobKey">): string {
  if (layer.fontBlobKey) return `'${customFontFamily(layer.fontBlobKey)}', ${fontFamily(layer.font)}`;
  return fontFamily(layer.font);
}

const customFontLoads = new Map<string, Promise<boolean>>();

function ensureCustomFont(key: string): Promise<boolean> {
  const hit = customFontLoads.get(key);
  if (hit) return hit;
  const p = (async () => {
    try {
      const { url } = await api.fontUrl({ key });
      const res = await fetch(url);
      if (!res.ok) return false;
      const buf = await res.arrayBuffer();
      const face = new FontFace(customFontFamily(key), buf);
      const loaded = await face.load();
      (document.fonts as unknown as { add: (f: FontFace) => void }).add(loaded);
      return true;
    } catch {
      return false;
    }
  })();
  customFontLoads.set(key, p);
  return p;
}

const PAPERS = [
  { id: "a4", label: "A4 (21 × 29,7 cm)", w: 21, h: 29.7 },
  { id: "a3", label: "A3 (29,7 × 42 cm)", w: 29.7, h: 42 },
  { id: "carta", label: "Carta (21,6 × 27,9 cm)", w: 21.6, h: 27.9 },
  { id: "oficio", label: "Ofício (21,6 × 33 cm)", w: 21.6, h: 33 },
] as const;

let uidCounter = 0;
function uid(): string {
  uidCounter += 1;
  return `l${Date.now().toString(36)}${uidCounter}`;
}

// Tamanho inicial "bacana" de um desenho que acabou de entrar (envio do
// computador ou Pegar do Drive): em vez de uma largura fixa — que num kit
// digital alto ou quadrado estoura a etiqueta e fica grandão — a largura é
// calculada pela proporção da imagem, para o desenho caber na etiqueta:
// no máximo ~1/3 da largura e ~metade da altura dela. A pessoa aumenta ou
// diminui depois pelos quadradinhos dos cantos e pelo campo de tamanho.
function niceElementW(imgW: number, imgH: number, d: Design): number {
  const maxW = 0.34;
  if (!imgW || !imgH || d.widthCm <= 0 || d.heightCm <= 0) return 0.3;
  // Altura que o desenho ocuparia (em fração da altura da etiqueta) com a
  // largura máxima: altura_cm = w × largura_cm × (imgH / imgW).
  const hFrac = (maxW * d.widthCm * (imgH / imgW)) / d.heightCm;
  const w = hFrac > 0.55 ? (0.55 * d.heightCm) / (d.widthCm * (imgH / imgW)) : maxW;
  return Math.min(maxW, Math.max(0.02, +w.toFixed(3)));
}

function makeLayer(partial: Partial<Layer> & Pick<Layer, "kind">): Layer {
  return {
    id: uid(),
    blobKey: null,
    text: "",
    x: 0.5,
    y: 0.5,
    w: 0.4,
    rotation: 0,
    fontSizeCm: 0.8,
    color: "#1c1c22",
    bold: false,
    font: "padrao",
    fontBlobKey: null,
    fontName: "",
    blend: "normal",
    outlineColor: "#ffffff",
    outlineWidthCm: 0,
    ...partial,
  };
}

// ---------------------------------------------------------------------------
// Modelos prontos: textos genéricos de exemplo, para a pessoa trocar pela
// própria marca, telefone e redes sociais.
// ---------------------------------------------------------------------------

type Template = { name: string; detail: string; design: Design };

const TEMPLATES: Template[] = [
  {
    name: "Horizontal — Cetim Rosas",
    detail: "4 × 2,1 cm · costura 0,5 cm",
    design: {
      widthCm: 4,
      heightCm: 2.1,
      bgColor: "#fbeef3",
      bgBlobKey: "asset:rosas",
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.46, color: "#452233", x: 0.33, y: 0.38, w: 0.44 }),
        makeLayer({ kind: "elemento", blobKey: "asset:maquina", blend: "multiply", x: 0.72, y: 0.36, w: 0.24 }),
        makeLayer({ kind: "texto", text: "Feito à mão", fontSizeCm: 0.25, color: "#452233", x: 0.66, y: 0.79, w: 0.3 }),
        makeLayer({ kind: "elemento", blobKey: "asset:coracao", blend: "multiply", x: 0.845, y: 0.79, w: 0.07 }),
      ],
    },
  },
  {
    name: "Vertical — Marca e Contato",
    detail: "5 × 8 cm · vertical",
    design: {
      widthCm: 5,
      heightCm: 8,
      bgColor: "#ffffff",
      bgBlobKey: null,
      seamCm: 0,
      layers: [
        makeLayer({ kind: "logo", blobKey: "asset:lampada", x: 0.5, y: 0.15, w: 0.42 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.72, color: "#2b2b33", x: 0.5, y: 0.35, w: 0.88 }),
        makeLayer({ kind: "elemento", blobKey: null, x: 0.17, y: 0.52, w: 0.12 }),
        makeLayer({ kind: "texto", text: "(00) 00000-0000", fontSizeCm: 0.34, color: "#55555f", x: 0.56, y: 0.52, w: 0.68 }),
        makeLayer({ kind: "elemento", blobKey: null, x: 0.17, y: 0.63, w: 0.12 }),
        makeLayer({ kind: "texto", text: "@seuinstagram", fontSizeCm: 0.34, color: "#55555f", x: 0.56, y: 0.63, w: 0.68 }),
        makeLayer({ kind: "elemento", blobKey: "asset:maquina", blend: "multiply", x: 0.5, y: 0.85, w: 0.5 }),
      ],
    },
  },
  {
    name: "Florzinha no Canto — Aquarela",
    detail: "5 × 2,2 cm · costura 0,5 cm",
    design: {
      widthCm: 5,
      heightCm: 2.2,
      bgColor: "#ffffff",
      bgBlobKey: null,
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:aquarela", blend: "multiply", x: 0.16, y: 0.62, w: 0.34 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.5, color: "#7a2e4a", x: 0.58, y: 0.4, w: 0.6 }),
        makeLayer({ kind: "texto", text: "Feito à mão com amor", fontSizeCm: 0.24, color: "#55555f", x: 0.58, y: 0.76, w: 0.6 }),
      ],
    },
  },
  {
    name: "Flores Aquarela — Quadrada",
    detail: "5 × 5 cm · quadrada",
    design: {
      widthCm: 5,
      heightCm: 5,
      bgColor: "#fdf7fa",
      bgBlobKey: null,
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:aquarela", blend: "multiply", x: 0.22, y: 0.78, w: 0.5 }),
        makeLayer({ kind: "elemento", blobKey: "asset:aquarela", blend: "multiply", rotation: 180, x: 0.8, y: 0.2, w: 0.42 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.62, color: "#7a2e4a", x: 0.52, y: 0.44, w: 0.8 }),
        makeLayer({ kind: "texto", text: "@seuinstagram", fontSizeCm: 0.3, color: "#55555f", x: 0.52, y: 0.6, w: 0.7 }),
      ],
    },
  },
  {
    name: "Moldura Floral — Convite",
    detail: "5 × 5 cm · estilo convite",
    design: {
      widthCm: 5,
      heightCm: 5,
      bgColor: "#ffffff",
      bgBlobKey: null,
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:moldura", blend: "multiply", x: 0.5, y: 0.5, w: 0.98 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.55, color: "#7a2e4a", x: 0.5, y: 0.44, w: 0.62 }),
        makeLayer({ kind: "texto", text: "Feito à mão", fontSizeCm: 0.28, color: "#55555f", x: 0.5, y: 0.58, w: 0.5 }),
      ],
    },
  },
  {
    name: "Crochê — Novelos de Lã",
    detail: "5 × 2,2 cm · costura 0,5 cm",
    design: {
      widthCm: 5,
      heightCm: 2.2,
      bgColor: "#ffffff",
      bgBlobKey: null,
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:novelos", blend: "multiply", x: 0.82, y: 0.5, w: 0.36 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.48, color: "#6d28a8", x: 0.42, y: 0.4, w: 0.55 }),
        makeLayer({ kind: "texto", text: "Crochê feito à mão", fontSizeCm: 0.24, color: "#55555f", x: 0.42, y: 0.76, w: 0.55 }),
      ],
    },
  },
  {
    name: "Crochê & Lã — Vertical",
    detail: "5 × 8 cm · vertical",
    design: {
      widthCm: 5,
      heightCm: 8,
      bgColor: "#fdf7fa",
      bgBlobKey: null,
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:novelos", blend: "multiply", x: 0.5, y: 0.2, w: 0.78 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.68, color: "#6d28a8", x: 0.5, y: 0.48, w: 0.88 }),
        makeLayer({ kind: "texto", text: "Peças em crochê", fontSizeCm: 0.32, color: "#55555f", x: 0.5, y: 0.6, w: 0.8 }),
        makeLayer({ kind: "texto", text: "(00) 00000-0000", fontSizeCm: 0.32, color: "#55555f", x: 0.5, y: 0.72, w: 0.8 }),
        makeLayer({ kind: "texto", text: "@seuinstagram", fontSizeCm: 0.32, color: "#55555f", x: 0.5, y: 0.82, w: 0.8 }),
      ],
    },
  },
  {
    name: "Artesanato — Linhas e Botões",
    detail: "10 × 4 cm · horizontal",
    design: {
      widthCm: 10,
      heightCm: 4,
      bgColor: "#ffffff",
      bgBlobKey: null,
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:kitcostura", blend: "multiply", x: 0.79, y: 0.5, w: 0.42 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.85, color: "#7a2e4a", x: 0.3, y: 0.38, w: 0.52 }),
        makeLayer({ kind: "texto", text: "Artesanato feito à mão", fontSizeCm: 0.36, color: "#55555f", x: 0.3, y: 0.66, w: 0.52 }),
        makeLayer({ kind: "elemento", blobKey: "asset:coracao", blend: "multiply", x: 0.56, y: 0.66, w: 0.06 }),
      ],
    },
  },
  {
    name: "Máquina de Costura — Clássica",
    detail: "10 × 4 cm · horizontal",
    design: {
      widthCm: 10,
      heightCm: 4,
      bgColor: "#fbeef3",
      bgBlobKey: "asset:rosas",
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:maquina", blend: "multiply", x: 0.18, y: 0.5, w: 0.3 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.9, color: "#452233", x: 0.6, y: 0.38, w: 0.62 }),
        makeLayer({ kind: "texto", text: "Costura criativa", fontSizeCm: 0.38, color: "#452233", x: 0.55, y: 0.7, w: 0.5 }),
        makeLayer({ kind: "elemento", blobKey: "asset:coracao", blend: "multiply", x: 0.83, y: 0.7, w: 0.055 }),
      ],
    },
  },
  {
    name: "Cetim Rosas — Vertical",
    detail: "4 × 6 cm · costura 0,5 cm",
    design: {
      widthCm: 4,
      heightCm: 6,
      bgColor: "#fbeef3",
      bgBlobKey: "asset:rosas",
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:maquina", blend: "multiply", x: 0.5, y: 0.24, w: 0.52 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.52, color: "#452233", x: 0.5, y: 0.52, w: 0.9 }),
        makeLayer({ kind: "texto", text: "Feito à mão", fontSizeCm: 0.28, color: "#452233", x: 0.44, y: 0.7, w: 0.55 }),
        makeLayer({ kind: "elemento", blobKey: "asset:coracao", blend: "multiply", x: 0.78, y: 0.7, w: 0.11 }),
        makeLayer({ kind: "texto", text: "@seuinstagram", fontSizeCm: 0.26, color: "#55555f", x: 0.5, y: 0.86, w: 0.85 }),
      ],
    },
  },
  {
    name: "Máquina Rosa — Moderna",
    detail: "5 × 2,2 cm · costura 0,5 cm",
    design: {
      widthCm: 5,
      heightCm: 2.2,
      bgColor: "#ffffff",
      bgBlobKey: null,
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:maqrosa", blend: "multiply", x: 0.8, y: 0.5, w: 0.34 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.5, color: "#c2185b", x: 0.4, y: 0.4, w: 0.55 }),
        makeLayer({ kind: "texto", text: "Costura criativa", fontSizeCm: 0.24, color: "#55555f", x: 0.4, y: 0.76, w: 0.55 }),
      ],
    },
  },
  {
    name: "Máquina Rosa — Vertical",
    detail: "4 × 6 cm · costura 0,5 cm",
    design: {
      widthCm: 4,
      heightCm: 6,
      bgColor: "#fbeef3",
      bgBlobKey: null,
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:maqrosa", blend: "multiply", x: 0.5, y: 0.26, w: 0.68 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.52, color: "#c2185b", x: 0.5, y: 0.56, w: 0.9 }),
        makeLayer({ kind: "texto", text: "Feito à mão", fontSizeCm: 0.28, color: "#452233", x: 0.5, y: 0.72, w: 0.7 }),
        makeLayer({ kind: "texto", text: "@seuinstagram", fontSizeCm: 0.26, color: "#55555f", x: 0.5, y: 0.86, w: 0.85 }),
      ],
    },
  },
  {
    name: "Máquina Lilás — Floral",
    detail: "5 × 5 cm · quadrada",
    design: {
      widthCm: 5,
      heightCm: 5,
      bgColor: "#f6f1fd",
      bgBlobKey: null,
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:maqlilas", blend: "multiply", x: 0.5, y: 0.3, w: 0.74 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.62, color: "#6d28a8", x: 0.5, y: 0.68, w: 0.85 }),
        makeLayer({ kind: "texto", text: "@seuinstagram", fontSizeCm: 0.3, color: "#55555f", x: 0.5, y: 0.82, w: 0.7 }),
      ],
    },
  },
  {
    name: "Máquina Turquesa — Retrô",
    detail: "10 × 4 cm · horizontal",
    design: {
      widthCm: 10,
      heightCm: 4,
      bgColor: "#ffffff",
      bgBlobKey: null,
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:maqturquesa", blend: "multiply", x: 0.18, y: 0.5, w: 0.3 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.9, color: "#0f766e", x: 0.6, y: 0.38, w: 0.62 }),
        makeLayer({ kind: "texto", text: "Feito à mão", fontSizeCm: 0.38, color: "#0f766e", x: 0.56, y: 0.7, w: 0.5 }),
        makeLayer({ kind: "elemento", blobKey: "asset:coracao", blend: "multiply", x: 0.84, y: 0.7, w: 0.055 }),
      ],
    },
  },
  {
    name: "Máquina Vermelha — Vintage",
    detail: "5 × 8 cm · vertical",
    design: {
      widthCm: 5,
      heightCm: 8,
      bgColor: "#fdf8ef",
      bgBlobKey: null,
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:maqvermelha", blend: "multiply", x: 0.5, y: 0.26, w: 0.82 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.66, color: "#9f1239", x: 0.5, y: 0.55, w: 0.88 }),
        makeLayer({ kind: "texto", text: "Costura vintage", fontSizeCm: 0.32, color: "#55555f", x: 0.5, y: 0.67, w: 0.8 }),
        makeLayer({ kind: "texto", text: "(00) 00000-0000", fontSizeCm: 0.3, color: "#55555f", x: 0.5, y: 0.78, w: 0.8 }),
        makeLayer({ kind: "texto", text: "@seuinstagram", fontSizeCm: 0.3, color: "#55555f", x: 0.5, y: 0.88, w: 0.8 }),
      ],
    },
  },
  {
    name: "Máquina Amarela — Alegre",
    detail: "4 × 2,1 cm · costura 0,5 cm",
    design: {
      widthCm: 4,
      heightCm: 2.1,
      bgColor: "#fffdf2",
      bgBlobKey: null,
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:maqamarela", blend: "multiply", x: 0.74, y: 0.5, w: 0.38 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "redonda", bold: true, fontSizeCm: 0.4, color: "#b45309", x: 0.35, y: 0.4, w: 0.52 }),
        makeLayer({ kind: "texto", text: "Feito à mão", fontSizeCm: 0.24, color: "#55555f", x: 0.35, y: 0.76, w: 0.52 }),
      ],
    },
  },
  {
    name: "Fundo Floralzinho Suave",
    detail: "5 × 2,2 cm · fundo pronto · costura 0,5 cm",
    design: {
      widthCm: 5,
      heightCm: 2.2,
      bgColor: "#fdfaf3",
      bgBlobKey: "asset:floralsuave",
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.5, color: "#7a2e4a", x: 0.42, y: 0.4, w: 0.6 }),
        makeLayer({ kind: "texto", text: "Feito à mão com amor", fontSizeCm: 0.24, color: "#6b5a4a", x: 0.42, y: 0.76, w: 0.6 }),
        makeLayer({ kind: "elemento", blobKey: "asset:maquina", blend: "multiply", x: 0.8, y: 0.5, w: 0.3 }),
      ],
    },
  },
  {
    name: "Fundo Listradinho Suave",
    detail: "5 × 2,2 cm · fundo pronto · costura 0,5 cm",
    design: {
      widthCm: 5,
      heightCm: 2.2,
      bgColor: "#fdf8f4",
      bgBlobKey: "asset:listradosuave",
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:novelos", blend: "multiply", x: 0.17, y: 0.5, w: 0.3 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.5, color: "#6d28a8", x: 0.6, y: 0.4, w: 0.6 }),
        makeLayer({ kind: "texto", text: "Crochê e costura", fontSizeCm: 0.24, color: "#55555f", x: 0.6, y: 0.76, w: 0.6 }),
      ],
    },
  },
  {
    name: "Fundo Poá Suave",
    detail: "4 × 2,1 cm · fundo pronto · costura 0,5 cm",
    design: {
      widthCm: 4,
      heightCm: 2.1,
      bgColor: "#fdfaf0",
      bgBlobKey: "asset:poasuave",
      seamCm: 0.5,
      layers: [
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.44, color: "#7a2e4a", x: 0.38, y: 0.4, w: 0.56 }),
        makeLayer({ kind: "texto", text: "Feito à mão", fontSizeCm: 0.24, color: "#6b5a4a", x: 0.38, y: 0.77, w: 0.5 }),
        makeLayer({ kind: "elemento", blobKey: "asset:coracao", blend: "multiply", x: 0.8, y: 0.5, w: 0.2 }),
      ],
    },
  },
  {
    name: "Tecidinhos da Artesã",
    detail: "10 × 4 cm · fundo de tecidos sobrepostos",
    design: {
      widthCm: 10,
      heightCm: 4,
      bgColor: "#fdf6ec",
      bgBlobKey: "asset:tecidos",
      seamCm: 0,
      layers: [
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.85, color: "#5b21b6", outlineColor: "#ffffff", outlineWidthCm: 0.06, x: 0.62, y: 0.36, w: 0.6 }),
        makeLayer({ kind: "texto", text: "Costura criativa", fontSizeCm: 0.36, color: "#7a2e4a", outlineColor: "#ffffff", outlineWidthCm: 0.05, x: 0.62, y: 0.66, w: 0.55 }),
        makeLayer({ kind: "elemento", blobKey: "asset:coracao", blend: "multiply", x: 0.9, y: 0.68, w: 0.07 }),
      ],
    },
  },
  {
    name: "Floralzinho Suave — Vertical",
    detail: "5 × 8 cm · fundo pronto · vertical",
    design: {
      widthCm: 5,
      heightCm: 8,
      bgColor: "#fdfaf3",
      bgBlobKey: "asset:floralsuave",
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:maqlilas", blend: "multiply", x: 0.5, y: 0.22, w: 0.72 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.66, color: "#6d28a8", x: 0.5, y: 0.5, w: 0.88 }),
        makeLayer({ kind: "texto", text: "Feito à mão com amor", fontSizeCm: 0.32, color: "#6b5a4a", x: 0.5, y: 0.62, w: 0.85 }),
        makeLayer({ kind: "texto", text: "(00) 00000-0000", fontSizeCm: 0.3, color: "#55555f", x: 0.5, y: 0.76, w: 0.8 }),
        makeLayer({ kind: "texto", text: "@seuinstagram", fontSizeCm: 0.3, color: "#55555f", x: 0.5, y: 0.87, w: 0.8 }),
      ],
    },
  },
  {
    name: "Listradinho com Novelos",
    detail: "5 × 5 cm · fundo pronto · quadrada",
    design: {
      widthCm: 5,
      heightCm: 5,
      bgColor: "#fdf8f4",
      bgBlobKey: "asset:listradosuave",
      seamCm: 0,
      layers: [
        makeLayer({ kind: "elemento", blobKey: "asset:novelos", blend: "multiply", x: 0.5, y: 0.26, w: 0.62 }),
        makeLayer({ kind: "texto", text: "Nome da Marca", font: "manuscrita", fontSizeCm: 0.6, color: "#6d28a8", x: 0.5, y: 0.62, w: 0.85 }),
        makeLayer({ kind: "texto", text: "Crochê feito à mão", fontSizeCm: 0.3, color: "#55555f", x: 0.5, y: 0.78, w: 0.8 }),
        makeLayer({ kind: "texto", text: "@seuinstagram", fontSizeCm: 0.28, color: "#55555f", x: 0.5, y: 0.9, w: 0.75 }),
      ],
    },
  },
];

function blankDesign(): Design {
  return { widthCm: 5, heightCm: 8, bgColor: "#ffffff", bgBlobKey: null, seamCm: 0, layers: [] };
}

function cloneDesign(d: Design): Design {
  return JSON.parse(JSON.stringify(d)) as Design;
}

// ---------------------------------------------------------------------------
// Folha de impressão
// ---------------------------------------------------------------------------

type SheetSettings = {
  paperId: string;
  landscape: boolean;
  marginMm: number;
  gapMm: number;
  sheets: number;
};

function paperDims(s: SheetSettings): { w: number; h: number } {
  const p = PAPERS.find((x) => x.id === s.paperId) ?? PAPERS[0]!;
  return s.landscape ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
}

function sheetLayout(s: SheetSettings, d: Design) {
  const paper = paperDims(s);
  const margin = s.marginMm / 10;
  const gap = s.gapMm / 10;
  const availW = paper.w - margin * 2;
  const availH = paper.h - margin * 2;
  const cols = Math.max(0, Math.floor((availW + gap) / (d.widthCm + gap)));
  const rows = Math.max(0, Math.floor((availH + gap) / (d.heightCm + gap)));
  return { paper, cols, rows, perSheet: cols * rows };
}

// ---------------------------------------------------------------------------
// Carregamento de imagens (cache de HTMLImageElement por endereço)
// ---------------------------------------------------------------------------

const imgCache = new Map<string, Promise<HTMLImageElement>>();

function loadImage(src: string): Promise<HTMLImageElement> {
  const hit = imgCache.get(src);
  if (hit) return hit;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível carregar uma imagem."));
    img.src = src;
  });
  imgCache.set(src, p);
  return p;
}

// ---------------------------------------------------------------------------
// Desenho da etiqueta em canvas (usado na exportação em 300 DPI)
// ---------------------------------------------------------------------------

async function drawLabel(
  ctx2d: CanvasRenderingContext2D,
  design: Design,
  resolveSrc: (key: string) => string | null,
  ox: number,
  oy: number,
  wPx: number,
  hPx: number,
): Promise<void> {
  ctx2d.save();
  ctx2d.beginPath();
  ctx2d.rect(ox, oy, wPx, hPx);
  ctx2d.clip();
  // Margem de costura: cor fixa, nunca muda. Cor e imagem de fundo só
  // entram no centro (área de impressão), entre as duas margens.
  const seamPx = design.seamCm > 0 ? (design.seamCm / design.widthCm) * wPx : 0;
  const centerW = wPx - seamPx * 2;
  ctx2d.fillStyle = design.seamCm > 0 ? SEAM_COLOR : design.bgColor;
  ctx2d.fillRect(ox, oy, wPx, hPx);
  ctx2d.fillStyle = design.bgColor;
  ctx2d.fillRect(ox + seamPx, oy, centerW, hPx);
  if (design.bgBlobKey) {
    const src = resolveSrc(design.bgBlobKey);
    if (src) {
      const img = await loadImage(src);
      const scale = Math.max(centerW / img.naturalWidth, hPx / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx2d.save();
      ctx2d.beginPath();
      ctx2d.rect(ox + seamPx, oy, centerW, hPx);
      ctx2d.clip();
      ctx2d.drawImage(img, ox + seamPx + (centerW - dw) / 2, oy + (hPx - dh) / 2, dw, dh);
      ctx2d.restore();
    }
  }
  const pxPerCm = wPx / design.widthCm;
  for (const layer of design.layers) {
    const cx = ox + layer.x * wPx;
    const cy = oy + layer.y * hPx;
    ctx2d.save();
    ctx2d.translate(cx, cy);
    ctx2d.rotate((layer.rotation * Math.PI) / 180);
    if (layer.kind === "texto") {
      const fs = layer.fontSizeCm * pxPerCm;
      ctx2d.font = `${layer.bold ? "700" : "400"} ${fs}px ${layerFontFamily(layer)}`;
      ctx2d.textAlign = "center";
      ctx2d.textBaseline = "middle";
      if (layer.outlineWidthCm > 0) {
        ctx2d.lineWidth = layer.outlineWidthCm * pxPerCm * 2;
        ctx2d.strokeStyle = layer.outlineColor;
        ctx2d.lineJoin = "round";
        ctx2d.strokeText(layer.text, 0, 0);
      }
      ctx2d.fillStyle = layer.color;
      ctx2d.fillText(layer.text, 0, 0);
    } else if (layer.blobKey) {
      const src = resolveSrc(layer.blobKey);
      if (src) {
        const img = await loadImage(src);
        const lw = layer.w * wPx;
        const lh = lw * (img.naturalHeight / img.naturalWidth);
        if (layer.blend === "multiply") ctx2d.globalCompositeOperation = "multiply";
        ctx2d.drawImage(img, -lw / 2, -lh / 2, lw, lh);
        ctx2d.globalCompositeOperation = "source-over";
        if (layer.outlineWidthCm > 0) {
          ctx2d.lineWidth = layer.outlineWidthCm * pxPerCm;
          ctx2d.strokeStyle = layer.outlineColor;
          ctx2d.strokeRect(-lw / 2, -lh / 2, lw, lh);
        }
      }
    }
    ctx2d.restore();
  }
  // Por cima de tudo, as margens de costura voltam à cor fixa: nada do que
  // foi editado (cor, fundo ou desenho) entra nelas.
  if (seamPx > 0) {
    ctx2d.fillStyle = SEAM_COLOR;
    ctx2d.fillRect(ox, oy, seamPx, hPx);
    ctx2d.fillRect(ox + wPx - seamPx, oy, seamPx, hPx);
    ctx2d.strokeStyle = "rgba(162,28,175,0.65)";
    ctx2d.lineWidth = Math.max(1, wPx * 0.004);
    ctx2d.setLineDash([6, 4]);
    ctx2d.beginPath();
    ctx2d.moveTo(ox + seamPx, oy);
    ctx2d.lineTo(ox + seamPx, oy + hPx);
    ctx2d.moveTo(ox + wPx - seamPx, oy);
    ctx2d.lineTo(ox + wPx - seamPx, oy + hPx);
    ctx2d.stroke();
    ctx2d.setLineDash([]);
  }
  ctx2d.restore();
}

async function renderLabelCanvas(
  design: Design,
  resolveSrc: (key: string) => string | null,
): Promise<HTMLCanvasElement> {
  const dpi = 300;
  const pxPerCm = dpi / 2.54;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(design.widthCm * pxPerCm);
  canvas.height = Math.round(design.heightCm * pxPerCm);
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("Canvas não disponível.");
  await drawLabel(ctx2d, design, resolveSrc, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function renderSheetCanvas(
  design: Design,
  settings: SheetSettings,
  resolveSrc: (key: string) => string | null,
): Promise<HTMLCanvasElement> {
  const dpi = 300;
  const pxPerCm = dpi / 2.54;
  const { paper, cols, rows } = sheetLayout(settings, design);
  const label = await renderLabelCanvas(design, resolveSrc);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(paper.w * pxPerCm);
  canvas.height = Math.round(paper.h * pxPerCm);
  const ctx2d = canvas.getContext("2d");
  if (!ctx2d) throw new Error("Canvas não disponível.");
  ctx2d.fillStyle = "#ffffff";
  ctx2d.fillRect(0, 0, canvas.width, canvas.height);
  const margin = (settings.marginMm / 10) * pxPerCm;
  const gap = (settings.gapMm / 10) * pxPerCm;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = margin + c * (label.width + gap);
      const y = margin + r * (label.height + gap);
      ctx2d.drawImage(label, x, y);
    }
  }
  return canvas;
}

function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }, "image/png");
}

// ---------------------------------------------------------------------------
// PDF com a página no tamanho real (cm): a arte em JPEG de 300 DPI ocupa a
// página inteira, então imprimir em 100% sai na medida certa da etiqueta.
// ---------------------------------------------------------------------------

function canvasToJpegBytes(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Não foi possível gerar o PDF."));
          return;
        }
        blob
          .arrayBuffer()
          .then((buf) => resolve(new Uint8Array(buf)))
          .catch(reject);
      },
      "image/jpeg",
      0.95,
    );
  });
}

function buildPdfWithJpeg(jpeg: Uint8Array, imgW: number, imgH: number, pageWCm: number, pageHCm: number): Uint8Array {
  const pt = (cm: number) => Math.round(((cm * 72) / 2.54) * 100) / 100;
  const pageW = pt(pageWCm);
  const pageH = pt(pageHCm);
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const pushText = (s: string) => {
    const b = enc.encode(s);
    parts.push(b);
    size += b.length;
  };
  const beginObj = (n: number) => {
    offsets[n] = size;
    pushText(`${n} 0 obj\n`);
  };

  pushText("%PDF-1.4\n");
  beginObj(1);
  pushText("<< /Type /Catalog /Pages 2 0 R >>\nendobj\n");
  beginObj(2);
  pushText("<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n");
  beginObj(3);
  pushText(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`,
  );
  beginObj(4);
  pushText(
    `<< /Type /XObject /Subtype /Image /Width ${imgW} /Height ${imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
  );
  parts.push(jpeg);
  size += jpeg.length;
  pushText("\nendstream\nendobj\n");
  const content = `q ${pageW} 0 0 ${pageH} 0 0 cm /Im1 Do Q`;
  beginObj(5);
  pushText(`<< /Length ${enc.encode(content).length} >>\nstream\n${content}\nendstream\nendobj\n`);

  const xrefStart = size;
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (let n = 1; n <= 5; n++) {
    xref += `${String(offsets[n] ?? 0).padStart(10, "0")} 00000 n \n`;
  }
  pushText(`${xref}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);
  const out = new Uint8Array(size);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.length;
  }
  return out;
}

async function downloadPdf(canvas: HTMLCanvasElement, filename: string, pageWCm: number, pageHCm: number) {
  const jpeg = await canvasToJpegBytes(canvas);
  const pdf = buildPdfWithJpeg(jpeg, canvas.width, canvas.height, pageWCm, pageHCm);
  const blob = new Blob([pdf.buffer as ArrayBuffer], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---------------------------------------------------------------------------
// Prévia da etiqueta (HTML, arrastável no editor; mini = só visual)
// ---------------------------------------------------------------------------

// Caixa de seleção estilo Corel, desenhada sobre o elemento selecionado:
// contorno forte ao redor do elemento todo, quatro quadradinhos nos cantos
// para aumentar/diminuir arrastando e uma alça redonda em cima para girar.
// Fica dentro do elemento, então gira junto com ele.
type HandleStart = (e: RPointerEvent, layer: Layer, center: { x: number; y: number }) => void;

function SelectionHandles({
  layer,
  onResize,
  onRotate,
}: {
  layer: Layer;
  onResize: (e: RPointerEvent) => void;
  onRotate: (e: RPointerEvent) => void;
}) {
  const corners: { pos: string; cursor: string; label: string }[] = [
    { pos: "left-0 top-0 -translate-x-1/2 -translate-y-1/2", cursor: "nwse-resize", label: "Redimensionar pelo canto superior esquerdo" },
    { pos: "right-0 top-0 translate-x-1/2 -translate-y-1/2", cursor: "nesw-resize", label: "Redimensionar pelo canto superior direito" },
    { pos: "bottom-0 left-0 -translate-x-1/2 translate-y-1/2", cursor: "nesw-resize", label: "Redimensionar pelo canto inferior esquerdo" },
    { pos: "bottom-0 right-0 translate-x-1/2 translate-y-1/2", cursor: "nwse-resize", label: "Redimensionar pelo canto inferior direito" },
  ];
  return (
    <>
      {/* Contorno bem visível ao redor do elemento todo */}
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-1 z-30 rounded-[4px] border-[3px] border-fuchsia-500"
        style={{ boxShadow: "0 0 0 2px #ffffff, 0 0 0 4px rgba(217,70,239,0.55), 0 0 14px rgba(217,70,239,0.8)" }}
      />
      {/* Haste da alça de girar */}
      <div aria-hidden className="pointer-events-none absolute -top-7 left-1/2 z-30 h-6 w-[3px] -translate-x-1/2 bg-fuchsia-500" />
      {/* Alça de girar */}
      <button
        type="button"
        aria-label={`Girar ${layer.kind === "texto" ? "o texto" : "o elemento"}`}
        title="Arraste para girar"
        className="absolute -top-7 left-1/2 z-40 flex h-7 w-7 min-h-0 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-fuchsia-600 bg-white text-sm font-bold text-fuchsia-700 shadow-md lg:text-base"
        style={{ touchAction: "none", cursor: "grab" }}
        onPointerDown={(e) => {
          e.stopPropagation();
          onRotate(e);
        }}
      >
        ↻
      </button>
      {/* Quatro quadradinhos dos cantos */}
      {corners.map((c) => (
        <button
          key={c.label}
          type="button"
          aria-label={c.label}
          title="Arraste para aumentar ou diminuir"
          className={`absolute z-40 block h-6 w-6 min-h-0 rounded-[3px] border-2 border-fuchsia-600 bg-white shadow-md ${c.pos}`}
          style={{ touchAction: "none", cursor: c.cursor }}
          onPointerDown={(e) => {
            e.stopPropagation();
            onResize(e);
          }}
        />
      ))}
    </>
  );
}

// Camada de texto da prévia: mede o texto e reduz a fonte se ele passar da
// largura da sua área, para nunca abrir cortado.
function LabelText({
  layer,
  hPx,
  heightCm,
  selected,
  mini,
  onSelect,
  onDragStart,
  onResize,
  onRotate,
}: {
  layer: Layer;
  hPx: number;
  heightCm: number;
  selected: boolean;
  mini: boolean;
  onSelect?: (id: string | null) => void;
  onDragStart?: (e: RPointerEvent, layer: Layer) => void;
  onResize?: (e: RPointerEvent) => void;
  onRotate?: (e: RPointerEvent) => void;
}) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const [scale, setScale] = useState(1);
  const [fontNonce, setFontNonce] = useState(0);
  const baseFs = hPx > 0 ? (layer.fontSizeCm / heightCm) * hPx : 14;

  useEffect(() => {
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) setFontNonce((n) => n + 1);
    }).catch(() => {});
    // Fonte enviada pela pessoa: registra o arquivo e mede de novo quando
    // ele terminar de carregar, para o texto aparecer já na fonte certa.
    if (layer.fontBlobKey) {
      ensureCustomFont(layer.fontBlobKey).then(() => {
        if (alive) setFontNonce((n) => n + 1);
      });
    }
    return () => {
      alive = false;
    };
  }, [layer.fontBlobKey]);

  useEffect(() => {
    setScale(1);
  }, [layer.text, layer.font, layer.fontBlobKey, layer.w, baseFs, fontNonce]);

  useEffect(() => {
    if (scale !== 1) return;
    const span = spanRef.current;
    const parent = span?.parentElement;
    if (!span || !parent) return;
    const sw = span.scrollWidth;
    const cw = parent.clientWidth;
    if (sw > cw && cw > 0) setScale(Math.max(0.4, (cw / sw) * 0.98));
  }, [scale, layer.text, layer.font, layer.fontBlobKey, baseFs, fontNonce]);

  return (
    <div
      role={mini ? undefined : "button"}
      aria-label={mini ? undefined : `Texto: ${layer.text}`}
      className={`absolute flex items-center justify-center text-center leading-none whitespace-nowrap ${
        selected ? "z-30" : "z-10"
      } ${mini ? "" : "cursor-move"}`}
      style={{
        left: `${layer.x * 100}%`,
        top: `${layer.y * 100}%`,
        width: `${layer.w * 100}%`,
        transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)`,
        touchAction: "none",
        fontFamily: layerFontFamily(layer),
        fontSize: baseFs * scale,
        fontWeight: layer.bold ? 700 : 400,
        color: layer.color,
        WebkitTextStroke:
          layer.outlineWidthCm > 0 && hPx > 0
            ? `${(layer.outlineWidthCm / heightCm) * hPx}px ${layer.outlineColor}`
            : undefined,
        paintOrder: "stroke fill",
      }}
      onPointerDown={
        mini
          ? undefined
          : (e) => {
              e.stopPropagation();
              onSelect?.(layer.id);
              onDragStart?.(e, layer);
            }
      }
    >
      <span ref={spanRef} className="inline-block">
        {layer.text || "Texto"}
      </span>
      {selected && onResize && onRotate && (
        <SelectionHandles layer={layer} onResize={onResize} onRotate={onRotate} />
      )}
    </div>
  );
}

function LabelView({
  design,
  resolveSrc,
  selectedId,
  onSelect,
  onDragStart,
  onResizeStart,
  onRotateStart,
  mini = false,
  showSeam = true,
}: {
  design: Design;
  resolveSrc: (key: string) => string | null;
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  onDragStart?: (e: RPointerEvent, layer: Layer) => void;
  onResizeStart?: HandleStart;
  onRotateStart?: HandleStart;
  mini?: boolean;
  showSeam?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hPx, setHPx] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHPx(el.clientHeight));
    ro.observe(el);
    setHPx(el.clientHeight);
    return () => ro.disconnect();
  }, []);

  const bgSrc = design.bgBlobKey ? resolveSrc(design.bgBlobKey) : null;
  const seamPct = design.widthCm > 0 ? (design.seamCm / design.widthCm) * 100 : 0;

  // Centro do elemento em coordenadas da tela, para redimensionar e girar
  // a partir dele (igual ao Corel: o tamanho cresce a partir do centro).
  function centerFor(layer: Layer): { x: number; y: number } {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: rect.left + layer.x * rect.width, y: rect.top + layer.y * rect.height };
  }

  return (
    <div
      ref={ref}
      className="relative w-full"
      style={{
        aspectRatio: `${design.widthCm} / ${design.heightCm}`,
        // Com margem de costura, a base é a cor fixa da margem; a cor
        // escolhida só aparece no centro (área de impressão), logo abaixo.
        backgroundColor: design.seamCm > 0 ? SEAM_COLOR : design.bgColor,
        isolation: "isolate",
        // No editor a caixa de seleção (contorno, quadradinhos e alça de
        // girar) nunca fica cortada; nas miniaturas vale o recorte normal.
        overflow: mini ? "hidden" : "visible",
      }}
      onPointerDown={mini ? undefined : () => onSelect?.(null)}
    >
      {/* Centro (área de impressão): é só aqui que a cor e a imagem de
          fundo fixa aparecem e mudam quando a pessoa edita. */}
      {design.seamCm > 0 ? (
        <div
          aria-hidden
          className="absolute inset-y-0 overflow-hidden"
          style={{ left: `${seamPct}%`, width: `${100 - seamPct * 2}%`, backgroundColor: design.bgColor }}
        >
          {bgSrc && <img src={bgSrc} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />}
        </div>
      ) : (
        bgSrc && (
          <img
            src={bgSrc}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            draggable={false}
          />
        )
      )}
      {showSeam && design.seamCm > 0 && (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 z-20 border-r border-dashed border-fuchsia-700/70"
            style={{ width: `${seamPct}%`, backgroundColor: SEAM_COLOR }}
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 z-20 border-l border-dashed border-fuchsia-700/70"
            style={{ width: `${seamPct}%`, backgroundColor: SEAM_COLOR }}
          />
          {!mini && hPx > 40 && (
            <>
              <span className="pointer-events-none absolute left-0 top-0.5 z-20 overflow-hidden whitespace-nowrap text-center text-[8px] font-semibold uppercase tracking-wide text-fuchsia-800/80" style={{ width: `${seamPct}%` }}>
                costura
              </span>
              <span className="pointer-events-none absolute right-0 top-0.5 z-20 overflow-hidden whitespace-nowrap text-center text-[8px] font-semibold uppercase tracking-wide text-fuchsia-800/80" style={{ width: `${seamPct}%` }}>
                costura
              </span>
            </>
          )}
        </>
      )}
      {design.layers.map((layer) => {
        const selected = !mini && selectedId === layer.id;
        const common: CSSProperties = {
          left: `${layer.x * 100}%`,
          top: `${layer.y * 100}%`,
          width: `${layer.w * 100}%`,
          transform: `translate(-50%, -50%) rotate(${layer.rotation}deg)`,
          touchAction: "none",
        };
        if (layer.kind === "texto") {
          return (
            <LabelText
              key={layer.id}
              layer={layer}
              hPx={hPx}
              heightCm={design.heightCm}
              selected={selected}
              mini={mini}
              onSelect={onSelect}
              onDragStart={onDragStart}
              onResize={mini ? undefined : (e) => onResizeStart?.(e, layer, centerFor(layer))}
              onRotate={mini ? undefined : (e) => onRotateStart?.(e, layer, centerFor(layer))}
            />
          );
        }
        const src = layer.blobKey ? resolveSrc(layer.blobKey) : null;
        return (
          <div
            key={layer.id}
            role={mini ? undefined : "button"}
            aria-label={mini ? undefined : layer.kind === "logo" ? "Logo" : layer.kind === "fundo" ? "Imagem de fundo" : "Elemento"}
            className={`absolute ${selected ? "z-30" : "z-10"} ${mini ? "" : "cursor-move"}`}
            style={{ ...common, mixBlendMode: layer.blend === "multiply" ? "multiply" : undefined }}
            onPointerDown={
              mini
                ? undefined
                : (e) => {
                    e.stopPropagation();
                    onSelect?.(layer.id);
                    onDragStart?.(e, layer);
                  }
            }
          >
            {src ? (
              <img
                src={src}
                alt=""
                draggable={false}
                className="block w-full"
                style={{
                  outline:
                    layer.outlineWidthCm > 0 && hPx > 0
                      ? `${(layer.outlineWidthCm / design.heightCm) * hPx}px solid ${layer.outlineColor}`
                      : undefined,
                }}
              />
            ) : (
              <div className="flex aspect-square w-full items-center justify-center border border-dashed border-neutral-400 bg-black/5 px-0.5 text-center text-[9px] font-semibold text-neutral-500">
                {layer.kind === "logo" ? "sua logo" : layer.kind === "fundo" ? "fundo" : "ícone"}
              </div>
            )}
            {selected && (
              <SelectionHandles
                layer={layer}
                onResize={(e) => onResizeStart?.(e, layer, centerFor(layer))}
                onRotate={(e) => onRotateStart?.(e, layer, centerFor(layer))}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Aplicativo
// ---------------------------------------------------------------------------

// Biblioteca digital do painel “Pegar do Drive”: fundos e elementos que
// acompanham o app, prontos para escolher sem precisar enviar de novo.
const DRIVE_FUNDOS: { key: string; name: string; blend: Layer["blend"] }[] = [
  { key: "asset:floralsuave", name: "Floralzinho suave", blend: "normal" },
  { key: "asset:listradosuave", name: "Listradinho suave", blend: "normal" },
  { key: "asset:poasuave", name: "Poá suave", blend: "normal" },
  { key: "asset:tecidos", name: "Tecidinhos um em cima do outro", blend: "normal" },
  { key: "asset:rosas", name: "Fundo de rosas", blend: "normal" },
  { key: "asset:aquarela", name: "Flores em aquarela", blend: "multiply" },
  { key: "asset:moldura", name: "Moldura floral aquarela", blend: "multiply" },
  { key: "asset:novelos", name: "Novelos de lã — crochê", blend: "multiply" },
  { key: "asset:kitcostura", name: "Linhas e botões", blend: "multiply" },
];
const DRIVE_ELEMENTOS: { key: string; name: string; blend: Layer["blend"] }[] = [
  { key: "asset:maquina", name: "Maquininha de costura", blend: "multiply" },
  { key: "asset:maqrosa", name: "Máquina de costura rosa", blend: "multiply" },
  { key: "asset:maqlilas", name: "Máquina de costura lilás floral", blend: "multiply" },
  { key: "asset:maqturquesa", name: "Máquina de costura turquesa retrô", blend: "multiply" },
  { key: "asset:maqvermelha", name: "Máquina de costura vermelha vintage", blend: "multiply" },
  { key: "asset:maqamarela", name: "Máquina de costura amarela", blend: "multiply" },
  { key: "asset:coracao", name: "Coração", blend: "multiply" },
  { key: "asset:lampada", name: "Logo de lâmpada", blend: "normal" },
  { key: "asset:aquarela", name: "Florzinha aquarela de canto", blend: "multiply" },
  { key: "asset:novelos", name: "Novelos de lã e agulhas", blend: "multiply" },
  { key: "asset:kitcostura", name: "Linhas, agulha e botões", blend: "multiply" },
  { key: "asset:moldura", name: "Moldura floral", blend: "multiply" },
];

const BG_SWATCHES = ["#ffffff", "#fbeef3", "#f9dce6", "#f6c9d8", "#e4d7f5", "#f3e5c3", "#d7ecd7", "#1c1c22"];
const TEXT_SWATCHES = ["#1c1c22", "#452233", "#7a2e4a", "#a855f7", "#ec4899", "#b8860b", "#2e5e4e", "#ffffff"];

function AppInner() {
  const queryClient = useQueryClient();
  const projectsQuery = useQuery({ queryKey: ["projects"], queryFn: () => api.listProjects({}) });

  const [projectId, setProjectId] = useState<number | null>(null);
  const [name, setName] = useState("Minha etiqueta");
  const [design, setDesign] = useState<Design>(() => cloneDesign(TEMPLATES[0]!.design));
  // Já abre com o desenho da maquininha selecionado, mostrando o contorno e
  // os quadradinhos para a pessoa ver como funciona.
  const [selectedId, setSelectedId] = useState<string | null>(() => TEMPLATES[0]!.design.layers[1]?.id ?? null);
  const [dirty, setDirty] = useState(false);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [saveError, setSaveError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [sheet, setSheet] = useState<SheetSettings>({
    paperId: "a4",
    landscape: true,
    marginMm: 5,
    gapMm: 3,
    sheets: 1,
  });

  const [driveOpen, setDriveOpen] = useState(false);
  const [modelsOpen, setModelsOpen] = useState(false);
  const [fontError, setFontError] = useState<string | null>(null);
  const [sessionFonts, setSessionFonts] = useState<{ key: string; name: string }[]>([]);
  const fontsQuery = useQuery({ queryKey: ["myFonts"], queryFn: () => api.listMyFonts({}) });
  const myFonts = useMemo(() => {
    const all = [...sessionFonts, ...(fontsQuery.data?.fonts ?? [])];
    const seen = new Set<string>();
    return all.filter((f) => (seen.has(f.key) ? false : (seen.add(f.key), true)));
  }, [sessionFonts, fontsQuery.data]);
  const driveQuery = useQuery({
    queryKey: ["myImages"],
    queryFn: () => api.listMyImages({}),
    enabled: driveOpen,
  });

  const fontInput = useRef<HTMLInputElement>(null);
  const fontTargetRef = useRef<string | null>(null);
  const logoInput = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLElement>(null);
  const elemInput = useRef<HTMLInputElement>(null);
  const bgInput = useRef<HTMLInputElement>(null);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTargetRef = useRef<string | null>(null);

  const resolveSrc = useMemo(() => {
    return (key: string): string | null => {
      if (key.startsWith("asset:")) return ASSETS[key.slice(6)] ?? null;
      return urls[key] ?? null;
    };
  }, [urls]);

  // Busca os endereços das imagens enviadas que ainda não conhecemos.
  useEffect(() => {
    const keys = new Set<string>();
    if (design.bgBlobKey && !design.bgBlobKey.startsWith("asset:")) keys.add(design.bgBlobKey);
    for (const l of design.layers) {
      if (l.blobKey && !l.blobKey.startsWith("asset:")) keys.add(l.blobKey);
    }
    for (const key of keys) {
      if (urls[key]) continue;
      api
        .imageUrl({ key })
        .then((r) => setUrls((prev) => (prev[key] ? prev : { ...prev, [key]: r.url })))
        .catch(() => {});
    }
  }, [design, urls]);

  // Endereços das imagens reaproveitáveis do painel Pegar do Drive.
  useEffect(() => {
    for (const key of driveQuery.data?.keys ?? []) {
      if (urls[key]) continue;
      api
        .imageUrl({ key })
        .then((r) => setUrls((prev) => (prev[key] ? prev : { ...prev, [key]: r.url })))
        .catch(() => {});
    }
  }, [driveQuery.data, urls]);

  const selected = design.layers.find((l) => l.id === selectedId) ?? null;
  const fundoLayers = design.layers.filter((l) => l.kind === "fundo");
  const fundoCount = fundoLayers.length + (design.bgBlobKey ? 1 : 0);

  function touch(next: Design) {
    setDesign(next);
    setDirty(true);
  }

  function updateLayer(id: string, patch: Partial<Layer>) {
    touch({ ...design, layers: design.layers.map((l) => (l.id === id ? { ...l, ...patch } : l)) });
  }

  function centerLayer(id: string, mode: "meio" | "horizontal" | "vertical" | "preencher") {
    const layer = design.layers.find((l) => l.id === id);
    if (!layer) return;
    if (mode === "meio") updateLayer(id, { x: 0.5, y: 0.5 });
    else if (mode === "horizontal") updateLayer(id, { x: 0.5 });
    else if (mode === "vertical") updateLayer(id, { y: 0.5 });
    else updateLayer(id, { x: 0.5, y: 0.5, w: 1, rotation: 0 });
  }

  // Girar a etiqueta inteira em 90° (sentido horário): troca largura por
  // altura e gira junto TODOS os elementos — posição, rotação e tamanho em
  // cm de cada um — para a arte horizontal virar a vertical já centralizada
  // e alinhada, pronta para imprimir, sem desalinhar nada.
  function rotateWholeLabel() {
    const oldW = design.widthCm;
    const oldH = design.heightCm;
    const ratio = oldW / oldH;
    const norm = (r: number) => ((r + 180) % 360 + 360) % 360 - 180;
    touch({
      ...design,
      widthCm: oldH,
      heightCm: oldW,
      layers: design.layers.map((l) => ({
        ...l,
        // Ponto (x, y) girado 90° no sentido horário: (1 − y, x).
        x: +(1 - l.y).toFixed(4),
        y: +l.x.toFixed(4),
        // Mantém o tamanho físico (em cm) do elemento na nova largura.
        w: Math.min(2, Math.max(0.02, +(l.w * ratio).toFixed(3))),
        rotation: norm(l.rotation + 90),
      })),
    });
  }

  function addFundoLayer(blobKey: string, blend: Layer["blend"] = "normal") {
    if (fundoLayers.length >= 2) {
      setUploadError("Você já tem 2 imagens de fundo. Exclua uma delas para enviar outra.");
      return;
    }
    const layer = makeLayer({ kind: "fundo", blobKey, blend, x: 0.5, y: 0.5, w: 1 });
    // Fundos ficam atrás de tudo: entram no começo da lista de camadas.
    touch({ ...design, layers: [layer, ...design.layers] });
    setSelectedId(layer.id);
  }

  // Um desenho novo (do Drive ou enviado do computador) entra centralizado e
  // já num tamanho bacana para a etiqueta, calculado pela proporção da
  // imagem — nunca grandão estourando a etiqueta.
  async function addElementFitted(blobKey: string, kind: "logo" | "elemento", blend: Layer["blend"] = "normal", srcUrl?: string) {
    let w = 0.3;
    const src = srcUrl ?? resolveSrc(blobKey);
    if (src) {
      try {
        const img = await loadImage(src);
        w = niceElementW(img.naturalWidth, img.naturalHeight, design);
      } catch {
        // Sem as medidas da imagem, entra no tamanho padrão pequeno.
      }
    }
    const layer = makeLayer({ kind, blobKey, blend, x: 0.5, y: 0.5, w });
    touch({ ...design, layers: [...design.layers, layer] });
    setSelectedId(layer.id);
  }

  function addElementFromDrive(blobKey: string, blend: Layer["blend"] = "normal") {
    setDriveOpen(false);
    void addElementFitted(blobKey, "elemento", blend);
  }

  function convertFixedBgToLayer() {
    if (!design.bgBlobKey) return;
    if (fundoLayers.length >= 2) {
      setUploadError("Você já tem 2 fundos posicionáveis. Exclua um deles antes de converter o fundo fixo.");
      return;
    }
    const layer = makeLayer({ kind: "fundo", blobKey: design.bgBlobKey, x: 0.5, y: 0.5, w: 1 });
    touch({ ...design, bgBlobKey: null, layers: [layer, ...design.layers] });
    setSelectedId(layer.id);
  }

  // Arrastar camadas dentro da prévia.
  const dragRef = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number; rw: number; rh: number } | null>(null);
  function handleDragStart(e: RPointerEvent, layer: Layer) {
    const parent = (e.currentTarget as HTMLElement).offsetParent as HTMLElement | null;
    const rect = parent?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = { id: layer.id, sx: e.clientX, sy: e.clientY, ox: layer.x, oy: layer.y, rw: rect.width, rh: rect.height };
    const move = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const nx = Math.min(1.4, Math.max(-0.4, d.ox + (ev.clientX - d.sx) / d.rw));
      const ny = Math.min(1.4, Math.max(-0.4, d.oy + (ev.clientY - d.sy) / d.rh));
      setDesign((prev) => ({ ...prev, layers: prev.layers.map((l) => (l.id === d.id ? { ...l, x: nx, y: ny } : l)) }));
      setDirty(true);
    };
    const up = () => {
      dragRef.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  // Redimensionar arrastando um quadradinho do canto: o tamanho cresce ou
  // diminui a partir do centro do elemento, pela distância do ponteiro.
  function handleResizeStart(e: RPointerEvent, layer: Layer, center: { x: number; y: number }) {
    const startDist = Math.max(6, Math.hypot(e.clientX - center.x, e.clientY - center.y));
    const startW = layer.w;
    const startFont = layer.fontSizeCm;
    const isText = layer.kind === "texto";
    const maxW = layer.kind === "fundo" ? 2 : 1.6;
    const move = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - center.x, ev.clientY - center.y);
      const ratio = dist / startDist;
      const newW = Math.min(maxW, Math.max(0.03, +(startW * ratio).toFixed(3)));
      setDesign((prev) => ({
        ...prev,
        layers: prev.layers.map((l) =>
          l.id === layer.id
            ? { ...l, w: newW, ...(isText ? { fontSizeCm: Math.min(5, Math.max(0.2, +(startFont * ratio).toFixed(3))) } : {}) }
            : l,
        ),
      }));
      setDirty(true);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  // Girar arrastando a alça redonda em cima do elemento.
  function handleRotateStart(e: RPointerEvent, layer: Layer, center: { x: number; y: number }) {
    const startAngle = (Math.atan2(e.clientY - center.y, e.clientX - center.x) * 180) / Math.PI;
    const startRot = layer.rotation;
    const move = (ev: PointerEvent) => {
      const angle = (Math.atan2(ev.clientY - center.y, ev.clientX - center.x) * 180) / Math.PI;
      let delta = angle - startAngle;
      delta = ((delta + 180) % 360 + 360) % 360 - 180;
      let next = startRot + delta;
      next = ((next + 180) % 360 + 360) % 360 - 180;
      const rounded = Math.round(next);
      setDesign((prev) => ({ ...prev, layers: prev.layers.map((l) => (l.id === layer.id ? { ...l, rotation: rounded } : l)) }));
      setDirty(true);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const uploadMutation = useMutation({
    mutationFn: async (input: { file: File; kind: "logo" | "elemento" | "fundo"; layerId?: string }) => {
      const { dataBase64, mimeType } = await fileToBase64(input.file);
      const res = await api.uploadImage({ dataBase64, mimeType });
      return { ...res, kind: input.kind, layerId: input.layerId };
    },
    onSuccess: (res) => {
      setUploadError(null);
      setUrls((prev) => ({ ...prev, [res.key]: res.url }));
      if (res.layerId) {
        // Troca da imagem de um desenho que já existe: se for logo ou
        // elemento, a imagem nova também entra num tamanho bacana (pela
        // proporção dela), mantendo a posição onde a pessoa deixou.
        const layerId = res.layerId;
        updateLayer(layerId, { blobKey: res.key, blend: "normal" });
        const target = design.layers.find((l) => l.id === layerId);
        if (target && (target.kind === "elemento" || target.kind === "logo")) {
          loadImage(res.url)
            .then((img) => {
              setDesign((prev) => ({
                ...prev,
                layers: prev.layers.map((l) =>
                  l.id === layerId ? { ...l, w: niceElementW(img.naturalWidth, img.naturalHeight, prev) } : l,
                ),
              }));
              setDirty(true);
            })
            .catch(() => {});
        }
      } else if (res.kind === "fundo") {
        addFundoLayer(res.key);
      } else {
        void addElementFitted(res.key, res.kind === "logo" ? "logo" : "elemento", "normal", res.url);
      }
    },
    onError: (err) => setUploadError(err instanceof Error ? err.message : "Não foi possível enviar a imagem."),
  });

  function onFile(kind: "logo" | "elemento" | "fundo") {
    return (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      if (kind === "fundo" && fundoLayers.length >= 2) {
        setUploadError("Você já tem 2 imagens de fundo. Exclua uma delas para enviar outra.");
        return;
      }
      uploadMutation.mutate({ file, kind });
    };
  }

  function onReplaceFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    const layerId = replaceTargetRef.current;
    if (file && layerId) uploadMutation.mutate({ file, kind: "elemento", layerId });
  }

  function startReplace(layerId: string) {
    replaceTargetRef.current = layerId;
    replaceInput.current?.click();
  }

  // Envio de fonte do computador: o arquivo fica salvo e já entra no texto
  // que estava selecionado, na fonte que a pessoa tem costume de usar.
  const fontMutation = useMutation({
    mutationFn: async (input: { file: File; layerId: string }) => {
      const { dataBase64 } = await fileToBase64(input.file);
      const res = await api.uploadFont({ dataBase64, fileName: input.file.name });
      return { ...res, layerId: input.layerId };
    },
    onSuccess: async (res) => {
      setFontError(null);
      setSessionFonts((prev) => (prev.some((f) => f.key === res.key) ? prev : [{ key: res.key, name: res.name }, ...prev]));
      await ensureCustomFont(res.key);
      updateLayer(res.layerId, { fontBlobKey: res.key, fontName: res.name });
      queryClient.invalidateQueries({ queryKey: ["myFonts"] });
    },
    onError: (err) => setFontError(err instanceof Error ? err.message : "Não foi possível enviar a fonte."),
  });

  function onFontFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    const layerId = fontTargetRef.current;
    if (file && layerId) fontMutation.mutate({ file, layerId });
  }

  function startFontUpload(layerId: string) {
    fontTargetRef.current = layerId;
    fontInput.current?.click();
  }

  // Garante que as fontes enviadas usadas nesta etiqueta estejam carregadas
  // antes de desenhar no canvas (senão a exportação sai na fonte errada).
  async function ensureDesignFonts() {
    const keys = new Set<string>();
    for (const l of design.layers) {
      if (l.kind === "texto" && l.fontBlobKey) keys.add(l.fontBlobKey);
    }
    await Promise.all([...keys].map((k) => ensureCustomFont(k)));
    await document.fonts.ready;
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (projectId) return await api.updateProject({ id: projectId, name: name.trim() || "Minha etiqueta", design });
      return await api.createProject({ name: name.trim() || "Minha etiqueta", design });
    },
    onSuccess: (res) => {
      setSaveError(null);
      setProjectId(res.project.id);
      setDirty(false);
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (err) => setSaveError(err instanceof Error ? err.message : "Não foi possível salvar."),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => await api.deleteProject({ id }),
    onSuccess: (_res, id) => {
      setConfirmDeleteId(null);
      if (id === projectId) {
        setProjectId(null);
        setName("Minha etiqueta");
        setDesign(blankDesign());
        setSelectedId(null);
        setDirty(false);
      }
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
    onError: (err) => setSaveError(err instanceof Error ? err.message : "Não foi possível excluir."),
  });

  function openProject(p: Project) {
    setProjectId(p.id);
    setName(p.name);
    setDesign(cloneDesign(p.design));
    setSelectedId(null);
    setDirty(false);
    setSaveError(null);
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function useTemplate(t: Template) {
    setProjectId(null);
    setName(t.name);
    setDesign(cloneDesign(t.design));
    setSelectedId(null);
    setDirty(true);
    setModelsOpen(false);
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function newBlank() {
    setProjectId(null);
    setName("Minha etiqueta");
    setDesign(blankDesign());
    setSelectedId(null);
    setDirty(true);
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function addText() {
    const layer = makeLayer({ kind: "texto", text: "Seu texto", fontSizeCm: Math.max(0.3, design.heightCm * 0.16), w: 0.7 });
    touch({ ...design, layers: [...design.layers, layer] });
    setSelectedId(layer.id);
  }

  function moveLayer(id: string, dir: 1 | -1) {
    const idx = design.layers.findIndex((l) => l.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= design.layers.length) return;
    const layers = [...design.layers];
    const [item] = layers.splice(idx, 1);
    if (!item) return;
    layers.splice(target, 0, item);
    touch({ ...design, layers });
  }

  function duplicateLayer(id: string) {
    const src = design.layers.find((l) => l.id === id);
    if (!src) return;
    if (src.kind === "fundo" && fundoLayers.length >= 2) {
      setUploadError("Você já tem 2 imagens de fundo. Exclua uma delas para duplicar um fundo.");
      return;
    }
    const copy: Layer = { ...src, id: uid(), x: Math.min(0.95, src.x + 0.05), y: Math.min(0.95, src.y + 0.05) };
    // Fundo duplicado continua atrás dos demais itens.
    touch({ ...design, layers: src.kind === "fundo" ? [copy, ...design.layers] : [...design.layers, copy] });
    setSelectedId(copy.id);
  }

  function removeLayer(id: string) {
    touch({ ...design, layers: design.layers.filter((l) => l.id !== id) });
    if (selectedId === id) setSelectedId(null);
  }

  async function exportLabelPng() {
    setExporting(true);
    setExportError(null);
    try {
      await ensureDesignFonts();
      const canvas = await renderLabelCanvas(design, resolveSrc);
      downloadCanvas(canvas, "etiqueta.png");
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Não foi possível gerar a imagem.");
    } finally {
      setExporting(false);
    }
  }

  async function exportSheetPng() {
    setExporting(true);
    setExportError(null);
    try {
      await ensureDesignFonts();
      const canvas = await renderSheetCanvas(design, sheet, resolveSrc);
      downloadCanvas(canvas, `folha-de-etiquetas-${sheet.paperId}.png`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Não foi possível gerar a folha.");
    } finally {
      setExporting(false);
    }
  }

  async function exportLabelPdf() {
    setExporting(true);
    setExportError(null);
    try {
      await ensureDesignFonts();
      const canvas = await renderLabelCanvas(design, resolveSrc);
      await downloadPdf(canvas, "etiqueta.pdf", design.widthCm, design.heightCm);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Não foi possível gerar o PDF.");
    } finally {
      setExporting(false);
    }
  }

  async function exportSheetPdf() {
    setExporting(true);
    setExportError(null);
    try {
      await ensureDesignFonts();
      const canvas = await renderSheetCanvas(design, sheet, resolveSrc);
      await downloadPdf(canvas, `folha-de-etiquetas-${sheet.paperId}.pdf`, layout.paper.w, layout.paper.h);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "Não foi possível gerar o PDF da folha.");
    } finally {
      setExporting(false);
    }
  }

  const layout = sheetLayout(sheet, design);
  const totalLabels = layout.perSheet * sheet.sheets;
  const previewCells = Math.min(layout.perSheet, 150);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 lg:max-w-[2200px] lg:px-8">
        <header className="pb-2 pt-6">
          <h1 className="font-display text-3xl font-extrabold leading-tight">
            Etiqueta <span className="grad-text">Mágica</span>
          </h1>
          <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
            Crie etiquetas para sublimação no tamanho que você quiser, com a sua logo, seus elementos e o seu fundo — e monte a folha cheia para imprimir.
          </p>
          <button
            type="button"
            onClick={() => setModelsOpen(true)}
            className="grad-bg mt-4 w-full rounded-2xl px-5 py-3.5 text-lg font-extrabold text-white shadow-lg sm:w-auto sm:px-8"
          >
            Mais modelos — ver os {TEMPLATES.length} modelos prontos
          </button>
          <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
            Toque para abrir todos os modelos prontos: florzinha, aquarela, crochê, moldura floral, as máquinas de costura coloridas — rosa, lilás, turquesa, vermelha vintage e amarela — e os fundos prontos bem suaves que as artesãs adoram: floralzinho, listradinho, poá e tecidinhos um em cima do outro. É só escolher um e editar — e você ainda pode enviar o seu próprio elemento e a sua própria fonte, aquela que você já tem costume de usar.
          </p>
        </header>

        {/* ---------------- Editor ---------------- */}
        <section ref={editorRef} aria-label="Editor da etiqueta" className="mt-4 lg:grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
          <div className="label-checker overflow-hidden rounded-2xl border border-[var(--border)] p-3 sm:p-5 lg:sticky lg:top-4">
            <div className="mx-auto w-full max-w-xl shadow-2xl lg:max-w-[860px]">
              <LabelView
                design={design}
                resolveSrc={resolveSrc}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onDragStart={handleDragStart}
                onResizeStart={handleResizeStart}
                onRotateStart={handleRotateStart}
              />
            </div>
            <p className="mt-3 text-center text-xs text-[var(--dim)] lg:text-sm">
              {design.widthCm} × {design.heightCm} cm · toque em um item: aparece o contorno ao redor dele todo, com os quatro quadradinhos nos cantos — arraste um quadradinho para aumentar ou diminuir, arraste a bolinha de cima para girar e arraste o meio para mover. Vale também para as imagens de fundo
              {design.seamCm > 0 ? " · as faixas clarinhas das pontas são a margem de costura, sempre da mesma cor — só o centro muda de cor e de fundo" : ""}
            </p>
          </div>

          <div className="mt-4 grid gap-4 lg:mt-0">
            <div>
              <label htmlFor="nome-projeto" className="text-sm font-semibold lg:text-base">
                Nome do projeto
              </label>
              <input
                id="nome-projeto"
                {...FIELDS.createProject.name}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setDirty(true);
                }}
                className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-base"
              />
            </div>

            {/* Tamanho */}
            <fieldset className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <legend className="px-1 text-sm font-bold lg:text-base">Tamanho da etiqueta</legend>
              <div className="flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="largura" className="text-xs text-[var(--dim)] lg:text-sm">
                    Largura (cm)
                  </label>
                  <input
                    id="largura"
                    type="number"
                    {...FIELDS.createProject.design.widthCm}
                    value={design.widthCm}
                    onChange={(e) => touch({ ...design, widthCm: Math.min(30, Math.max(1, Number(e.target.value) || 1)) })}
                    className="mt-1 w-24 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5"
                  />
                </div>
                <div>
                  <label htmlFor="altura" className="text-xs text-[var(--dim)] lg:text-sm">
                    Altura (cm)
                  </label>
                  <input
                    id="altura"
                    type="number"
                    {...FIELDS.createProject.design.heightCm}
                    value={design.heightCm}
                    onChange={(e) => touch({ ...design, heightCm: Math.min(30, Math.max(1, Number(e.target.value) || 1)) })}
                    className="mt-1 w-24 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5"
                  />
                </div>
                <button
                  type="button"
                  onClick={rotateWholeLabel}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-semibold lg:text-base"
                >
                  Girar etiqueta 90°
                </button>
                <p className="max-w-64 text-xs text-[var(--dim)] lg:text-sm">
                  Gira a arte inteira junto: os elementos giram, trocam de lugar e continuam centralizados e alinhados — a horizontal vira a vertical prontinha para imprimir. Toque de novo para girar mais 90°.
                </p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Tamanhos rápidos">
                {[
                  { label: "4 × 2,1", w: 4, h: 2.1 },
                  { label: "5 × 2,2", w: 5, h: 2.2 },
                  { label: "5 × 5", w: 5, h: 5 },
                  { label: "5 × 8", w: 5, h: 8 },
                  { label: "8 × 5", w: 8, h: 5 },
                  { label: "10 × 4", w: 10, h: 4 },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => touch({ ...design, widthCm: p.w, heightCm: p.h })}
                    className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
                      design.widthCm === p.w && design.heightCm === p.h
                        ? "grad-bg text-white"
                        : "border border-[var(--border)] bg-[var(--surface-alt)]"
                    }`}
                  >
                    {p.label} cm
                  </button>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div>
                  <label htmlFor="costura" className="text-xs text-[var(--dim)] lg:text-sm">
                    Área de costura de cada lado (cm)
                  </label>
                  <input
                    id="costura"
                    type="number"
                    min={0}
                    max={2}
                    step={0.1}
                    value={design.seamCm}
                    onChange={(e) => touch({ ...design, seamCm: Math.min(2, Math.max(0, Number(e.target.value) || 0)) })}
                    className="mt-1 w-24 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5"
                  />
                </div>
                <p className="max-w-56 text-xs text-[var(--dim)] lg:text-sm">
                  Nas etiquetas de cetim, 0,5 cm de cada lado fica para costurar. Essa margem fica sempre da mesma cor clarinha, sem mudar — só o meio, a área de impressão, é que muda de cor e de fundo quando você edita.
                </p>
              </div>
            </fieldset>

            {/* Fundo e adicionar */}
            <fieldset className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <legend className="px-1 text-sm font-bold lg:text-base">Fundos e elementos</legend>
              <button
                type="button"
                onClick={() => setDriveOpen(true)}
                className="grad-bg mb-3 w-full rounded-xl px-4 py-3 text-base font-bold text-white"
              >
                Pegar do Drive
              </button>
              <p className="-mt-1 mb-3 text-xs text-[var(--dim)] lg:text-sm">
                Escolha fundos digitais e elementos da biblioteca e das suas imagens já enviadas, sem precisar procurar no computador de novo.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[var(--dim)] lg:text-sm">Cor do centro (área de impressão):</span>
                {BG_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Fundo ${c}`}
                    onClick={() => touch({ ...design, bgColor: c, bgBlobKey: null })}
                    className={`h-9 w-9 rounded-full border-2 ${design.bgColor === c && !design.bgBlobKey ? "border-fuchsia-400" : "border-white/20"}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Escolher outra cor de fundo"
                  value={design.bgColor}
                  onChange={(e) => touch({ ...design, bgColor: e.target.value, bgBlobKey: null })}
                  className="h-9 w-12 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface-alt)]"
                />
              </div>

              <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/60 p-3">
                <p className="text-sm font-bold lg:text-base">Imagens de fundo — até 2, onde você quiser</p>
                <p className="mt-1 text-xs text-[var(--dim)] lg:text-sm">
                  Envie até duas imagens de fundo do seu kit digital. Cada uma entra como uma camada: você arrasta na etiqueta, aumenta, diminui, gira e centraliza onde quiser — não fica mais fixa.
                </p>
                {design.bgBlobKey && (
                  <div className="mt-3 rounded-lg border border-fuchsia-400/40 bg-[var(--surface)] p-3">
                    <p className="text-xs font-semibold lg:text-sm">Você tem um fundo fixo antigo nesta etiqueta.</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" onClick={convertFixedBgToLayer} className="grad-bg rounded-lg px-3 py-2 text-sm font-bold text-white lg:text-base">
                        Tornar esse fundo posicionável
                      </button>
                      <button type="button" onClick={() => touch({ ...design, bgBlobKey: null })} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-semibold lg:text-base">
                        Tirar o fundo fixo
                      </button>
                    </div>
                  </div>
                )}
                <div className="mt-3 grid gap-2">
                  {[0, 1].map((idx) => {
                    const fl = fundoLayers[idx];
                    const label = idx === 0 ? "Fundo 1" : "Fundo 2";
                    if (!fl) {
                      return (
                        <div key={label} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                          <span className="text-sm font-semibold text-[var(--dim)] lg:text-base">{label} — vazio</span>
                          <button type="button" onClick={() => bgInput.current?.click()} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-bold lg:text-base">
                            Enviar {label.toLowerCase()}
                          </button>
                        </div>
                      );
                    }
                    return (
                      <div key={fl.id} className={`rounded-lg border px-3 py-2 ${selectedId === fl.id ? "border-fuchsia-400 bg-[var(--surface)]" : "border-[var(--border)] bg-[var(--surface)]"}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button type="button" onClick={() => setSelectedId(fl.id)} className="text-sm font-bold lg:text-base" aria-label={`Selecionar ${label}`}>
                            {label} {selectedId === fl.id ? "· selecionado" : ""}
                          </button>
                          <span className="text-xs text-[var(--dim)] lg:text-sm">{Math.round(fl.w * 100)}% · {Math.round(fl.x * 100)}%, {Math.round(fl.y * 100)}%</span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <button type="button" onClick={() => { setSelectedId(fl.id); centerLayer(fl.id, "meio"); }} className="rounded-md grad-bg px-2.5 py-1.5 text-xs font-bold text-white lg:text-sm">
                            Centralizar
                          </button>
                          <button type="button" onClick={() => { setSelectedId(fl.id); centerLayer(fl.id, "horizontal"); }} className="rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1.5 text-xs font-semibold lg:text-sm">
                            Centralizar ↔
                          </button>
                          <button type="button" onClick={() => { setSelectedId(fl.id); centerLayer(fl.id, "vertical"); }} className="rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1.5 text-xs font-semibold lg:text-sm">
                            Centralizar ↕
                          </button>
                          <button type="button" onClick={() => { setSelectedId(fl.id); centerLayer(fl.id, "preencher"); }} className="rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1.5 text-xs font-semibold lg:text-sm">
                            Preencher etiqueta
                          </button>
                          <button type="button" onClick={() => startReplace(fl.id)} className="rounded-md border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 py-1.5 text-xs font-semibold lg:text-sm">
                            Trocar imagem
                          </button>
                          <button type="button" onClick={() => removeLayer(fl.id)} className="rounded-md border border-rose-400/50 bg-[var(--surface-alt)] px-2.5 py-1.5 text-xs font-semibold text-rose-300 lg:text-sm">
                            Excluir
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (fundoLayers.length >= 2) { setUploadError("Você já tem 2 imagens de fundo. Exclua uma delas para usar o fundo de rosas."); return; }
                      addFundoLayer("asset:rosas");
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold lg:text-base"
                  >
                    Usar fundo de rosas como fundo posicionável
                  </button>
                  {fundoCount > 0 && <span className="self-center text-xs text-[var(--dim)] lg:text-sm">{fundoCount} de 2 fundos em uso · arraste o fundo na prévia para posicionar</span>}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={() => logoInput.current?.click()} className="grad-bg rounded-lg px-4 py-2 text-sm font-bold text-white lg:text-base">
                  Enviar minha logo
                </button>
                <button type="button" onClick={() => elemInput.current?.click()} className="rounded-lg border border-fuchsia-400/50 bg-[var(--surface-alt)] px-4 py-2 text-sm font-bold lg:text-base">
                  Enviar elemento ou ícone
                </button>
                <button type="button" onClick={addText} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-2 text-sm font-bold lg:text-base">
                  Adicionar texto
                </button>
              </div>
              <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
                Tudo do seu computador ou do celular: os fundos podem vir do seu kit digital, e a logo e os ícones do WhatsApp e do Instagram entram em PNG (com fundo transparente, se tiver). Depois é só arrastar, aumentar, diminuir, girar e centralizar onde você quiser.
              </p>
              {uploadMutation.isPending && <p className="mt-2 text-sm text-[var(--dim)] lg:text-base">Enviando imagem…</p>}
              {uploadError && <p className="mt-2 text-sm text-rose-300 lg:text-base">{uploadError}</p>}
              <input ref={logoInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="Enviar minha logo" onChange={onFile("logo")} />
              <input ref={elemInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="Enviar elemento ou ícone" onChange={onFile("elemento")} />
              <input ref={bgInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="Enviar imagem de fundo posicionável" onChange={onFile("fundo")} />
              <input ref={fontInput} type="file" accept=".ttf,.otf,.woff,.woff2" className="hidden" aria-label="Enviar fonte do computador" onChange={onFontFile} />
            </fieldset>

            {/* Camadas */}
            <fieldset className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <legend className="px-1 text-sm font-bold lg:text-base">Camadas</legend>
              {design.layers.length === 0 ? (
                <p className="text-sm text-[var(--dim)] lg:text-base">
                  Nenhum item ainda. Envie a sua logo, um elemento ou adicione um texto para começar.
                </p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {[...design.layers].reverse().map((l) => {
                    const fundoIdx = l.kind === "fundo" ? fundoLayers.findIndex((f) => f.id === l.id) : -1;
                    return (
                    <li key={l.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(l.id)}
                        aria-pressed={selectedId === l.id}
                        className={`w-full rounded-lg px-3 py-2 text-left text-sm font-semibold ${
                          selectedId === l.id ? "grad-bg text-white" : "bg-[var(--surface-alt)]"
                        }`}
                      >
                        {l.kind === "texto" ? `Texto: “${l.text || "…"}”` : l.kind === "fundo" ? `Imagem de fundo ${fundoIdx + 1}` : l.kind === "logo" ? "Logo" : l.blobKey ? "Elemento / ícone" : "Espaço de ícone (toque para enviar)"}
                      </button>
                    </li>
                    );
                  })}
                </ul>
              )}
            </fieldset>

            {/* Camada selecionada */}
            {selected && (
              <fieldset className="rounded-2xl border border-fuchsia-400/40 bg-[var(--surface)] p-4">
                <legend className="px-1 text-sm font-bold lg:text-base">
                  Editando: {selected.kind === "texto" ? "texto" : selected.kind === "logo" ? "logo" : selected.kind === "fundo" ? "imagem de fundo" : "elemento / ícone"}
                </legend>

                {selected.kind === "fundo" && (
                  <div className="mb-3 rounded-xl border border-fuchsia-400/30 bg-[var(--surface-alt)] p-3">
                    <p className="text-sm font-bold lg:text-base">Posição do fundo</p>
                    <p className="mt-1 text-xs text-[var(--dim)] lg:text-sm">Arraste o fundo direto na prévia ou use os botões para centralizar exatamente onde você quer. Você também pode aumentar, diminuir e girar aqui embaixo.</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" onClick={() => centerLayer(selected.id, "meio")} className="grad-bg rounded-lg px-3 py-2 text-sm font-bold text-white lg:text-base">Centralizar no meio</button>
                      <button type="button" onClick={() => centerLayer(selected.id, "horizontal")} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold lg:text-base">Centralizar ↔</button>
                      <button type="button" onClick={() => centerLayer(selected.id, "vertical")} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold lg:text-base">Centralizar ↕</button>
                      <button type="button" onClick={() => centerLayer(selected.id, "preencher")} className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold lg:text-base">Preencher a etiqueta</button>
                    </div>
                    <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">Posição atual: {Math.round(selected.x * 100)}% da esquerda · {Math.round(selected.y * 100)}% do topo</p>
                  </div>
                )}

                {selected.kind === "texto" && (
                  <div className="grid gap-3">
                    <div>
                      <label htmlFor="texto-camada" className="text-xs text-[var(--dim)] lg:text-sm">
                        Texto (nome da marca, telefone, @ do Instagram…)
                      </label>
                      <input
                        id="texto-camada"
                        type="text"
                        maxLength={200}
                        value={selected.text}
                        onChange={(e) => updateLayer(selected.id, { text: e.target.value })}
                        className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2"
                      />
                    </div>
                    <div>
                      <span className="text-xs text-[var(--dim)] lg:text-sm">Fonte</span>
                      <div className="mt-1 flex flex-wrap gap-2" role="group" aria-label="Escolher fonte">
                        {FONTS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => updateLayer(selected.id, { font: f.id, fontBlobKey: null, fontName: "" })}
                            aria-pressed={!selected.fontBlobKey && selected.font === f.id}
                            className={`rounded-lg px-3 py-2 text-base ${!selected.fontBlobKey && selected.font === f.id ? "grad-bg text-white" : "border border-[var(--border)] bg-[var(--surface-alt)]"}`}
                            style={{ fontFamily: f.family }}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                      <div className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]/60 p-3">
                        <p className="text-sm font-bold lg:text-base">Sua fonte, do seu computador</p>
                        <p className="mt-1 text-xs text-[var(--dim)] lg:text-sm">
                          Envie o arquivo da fonte que você já tem costume de usar (TTF, OTF, WOFF ou WOFF2) e ela entra neste texto na hora. Ela fica salva: nas próximas etiquetas é só escolher o nome dela aqui, sem enviar de novo.
                        </p>
                        {myFonts.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Suas fontes enviadas">
                            {myFonts.map((f) => (
                              <button
                                key={f.key}
                                type="button"
                                onClick={async () => {
                                  await ensureCustomFont(f.key);
                                  updateLayer(selected.id, { fontBlobKey: f.key, fontName: f.name });
                                }}
                                aria-pressed={selected.fontBlobKey === f.key}
                                className={`rounded-lg px-3 py-2 text-base ${selected.fontBlobKey === f.key ? "grad-bg text-white" : "border border-[var(--border)] bg-[var(--surface)]"}`}
                                style={{ fontFamily: `'${customFontFamily(f.key)}', sans-serif` }}
                              >
                                {f.name}
                              </button>
                            ))}
                          </div>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startFontUpload(selected.id)}
                            disabled={fontMutation.isPending}
                            className="grad-bg rounded-lg px-3 py-2 text-sm font-bold text-white disabled:opacity-60 lg:text-base"
                          >
                            {fontMutation.isPending ? "Enviando fonte…" : "Enviar fonte do computador"}
                          </button>
                          {selected.fontBlobKey && (
                            <>
                              <span className="text-xs font-semibold text-emerald-300 lg:text-sm">Usando: {selected.fontName || "sua fonte"}</span>
                              <button
                                type="button"
                                onClick={() => updateLayer(selected.id, { fontBlobKey: null, fontName: "" })}
                                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm font-semibold lg:text-base"
                              >
                                Voltar às fontes do app
                              </button>
                            </>
                          )}
                        </div>
                        {fontError && <p className="mt-2 text-sm text-rose-300 lg:text-base">{fontError}</p>}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs text-[var(--dim)] lg:text-sm">Cor do texto:</span>
                      {TEXT_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={`Texto ${c}`}
                          onClick={() => updateLayer(selected.id, { color: c })}
                          className={`h-8 w-8 rounded-full border-2 ${selected.color === c ? "border-fuchsia-400" : "border-white/20"}`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                      <input
                        type="color"
                        aria-label="Escolher outra cor do texto"
                        value={selected.color}
                        onChange={(e) => updateLayer(selected.id, { color: e.target.value })}
                        className="h-8 w-11 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface-alt)]"
                      />
                      <button
                        type="button"
                        onClick={() => updateLayer(selected.id, { bold: !selected.bold })}
                        aria-pressed={selected.bold}
                        className={`rounded-lg px-3 py-1.5 text-sm font-bold lg:text-base ${selected.bold ? "grad-bg text-white" : "border border-[var(--border)] bg-[var(--surface-alt)]"}`}
                      >
                        Negrito
                      </button>
                    </div>
                    <div>
                      <label htmlFor="tam-texto" className="text-xs text-[var(--dim)] lg:text-sm">
                        Tamanho do texto: {selected.fontSizeCm.toFixed(2)} cm
                      </label>
                      <input
                        id="tam-texto"
                        type="range"
                        min={0.2}
                        max={3}
                        step={0.02}
                        value={selected.fontSizeCm}
                        onChange={(e) => updateLayer(selected.id, { fontSizeCm: Number(e.target.value) })}
                        className="w-full accent-fuchsia-500"
                      />
                    </div>
                  </div>
                )}

                {selected.kind !== "texto" && (
                  <div className="grid gap-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => startReplace(selected.id)}
                        className="grad-bg rounded-lg px-3 py-2 text-sm font-bold text-white lg:text-base"
                      >
                        {selected.blobKey ? "Trocar esta imagem" : "Enviar imagem aqui"}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateLayer(selected.id, { blend: selected.blend === "multiply" ? "normal" : "multiply" })}
                        aria-pressed={selected.blend === "multiply"}
                        className={`rounded-lg px-3 py-2 text-sm font-semibold lg:text-base ${selected.blend === "multiply" ? "grad-bg text-white" : "border border-[var(--border)] bg-[var(--surface-alt)]"}`}
                      >
                        Fundo branco some (mesclar)
                      </button>
                    </div>
                    <p className="text-xs text-[var(--dim)] lg:text-sm">
                      “Fundo branco some” faz a arte de fundo branco (como a maquininha de costura) se misturar com o fundo da etiqueta, sem o quadrado branco.
                    </p>
                  </div>
                )}

                <div className="mt-3 grid gap-3">
                  <div>
                    <label htmlFor="tam-camada" className="text-xs text-[var(--dim)] lg:text-sm">
                      Tamanho do desenho: {(selected.w * design.widthCm).toFixed(1).replace(".", ",")} cm de largura ({Math.round(selected.w * 100)}% da etiqueta) — arraste os quadradinhos dos cantos ou ajuste aqui
                    </label>
                    <div className="flex items-center gap-2">
                      <button type="button" aria-label="Diminuir" onClick={() => updateLayer(selected.id, { w: Math.max(0.03, +(selected.w - 0.03).toFixed(3)) })} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1 text-lg font-bold">
                        −
                      </button>
                      <input
                        id="tam-camada"
                        type="range"
                        min={0.03}
                        max={selected.kind === "fundo" ? 2 : 1.6}
                        step={0.01}
                        value={selected.w}
                        onChange={(e) => updateLayer(selected.id, { w: Number(e.target.value) })}
                        className="w-full accent-fuchsia-500"
                      />
                      <button type="button" aria-label="Aumentar" onClick={() => updateLayer(selected.id, { w: Math.min(selected.kind === "fundo" ? 2 : 1.6, +(selected.w + 0.03).toFixed(3)) })} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1 text-lg font-bold">
                        +
                      </button>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <label htmlFor="tam-camada-cm" className="text-xs text-[var(--dim)] lg:text-sm">
                        Largura do desenho (cm)
                      </label>
                      <input
                        id="tam-camada-cm"
                        type="number"
                        min={0.1}
                        max={+((selected.kind === "fundo" ? 2 : 1.6) * design.widthCm).toFixed(1)}
                        step={0.1}
                        value={+(selected.w * design.widthCm).toFixed(2)}
                        onChange={(e) => {
                          const cm = Number(e.target.value);
                          if (cm > 0 && design.widthCm > 0) {
                            updateLayer(selected.id, {
                              w: Math.min(selected.kind === "fundo" ? 2 : 1.6, Math.max(0.03, +(cm / design.widthCm).toFixed(3))),
                            });
                          }
                        }}
                        className="w-24 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="rot-camada" className="text-xs text-[var(--dim)] lg:text-sm">
                      Rotação: {Math.round(selected.rotation)}°
                    </label>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => updateLayer(selected.id, { rotation: selected.rotation - 15 })} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold lg:text-base">
                        ↺ 15°
                      </button>
                      <input
                        id="rot-camada"
                        type="range"
                        min={-180}
                        max={180}
                        step={1}
                        value={selected.rotation}
                        onChange={(e) => updateLayer(selected.id, { rotation: Number(e.target.value) })}
                        className="w-full accent-fuchsia-500"
                      />
                      <button type="button" onClick={() => updateLayer(selected.id, { rotation: selected.rotation + 15 })} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold lg:text-base">
                        15° ↻
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="contorno-camada" className="text-xs text-[var(--dim)] lg:text-sm">
                      Contorno: {selected.outlineWidthCm === 0 ? "sem contorno" : `${selected.outlineWidthCm.toFixed(2)} cm`}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        id="contorno-camada"
                        type="range"
                        min={0}
                        max={0.3}
                        step={0.01}
                        value={selected.outlineWidthCm}
                        onChange={(e) => updateLayer(selected.id, { outlineWidthCm: Number(e.target.value) })}
                        className="w-full accent-fuchsia-500"
                      />
                      <input
                        type="color"
                        aria-label="Cor do contorno"
                        value={selected.outlineColor}
                        onChange={(e) => updateLayer(selected.id, { outlineColor: e.target.value })}
                        className="h-8 w-11 shrink-0 cursor-pointer rounded-lg border border-[var(--border)] bg-[var(--surface-alt)]"
                      />
                    </div>
                  </div>
                  <div>
                    <span className="text-xs text-[var(--dim)] lg:text-sm">Posição — arraste na prévia ou centralize:</span>
                    <div className="mt-1 flex flex-wrap gap-2">
                      <button type="button" onClick={() => centerLayer(selected.id, "meio")} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold lg:text-base">Centralizar</button>
                      <button type="button" onClick={() => centerLayer(selected.id, "horizontal")} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold lg:text-base">Centralizar ↔</button>
                      <button type="button" onClick={() => centerLayer(selected.id, "vertical")} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold lg:text-base">Centralizar ↕</button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => moveLayer(selected.id, 1)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold lg:text-base">
                      Trazer para frente
                    </button>
                    <button type="button" onClick={() => moveLayer(selected.id, -1)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold lg:text-base">
                      Mandar para trás
                    </button>
                    <button type="button" onClick={() => duplicateLayer(selected.id)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold lg:text-base">
                      Duplicar
                    </button>
                    <button type="button" onClick={() => removeLayer(selected.id)} className="rounded-lg border border-rose-400/50 bg-[var(--surface-alt)] px-3 py-1.5 text-sm font-semibold text-rose-300 lg:text-base">
                      Excluir item
                    </button>
                  </div>
                </div>
                <input ref={replaceInput} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="Trocar imagem da camada" onChange={onReplaceFile} />
              </fieldset>
            )}

            {/* Salvar */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                className="grad-bg rounded-xl px-5 py-2.5 text-base font-bold text-white disabled:opacity-60"
              >
                {saveMutation.isPending ? "Salvando…" : projectId ? "Salvar alterações" : "Salvar etiqueta"}
              </button>
              <button type="button" onClick={newBlank} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm font-semibold lg:text-base">
                Nova etiqueta em branco
              </button>
              {!dirty && projectId && <span className="text-sm text-emerald-300 lg:text-base">Salvo ✓</span>}
              {dirty && <span className="text-sm text-[var(--dim)] lg:text-base">Alterações não salvas</span>}
            </div>
            {saveError && <p className="text-sm text-rose-300 lg:text-base">{saveError}</p>}
          </div>
        </section>

        {/* ---------------- Folha de impressão ---------------- */}
        <section aria-label="Folha de impressão" className="mt-10">
          <h2 className="font-display text-xl font-bold">
            Folha de <span className="grad-text">impressão</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
            A folha vai na horizontal: uma etiqueta do ladinho da outra, com espaçamento, e o app copia as fileiras para baixo até preencher a folha toda.
          </p>

          <div className="mt-3 grid gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label htmlFor="papel" className="text-xs text-[var(--dim)] lg:text-sm">
                  Papel
                </label>
                <select
                  id="papel"
                  value={sheet.paperId}
                  onChange={(e) => setSheet({ ...sheet, paperId: e.target.value })}
                  className="mt-1 block rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-2"
                >
                  {PAPERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div role="group" aria-label="Orientação da folha" className="flex overflow-hidden rounded-lg border border-[var(--border)]">
                <button
                  type="button"
                  aria-pressed={sheet.landscape}
                  onClick={() => setSheet({ ...sheet, landscape: true })}
                  className={`px-3 py-2 text-sm font-semibold lg:text-base ${sheet.landscape ? "grad-bg text-white" : "bg-[var(--surface-alt)]"}`}
                >
                  Horizontal
                </button>
                <button
                  type="button"
                  aria-pressed={!sheet.landscape}
                  onClick={() => setSheet({ ...sheet, landscape: false })}
                  className={`px-3 py-2 text-sm font-semibold lg:text-base ${!sheet.landscape ? "grad-bg text-white" : "bg-[var(--surface-alt)]"}`}
                >
                  Vertical
                </button>
              </div>
              <div>
                <label htmlFor="margem" className="text-xs text-[var(--dim)] lg:text-sm">
                  Margem (mm)
                </label>
                <input
                  id="margem"
                  type="number"
                  min={0}
                  max={20}
                  value={sheet.marginMm}
                  onChange={(e) => setSheet({ ...sheet, marginMm: Math.min(20, Math.max(0, Number(e.target.value) || 0)) })}
                  className="mt-1 w-20 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5"
                />
              </div>
              <div>
                <label htmlFor="espacamento" className="text-xs text-[var(--dim)] lg:text-sm">
                  Espaçamento entre etiquetas (mm)
                </label>
                <input
                  id="espacamento"
                  type="number"
                  min={0}
                  max={15}
                  value={sheet.gapMm}
                  onChange={(e) => setSheet({ ...sheet, gapMm: Math.min(15, Math.max(0, Number(e.target.value) || 0)) })}
                  className="mt-1 w-20 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5"
                />
              </div>
              <div>
                <label htmlFor="folhas" className="text-xs text-[var(--dim)] lg:text-sm">
                  Número de folhas
                </label>
                <input
                  id="folhas"
                  type="number"
                  min={1}
                  max={50}
                  value={sheet.sheets}
                  onChange={(e) => setSheet({ ...sheet, sheets: Math.min(50, Math.max(1, Number(e.target.value) || 1)) })}
                  className="mt-1 w-20 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-2 py-1.5"
                />
              </div>
            </div>

            <p className="text-sm lg:text-base">
              {layout.perSheet > 0 ? (
                <>
                  Cabem <strong>{layout.perSheet} etiquetas por folha</strong> ({layout.cols} colunas × {layout.rows} fileiras) ·{" "}
                  {sheet.sheets} {sheet.sheets === 1 ? "folha" : "folhas"} = <strong>{totalLabels} etiquetas</strong> no total.
                </>
              ) : (
                <span className="text-rose-300">A etiqueta não cabe neste papel com essa margem. Diminua a margem ou escolha um papel maior.</span>
              )}
            </p>

            {/* Prévia da folha */}
            <div className="label-checker overflow-hidden rounded-xl p-3 sm:p-5">
              <div
                className="relative mx-auto w-full bg-white shadow-2xl"
                style={{ aspectRatio: `${layout.paper.w} / ${layout.paper.h}`, maxWidth: sheet.landscape ? 1100 : 760 }}
                role="img"
                aria-label={`Prévia da folha com ${layout.perSheet} etiquetas`}
              >
                {Array.from({ length: previewCells }).map((_, i) => {
                  const c = i % Math.max(1, layout.cols);
                  const r = Math.floor(i / Math.max(1, layout.cols));
                  const margin = sheet.marginMm / 10;
                  const gap = sheet.gapMm / 10;
                  const left = ((margin + c * (design.widthCm + gap)) / layout.paper.w) * 100;
                  const top = ((margin + r * (design.heightCm + gap)) / layout.paper.h) * 100;
                  const w = (design.widthCm / layout.paper.w) * 100;
                  return (
                    <div key={i} className="absolute overflow-hidden" style={{ left: `${left}%`, top: `${top}%`, width: `${w}%` }}>
                      <LabelView design={design} resolveSrc={resolveSrc} mini showSeam={false} />
                    </div>
                  );
                })}
              </div>
              {layout.perSheet > previewCells && (
                <p className="mt-2 text-center text-xs text-[var(--dim)] lg:text-sm">
                  Prévia com as primeiras {previewCells} etiquetas — a folha baixada vem completa, com {layout.perSheet}.
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm font-bold lg:text-base">Baixar no tamanho:</span>
              <div role="group" aria-label="Tamanho da folha para baixar" className="flex overflow-hidden rounded-lg border border-[var(--border)]">
                {PAPERS.slice(0, 2).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={sheet.paperId === p.id}
                    onClick={() => setSheet({ ...sheet, paperId: p.id })}
                    className={`px-4 py-2 text-sm font-bold lg:text-base ${sheet.paperId === p.id ? "grad-bg text-white" : "bg-[var(--surface-alt)]"}`}
                  >
                    {p.id === "a4" ? "A4" : "A3"} ({p.w} × {p.h} cm)
                  </button>
                ))}
              </div>
              <span className="text-xs text-[var(--dim)] lg:text-sm">
                A prévia acima já mostra a folha cheia nesse tamanho: {layout.perSheet} etiquetas por folha {sheet.landscape ? "na horizontal" : "na vertical"}. Quem trabalha com sublimação em A3 é só escolher A3 aqui e baixar.
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportSheetPng}
                disabled={exporting || layout.perSheet === 0}
                className="grad-bg rounded-xl px-5 py-2.5 text-base font-bold text-white disabled:opacity-60"
              >
                {exporting ? "Gerando…" : `Baixar a folha ${sheet.paperId.toUpperCase()} em PNG (300 DPI)`}
              </button>
              <button
                type="button"
                onClick={exportSheetPdf}
                disabled={exporting || layout.perSheet === 0}
                className="grad-bg rounded-xl px-5 py-2.5 text-base font-bold text-white disabled:opacity-60"
              >
                {exporting ? "Gerando…" : `Baixar a folha ${sheet.paperId.toUpperCase()} em PDF`}
              </button>
              <button
                type="button"
                onClick={exportLabelPng}
                disabled={exporting}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-2.5 text-sm font-semibold disabled:opacity-60 lg:text-base"
              >
                Baixar só a etiqueta em PNG
              </button>
              <button
                type="button"
                onClick={exportLabelPdf}
                disabled={exporting}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-2.5 text-sm font-semibold disabled:opacity-60 lg:text-base"
              >
                Baixar só a etiqueta em PDF
              </button>
            </div>
            <p className="text-xs text-[var(--dim)] lg:text-sm">
              PNG e PDF saem em alta qualidade, prontos para imprimir: o PDF já vai com a página no tamanho real da folha ({layout.paper.w} × {layout.paper.h} cm) e o da etiqueta no tamanho dela ({design.widthCm} × {design.heightCm} cm) — é só imprimir em 100%, sem ajustar a escala. Para mais folhas, imprima a mesma folha {sheet.sheets > 1 ? `${sheet.sheets} vezes` : "quantas vezes precisar"}.
            </p>
            {exportError && <p className="text-sm text-rose-300 lg:text-base">{exportError}</p>}
          </div>
        </section>

        {/* ---------------- Modelos prontos ---------------- */}
        <section aria-label="Modelos prontos" className="mt-10">
          <h2 className="font-display text-xl font-bold">
            Modelos <span className="grad-text">prontos</span>
          </h2>
          <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
            Estilo convite, para clicar, escolher e editar: florzinha no canto, flores em aquarela, moldura floral, crochê com novelos de lã, linhas e botões de artesanato, as máquinas de costura coloridas — rosa, lilás floral, turquesa retrô, vermelha vintage e amarela — e os fundos prontos bem suaves: floralzinho, listradinho, poá e tecidinhos um em cima do outro. Todos já no tamanho certo e todos editáveis — troque a logo, o nome, o telefone, os ícones, a fonte (inclusive uma fonte sua, enviada do computador), a cor, o tamanho, a rotação e o contorno.
          </p>
          <button
            type="button"
            onClick={() => setModelsOpen(true)}
            className="grad-bg mt-3 rounded-xl px-5 py-2.5 text-base font-bold text-white"
          >
            Mais modelos
          </button>
          <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {TEMPLATES.map((t) => (
              <article key={t.name} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                <div className="label-checker p-3">
                  <div className="mx-auto w-full max-w-64 shadow-lg">
                    <LabelView design={t.design} resolveSrc={resolveSrc} mini />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 p-3">
                  <div>
                    <h3 className="text-sm font-bold lg:text-base">{t.name}</h3>
                    <p className="text-xs text-[var(--dim)] lg:text-sm">{t.detail}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => useTemplate(t)}
                    className="grad-bg shrink-0 rounded-lg px-3 py-2 text-sm font-bold text-white lg:text-base"
                  >
                    Usar este modelo
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* ---------------- Minhas etiquetas ---------------- */}
        <section aria-label="Minhas etiquetas salvas" className="mt-10">
          <h2 className="font-display text-xl font-bold">
            Minhas <span className="grad-text">etiquetas</span>
          </h2>
          {projectsQuery.isPending ? (
            <p className="mt-3 text-sm text-[var(--dim)] lg:text-base">Carregando…</p>
          ) : projectsQuery.error ? (
            <p className="mt-3 text-sm text-rose-300 lg:text-base">Não foi possível carregar as etiquetas salvas.</p>
          ) : !projectsQuery.data || projectsQuery.data.projects.length === 0 ? (
            <p className="mt-3 text-sm text-[var(--dim)] lg:text-base">
              Nenhuma etiqueta salva ainda. Monte a sua no editor acima ou comece de um modelo pronto e toque em “Salvar etiqueta”.
            </p>
          ) : (
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {projectsQuery.data.projects.map((p) => (
                <li key={p.id} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                  <div className="label-checker p-3">
                    <div className="mx-auto w-full max-w-56 shadow-lg">
                      <LabelView design={p.design} resolveSrc={resolveSrc} mini />
                    </div>
                  </div>
                  <div className="p-3">
                    <h3 className="truncate text-sm font-bold lg:text-base">{p.name}</h3>
                    <p className="text-xs text-[var(--dim)] lg:text-sm">
                      {p.design.widthCm} × {p.design.heightCm} cm · salva em{" "}
                      {new Date(p.updatedAt).toLocaleDateString("pt-BR")}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button type="button" onClick={() => openProject(p)} className="grad-bg rounded-lg px-3 py-1.5 text-sm font-bold text-white lg:text-base">
                        Abrir e editar
                      </button>
                      {confirmDeleteId === p.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(p.id)}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-sm font-bold text-white lg:text-base"
                          >
                            Confirmar exclusão
                          </button>
                          <button type="button" onClick={() => setConfirmDeleteId(null)} className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-sm font-semibold lg:text-base">
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <button type="button" onClick={() => setConfirmDeleteId(p.id)} className="rounded-lg border border-rose-400/50 px-3 py-1.5 text-sm font-semibold text-rose-300 lg:text-base">
                          Excluir
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ---------------- Todos os modelos (Mais modelos) ---------------- */}
        {modelsOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Todos os modelos prontos">
            <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl sm:rounded-3xl sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    Todos os <span className="grad-text">modelos prontos</span>
                  </h2>
                  <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
                    São {TEMPLATES.length} modelos, todos já no tamanho certo e todos editáveis. Toque em “Usar este modelo” e ele abre no editor para você trocar o nome, a logo, a fonte, a cor e o que mais quiser.
                  </p>
                </div>
                <button type="button" onClick={() => setModelsOpen(false)} aria-label="Fechar a lista de modelos" className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold lg:text-base">
                  Fechar
                </button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {TEMPLATES.map((t) => (
                  <article key={t.name} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-alt)]">
                    <div className="label-checker p-3">
                      <div className="mx-auto w-full max-w-64 shadow-lg">
                        <LabelView design={t.design} resolveSrc={resolveSrc} mini />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 p-3">
                      <div>
                        <h3 className="text-sm font-bold lg:text-base">{t.name}</h3>
                        <p className="text-xs text-[var(--dim)] lg:text-sm">{t.detail}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => useTemplate(t)}
                        className="grad-bg shrink-0 rounded-lg px-3 py-2 text-sm font-bold text-white lg:text-base"
                      >
                        Usar este modelo
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ---------------- Pegar do Drive ---------------- */}
        {driveOpen && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Pegar do Drive">
            <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-2xl sm:rounded-3xl sm:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    Pegar do <span className="grad-text">Drive</span>
                  </h2>
                  <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
                    Escolha um fundo digital ou um elemento e ele entra direto na sua etiqueta, já num tamanho bacana (sem ficar grandão) e selecionado para você posicionar, centralizar, aumentar, diminuir e girar.
                  </p>
                </div>
                <button type="button" onClick={() => setDriveOpen(false)} aria-label="Fechar o painel Pegar do Drive" className="shrink-0 rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-sm font-bold lg:text-base">
                  Fechar
                </button>
              </div>

              <h3 className="mt-5 text-sm font-bold lg:text-base">Fundos digitais</h3>
              <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {DRIVE_FUNDOS.map((item) => (
                  <li key={`f-${item.key}`} className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]">
                    <img src={ASSETS[item.key.slice(6)]} alt="" className="h-24 w-full object-cover" />
                    <div className="p-2">
                      <p className="truncate text-xs font-bold lg:text-sm">{item.name}</p>
                      <button
                        type="button"
                        onClick={() => {
                          addFundoLayer(item.key, item.blend);
                          if (fundoLayers.length < 2) setDriveOpen(false);
                        }}
                        className="grad-bg mt-2 w-full rounded-lg px-2 py-1.5 text-xs font-bold text-white lg:text-sm"
                      >
                        Usar como fundo
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <h3 className="mt-5 text-sm font-bold lg:text-base">Elementos</h3>
              <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {DRIVE_ELEMENTOS.map((item) => (
                  <li key={`e-${item.key}`} className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]">
                    <div className="flex h-24 items-center justify-center bg-white">
                      <img src={ASSETS[item.key.slice(6)]} alt="" className="max-h-24 w-full object-contain" />
                    </div>
                    <div className="p-2">
                      <p className="truncate text-xs font-bold lg:text-sm">{item.name}</p>
                      <button
                        type="button"
                        onClick={() => addElementFromDrive(item.key, item.blend)}
                        className="grad-bg mt-2 w-full rounded-lg px-2 py-1.5 text-xs font-bold text-white lg:text-sm"
                      >
                        Adicionar elemento
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              <h3 className="mt-5 text-sm font-bold lg:text-base">Suas imagens já enviadas neste app</h3>
              {driveQuery.isPending ? (
                <p className="mt-2 text-sm text-[var(--dim)] lg:text-base">Carregando suas imagens…</p>
              ) : driveQuery.error ? (
                <p className="mt-2 text-sm text-rose-300 lg:text-base">Não foi possível carregar suas imagens agora.</p>
              ) : !driveQuery.data || driveQuery.data.keys.length === 0 ? (
                <p className="mt-2 text-sm text-[var(--dim)] lg:text-base">
                  Nenhuma imagem enviada ainda. Quando você enviar uma logo, um elemento ou um fundo e salvar a etiqueta, ele aparece aqui para reaproveitar.
                </p>
              ) : (
                <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {driveQuery.data.keys.map((key, i) => (
                    <li key={key} className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]">
                      <div className="flex h-24 items-center justify-center bg-white">
                        {urls[key] ? (
                          <img src={urls[key]} alt="" className="max-h-24 w-full object-contain" />
                        ) : (
                          <span className="text-xs text-neutral-500 lg:text-sm">Carregando…</span>
                        )}
                      </div>
                      <div className="p-2">
                        <p className="truncate text-xs font-bold lg:text-sm">Sua imagem {i + 1}</p>
                        <div className="mt-2 grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              addFundoLayer(key);
                              if (fundoLayers.length < 2) setDriveOpen(false);
                            }}
                            className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs font-bold lg:text-sm"
                          >
                            Como fundo
                          </button>
                          <button type="button" onClick={() => addElementFromDrive(key)} className="grad-bg rounded-lg px-2 py-1.5 text-xs font-bold text-white lg:text-sm">
                            Elemento
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {uploadError && <p className="mt-3 text-sm text-rose-300 lg:text-base">{uploadError}</p>}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}


export function App({ onClose }: { onClose?: () => void }) {
  // Quando o aplicativo abre a partir de um botão da WiseMagic, o App passa
  // onClose e esta barra aparece no topo para voltar à plataforma. No uso
  // isolado (sem onClose) o aplicativo abre exatamente como no espaço.
  return (
    <QueryClientProvider client={queryClient}>
      {onClose ? (
        <div className="sticky top-0 z-50 flex items-center gap-3 border-b border-white/10 bg-black/95 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white hover:bg-white/10 lg:text-base"
          >
            ← Voltar
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-white/60 lg:text-sm">
            WiseMagic
          </span>
        </div>
      ) : null}
      <AppInner />
    </QueryClientProvider>
  );
}
