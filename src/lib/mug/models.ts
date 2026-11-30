// Mug models and print-area math. All lengths in centimeters.
// Preset values are editable suggestions — real sizes vary by manufacturer.

export type MugModelId =
  | "trad-325"
  | "mug-360"
  | "grande-450"
  | "magica"
  | "interior-colorido"
  | "alca-colorida"
  | "personalizado";

export interface PrintSpec {
  /** Printable width (cm) — the art width that wraps around the mug. */
  widthCm: number;
  /** Printable height (cm). */
  heightCm: number;
  /** Safety margin inside the print area (cm). */
  safetyCm: number;
  /** Optional bleed added on every side of the exported file (cm). */
  bleedCm: number;
}

export interface MugBody {
  diameterCm: number;
  heightCm: number;
  /** Minimum area near the handle that cannot be printed (cm of circumference). */
  handleGapCm: number;
}

export interface MugModel {
  id: MugModelId;
  name: string;
  description: string;
  body: MugBody;
  print: PrintSpec;
  defaultColors: MugColors;
  magic?: boolean;
}

export interface MugColors {
  body: string;
  handle: string;
  interior: string;
  rim: string;
}

const WHITE: MugColors = { body: "#ffffff", handle: "#ffffff", interior: "#ffffff", rim: "#ffffff" };

export const MUG_MODELS: MugModel[] = [
  {
    id: "trad-325",
    name: "Tradicional 325 ml",
    description: "A clássica de cerâmica 11 oz",
    body: { diameterCm: 8.2, heightCm: 9.5, handleGapCm: 4.5 },
    print: { widthCm: 20, heightCm: 9, safetyCm: 0.3, bleedCm: 0 },
    defaultColors: WHITE,
  },
  {
    id: "mug-360",
    name: "Caneca 360 ml",
    description: "Um pouco mais alta",
    body: { diameterCm: 8.3, heightCm: 10.2, handleGapCm: 4.5 },
    print: { widthCm: 20.5, heightCm: 9.5, safetyCm: 0.3, bleedCm: 0 },
    defaultColors: WHITE,
  },
  {
    id: "grande-450",
    name: "Grande 450 ml",
    description: "Tamanho família 15 oz",
    body: { diameterCm: 8.7, heightCm: 12, handleGapCm: 4.7 },
    print: { widthCm: 22, heightCm: 11, safetyCm: 0.3, bleedCm: 0 },
    defaultColors: WHITE,
  },
  {
    id: "magica",
    name: "Caneca mágica",
    description: "Revela a arte com líquido quente",
    body: { diameterCm: 8.2, heightCm: 9.5, handleGapCm: 4.5 },
    print: { widthCm: 20, heightCm: 9, safetyCm: 0.3, bleedCm: 0 },
    defaultColors: { body: "#151218", handle: "#151218", interior: "#151218", rim: "#151218" },
    magic: true,
  },
  {
    id: "interior-colorido",
    name: "Interior colorido",
    description: "Alça e interior em cor",
    body: { diameterCm: 8.2, heightCm: 9.5, handleGapCm: 4.5 },
    print: { widthCm: 20, heightCm: 9, safetyCm: 0.3, bleedCm: 0 },
    defaultColors: { body: "#ffffff", handle: "#ff4db8", interior: "#ff4db8", rim: "#ff4db8" },
  },
  {
    id: "alca-colorida",
    name: "Alça colorida",
    description: "Somente a alça em cor",
    body: { diameterCm: 8.2, heightCm: 9.5, handleGapCm: 4.5 },
    print: { widthCm: 20, heightCm: 9, safetyCm: 0.3, bleedCm: 0 },
    defaultColors: { body: "#ffffff", handle: "#b589f7", interior: "#ffffff", rim: "#ffffff" },
  },
  {
    id: "personalizado",
    name: "Personalizado",
    description: "Informe suas medidas",
    body: { diameterCm: 8.2, heightCm: 9.5, handleGapCm: 4.5 },
    print: { widthCm: 20, heightCm: 9, safetyCm: 0.3, bleedCm: 0 },
    defaultColors: WHITE,
  },
];

export function getModel(id: MugModelId): MugModel {
  return MUG_MODELS.find((m) => m.id === id) ?? MUG_MODELS[0]!;
}

export function circumferenceCm(body: MugBody): number {
  return Math.PI * body.diameterCm;
}

/** Largest printable width that still leaves the handle gap free. */
export function maxPrintWidthCm(body: MugBody): number {
  return Math.max(0, circumferenceCm(body) - body.handleGapCm);
}

/** Largest printable height (leaves ~0.25 cm at the top and bottom edges). */
export function maxPrintHeightCm(body: MugBody): number {
  return Math.max(0, body.heightCm - 0.5);
}

export interface SpecIssue {
  field: keyof PrintSpec;
  message: string;
}

export function validateSpec(spec: PrintSpec, body: MugBody): SpecIssue[] {
  const issues: SpecIssue[] = [];
  const maxW = maxPrintWidthCm(body);
  const maxH = maxPrintHeightCm(body);
  if (!(spec.widthCm > 0)) issues.push({ field: "widthCm", message: "Informe uma largura maior que zero." });
  else if (spec.widthCm > maxW + 1e-6)
    issues.push({
      field: "widthCm",
      message: `Largura maior que a área sublimável (${maxW.toFixed(1)} cm) — invadiria a região da alça.`,
    });
  if (!(spec.heightCm > 0)) issues.push({ field: "heightCm", message: "Informe uma altura maior que zero." });
  else if (spec.heightCm > maxH + 1e-6)
    issues.push({ field: "heightCm", message: `Altura maior que a caneca permite (${maxH.toFixed(1)} cm).` });
  if (spec.safetyCm < 0 || spec.safetyCm * 2 >= Math.min(spec.widthCm, spec.heightCm))
    issues.push({ field: "safetyCm", message: "Margem de segurança inválida para este tamanho." });
  if (spec.bleedCm < 0 || spec.bleedCm > 1) issues.push({ field: "bleedCm", message: "Use uma sangria entre 0 e 1 cm." });
  return issues;
}

/** Fraction of the mug circumference covered by the print (0..1). */
export function wrapFraction(spec: PrintSpec, body: MugBody): number {
  return Math.min(1, spec.widthCm / circumferenceCm(body));
}

/**
 * Angular span (radians) of the print on the cylinder and where it starts.
 * The handle sits at +X (θ = π/2 in three.js cylinder space) and the print is
 * centred on the opposite side (θ = 3π/2) so it never crosses the handle.
 */
export function printArc(spec: PrintSpec, body: MugBody): { thetaStart: number; thetaLength: number } {
  const thetaLength = wrapFraction(spec, body) * Math.PI * 2;
  const center = (3 * Math.PI) / 2;
  return { thetaStart: center - thetaLength / 2, thetaLength };
}

export const COLOR_PRESETS: { name: string; value: string }[] = [
  { name: "Branco", value: "#ffffff" },
  { name: "Rosa", value: "#ff7cc8" },
  { name: "Lilás", value: "#b589f7" },
  { name: "Azul", value: "#4f8ff7" },
  { name: "Verde", value: "#3fbf7f" },
  { name: "Vermelho", value: "#e53950" },
  { name: "Amarelo", value: "#ffd84d" },
  { name: "Preto", value: "#16131a" },
];

