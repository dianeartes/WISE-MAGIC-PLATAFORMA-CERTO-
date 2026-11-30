import { create } from "zustand";
import { getModel, type MugBody, type MugColors, type MugModelId, type PrintSpec } from "@/lib/mug/models";

export type PanelId =
  | "modelos"
  | "arquivos"
  | "biblioteca"
  | "papeis"
  | "elementos"
  | "textos"
  | "fundos"
  | "camadas"
  | "cores"
  | "projetos"
  | "ia";

export interface UserFile {
  id: string;
  name: string;
  src: string; // data URL (local) or signed URL (cloud)
  width: number;
  height: number;
  kind: "imagem" | "papel";
  storagePath?: string;
}

export interface SelectionInfo {
  id: string;
  type: string;
  name: string;
  locked: boolean;
  opacity: number;
  isText: boolean;
  isImage: boolean;
  text?: {
    text: string;
    fontFamily: string;
    fontSize: number;
    fill: string;
    stroke: string;
    strokeWidth: number;
    shadow: boolean;
    shadowColor: string;
    curve: number;
    charSpacing: number;
    textAlign: string;
    fontWeight: string | number;
    fontStyle: string;
  };
  image?: { dpi: number; mask: string; crop: { l: number; t: number; r: number; b: number } };
  fill?: string;
}

export interface LayerInfo {
  id: string;
  name: string;
  type: string;
  locked: boolean;
  visible: boolean;
}

export interface PatternState {
  src: string;
  scale: number;
  offsetX: number;
  offsetY: number;
  mirror: boolean;
}

interface StudioState {
  modelId: MugModelId;
  body: MugBody;
  spec: PrintSpec;
  colors: MugColors;
  magicReveal: number; // 0..1 (magic mug only)
  projectName: string;
  projectId: string | null;
  activePanel: PanelId;
  selection: SelectionInfo | null;
  layers: LayerInfo[];
  canUndo: boolean;
  canRedo: boolean;
  bgColor: string | null;
  pattern: PatternState | null;
  showSeams: boolean;
  showGuides: boolean;
  files: UserFile[];
  narrationUrl: string | null;
  dirty: boolean;

  setModel: (id: MugModelId) => void;
  setBody: (b: Partial<MugBody>) => void;
  setSpec: (s: Partial<PrintSpec>) => void;
  setColors: (c: Partial<MugColors>) => void;
  set: (p: Partial<StudioState>) => void;
}

const initial = getModel("trad-325");

export const useStudio = create<StudioState>((set) => ({
  modelId: initial.id,
  body: { ...initial.body },
  spec: { ...initial.print },
  colors: { ...initial.defaultColors },
  magicReveal: 1,
  projectName: "Minha caneca",
  projectId: null,
  activePanel: "modelos",
  selection: null,
  layers: [],
  canUndo: false,
  canRedo: false,
  bgColor: null,
  pattern: null,
  showSeams: false,
  showGuides: true,
  files: [],
  narrationUrl: null,
  dirty: false,

  setModel: (id) => {
    const m = getModel(id);
    set({ modelId: id, body: { ...m.body }, spec: { ...m.print }, colors: { ...m.defaultColors }, magicReveal: m.magic ? 0.35 : 1 });
  },
  setBody: (b) => set((s) => ({ body: { ...s.body, ...b } })),
  setSpec: (sp) => set((s) => ({ spec: { ...s.spec, ...sp } })),
  setColors: (c) => set((s) => ({ colors: { ...s.colors, ...c } })),
  set: (p) => set(p),
}));
