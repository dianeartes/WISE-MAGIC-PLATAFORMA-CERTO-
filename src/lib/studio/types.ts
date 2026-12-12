// Core data model for STUDIO DE MOLDES. All lengths are in millimetres (mm).

export type ShapeBase =
  | "rect"
  | "rounded"
  | "notched"
  | "taperNotch"
  | "pillNotch"
  | "stadium"
  | "uShape"
  | "flap"
  | "halfMoon"
  | "arch"
  | "trapezoid"
  | "roundTop"
  | "roundBottom"
  | "circle";

export interface ShapeSpec {
  base: ShapeBase;
  /** Extra numeric parameters, expressed as fractions of width/height where noted. */
  params?: Record<string, number | number[]> | undefined;
}

export interface TemplatePart {
  id: string;
  name: string;
  /** SVG path data in viewBox coordinates. */
  d?: string | undefined;
  /** Internal guide/notch lines from the original PDF, drawn but never used as the clipping boundary. */
  guideD?: string | undefined;
  /** viewBox [x, y, w, h] of `d`. */
  vb: [number, number, number, number];
  /** Optional transparent PNG used as the cut shape instead of a path. */
  maskAssetId?: string | undefined;
  /** Parametric shape so the outline can be rebuilt (not stretched) when resized. */
  shape?: ShapeSpec;
  /** Real size in mm. */
  w: number;
  h: number;
  /** Position on the artboard (mm). */
  x: number;
  y: number;
}

export interface Template {
  id: string;
  name: string;
  category: string;
  /** Folha de impressão desta parte (quando o molde veio do "Enviar molde"). */
  sheet?: SheetKind;
  builtin?: boolean;
  /** Conta dona do gabarito (o servidor carimba na criação). */
  ownerId?: number | undefined;
  ownerEmail?: string | undefined;
  /** true quando a dona publicou — aparece para todas as contas. */
  sharedByOwner?: boolean | undefined;
  parts: TemplatePart[];
  createdAt?: number;
}

export type SlotId = 0 | 1 | 2;

export interface PaperSlot {
  name: string;
  fit: "cover" | "repeat";
  /** Multiplier on top of the "cover" scale (cover mode). */
  scale: number;
  /** Width of one repeated tile in mm (repeat mode). */
  tileMm: number;
  offsetX: number;
  offsetY: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
  visible: boolean;
  locked: boolean;
}

export type SplitMode =
  | "layers"
  | "single"
  | "half-h"
  | "half-v"
  | "three"
  | "band"
  | "center-square"
  | "center-rect"
  | "front-back"
  | "custom"
  | "parts"
  | "caixa-tampa"
  | "caixa-duas-folhas";

export interface Split {
  mode: SplitMode;
  /** Divider positions as fractions (0..1). */
  d1: number;
  d2: number;
  /** Custom mode: divider angle in degrees (0 = horizontal lines). */
  angle: number;
  /** Custom mode: 2 or 3 regions. */
  regions: 2 | 3;
}

interface BaseObject {
  id: string;
  name: string;
  /** Center position on the artboard (mm). */
  x: number;
  y: number;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
  visible: boolean;
  locked: boolean;
  opacity: number;
  /** Keep the object inside the mold outline. */
  clip: boolean;
  /** Optional exact cut piece for this image/text (0=body, 1=lid etc.). */
  clipPartIndex?: number;
  groupId?: string | undefined;
  effects?: ObjectEffects | undefined;
}

export type BlendMode =
  | "source-over"
  | "multiply"
  | "screen"
  | "overlay"
  | "darken"
  | "lighten"
  | "color-dodge"
  | "color-burn"
  | "soft-light"
  | "hard-light"
  | "difference"
  | "luminosity";

/** Non-destructive visual effects applied when drawing an element or text. */
export interface ObjectEffects {
  /** 1 = 100%. Changing these deforms the element on purpose. */
  stretchX: number;
  stretchY: number;
  brightness: number;
  contrast: number;
  blurMm: number;
  motionMm: number;
  motionAngle: number;
  hue: number;
  tone: "normal" | "bw" | "white";
  shadowBlurMm: number;
  shadowX: number;
  shadowY: number;
  shadowAlpha: number;
  shadowColor: string;
  blend: BlendMode;
}

export interface ImageObject extends BaseObject {
  type: "image";
  kind: "element" | "logo";
  assetId: string;
  /** Contorno que segue o alfa visível do PNG (não a caixa retangular). */
  outlineEnabled?: boolean;
  outlineColor?: string;
  outlineWidthMm?: number;
  /** Recolorir opcionalmente a silhueta sem perder a transparência. */
  tintEnabled?: boolean;
  tintColor?: string;
  w: number;
  h: number;
}

export interface TextObject extends BaseObject {
  type: "text";
  text: string;
  fontFamily: string;
  fontSizeMm: number;
  color: string;
  bold: boolean;
  italic: boolean;
  strokeColor: string;
  strokeWidthMm: number;
  /** Opcional para preservar o contorno dos projetos antigos. */
  strokeEnabled?: boolean;
  /** Direção da curvatura do texto (sem rasterizar as letras). */
  curve?: "none" | "up" | "down";
  curveAmountMm?: number;
  shadow: boolean;
  shadowColor: string;
  shadowBlurMm: number;
  shadowOffsetMm: number;
  align: "left" | "center" | "right";
  letterSpacingMm: number;
  lineHeight: number;
}

export type SceneObject = ImageObject | TextObject;

export interface Guide {
  id: string;
  axis: "x" | "y";
  pos: number;
}

export interface Marks {
  cutLine: boolean;
  seamLine: boolean;
  seamMarginMm: number;
  bleed: boolean;
  bleedMm: number;
}

/** A variation of the same art: same mold, texts and elements — only the papers change. */
export interface Variant {
  id: string;
  name: string;
  papers: [string | null, string | null, string | null];
  /**
   * Cor lisa de cada Papel Digital, desenhada por baixo da estampa do mesmo
   * slot. Sozinha, preenche o molde; com estampa, aparece ao redor/atrás dela.
   * Opcional para projetos salvos antes da caixinha de cor continuarem abrindo.
   */
  paperColors?: [string | null, string | null, string | null];
  /** Objects hidden only in this variation. */
  hiddenObjects: string[];
}

export type SheetKind =
  "A4" | "A3" | "original" | "custom" | "plotter60" | "plotter100" | "plotter150";

export interface PrintItem {
  id: string;
  variantId: string;
  /** -1 = whole artboard, otherwise index of a template part. */
  partIndex: number;
  sheetIndex: number;
  /** Top-left position on the sheet (mm). */
  x: number;
  y: number;
  rotation: number;
  /** 1 = 100%. Only changed with explicit user permission. */
  scale: number;
}

export interface PrintSettings {
  sheet: SheetKind;
  customW: number;
  customH: number;
  orientation: "portrait" | "landscape";
  marginMm: number;
  spacingMm: number;
  allowRotate: boolean;
  items: PrintItem[];
  scaleCheck: boolean;
  scaleCheckPos: { sheetIndex: number; x: number; y: number } | null;
  mirror: boolean;
  cutLines: boolean;
  tileOverlapMm: number;
}

export interface Project {
  id: string;
  version: 1;
  name: string;
  createdAt: number;
  updatedAt: number;
  template: Template;
  templateLocked: boolean;
  /** Escala uniforme deste projeto em relação ao molde original (1 = 100%). */
  moldScale?: number;
  moldRotation?: number;
  /** Molde travado: não arrasta, não gira nem redimensiona — a arte, os papéis e os elementos continuam editáveis. Salvo no projeto. */
  moldLocked?: boolean;
  papers: [PaperSlot, PaperSlot, PaperSlot];
  /**
   * Ordem das camadas dos papéis, de trás para frente (o último é desenhado
   * por cima). Padrão [0, 1, 2]: Papel 1 é a base, 2 e 3 ficam por cima.
   * Os botões PARA FRENTE / PARA TRÁS do painel do papel mexem aqui.
   */
  paperOrder?: [SlotId, SlotId, SlotId];
  /**
   * Verdadeiro quando os offsets dos papéis já são relativos ao centro do
   * molde (nova âncora). Projetos salvos antes usavam o centro da prancheta
   * na origem; a migração converte os offsets uma só vez e marca aqui.
   */
  paperAnchorV2?: boolean;
  split: Split;
  objects: SceneObject[];
  /** Repeat only the digital-paper background from the upper to the lower half, mirrored vertically. */
  mirrorDown?: boolean;
  /** On independent parts, which digital paper to repeat (defaults to Papel 1 in older projects). */
  mirrorDownSlot?: SlotId;
  /** Repeat only the digital-paper background from the lower to the upper half, mirrored vertically. */
  mirrorUp?: boolean;
  /** On independent parts, which digital paper to repeat upward (defaults to Papel 1 in older projects). */
  mirrorUpSlot?: SlotId;
  /** Repete o papel digital lado a lado, sem alterar a escala; cada papel pode ter sua própria opção. */
  repeatSides?: [boolean, boolean, boolean];
  /** Caixas com visor: abas de montagem com preenchimento liso independente do papel digital. */
  flapColorEnabled?: boolean;
  flapColor?: string;
  guides: Guide[];
  marks: Marks;
  variants: Variant[];
  activeVariantId: string;
  print: PrintSettings;
}

export interface StoredProject extends Project {
  thumbnail?: string | undefined;
}

export interface StoredAsset {
  id: string;
  blob: Blob;
  name: string;
  type: string;
  width: number;
  height: number;
  createdAt: number;
}

export interface Kit {
  id: string;
  name: string;
  favorite: boolean;
  assetIds: string[];
  createdAt: number;
  builtin?: boolean;
}

export interface StoredFont {
  id: string;
  family: string;
  blob: Blob;
  createdAt: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Pt = [number, number];
