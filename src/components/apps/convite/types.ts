// Shared shapes for the invitation design/details JSON stored server-side.

export type ElementType = "text" | "image";

export interface ConviteElement {
  id: string;
  type: ElementType;
  // text
  text?: string;
  fontFamily?: string;
  fontSize?: number; // relative units on a 400-wide canvas
  color?: string;
  align?: "left" | "center" | "right";
  bold?: boolean;
  italic?: boolean;
  // image
  blobKey?: string;
  // geometry (percent of canvas width / height)
  x: number;
  y: number;
  w: number;
  rotation: number;
  opacity: number; // 0..1
  shadow: boolean;
  locked: boolean;
  z: number;
}

export interface Design {
  bgColor: string;
  bgGradient: string; // css gradient or ""
  bgBlobKey: string | null;
  bgArt: string; // bundled template artwork id (see templates.ts ART_URLS) or ""
  elements: ConviteElement[];
}

export interface GiftItem {
  id: string;
  name: string;
  category: string;
  note: string;
  url: string;
  blobKey: string | null;
}

export interface Hotspot {
  id: string;
  kind: string; // localizacao | whatsapp | roupa | calcado | presente | link
  label: string;
  info: string;
  url: string;
  x: number; // percent of video width (center of the marker)
  y: number; // percent of video height
}

export const HOTSPOT_KINDS = [
  { id: "localizacao", label: "Localização", icon: "📍" },
  { id: "whatsapp", label: "Confirmar no WhatsApp", icon: "💬" },
  { id: "roupa", label: "Tamanho da roupa", icon: "👕" },
  { id: "calcado", label: "Tamanho do calçado", icon: "👟" },
  { id: "presente", label: "Sugestão de presente", icon: "🎁" },
  { id: "link", label: "Link", icon: "🔗" },
] as const;

export interface Details {
  celebrantName: string;
  age: string;
  eventDate: string; // yyyy-mm-dd
  eventTime: string; // HH:mm
  headline: string;
  messageText: string;
  parentsNames: string;
  extraInfo: string;
  // location
  venueName: string;
  street: string;
  number: string;
  district: string;
  city: string;
  state: string;
  zip: string;
  mapsUrl: string;
  // dress code
  dressCode: string;
  dressNote: string;
  // abertura do convite — sem envelope: o convidado abre direto na arte.
  // envelopeColor/envelopeStyle/envelopeSealMode são campos antigos,
  // mantidos só para os convites já salvos continuarem abrindo.
  envelopeEnabled: boolean;
  envelopeColor: string;
  envelopeStyle: string;
  envelopeSealMode: string;
  envelopeText: string; // saudação mostrada acima da arte
  recipientName: string; // "Para …" mostrado acima da arte
  // music
  musicEnabled: boolean;
  musicBlobKey: string | null;
  musicName: string;
  musicVolume: number; // 0..1
  // animations
  effect: string; // nenhum | confetes | coracoes | estrelas | brilhos | borboletas | flores | particulas
  effectSpeed: number; // 0.5..2
  // modules
  countdownEnabled: boolean;
  rsvpEnabled: boolean;
  rsvpDeadline: string;
  maxCompanions: number;
  giftsEnabled: boolean;
  gifts: GiftItem[];
  guestbookEnabled: boolean;
  shareTitle: string;
  shareDescription: string;
  // animated video invitation with clickable hotspots
  videoMode: boolean;
  videoBlobKey: string | null;
  videoName: string;
  whatsappNumber: string;
  hotspots: Hotspot[];
  // Pix gifts
  pixEnabled: boolean;
  pixKey: string;
  pixName: string;
  pixCity: string;
  pixAmount: string; // suggested amount, "" = any amount
}

export const CATEGORIES = [
  "Aniversário infantil",
  "Aniversário adulto",
  "Casamento",
  "Debutante",
  "Chá de bebê",
  "Chá revelação",
  "Batizado",
  "Formatura",
  "Mesversário",
  "Festa temática",
  "Eventos especiais",
  "Eventos corporativos",
] as const;

export const DRESS_OPTIONS = [
  "Casual",
  "Esporte fino",
  "Social",
  "Formal",
  "Fantasia",
  "Branco",
  "Colorido",
  "Personalizado",
] as const;

export const EFFECTS = [
  { id: "nenhum", label: "Nenhum" },
  { id: "confetes", label: "Confetes" },
  { id: "coracoes", label: "Corações" },
  { id: "estrelas", label: "Estrelas" },
  { id: "brilhos", label: "Brilhos" },
  { id: "borboletas", label: "Borboletas" },
  { id: "flores", label: "Flores" },
  { id: "particulas", label: "Partículas" },
] as const;

export interface FontOption {
  id: string; // CSS font-family value stored on the element
  label: string;
}

export interface FontGroup {
  id: string;
  label: string;
  fonts: FontOption[];
}

// Fontes mais usadas em convites, agrupadas por estilo. Cada opção é
// mostrada no editor com prévia escrita na própria fonte.
export const FONT_GROUPS: FontGroup[] = [
  {
    id: "script",
    label: "Script e caligráficas",
    fonts: [
      { id: "Great Vibes", label: "Great Vibes" },
      { id: "Allura", label: "Allura" },
      { id: "Parisienne", label: "Parisienne" },
      { id: "Alex Brush", label: "Alex Brush" },
      { id: "Pinyon Script", label: "Pinyon Script" },
      { id: "Dancing Script", label: "Dancing Script" },
      { id: "Sacramento", label: "Sacramento" },
    ],
  },
  {
    id: "elegante",
    label: "Elegantes",
    fonts: [
      { id: "Playfair Display", label: "Playfair Display" },
      { id: "Cormorant Garamond", label: "Cormorant Garamond" },
      { id: "Cinzel", label: "Cinzel" },
      { id: "Marcellus", label: "Marcellus" },
      { id: "Italiana", label: "Italiana" },
      { id: "EB Garamond", label: "EB Garamond" },
    ],
  },
  {
    id: "moderna",
    label: "Modernas",
    fonts: [
      { id: "Outfit", label: "Outfit" },
      { id: "Montserrat", label: "Montserrat" },
      { id: "Poppins", label: "Poppins" },
      { id: "Raleway", label: "Raleway" },
      { id: "Jost", label: "Jost" },
      { id: "Quicksand", label: "Quicksand" },
    ],
  },
  {
    id: "infantil",
    label: "Infantis e divertidas",
    fonts: [
      { id: "Baloo 2", label: "Baloo 2" },
      { id: "Fredoka", label: "Fredoka" },
      { id: "Chewy", label: "Chewy" },
      { id: "Caveat", label: "Caveat" },
      { id: "Patrick Hand", label: "Patrick Hand" },
      { id: "Gochi Hand", label: "Gochi Hand" },
    ],
  },
  {
    id: "classica",
    label: "Clássicas",
    fonts: [
      { id: "Georgia, serif", label: "Georgia" },
      { id: "cursive", label: "Manuscrita do aparelho" },
      { id: "sans-serif", label: "Simples" },
    ],
  },
];

export const FONTS: FontOption[] = FONT_GROUPS.flatMap((g) => g.fonts);

export const IMAGE_KINDS = [
  { id: "fundo", label: "Fundo" },
  { id: "personagem", label: "Personagem" },
  { id: "foto", label: "Fotografia" },
  { id: "elemento", label: "Elemento decorativo" },
  { id: "flor", label: "Flor" },
  { id: "ilustracao", label: "Ilustração" },
  { id: "logo", label: "Logotipo" },
  { id: "moldura", label: "Moldura" },
  { id: "adesivo", label: "Adesivo" },
] as const;

export function emptyDesign(): Design {
  return { bgColor: "#2a1b3d", bgGradient: "", bgBlobKey: null, bgArt: "", elements: [] };
}

export function emptyDetails(): Details {
  return {
    celebrantName: "",
    age: "",
    eventDate: "",
    eventTime: "",
    headline: "",
    messageText: "",
    parentsNames: "",
    extraInfo: "",
    venueName: "",
    street: "",
    number: "",
    district: "",
    city: "",
    state: "",
    zip: "",
    mapsUrl: "",
    dressCode: "Esporte fino",
    dressNote: "",
    envelopeEnabled: false,
    envelopeColor: "#A58FD1",
    envelopeStyle: "medalhao",
    envelopeSealMode: "idade",
    envelopeText: "Você recebeu um convite especial",
    recipientName: "",
    musicEnabled: false,
    musicBlobKey: null,
    musicName: "",
    musicVolume: 0.7,
    effect: "brilhos",
    effectSpeed: 1,
    countdownEnabled: true,
    rsvpEnabled: true,
    rsvpDeadline: "",
    maxCompanions: 4,
    giftsEnabled: false,
    gifts: [],
    guestbookEnabled: true,
    shareTitle: "",
    shareDescription: "",
    videoMode: false,
    videoBlobKey: null,
    videoName: "",
    whatsappNumber: "",
    hotspots: [],
    pixEnabled: false,
    pixKey: "",
    pixName: "",
    pixCity: "",
    pixAmount: "",
  };
}

export function parseDesign(json: string): Design {
  try {
    const raw = JSON.parse(json) as Partial<Design>;
    return {
      bgColor: raw.bgColor ?? "#2a1b3d",
      bgGradient: raw.bgGradient ?? "",
      bgBlobKey: raw.bgBlobKey ?? null,
      bgArt: raw.bgArt ?? "",
      elements: Array.isArray(raw.elements) ? raw.elements : [],
    };
  } catch {
    return emptyDesign();
  }
}

export function parseDetails(json: string): Details {
  try {
    const raw = JSON.parse(json) as Partial<Details>;
    return {
      ...emptyDetails(),
      ...raw,
      gifts: Array.isArray(raw.gifts) ? raw.gifts : [],
      hotspots: Array.isArray(raw.hotspots) ? raw.hotspots : [],
    };
  } catch {
    return emptyDetails();
  }
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function formatDateBR(iso: string): string {
  if (!iso) return "";
  const [y = "", m = "", d = ""] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

export function mapsLink(d: Details): string {
  if (d.mapsUrl.trim()) return d.mapsUrl.trim();
  const parts = [d.venueName, d.street, d.number, d.district, d.city, d.state, d.zip]
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length === 0) return "";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(", "))}`;
}
