import { uid } from "./id";
import { computeRegions, moldBBox } from "./geometry";
import { sheetSize } from "./layout";
import { artboardSize, builtinTemplates, isTwoSidedTemplate } from "./templates";
import { transformPathData, type Matrix } from "./vector-import";
import type {
  ImageObject,
  PaperSlot,
  Project,
  SlotId,
  Template,
  TextObject,
  Variant,
} from "./types";

export const BLANK_TEMPLATE_ID = "__studio_sem_gabarito__";

/**
 * Remove only the mold from this project, keeping papers, decorative objects
 * and the catalog intact. A blank artboard matching the selected sheet keeps
 * the editor/print pipeline well-defined until another mold is chosen.
 */
export function removeProjectTemplate(p: Project): void {
  const sheet = sheetSize(p);
  p.template = {
    id: BLANK_TEMPLATE_ID,
    name: "Sem gabarito",
    category: "Personalizados",
    parts: [{
      id: "folha-vazia",
      name: "Folha sem gabarito",
      vb: [0, 0, sheet.w, sheet.h],
      w: sheet.w,
      h: sheet.h,
      x: 0,
      y: 0,
    }],
  };
  p.moldScale = 1;
  p.print.items = [];
  p.print.scaleCheckPos = null;
}

export function defaultPaper(i: number): PaperSlot {
  return {
    name: `Papel digital ${i + 1}`,
    fit: "cover",
    scale: 1,
    tileMm: 60,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    flipX: false,
    flipY: false,
    visible: true,
    locked: false,
  };
}

export function newVariant(
  name: string,
  papers: Variant["papers"] = [null, null, null],
  paperColors: Variant["paperColors"] = [null, null, null],
): Variant {
  return {
    id: uid("var"),
    name,
    papers: [...papers] as Variant["papers"],
    paperColors: [...(paperColors ?? [null, null, null])] as Variant["paperColors"],
    hiddenObjects: [],
  };
}

export function newProject(template: Template, name?: string): Project {
  const ab = artboardSize(template);
  const v = newVariant("Arte 1");
  const now = Date.now();
  const doisLados = isTwoSidedTemplate(template);
  const portaCelular = template.id === "builtin:porta-celular";
  const bolsaCoracao = template.id.startsWith("builtin:bolsa-coracao");
  const almofadaCoracao = template.id === "builtin:almofada-coracao";
  const frasqueiraA3 = template.id === "builtin:frasqueira-a3";
  const portaCanetas = template.id.startsWith("builtin:porta-canetas-");
  const sacolinhaPapel = template.id.startsWith("builtin:sacola-papel-");
  const caixaPresente = template.id.startsWith("builtin:caixa-presente-visor-");
  const caixaDuasFolhas = template.id === "builtin:caixa-duas-folhas";
  const caixinhaTampa = template.id === "builtin:caixinha-papel-tampa";
  const caixinhaBase = template.id === "builtin:caixinha-papel-base";
  const caixaPresenteAlta = template.id === "builtin:caixa-presente-visor-alta";
  const mochilaSaco = template.id === "builtin:mochila-saco";
  const caneca = template.category === "Canecas";
  const almofada = template.category === "Almofadas";
  const almofadaBrindeQuadrada = template.id === "builtin:almofada-brinde-quadrada-20";
  const almofadaBrindeRetangular = template.id === "builtin:almofada-brinde-retangular-20x30";
  const p: Project = {
    id: uid("prj"),
    version: 1,
    name: name ?? `${template.name} — novo projeto`,
    createdAt: now,
    updatedAt: now,
    template: structuredClone(template),
    templateLocked: true,
    moldScale: 1,
    papers: [defaultPaper(0), defaultPaper(1), defaultPaper(2)],
    paperOrder: [0, 1, 2],
    paperAnchorV2: true,
    split: {
      // The porta-celular PDF contains independent front and back pieces.
      // Assign a paper to each side instead of overlaying both on the whole mold.
      mode: caixaDuasFolhas ? "caixa-duas-folhas" : caixinhaTampa ? "caixa-tampa" : caixinhaBase ? "single" : doisLados || frasqueiraA3 ? "parts" : "layers",
      d1: 0.5,
      d2: 0.66,
      angle: 30,
      regions: 2,
    },
    objects: [],
    mirrorDown: false,
    mirrorDownSlot: 0,
    mirrorUp: false,
    mirrorUpSlot: 0,
    repeatSides: [false, false, false],
    flapColorEnabled: caixaPresente,
    flapColor: "#be1830",
    guides: [],
    marks: { cutLine: true, seamLine: false, seamMarginMm: 10, bleed: false, bleedMm: 3 },
    variants: [v],
    activeVariantId: v.id,
    print: {
      // Molde enviado pelo "Enviar molde": cada parte guarda a sua folha
      // (corpo da capa de vacina na A3, as outras na A4) e a impressão usa
      // a folha dela, na orientação do formato da parte.
      sheet: template.sheet ?? (mochilaSaco || almofadaBrindeRetangular || almofadaCoracao || frasqueiraA3 || caixaPresenteAlta
        ? "A3"
        : almofada && !almofadaBrindeQuadrada
          ? "original"
          : "A4"),
      customW: 300,
      customH: 450,
      orientation: template.sheet ? (ab.w > ab.h ? "landscape" : "portrait") : portaCelular || bolsaCoracao || almofadaCoracao || caneca || almofadaBrindeRetangular || sacolinhaPapel || caixaDuasFolhas || caixinhaTampa || caixinhaBase || ab.w > ab.h ? "landscape" : "portrait",
      // The original two-side PDF nearly fills the short side of landscape A4.
      marginMm: doisLados || bolsaCoracao || mochilaSaco || almofada || frasqueiraA3 || sacolinhaPapel || portaCanetas || caixaPresente || caixaDuasFolhas || caixinhaTampa || caixinhaBase ? (almofadaCoracao ? 5 : 2) : 8,
      spacingMm: 5,
      allowRotate: true,
      items: [],
      scaleCheck: false,
      scaleCheckPos: null,
      mirror: false,
      cutLines: true,
      tileOverlapMm: 10,
    },
  };
  const sheet = sheetSize(p);
  for (const part of p.template.parts) {
    part.x = (sheet.w - part.w) / 2;
    part.y = (sheet.h - part.h) / 2;
  }
  return p;
}

/**
 * A newly inserted digital paper starts at a moderate 75% of the full-cover
 * size, so the image isn't huge before the artisan chooses the final scale.
 * The "Preencher automaticamente" control can cover the whole mold on demand.
 * This only affects new insertions; saved layouts retain their exact scale.
 */
export function placeNewPaper(p: Project, slot: SlotId) {
  const ps = p.papers[slot];
  const ab = artboardSize(p.template);
  ps.fit = "cover";
  ps.rotation = 0;
  ps.flipX = false;
  ps.flipY = false;
  ps.offsetX = 0;
  if (p.split.mode === "parts") {
    // On the Frasqueira lid use the real PowerClip's cover size immediately;
    // a 75% paper leaves unprinted gaps around its curved edge. Other parts
    // continue to open at the artisan-friendly 75% size.
    ps.scale = (p.template.id === "builtin:frasqueira-a3" && slot === 1) ||
      p.template.id.startsWith("builtin:porta-canetas-") ? 1 : 0.75;
    ps.offsetY = 0;
    return;
  }
  if (slot === 0) {
    ps.scale = 0.75;
    ps.offsetY = 0;
  } else {
    ps.scale = 0.5;
    ps.offsetY = slot === 1 ? ab.h / 4 : -ab.h / 4;
  }
}

/** Ordem das camadas dos papéis, de trás para frente. Padrão [0, 1, 2]. */
export function paperOrderOf(p: Pick<Project, "paperOrder">): [SlotId, SlotId, SlotId] {
  return p.paperOrder ?? [0, 1, 2];
}

/** Um slot está ocupado quando tem estampa, cor lisa ou os dois. */
export function paperSlotOccupied(p: Project, slot: SlotId): boolean {
  const variant = activeVariant(p);
  return !!variant.papers[slot] || !!variant.paperColors?.[slot];
}

/**
 * Move um papel um passo para frente (dir = 1, por cima do vizinho) ou para
 * trás (dir = -1, por baixo do vizinho) na ordem das camadas, pulando
 * espaços vazios (sem estampa). Nas pontas não faz nada. A ordem é o que o
 * desenho, a impressão e o clique respeitam.
 */
export function movePaperOrder(p: Project, slot: SlotId, dir: 1 | -1): void {
  const order = [...paperOrderOf(p)];
  const i = order.indexOf(slot);
  if (i < 0) return;
  const occupied = (s: SlotId) => paperSlotOccupied(p, s);
  let j = i + dir;
  while (j >= 0 && j < order.length && !occupied(order[j]!)) j += dir;
  if (j < 0 || j >= order.length) return;
  const tmp = order[i]!;
  order[i] = order[j]!;
  order[j] = tmp;
  p.paperOrder = order as [SlotId, SlotId, SlotId];
}

/** Se o papel consegue ir um passo para frente (dir = 1) ou para trás (dir = -1). */
export function canMovePaperOrder(p: Project, slot: SlotId, dir: 1 | -1): boolean {
  const order = paperOrderOf(p);
  const i = order.indexOf(slot);
  if (i < 0) return false;
  let j = i + dir;
  while (j >= 0 && j < order.length) {
    if (paperSlotOccupied(p, order[j]!)) return true;
    j += dir;
  }
  return false;
}

/**
 * Converte os offsets dos papéis da âncora antiga (centro da prancheta na
 * origem 0,0) para a nova (centro do molde). Roda uma só vez, ao carregar um
 * projeto salvo antes da correção, e preserva a posição absoluta de cada
 * estampa: nada se mexe na tela, só a referência muda — a partir daí o papel
 * acompanha o molde para onde ele for. Projetos com o molde em (0,0) ou com
 * regiões que já seguiam as partes ("parts", "caixa-*") não mudam nada.
 */
export function migratePaperAnchor(p: Project): void {
  if (p.paperAnchorV2) return;
  p.paperAnchorV2 = true;
  const mbb = moldBBox(p.template);
  const ab = artboardSize(p.template);
  if (mbb.w <= 0 || mbb.h <= 0 || ab.w <= 0 || ab.h <= 0) return;
  if (mbb.x === 0 && mbb.y === 0) return;
  if (p.split.mode === "parts" || p.split.mode === "caixa-tampa" || p.split.mode === "caixa-duas-folhas") return;
  const regions = computeRegions(p);
  for (const r of regions) {
    // A âncora antiga era a prancheta (0,0,ab.w,ab.h); a nova é a caixa do
    // molde. O mapa entre elas é uma escala por eixo + translação, então o
    // centro antigo sai do centro novo por inversão direta.
    const oldCx = (r.cx - mbb.x) * (ab.w / mbb.w);
    const oldCy = (r.cy - mbb.y) * (ab.h / mbb.h);
    const slot = p.papers[r.slot];
    slot.offsetX += oldCx - r.cx;
    slot.offsetY += oldCy - r.cy;
  }
}

/** Ao trocar um papel já aplicado, mantém a largura impressa em milímetros.
 * O arquivo novo pode ter resolução ou proporção diferentes; a altura acompanha
 * a proporção original, sem esticar as flores ou outros desenhos. */
export function preservePaperWidth(
  project: Project,
  slot: SlotId,
  previous: { width: number; height: number } | null,
  next: { width: number; height: number },
) {
  const paper = project.papers[slot];
  if (!previous || paper.fit !== "cover") return;
  const region = computeRegions(project).find((r) => r.slot === slot);
  if (!region || !previous.width || !previous.height || !next.width || !next.height) return;
  const oldCover = Math.max(region.coverW / previous.width, region.coverH / previous.height);
  const nextCover = Math.max(region.coverW / next.width, region.coverH / next.height);
  const oldWidthMm = previous.width * oldCover * paper.scale;
  paper.scale = Math.max(0.01, Math.min(100, oldWidthMm / (next.width * nextCover)));
}

export function activeVariant(p: Project): Variant {
  return (p.variants.find((v) => v.id === p.activeVariantId) ?? p.variants[0])!;
}

/**
 * Creates one variation per paper: same mold, texts and elements — only the
 * paper in `slot` changes. The other slots keep the active variation's papers.
 */
export function createVariations(
  p: Project,
  slot: SlotId,
  assetIds: string[],
  namer?: (i: number) => string,
): Variant[] {
  const base = activeVariant(p);
  const start = p.variants.length;
  return assetIds.map((assetId, i) => {
    const papers = [...base.papers] as Variant["papers"];
    papers[slot] = assetId;
    return {
      id: uid("var"),
      name: namer ? namer(i) : `Arte ${start + i + 1}`,
      papers,
      paperColors: [...(base.paperColors ?? [null, null, null])] as Variant["paperColors"],
      hiddenObjects: [...base.hiddenObjects],
    };
  });
}

export function duplicateVariant(p: Project, variantId: string): Variant {
  const v = p.variants.find((x) => x.id === variantId) ?? activeVariant(p);
  return { ...structuredClone(v), id: uid("var"), name: `${v.name} (cópia)` };
}

export function duplicateProject(p: Project, name?: string): Project {
  const now = Date.now();
  return {
    ...structuredClone(p),
    id: uid("prj"),
    name: name ?? `${p.name} (cópia)`,
    createdAt: now,
    updatedAt: now,
  };
}

export function changeTemplate(p: Project, t: Template): Project {
  const ab = artboardSize(t);
  const independentParts = isTwoSidedTemplate(t) ||
    (t.id === "builtin:frasqueira-a3" && t.parts.length === 2);
  const caixaTampa = t.id === "builtin:caixinha-papel-tampa";
  const caixaBase = t.id === "builtin:caixinha-papel-base";
  const caixaSeparada = caixaTampa || caixaBase;
  return {
    ...p,
    template: structuredClone(t),
    moldScale: 1,
    mirrorDown: false,
    mirrorDownSlot: 0,
    mirrorUp: false,
    mirrorUpSlot: 0,
    repeatSides: [false, false, false],
    split: { ...p.split, mode: t.id === "builtin:caixa-duas-folhas" ? "caixa-duas-folhas" : caixaTampa ? "caixa-tampa" : caixaBase ? "single" : independentParts ? "parts" : p.split.mode === "parts" || p.split.mode === "caixa-duas-folhas" || p.split.mode === "caixa-tampa" ? "single" : p.split.mode },
    print: { ...p.print, sheet: t.sheet ?? (caixaSeparada ? "A4" : p.print.sheet), orientation: t.sheet ? (ab.w > ab.h ? "landscape" : "portrait") : t.id === "builtin:caixa-duas-folhas" || caixaSeparada || ab.w > ab.h ? "landscape" : p.print.orientation, marginMm: caixaSeparada ? 2 : p.print.marginMm, items: [] },
  };
}

/**
 * Uniformly resize the mold only in this project. SVG source paths/viewBoxes
 * remain unchanged, preserving every Bézier curve of the official PDF molds.
 * Existing decorative content follows the new mold dimensions proportionally.
 */
export function scaleProjectMold(p: Project, requestedScale: number): void {
  if (!Number.isFinite(requestedScale)) return;
  const target = Math.max(0.05, Math.min(4, requestedScale));
  const current = p.moldScale && p.moldScale > 0 ? p.moldScale : 1;
  const factor = target / current;
  if (Math.abs(factor - 1) < 1e-10) return;

  for (const part of p.template.parts) {
    part.x *= factor;
    part.y *= factor;
    part.w *= factor;
    part.h *= factor;
    // Do not change part.d or part.vb: the renderer scales the original vector path.
  }
  for (const paper of p.papers) {
    paper.offsetX *= factor;
    paper.offsetY *= factor;
    paper.tileMm *= factor;
    // cover/repeat scale multipliers remain relative to the mold.
  }
  for (const o of p.objects) {
    o.x *= factor;
    o.y *= factor;
    if (o.type === "image") {
      o.w *= factor;
      o.h *= factor;
      if (o.outlineWidthMm !== undefined) o.outlineWidthMm *= factor;
    } else {
      o.fontSizeMm *= factor;
      o.strokeWidthMm *= factor;
      o.shadowBlurMm *= factor;
      o.shadowOffsetMm *= factor;
      o.letterSpacingMm *= factor;
      if (o.curveAmountMm !== undefined) o.curveAmountMm *= factor;
    }
    if (o.effects) {
      o.effects.blurMm *= factor;
      o.effects.motionMm *= factor;
      o.effects.shadowBlurMm *= factor;
      o.effects.shadowX *= factor;
      o.effects.shadowY *= factor;
    }
  }
  for (const guide of p.guides) guide.pos *= factor;
  // Bleed, sewing allowance and print margins stay physical millimetres.
  p.moldScale = target;
}

/** Largest uniform reduction that fits the entire mold on A4 with print margins/bleed. */
export function fitProjectMoldToA4(
  p: Project,
): { scale: number; orientation: "portrait" | "landscape" } | null {
  // A caixa já tem uma planificação POR página. Não tentar encaixar a
  // largura combinada das duas folhas numa única A4 (isso encolhia a caixa).
  const isCaixa = p.template.id === "builtin:caixa-duas-folhas";
  const ab = isCaixa
    ? {
        w: Math.max(...p.template.parts.map((part) => part.w)),
        h: Math.max(...p.template.parts.map((part) => part.h)),
      }
    : artboardSize(p.template);
  const margin = p.print.marginMm + (p.marks.bleed ? p.marks.bleedMm : 0);
  const short = 210 - margin * 2;
  const long = 297 - margin * 2;
  if (short <= 0 || long <= 0 || ab.w <= 0 || ab.h <= 0) return null;

  const portrait = Math.min(short / ab.w, long / ab.h);
  const landscape = Math.min(long / ab.w, short / ab.h);
  const orientation = isCaixa ? "landscape" : portrait >= landscape ? "portrait" : "landscape";
  // Tiny safety gap avoids exporting a piece a fraction of a pixel over A4.
  const reduction = Math.min(1, (isCaixa ? landscape : Math.max(portrait, landscape)) * (1 - 1e-8));
  const scale = (p.moldScale && p.moldScale > 0 ? p.moldScale : 1) * reduction;
  return scale >= 0.05 ? { scale, orientation } : null;
}

export function newTextObject(p: Project, text: string, fontFamily = "Great Vibes"): TextObject {
  const ab = artboardSize(p.template);
  const front = isTwoSidedTemplate(p.template) ? p.template.parts[0] : null;
  const area = front ?? { x: 0, y: 0, w: ab.w, h: ab.h };
  return {
    id: uid("obj"),
    type: "text",
    name: text.length > 24 ? `${text.slice(0, 24)}…` : text,
    text,
    fontFamily,
    fontSizeMm: Math.max(6, Math.min(area.w, area.h) * 0.09),
    color: "#c2185b",
    bold: false,
    italic: false,
    strokeColor: "#ffffff",
    strokeWidthMm: 0.8,
    strokeEnabled: false,
    curve: "none",
    curveAmountMm: 12,
    shadow: false,
    shadowColor: "rgba(0,0,0,0.35)",
    shadowBlurMm: 1,
    shadowOffsetMm: 0.6,
    align: "center",
    letterSpacingMm: 0,
    lineHeight: 1.15,
    x: area.x + area.w / 2,
    y: area.y + area.h * 0.3,
    rotation: 0,
    flipX: false,
    flipY: false,
    visible: true,
    locked: false,
    opacity: 1,
    clip: true,
  };
}

export function newImageObject(
  p: Project,
  assetId: string,
  size: { width: number; height: number },
  name: string,
  kind: ImageObject["kind"] = "element",
): ImageObject {
  const ab = artboardSize(p.template);
  const front = isTwoSidedTemplate(p.template) ? p.template.parts[0] : null;
  const area = front ?? { x: 0, y: 0, w: ab.w, h: ab.h };
  const target = Math.min(area.w, area.h) * (kind === "logo" ? 0.25 : 0.4);
  const ratio = size.width / Math.max(1, size.height);
  const w = ratio >= 1 ? target : target * ratio;
  const h = ratio >= 1 ? target / ratio : target;
  return {
    id: uid("obj"),
    type: "image",
    kind,
    assetId,
    name,
    w,
    h,
    outlineEnabled: false,
    outlineColor: "#ffffff",
    outlineWidthMm: 0.6,
    tintEnabled: false,
    tintColor: "#c2185b",
    x: area.x + area.w / 2,
    y: area.y + area.h * (kind === "logo" ? 0.82 : 0.55),
    rotation: 0,
    flipX: false,
    flipY: false,
    visible: true,
    locked: false,
    opacity: 1,
    clip: true,
  };
}

/** Copies selected PNG/text objects to the other face of a two-sided project on demand.
 * Source objects stay untouched. The new positions preserve relative placement
 * and original element proportions/orientation, without automatic mirroring. */
export function duplicateObjectsToOtherSide(p: Project, objectIds: string[]): string[] {
  if (!isTwoSidedTemplate(p.template)) return [];
  const a = p.template.parts[0]!;
  const b = p.template.parts[1]!;
  const newIds: string[] = [];
  const chosen = p.objects.filter((o) => objectIds.includes(o.id));
  for (const source of chosen) {
    const ax = a.x + a.w / 2;
    const ay = a.y + a.h / 2;
    const bx = b.x + b.w / 2;
    const by = b.y + b.h / 2;
    const onFront = Math.hypot(source.x - ax, source.y - ay) <=
      Math.hypot(source.x - bx, source.y - by);
    const dx = onFront ? bx - ax : ax - bx;
    const dy = onFront ? by - ay : ay - by;
    const copy = structuredClone(source);
    copy.id = uid("obj");
    copy.name = `${source.name} (outro lado)`;
    copy.x += dx;
    copy.y += dy;
    copy.locked = false;
    delete copy.groupId;
    p.objects.push(copy);
    newIds.push(copy.id);
  }
  return newIds;
}

export function projectAssetIds(p: Project): string[] {
  const ids = new Set<string>();
  for (const v of p.variants) for (const a of v.papers) if (a) ids.add(a);
  for (const o of p.objects) if (o.type === "image") ids.add(o.assetId);
  for (const part of p.template.parts) if (part.maskAssetId) ids.add(part.maskAssetId);
  return [...ids];
}

export function projectFonts(p: Project): string[] {
  return [
    ...new Set(
      p.objects.filter((o): o is TextObject => o.type === "text").map((o) => o.fontFamily),
    ),
  ];
}

/** Fills missing fields of projects saved by older versions. */
export function migrateProject(raw: Project): Project {
  const base = newProject(raw.template, raw.name);
  // A fonte definitiva agora é o par de PDFs vetoriais da Diane (tampa e
  // base). Substituir qualquer contorno anterior da caixinha, preservando os
  // elementos proporcionalmente às duas planificações e suas estampas.
  const oldParts = raw.template.parts;
  const officialCaixa = raw.template.id === "builtin:caixa-duas-folhas"
    ? builtinTemplates().find((t) => t.id === "builtin:caixa-duas-folhas")
    : undefined;
  const legacyCaixa = !!officialCaixa && oldParts.length === 2 &&
    oldParts[0]?.d !== officialCaixa.parts[0]?.d;
  const replacement = legacyCaixa ? officialCaixa : undefined;
  const scale = legacyCaixa ? raw.moldScale || oldParts[0]!.w / 192 : 1;
  const correctedParts = replacement?.parts.map((part) => ({
    ...part,
    x: part.x * scale,
    y: part.y * scale,
    w: part.w * scale,
    h: part.h * scale,
  }));
  const correctedTemplate = correctedParts
    ? { ...raw.template, name: replacement!.name, parts: correctedParts }
    : raw.template;
  const correctedObjects = correctedParts
    ? raw.objects.map((object) => {
        const i = object.clipPartIndex === 1 || object.x >= oldParts[1]!.x ? 1 : 0;
        const before = oldParts[i]!;
        const after = correctedParts[i]!;
        return {
          ...object,
          x: after.x + (object.x - before.x) * after.w / before.w,
          y: after.y + (object.y - before.y) * after.h / before.h,
        };
      })
    : raw.objects;
  // Critical: do not reset saved independent pieces to "layers". That made
  // Frasqueira's lid show the body's background and re-enabled the old
  // duplicate-down effect on every reopened project.
  const independentParts = isTwoSidedTemplate(raw.template) ||
    (raw.template.id === "builtin:frasqueira-a3" && raw.template.parts.length === 2);
  const migrated: Project = {
    ...base,
    ...raw,
    template: correctedTemplate,
    objects: correctedObjects,
    marks: { ...base.marks, ...raw.marks },
    print: {
      ...base.print, ...raw.print,
      ...(legacyCaixa ? { orientation: "landscape" as const, items: [] } : {}),
    },
    split: { ...base.split, ...raw.split, mode: raw.template.id === "builtin:caixa-duas-folhas" ? "caixa-duas-folhas" : independentParts ? "parts" : raw.split?.mode ?? base.split.mode },
    // Every mold can use the repeat-down button. Existing projects that used
    // it before the slot selector was introduced repeat Papel 1 by default.
    mirrorDown: !!raw.mirrorDown,
    mirrorDownSlot: raw.mirrorDownSlot ?? 0,
    mirrorUp: !!raw.mirrorUp,
    mirrorUpSlot: raw.mirrorUpSlot ?? 0,
    repeatSides: [...(raw.repeatSides ?? [false, false, false])] as [boolean, boolean, boolean],
    variants: raw.variants?.length
      ? raw.variants.map((v) => ({
          ...v,
          paperColors: [0, 1, 2].map((slot) => {
            const color = v.paperColors?.[slot];
            return typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color) ? color : null;
          }) as Variant["paperColors"],
          hiddenObjects: v.hiddenObjects ?? [],
        }))
      : base.variants,
    activeVariantId: raw.activeVariantId ?? raw.variants?.[0]?.id ?? base.activeVariantId,
  };
  // Ordem das camadas dos papéis (padrão: base embaixo, 2 e 3 por cima) e
  // conversão única dos offsets para a âncora do molde — sem ela, um projeto
  // salvo com o molde fora da origem abriria com os papéis deslocados.
  migrated.paperOrder = raw.paperOrder ?? [0, 1, 2];
  migratePaperAnchor(migrated);
  return migrated;
}

/** Geometria original de uma parte, para girar a partir do original (sem acumular erro). */
export interface PartRotationOrigin {
  x: number;
  y: number;
  w: number;
  h: number;
  d?: string | undefined;
  guideD?: string | undefined;
  vb: [number, number, number, number];
}

/**
 * Gira a geometria de uma parte em passos de 90° (horário) em torno do centro
 * da própria parte: o desenho (d), a guia (guideD) e o viewBox giram de
 * verdade, e largura/altura trocam nos passos ímpares. O centro da parte fica
 * no mesmo lugar. Partes sem desenho vetorial (só máscara) não giram.
 */
export function rotatedPart(
  orig: PartRotationOrigin,
  steps: number,
): { d: string; guideD?: string; vb: [number, number, number, number]; w: number; h: number } | null {
  if (!orig.d) return null;
  const s = (((steps % 4) + 4) % 4);
  if (s === 0) return { d: orig.d, guideD: orig.guideD, vb: orig.vb, w: orig.w, h: orig.h };
  const [bx, by, bw, bh] = orig.vb;
  const cx = bx + bw / 2;
  const cy = by + bh / 2;
  const rad = (s * 90 * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const m: Matrix = [cos, sin, -sin, cos, cx - (cos * cx - sin * cy), cy - (sin * cx + cos * cy)];
  const odd = s % 2 === 1;
  return {
    d: transformPathData(orig.d, m),
    guideD: orig.guideD ? transformPathData(orig.guideD, m) : undefined,
    vb: odd ? [cx - bh / 2, cy - bw / 2, bh, bw] : [bx, by, bw, bh],
    w: odd ? orig.h : orig.w,
    h: odd ? orig.w : orig.h,
  };
}

/**
 * Gira o molde em passos de 90° (horário), de verdade: cada parte gira o
 * desenho em torno do próprio centro (largura/altura trocam), os centros das
 * partes orbitam em torno do centro do molde, a arte (papéis) gira junto e
 * os objetos giram junto. A rotação fica salva na parte (desenho + tamanho),
 * então vale na impressão. Antes só os centros orbitavam — numa parte só o
 * centro é o centro do molde e não se mexia nada, por isso a setinha de
 * rotação não girava nada.
 */
export function rotateProjectMold(p: Project, angleDeg = 90) {
  const steps = Math.round(angleDeg / 90);
  if (steps === 0) return;
  const angle = steps * 90;
  p.moldRotation = (((p.moldRotation ?? 0) + angle) % 360 + 360) % 360;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const part of p.template.parts) {
    minX = Math.min(minX, part.x);
    minY = Math.min(minY, part.y);
    maxX = Math.max(maxX, part.x + part.w);
    maxY = Math.max(maxY, part.y + part.h);
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  for (const part of p.template.parts) {
    // 1) o centro da parte orbita em torno do centro do molde.
    const pcx = part.x + part.w / 2;
    const pcy = part.y + part.h / 2;
    const ncx = cx + (pcx - cx) * cos - (pcy - cy) * sin;
    const ncy = cy + (pcx - cx) * sin + (pcy - cy) * cos;
    // 2) o desenho gira em torno do centro da própria parte.
    const rot = rotatedPart(part, steps);
    if (rot) {
      part.d = rot.d;
      part.guideD = rot.guideD;
      part.vb = rot.vb;
      part.w = rot.w;
      part.h = rot.h;
    }
    part.x = ncx - part.w / 2;
    part.y = ncy - part.h / 2;
  }

  // A arte gira junto com o molde.
  for (const slot of p.papers) {
    slot.rotation = (((slot.rotation ?? 0) + angle) % 360 + 360) % 360;
  }

  for (const o of p.objects) {
    const nx = cx + (o.x - cx) * cos - (o.y - cy) * sin;
    const ny = cy + (o.x - cx) * sin + (o.y - cy) * cos;
    o.x = nx;
    o.y = ny;
    o.rotation = (((o.rotation + angle) % 360) + 360) % 360;
  }
}

export function setProjectMoldRotation(p: Project, targetDeg: number) {
  p.moldRotation ??= 0;
  const delta = targetDeg - p.moldRotation;
  if (Math.abs(delta) < 1e-5) return;
  rotateProjectMold(p, delta);
}

export function centerProjectMold(p: Project) {
  const sheet = sheetSize(p);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const part of p.template.parts) {
    minX = Math.min(minX, part.x);
    minY = Math.min(minY, part.y);
    maxX = Math.max(maxX, part.x + part.w);
    maxY = Math.max(maxY, part.y + part.h);
  }
  const moldW = maxX - minX;
  const moldH = maxY - minY;
  const targetX = (sheet.w - moldW) / 2;
  const targetY = (sheet.h - moldH) / 2;
  const dx = targetX - minX;
  const dy = targetY - minY;

  for (const part of p.template.parts) {
    part.x += dx;
    part.y += dy;
  }
  for (const o of p.objects) {
    o.x += dx;
    o.y += dy;
  }
}


