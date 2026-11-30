import floralRosa from "@/assets/kit/floral-rosa.jpg";
import poaLilas from "@/assets/kit/poa-lilas.jpg";
import xadrezRosa from "@/assets/kit/xadrez-rosa.jpg";
import margaridas from "@/assets/kit/margaridas.jpg";
import estrelasMagenta from "@/assets/kit/estrelas-magenta.jpg";
import bonequinha from "@/assets/elements/bonequinha.png";
import ursinho from "@/assets/elements/ursinho.png";
import type { Kit } from "./types";

const svg = (body: string, vb = "0 0 200 200", pixels = 800) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${pixels}" height="${pixels}">${body}</svg>`,
  )}`;

const grad = (id: string, a: string, b: string) =>
  `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>`;

/** Floral rosinha do exemplo da caixa porta-canetas. Padrão vetorial, 2400 px,
 * com flores suaves repetidas sobre o branco para aplicação e sublimação. */
const PORTA_CANETAS_FLORAL = svg(
  `<defs><pattern id="porta-canetas-rosa" width="48" height="48" patternUnits="userSpaceOnUse">
    <g transform="translate(24 24)" fill="#f8cbd1" opacity=".84">${Array.from({ length: 8 }, (_, i) =>
      `<ellipse cx="0" cy="-12" rx="7" ry="13" transform="rotate(${i * 45})"/>`).join("")}</g>
    <circle cx="24" cy="24" r="2.3" fill="#fff3f5" />
    <circle cx="0" cy="0" r="2" fill="#fae3e6" />
  </pattern></defs>
  <rect width="240" height="240" fill="#fffdfb"/>
  <rect width="240" height="240" fill="url(#porta-canetas-rosa)"/>`,
  "0 0 240 240",
  2400,
);

const SVG_ELEMENTS: Record<string, { name: string; url: string }> = {
  "builtin:el-borboleta": {
    name: "Borboleta rosé",
    url: svg(
      `${grad("g", "#f472b6", "#a855f7")}<g fill="url(#g)"><path d="M100 100 C70 30 10 30 25 85 C35 120 80 110 100 100Z"/><path d="M100 100 C130 30 190 30 175 85 C165 120 120 110 100 100Z"/><path d="M100 104 C75 120 40 150 60 172 C80 190 98 140 100 104Z" opacity=".85"/><path d="M100 104 C125 120 160 150 140 172 C120 190 102 140 100 104Z" opacity=".85"/></g><rect x="96" y="70" width="8" height="80" rx="4" fill="#4a1d3f"/>`,
    ),
  },
  "builtin:el-coracao": {
    name: "Coração",
    url: svg(
      `${grad("h", "#fb7185", "#db2777")}<path fill="url(#h)" d="M100 175 C40 130 10 100 20 62 C30 25 80 20 100 58 C120 20 170 25 180 62 C190 100 160 130 100 175Z"/><path fill="#fff" opacity=".45" d="M50 60 C55 45 70 40 80 45 C68 50 60 60 58 72Z"/>`,
    ),
  },
  "builtin:el-estrela": {
    name: "Estrela dourada",
    url: svg(
      `${grad("s", "#fde68a", "#f59e0b")}<path fill="url(#s)" d="M100 15 L124 75 L188 78 L138 118 L156 182 L100 146 L44 182 L62 118 L12 78 L76 75Z"/>`,
    ),
  },
  "builtin:el-coroa": {
    name: "Coroa de princesa",
    url: svg(
      `${grad("c", "#fde68a", "#eab308")}<path fill="url(#c)" d="M25 150 L15 60 L60 100 L100 35 L140 100 L185 60 L175 150Z"/><rect x="25" y="150" width="150" height="22" rx="6" fill="#ca8a04"/><circle cx="100" cy="32" r="10" fill="#f472b6"/><circle cx="15" cy="58" r="8" fill="#a855f7"/><circle cx="185" cy="58" r="8" fill="#a855f7"/>`,
    ),
  },
  "builtin:el-laco": {
    name: "Laço",
    url: svg(
      `${grad("l", "#f9a8d4", "#ec4899")}<g fill="url(#l)"><path d="M100 100 C60 50 15 55 20 100 C25 145 60 150 100 100Z"/><path d="M100 100 C140 50 185 55 180 100 C175 145 140 150 100 100Z"/><path d="M92 108 L60 180 L80 172 L92 190Z"/><path d="M108 108 L140 180 L120 172 L108 190Z"/></g><circle cx="100" cy="100" r="16" fill="#be185d"/>`,
    ),
  },
  "builtin:el-flor": {
    name: "Florzinha",
    url: svg(
      `<g fill="#f9a8d4">${[0, 72, 144, 216, 288]
        .map((a) => `<ellipse cx="100" cy="55" rx="30" ry="45" transform="rotate(${a} 100 100)"/>`)
        .join("")}</g><circle cx="100" cy="100" r="24" fill="#fbbf24"/>`,
    ),
  },
  "builtin:el-nuvem": {
    name: "Nuvem",
    url: svg(
      `<path fill="#e0e7ff" stroke="#a5b4fc" stroke-width="5" d="M50 150 C20 150 15 110 45 105 C40 70 85 60 98 85 C110 50 165 60 160 100 C190 100 190 150 160 150Z"/>`,
    ),
  },
  "builtin:el-arcoiris": {
    name: "Arco-íris",
    url: svg(
      `<g fill="none" stroke-width="16" stroke-linecap="round"><path d="M25 160 A75 75 0 0 1 175 160" stroke="#f472b6"/><path d="M45 160 A55 55 0 0 1 155 160" stroke="#c084fc"/><path d="M65 160 A35 35 0 0 1 135 160" stroke="#93c5fd"/></g>`,
    ),
  },
};

export const BUILTIN_ASSETS: Record<string, { name: string; url: string }> = {
  "builtin:porta-canetas-rosa-lisa": {
    name: "Porta-Canetas · Tampa rosa lisa",
    url: svg('<rect width="200" height="200" fill="#f7cbd1"/>', "0 0 200 200", 2400),
  },
  "builtin:porta-canetas-floral": { name: "Porta-Canetas · Floral rosa delicado", url: PORTA_CANETAS_FLORAL },
  "builtin:floral-rosa": { name: "Floral rosa", url: floralRosa },
  "builtin:poa-lilas": { name: "Poá lilás", url: poaLilas },
  "builtin:xadrez-rosa": { name: "Xadrez rosa", url: xadrezRosa },
  "builtin:margaridas": { name: "Margaridas", url: margaridas },
  "builtin:estrelas-magenta": { name: "Estrelas magenta", url: estrelasMagenta },
  "builtin:el-bonequinha": { name: "Bonequinha", url: bonequinha },
  "builtin:el-ursinho": { name: "Ursinho com coração", url: ursinho },
  ...SVG_ELEMENTS,
};

export const BUILTIN_KIT: Kit = {
  id: "builtin:kit-delicado",
  name: "Kit exemplo · Delicado",
  favorite: false,
  builtin: true,
  createdAt: 0,
  assetIds: [
    "builtin:floral-rosa",
    "builtin:poa-lilas",
    "builtin:xadrez-rosa",
    "builtin:margaridas",
    "builtin:estrelas-magenta",
  ],
};

export const BUILTIN_ELEMENTS = [
  "builtin:el-bonequinha",
  "builtin:el-ursinho",
  ...Object.keys(SVG_ELEMENTS),
];

export interface Phrase {
  text: string;
  font: string;
}

export const PHRASES: Record<string, Phrase[]> = {
  Infantil: [
    { text: "Princesa da Mamãe", font: "Great Vibes" },
    { text: "Pequeno Príncipe", font: "Cinzel" },
    { text: "Meu Primeiro Aninho", font: "Fredoka" },
    { text: "Kit Maternidade", font: "Dancing Script" },
    { text: "Hora do Lanche", font: "Chewy" },
  ],
  Escolar: [
    { text: "Material Escolar", font: "Baloo 2" },
    { text: "Volta às Aulas", font: "Pacifico" },
    { text: "Minha Formatura", font: "Playfair Display" },
  ],
  Profissões: [
    { text: "Professora com Carinho", font: "Montserrat" },
    { text: "Enfermagem com Amor", font: "Dancing Script" },
    { text: "Dentista", font: "Cinzel" },
    { text: "Manicure", font: "Great Vibes" },
    { text: "Psicologia", font: "Playfair Display" },
  ],
  Fé: [
    { text: "Gratidão a Deus", font: "Great Vibes" },
    { text: "Fé, Esperança e Amor", font: "Cormorant Garamond" },
    { text: "Deus é Fiel", font: "Alex Brush" },
    { text: "Minha Primeira Eucaristia", font: "Cinzel" },
    { text: "Lembrança do meu Batizado", font: "Parisienne" },
  ],
  "Datas comemorativas": [
    { text: "Feliz Aniversário!", font: "Pacifico" },
    { text: "Feliz Dia das Mães", font: "Great Vibes" },
    { text: "Feliz Natal", font: "Pinyon Script" },
    { text: "Feliz Páscoa", font: "Fredoka" },
    { text: "Dia dos Professores", font: "Baloo 2" },
  ],
  "Mensagens especiais": [
    { text: "Feito com Amor especialmente para você", font: "Sacramento" },
    { text: "Com Amor & Carinho", font: "Satisfy" },
    { text: "Mãe, amor que não se mede", font: "Parisienne" },
    { text: "Gratidão", font: "Alex Brush" },
    { text: "Seja Luz", font: "Lobster" },
  ],
};

export const BEGINNER_TIPS = {
  papers:
    "Envie até 3 estampas. A 1ª é a base; a 2ª e a 3ª ficam por cima. Toque na estampa dentro do molde para arrastar, use os cantos para aumentar ou diminuir e a bolinha ↻ para girar. O molde nunca muda de tamanho.",
  powerclip:
    "Toque na estampa dentro do molde: arraste para mover, use os cantos para aumentar e a bolinha de cima para girar.",
  variations:
    "Variações repetem a mesma arte (molde, nome e elementos) trocando só os papéis. Ideal para montar um kit com 10 ou 20 estampas diferentes.",
  print:
    "As peças nunca são reduzidas sem a sua autorização. Ative o quadrado de 5 × 5 cm para conferir a escala depois de imprimir.",
};
