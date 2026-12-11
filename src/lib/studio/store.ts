import { create } from "zustand";
import type { Project, SlotId } from "./types";

export interface HistoryEntry {
  label: string;
  project: Project;
  at: number;
}

const MAX_HISTORY = 80;

export type PanelTab =
  | "gabarito"
  | "meu-gabarito"
  | "formato"
  | "imagem"
  | "kits"
  | "variacoes"
  | "camada"
  | "objeto"
  | "texto"
  | "costura";

interface EditorState {
  project: Project | null;
  past: HistoryEntry[];
  future: HistoryEntry[];
  lastLabel: string | null;
  lastMergeKey: string | null;
  lastAt: number;
  gestureStart: Project | null;

  selection: string[];
  selectedSlot: SlotId | null;
  activeSlot: SlotId;
  powerclip: boolean;
  moldResizeMode: boolean;
  frameResizeMode: boolean;
  selectedPrintItem: string | null;

  tab: PanelTab;
  panelOpen: boolean;
  view: "art" | "print";
  showGrid: boolean;
  showRulers: boolean;
  snap: boolean;
  fitTick: number;
  zoomCmd: { tick: number; factor: number };
  zoomPct: number;

  load: (p: Project) => void;
  /** Apply a change and record it in the history. */
  update: (label: string, fn: (draft: Project) => void, mergeKey?: string) => void;
  /** Change without history (used while dragging). */
  live: (fn: (draft: Project) => void) => void;
  /** Descarrega o rascunho do arraste no projeto (usado antes de salvar
   *  ao fechar/esconder a página, para o último arraste não se perder). */
  flushLive: () => void;
  beginGesture: () => void;
  endGesture: (label: string) => void;
  undo: () => void;
  redo: () => void;
  jumpTo: (index: number) => void;

  select: (ids: string[]) => void;
  selectSlot: (slot: SlotId | null) => void;
  setActiveSlot: (slot: SlotId) => void;
  setPowerclip: (on: boolean) => void;
  setMoldResizeMode: (on: boolean) => void;
  setFrameResizeMode: (on: boolean) => void;
  setTab: (tab: PanelTab) => void;
  setPanelOpen: (open: boolean) => void;
  setView: (v: "art" | "print") => void;
  toggle: (k: "showGrid" | "showRulers" | "snap") => void;
  requestFit: () => void;
  requestZoom: (factor: number) => void;
  setZoomPct: (z: number) => void;
  selectPrintItem: (id: string | null) => void;
}

const clone = (p: Project) => structuredClone(p);

export const useEditor = create<EditorState>((set, get) => {
  /** Rascunho do arraste: as mutações de `live` se acumulam aqui e só viram
   *  um projeto novo 1× por quadro — antes cada movimento do mouse clonava
   *  o projeto inteiro (structuredClone dos `d` gigantes do molde) e
   *  re-renderizava o editor inteiro, e o arraste travava. */
  let pendingLive: Project | null = null;
  let pendingLiveRaf = 0;
  const flushLive = () => {
    if (pendingLiveRaf) { cancelAnimationFrame(pendingLiveRaf); pendingLiveRaf = 0; }
    if (pendingLive) { set({ project: pendingLive }); pendingLive = null; }
  };
  const discardLive = () => {
    if (pendingLiveRaf) { cancelAnimationFrame(pendingLiveRaf); pendingLiveRaf = 0; }
    pendingLive = null;
  };
  return {
  project: null,
  past: [],
  future: [],
  lastLabel: null,
  lastMergeKey: null,
  lastAt: 0,
  gestureStart: null,
  selection: [],
  selectedSlot: null,
  activeSlot: 0,
  powerclip: false,
  moldResizeMode: false,
  frameResizeMode: false,
  selectedPrintItem: null,
  tab: "imagem",
  panelOpen: true,
  view: "art",
  showGrid: false,
  showRulers: true,
  snap: true,
  fitTick: 0,
  zoomCmd: { tick: 0, factor: 1 },
  zoomPct: 100,

  load: (p) => {
    flushLive();
    set({
      project: p,
      past: [],
      future: [],
      selection: [],
      selectedSlot: null,
      powerclip: false,
      moldResizeMode: false,
      frameResizeMode: false,
      lastMergeKey: null,
      fitTick: get().fitTick + 1,
    });
  },

  update: (label, fn, mergeKey) => {
    flushLive();
    const cur = get().project;
    if (!cur) return;
    const next = clone(cur);
    fn(next);
    next.updatedAt = Date.now();
    const now = Date.now();
    const merge = mergeKey && get().lastMergeKey === mergeKey && now - get().lastAt < 1500;
    set((s) => ({
      project: next,
      past: merge ? s.past : [...s.past, { label, project: cur, at: now }].slice(-MAX_HISTORY),
      future: [],
      lastLabel: label,
      lastMergeKey: mergeKey ?? null,
      lastAt: now,
    }));
  },

  live: (fn) => {
    const cur = get().project;
    if (!cur) return;
    if (!pendingLive) pendingLive = clone(cur);
    fn(pendingLive);
    pendingLive.updatedAt = Date.now();
    if (!pendingLiveRaf) {
      pendingLiveRaf = requestAnimationFrame(() => {
        pendingLiveRaf = 0;
        if (pendingLive) { set({ project: pendingLive }); pendingLive = null; }
      });
    }
  },

  flushLive: () => flushLive(),

  beginGesture: () => set({ gestureStart: get().project }),

  endGesture: (label) => {
    flushLive();
    const start = get().gestureStart;
    const cur = get().project;
    set({ gestureStart: null });
    if (!start || !cur) return;
    // Comparar por referência basta: `live`/`update` sempre criam um
    // projeto NOVO (structuredClone), então se a referência não mudou,
    // nada mudou. Antes isto era `JSON.stringify` dos dois projetos
    // inteiros — com o caminho gigante do molde em PDF, cada clique
    // travava a tela por um tempo ao soltar o botão.
    // (Um gesto que chamou `live` sem mudar nenhum valor — ex. arrastar
    // e voltar ao mesmo lugar — registra um passo de desfazer vazio;
    // inofensivo.)
    if (start === cur) return;
    set((s) => ({
      past: [...s.past, { label, project: start, at: Date.now() }].slice(-MAX_HISTORY),
      future: [],
      lastMergeKey: null,
    }));
  },

  undo: () => {
    discardLive();
    const { past, project } = get();
    if (!past.length || !project) return;
    const prev = past[past.length - 1]!;
    set((s) => ({
      project: prev.project,
      past: s.past.slice(0, -1),
      future: [{ label: prev.label, project, at: Date.now() }, ...s.future],
      lastMergeKey: null,
    }));
  },

  redo: () => {
    discardLive();
    const { future, project } = get();
    if (!future.length || !project) return;
    const nxt = future[0]!;
    set((s) => ({
      project: nxt.project,
      future: s.future.slice(1),
      past: [...s.past, { label: nxt.label, project, at: Date.now() }],
      lastMergeKey: null,
    }));
  },

  /** Jump so that the project equals the state *before* past[index] was applied. */
  jumpTo: (index) => {
    discardLive();
    const { past } = get();
    const steps = past.length - index;
    for (let i = 0; i < steps; i++) get().undo();
  },

  select: (ids) =>
    set({
      selection: ids,
      selectedSlot: ids.length ? null : get().selectedSlot,
      powerclip: ids.length ? false : get().powerclip,
    }),
  selectSlot: (slot) =>
    set({
      selectedSlot: slot,
      selection: [],
      frameResizeMode: false,
      activeSlot: slot ?? get().activeSlot,
      // selecting a paper puts it straight into "edit inside the mold"
      powerclip: slot !== null,
    }),
  setActiveSlot: (slot) => set({ activeSlot: slot }),
  setPowerclip: (on) =>
    set({
      powerclip: on,
      selection: on ? [] : get().selection,
      selectedSlot: on ? (get().selectedSlot ?? get().activeSlot) : null,
    }),
  setMoldResizeMode: (on) => {
    // Molde travado: não entra no modo de redimensionar o molde.
    // Sair do modo continua liberado.
    if (on && get().project?.moldLocked) return;
    set({
      moldResizeMode: on,
      frameResizeMode: false,
      selection: on ? [] : get().selection,
      selectedSlot: on ? null : get().selectedSlot,
      powerclip: on ? false : get().powerclip,
      view: on ? "art" : get().view,
    });
  },
  setFrameResizeMode: (on) =>
    set({
      frameResizeMode: on,
      moldResizeMode: false,
      selection: on ? [] : get().selection,
      selectedSlot: on ? null : get().selectedSlot,
      powerclip: on ? false : get().powerclip,
      view: "art",
    }),
  setTab: (tab) =>
    set({
      tab,
      moldResizeMode: false,
      frameResizeMode: false,
      panelOpen: true,
      // Keep the actual art and its physical sheet visible while choosing A4/A3/custom.
      // The print layout is entered explicitly from the Formato panel.
      view: "art",
    }),
  setPanelOpen: (open) => set({ panelOpen: open }),
  setView: (v) => set({
    view: v,
    moldResizeMode: v === "print" ? false : get().moldResizeMode,
    frameResizeMode: v === "print" ? false : get().frameResizeMode,
  }),
  toggle: (k) => set({ [k]: !get()[k] } as Partial<EditorState>),
  requestFit: () => set({ fitTick: get().fitTick + 1 }),
  requestZoom: (factor) => set({ zoomCmd: { tick: get().zoomCmd.tick + 1, factor } }),
  setZoomPct: (z) => set({ zoomPct: z }),
  selectPrintItem: (id) => set({ selectedPrintItem: id }),
};
});
