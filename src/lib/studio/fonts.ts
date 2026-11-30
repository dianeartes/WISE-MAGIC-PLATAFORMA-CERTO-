import { fontsDb } from "./db";
import { uid } from "./id";
import type { StoredFont } from "./types";

export const GOOGLE_FONTS = [
  "Great Vibes",
  "Dancing Script",
  "Pacifico",
  "Lobster",
  "Sacramento",
  "Parisienne",
  "Alex Brush",
  "Pinyon Script",
  "Satisfy",
  "Cookie",
  "Playfair Display",
  "Cormorant Garamond",
  "Cinzel",
  "Abril Fatface",
  "Bebas Neue",
  "Montserrat",
  "Quicksand",
  "Fredoka",
  "Baloo 2",
  "Amatic SC",
  "Caveat",
  "Chewy",
  "Lilita One",
];

/** Google Fonts stylesheet URL loaded in the document head. */
export const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?" +
  [
    "Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800",
    "Plus+Jakarta+Sans:wght@400;500;600;700",
    "JetBrains+Mono:wght@400;600",
    ...GOOGLE_FONTS.map((f) => {
      const fam = f.replace(/ /g, "+");
      const withWeights = [
        "Playfair Display",
        "Montserrat",
        "Quicksand",
        "Cormorant Garamond",
        "Dancing Script",
        "Baloo 2",
        "Fredoka",
        "Caveat",
        "Cinzel",
      ];
      return withWeights.includes(f) ? `${fam}:wght@400;700` : fam;
    }),
  ]
    .map((f) => `family=${f}`)
    .join("&") +
  "&display=swap";

const customFamilies = new Set<string>();
let registered = false;

export function customFontFamilies(): string[] {
  return [...customFamilies];
}

async function registerFont(rec: StoredFont) {
  const buf = await rec.blob.arrayBuffer();
  const face = new FontFace(rec.family, buf);
  await face.load();
  document.fonts.add(face);
  customFamilies.add(rec.family);
}

export async function registerStoredFonts() {
  if (registered || typeof document === "undefined") return;
  registered = true;
  const all = await fontsDb.list();
  await Promise.all(all.map((f) => registerFont(f).catch(() => undefined)));
}

export async function addFontFile(file: File): Promise<string> {
  const family =
    file.name
      .replace(/\.(ttf|otf|woff2?|)$/i, "")
      .replace(/[_-]+/g, " ")
      .trim() || "Minha fonte";
  const rec: StoredFont = { id: uid("font"), family, blob: file, createdAt: Date.now() };
  await registerFont(rec);
  await fontsDb.put(rec);
  return family;
}

export async function storeFontRecord(rec: StoredFont) {
  await fontsDb.put(rec);
  await registerFont(rec).catch(() => undefined);
}

/** Make sure a list of font families is ready before drawing/exporting. */
export async function ensureFonts(families: string[], timeoutMs = 4000) {
  if (typeof document === "undefined") return;
  const jobs = [...new Set(families)].flatMap((f) => [
    document.fonts.load(`40px "${f}"`),
    document.fonts.load(`bold 40px "${f}"`),
    document.fonts.load(`italic 40px "${f}"`),
  ]);
  await Promise.race([Promise.allSettled(jobs), new Promise((r) => setTimeout(r, timeoutMs))]);
}

export const FONT_ACCEPT = ".ttf,.otf,.woff,.woff2";
