import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Check,
  Copy as CopyIcon,
  Eye,
  FileDown,
  FileImage,
  FolderOpen,
  FolderArchive,
  Hash,
  History,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Maximize,
  Minus,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Redo2,
  Ruler,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { loadImages } from "@/lib/studio/assets";
import { projectsDb } from "@/lib/studio/db";
import { makeThumbnail } from "@/lib/studio/exporter";
import { ensureFonts, registerStoredFonts } from "@/lib/studio/fonts";
import {
  duplicateObjectsToOtherSide,
  migrateProject,
  projectAssetIds,
  projectFonts,
} from "@/lib/studio/project";
import { arrangePrint } from "@/lib/studio/print-actions";
import { clearMeasureCache } from "@/lib/studio/render";
import { useEditor, type PanelTab } from "@/lib/studio/store";
import { artboardSize, isTwoSidedTemplate } from "@/lib/studio/templates";
import type { SheetKind, SlotId } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { ExportDialog, type ExportKind } from "./ExportDialog";
import { PreviewDialog } from "./PreviewDialog";
import { PrintStage } from "./PrintStage";
import { StageCanvas } from "./StageCanvas";
import { CosturaPanel } from "./panels/CosturaPanel";
import { ImagePanel } from "./panels/ImagePanel";
import { KitsPanel } from "./panels/KitsPanel";
import { LayersPanel, deleteObjects, duplicateObjects } from "./panels/LayersPanel";
import { MyTemplatesPanel } from "./panels/MyTemplatesPanel";
import { ObjectPanel } from "./panels/ObjectPanel";
import { PrintPanel } from "./panels/PrintPanel";
import { TemplatePanel } from "./panels/TemplatePanel";
import { TextPanel } from "./panels/TextPanel";
import { VariationsPanel } from "./panels/VariationsPanel";

const RAIL: { tab: PanelTab; label: string; icon: typeof LayoutGrid }[] = [
  { tab: "gabarito", label: "Gabarito", icon: LayoutGrid },
  { tab: "meu-gabarito", label: "Meu gabarito", icon: FolderOpen },
  { tab: "formato", label: "Formato", icon: Hash },
  { tab: "imagem", label: "Imagem", icon: ImageIcon },
  { tab: "variacoes", label: "Variações", icon: CopyIcon },
  { tab: "camada", label: "Camada", icon: Layers },
  { tab: "objeto", label: "Objeto", icon: SlidersHorizontal },
  { tab: "texto", label: "Texto", icon: Type },
  { tab: "costura", label: "Costura", icon: Ruler },
];

function PanelBody({ tab }: { tab: PanelTab }) {
  switch (tab) {
    case "gabarito":
      return <TemplatePanel />;
    case "meu-gabarito":
      return <MyTemplatesPanel />;
    case "formato":
      return <PrintPanel />;
    case "imagem":
    case "kits":
      return <ImagePanel />;
    case "variacoes":
      return <VariationsPanel />;
    case "camada":
      return <LayersPanel />;
    case "objeto":
      return <ObjectPanel />;
    case "texto":
      return <TextPanel />;
    case "costura":
      return <CosturaPanel />;
  }
}

export interface EditorProps {
  projectId: string;
  onBack?: () => void;
  onBackToWiseMagic?: () => void;
}

export function Editor({ projectId, onBack, onBackToWiseMagic }: EditorProps) {
  const project = useEditor((s) => s.project);
  const load = useEditor((s) => s.load);
  const tab = useEditor((s) => s.tab);
  const panelOpen = useEditor((s) => s.panelOpen);
  const moldResizeMode = useEditor((s) => s.moldResizeMode);
  const view = useEditor((s) => s.view);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");
  const [saved, setSaved] = useState<"saved" | "saving">("saved");
  const [exportKind, setExportKind] = useState<ExportKind | null>(null);
  const [preview, setPreview] = useState(false);

  // load project
  useEffect(() => {
    let alive = true;
    setState("loading");
    (async () => {
      await registerStoredFonts();
      const rec = await projectsDb.get(projectId);
      if (!alive) return;
      if (!rec) return setState("missing");
      const p = migrateProject(rec);
      await Promise.all([loadImages(projectAssetIds(p)), ensureFonts(projectFonts(p), 2500)]);
      clearMeasureCache();
      if (!alive) return;
      load(p);
      setState("ready");
    })();
    return () => {
      alive = false;
    };
  }, [projectId, load]);

  // autosave (local, includes thumbnail)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  const saveProjectNow = useCallback(async () => {
    // Descarrega o rascunho do arraste antes de salvar: sem isto, fechar
    // a página no meio de um arraste perdia o último movimento.
    useEditor.getState().flushLive();
    const p = useEditor.getState().project;
    if (!p) return;
    let thumbnail: string | undefined;
    try {
      thumbnail = makeThumbnail(p);
    } catch {
      thumbnail = undefined;
    }
    await projectsDb.put({ ...p, thumbnail });
    if (mountedRef.current) setSaved("saved");
  }, []);
  useEffect(() => {
    if (state !== "ready" || !project) return;
    setSaved("saving");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void saveProjectNow(), 700);
  }, [project, state, saveProjectNow]);

  // Salva na hora ao esconder/fechar a página e ao sair do editor: o
  // autosave com espera de 700ms podia não disparar a tempo e o trabalho
  // sumia ao voltar para a página.
  useEffect(() => {
    const onHidden = () => {
      if (document.hidden) {
        if (timer.current) clearTimeout(timer.current);
        void saveProjectNow();
      }
    };
    const onPageHide = () => {
      if (timer.current) clearTimeout(timer.current);
      void saveProjectNow();
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", onPageHide);
      if (timer.current) clearTimeout(timer.current);
      void saveProjectNow();
    };
  }, [saveProjectNow]);

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable=true]")) return;
      const st = useEditor.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        st.redo();
      } else if (mod && e.key.toLowerCase() === "d" && st.selection.length) {
        e.preventDefault();
        duplicateObjects(st.selection);
      } else if ((e.key === "Delete" || e.key === "Backspace") && st.selection.length) {
        e.preventDefault();
        deleteObjects(st.selection);
      } else if (
        (e.key === "Delete" || e.key === "Backspace") &&
        st.selectedSlot !== null &&
        st.project?.variants.find((v) => v.id === st.project!.activeVariantId)?.papers[st.selectedSlot]
      ) {
        e.preventDefault();
        const slot = st.selectedSlot;
        st.update("Apagar estampa selecionada", (d) => {
          d.variants.find((v) => v.id === d.activeVariantId)!.papers[slot] = null;
        });
        st.selectSlot(null);
      } else if (e.key === "Escape") {
        if (st.powerclip) st.setPowerclip(false);
        else {
          st.select([]);
          st.selectSlot(null);
        }
      } else if (e.key.startsWith("Arrow") && st.selection.length) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        st.update(
          "Mover com o teclado",
          (d) =>
            d.objects.forEach((o) => {
              if (st.selection.includes(o.id) && !o.locked) {
                o.x += dx;
                o.y += dy;
              }
            }),
          "nudge",
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (state === "missing") {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background p-6 text-center">
        <h1 className="text-2xl font-bold">Projeto não encontrado neste aparelho</h1>
        <p className="max-w-md text-sm text-muted-foreground">
          Os projetos ficam guardados no navegador onde foram criados. Para trazer de outro
          aparelho, use “Importar projeto”.
        </p>
        <Button variant="brand" onClick={() => onBack?.()}>
          Ir para Meus projetos
        </Button>
      </div>
    );
  }

  if (state === "loading" || !project) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background text-muted-foreground">
        <Loader2 className="mr-2 animate-spin" /> Abrindo seu projeto…
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <TopBar
        saved={saved}
        onExport={setExportKind}
        onPreview={() => setPreview(true)}
        onBack={onBack}
        onBackToWiseMagic={onBackToWiseMagic}
      />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* rail */}
        <nav aria-label="Ferramentas de edição" className="studio-nav-rail order-3 flex shrink-0 gap-1 overflow-x-auto overscroll-x-contain border-t border-purple-950/60 bg-[#0c0617] px-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] pt-1.5 md:order-1 md:w-[84px] md:flex-col md:overflow-y-auto md:overflow-x-hidden md:border-r md:border-purple-900/40 md:border-t-0 md:py-3 md:px-2">
          {RAIL.map(({ tab: t, label, icon: Icon }) => {
            const active = tab === t && panelOpen;
            return (
              <button
                key={t}
                aria-pressed={active}
                onClick={() => {
                  const st = useEditor.getState();
                  if (st.tab === t && st.panelOpen) st.setPanelOpen(false);
                  else st.setTab(t);
                }}
                className={cn(
                  "relative flex min-w-[72px] flex-col items-center gap-1.5 rounded-2xl p-2 text-[10.5px] font-semibold leading-tight transition-all md:min-w-0 cursor-pointer border",
                  active
                    ? "border-2 border-[#ff2a85] bg-[#1d0730] text-white shadow-[0_0_20px_rgba(255,42,133,0.45)]"
                    : "border-transparent text-zinc-400 hover:bg-white/5 hover:text-white",
                )}
              >
                {active && (
                  <span className="absolute -left-2 top-1/2 hidden h-9 w-1.5 -translate-y-1/2 rounded-r-full bg-[#ff2a85] shadow-[0_0_12px_rgba(255,42,133,0.9)] md:block" />
                )}
                <Icon className={cn("size-5 transition-transform", active ? "text-[#ff2a85] scale-110" : "text-zinc-400")} />
                <span className="text-center font-bold">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* panel */}
        {panelOpen && (
          <aside className="studio-panel-aside order-2 h-[min(38dvh,300px)] min-h-0 shrink-0 overflow-y-auto overscroll-contain border-t border-purple-950/60 bg-[#10081d] px-3.5 pb-5 pt-2 md:h-auto md:w-[380px] md:border-r md:border-purple-900/40 md:border-t-0 md:px-4 md:pt-4">
            <div className="sticky -top-2 z-10 mb-2 flex justify-between gap-2 border-b border-purple-900/30 bg-[#10081d]/95 py-2 backdrop-blur md:static md:justify-end md:border-0 md:bg-transparent md:py-0">
              <span className="truncate text-xs font-semibold md:hidden text-white">{RAIL.find((item) => item.tab === tab)?.label}</span>
              <button
                type="button"
                onClick={() => useEditor.getState().setPanelOpen(false)}
                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-400 hover:bg-white/5 hover:text-white transition cursor-pointer"
              >
                <PanelLeftClose className="size-3.5" /> Recolher painel
              </button>
            </div>
            <PanelBody tab={tab} />
          </aside>
        )}

        {/* stage */}
        <main className="relative order-1 min-h-0 flex-1 md:order-3">
          {view === "print" ? <PrintStage /> : <StageCanvas />}
          {!panelOpen && (
            <Button
              variant="soft"
              size="sm"
              className="absolute left-3 top-8 z-10 hidden md:inline-flex"
              onClick={() => useEditor.getState().setPanelOpen(true)}
            >
              <PanelLeftOpen /> Abrir painel
            </Button>
          )}
          {view === "art" && <StageToolbar />}
          {view === "art" && moldResizeMode && (
            <div className="pointer-events-none absolute left-1/2 top-2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-primary/50 bg-panel/95 px-2 py-1.5 shadow-card backdrop-blur md:left-auto md:right-3 md:top-3 md:translate-x-0">
              <span className="hidden text-xs font-semibold sm:inline">Puxe os cantos para redimensionar</span>
              <Button variant="brand" size="xs" className="pointer-events-auto" onClick={() => useEditor.getState().setMoldResizeMode(false)}>
                <Check /> Concluir
              </Button>
            </div>
          )}
          {view === "print" && (
            <Button
              variant="soft"
              size="sm"
              className="absolute bottom-3 left-3"
              onClick={() => useEditor.getState().setView("art")}
            >
              ← Voltar para a arte
            </Button>
          )}
        </main>
      </div>
      <ExportDialog
        open={!!exportKind}
        kind={exportKind ?? "pdf"}
        onOpenChange={(o) => !o && setExportKind(null)}
      />
      <PreviewDialog open={preview} onOpenChange={setPreview} />
    </div>
  );
}

function TopBar({
  saved,
  onExport,
  onPreview,
  onBack,
  onBackToWiseMagic,
}: {
  saved: "saved" | "saving";
  onExport: (k: ExportKind) => void;
  onPreview: () => void;
  onBack?: () => void;
  onBackToWiseMagic?: () => void;
}) {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const undo = useEditor((s) => s.undo);
  const redo = useEditor((s) => s.redo);
  const past = useEditor((s) => s.past);
  const future = useEditor((s) => s.future);
  const jumpTo = useEditor((s) => s.jumpTo);
  const [name, setName] = useState(project.name);
  useEffect(() => setName(project.name), [project.name]);

  return (
    <header className="studio-editor-header flex h-14 shrink-0 items-center gap-1 border-b border-purple-900/40 bg-[#0f071c] px-2 sm:gap-2 sm:px-2.5 md:px-3 text-white">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          title="Voltar para Meus Projetos"
          aria-label="Voltar para Meus Projetos"
          className="flex size-8 items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
        >
          <ArrowLeft className="size-4" />
        </button>
      )}
      <button
        type="button"
        onClick={onBack}
        className="flex shrink-0 items-center gap-2 cursor-pointer text-left mr-1"
        title="Meus projetos"
      >
        <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-600 to-pink-500 font-display text-sm font-black text-white shadow-[0_0_12px_rgba(236,72,153,0.4)]">
          SM
        </span>
        <span className="hidden font-display text-sm font-extrabold tracking-wide text-white lg:block">
          STUDIO DE MOLDES
        </span>
      </button>
      <div className="flex items-center gap-1 min-w-0 max-w-[320px]">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() =>
            name.trim() &&
            name !== project.name &&
            update("Renomear projeto", (d) => void (d.name = name.trim()))
          }
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="min-w-0 flex-1 truncate rounded-lg bg-transparent px-2 py-1 text-xs font-semibold text-white outline-none border border-transparent hover:border-purple-500/40 focus:border-purple-500/70 focus:bg-[#180c2e] sm:text-sm transition-all"
          aria-label="Nome do projeto"
        />
      </div>
      <span className="hidden shrink-0 items-center gap-1 text-[11px] text-zinc-400 sm:flex">
        {saved === "saving" ? (
          <Loader2 className="size-3 animate-spin text-pink-400" />
        ) : (
          <Check className="size-3 text-emerald-400" />
        )}
        {saved === "saving" ? "Salvando…" : "Salvo"}
      </span>

      <div className="ml-auto flex shrink-0 items-center gap-1.5">
        <Button
          variant="soft"
          size="icon-sm"
          className="sm:hidden"
          onClick={() => onExport("pdf")}
          aria-label="Salvar PDF"
          title="Salvar PDF"
        >
          <FileDown />
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="sm:hidden" aria-label="Mais ações" title="Mais ações">
              <MoreHorizontal />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="studio-moldes-portal w-52 space-y-1 border-border bg-[#120e1e] p-2 text-white shadow-2xl sm:hidden">
            <Button variant="ghost" size="sm" className="w-full justify-start" onClick={undo} disabled={!past.length}><Undo2 /> Desfazer</Button>
            <Button variant="ghost" size="sm" className="w-full justify-start" onClick={redo} disabled={!future.length}><Redo2 /> Refazer</Button>
            <Button variant="ghost" size="sm" className="w-full justify-start" onClick={onPreview}><Eye /> Visualizar</Button>
            <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => onExport("png")}><FileImage /> Salvar PNG</Button>
            <Button variant="ghost" size="sm" className="w-full justify-start" onClick={() => onExport("projeto")}><FolderArchive /> Salvar projeto</Button>
          </PopoverContent>
        </Popover>
        <div className="hidden items-center gap-0.5 sm:flex">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={undo}
          disabled={!past.length}
          aria-label="Desfazer"
          title="Desfazer (Ctrl+Z)"
        >
          <Undo2 />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={redo}
          disabled={!future.length}
          aria-label="Refazer"
          title="Refazer (Ctrl+Y)"
        >
          <Redo2 />
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Histórico"
              title="Histórico das alterações"
            >
              <History />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            align="end"
            className="studio-moldes-portal max-h-80 w-72 overflow-y-auto border-border bg-[#120e1e] p-2 text-white shadow-2xl"
          >
            <div className="eyebrow px-2 pb-2">Histórico</div>
            {past.length === 0 && (
              <p className="px-2 py-1 text-xs text-muted-foreground">Nenhuma alteração ainda.</p>
            )}
            {[...past]
              .map((h, i) => ({ h, i }))
              .reverse()
              .map(({ h, i }) => (
                <button
                  key={i}
                  onClick={() => jumpTo(i)}
                  className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs hover:bg-muted"
                >
                  <span className="truncate">{h.label}</span>
                  <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                    {new Date(h.at).toLocaleTimeString("pt-BR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </button>
              ))}
            {past.length > 0 && (
              <p className="px-2 pt-2 text-[10px] text-muted-foreground">
                Clique para voltar até antes daquela alteração.
              </p>
            )}
          </PopoverContent>
        </Popover>
        <span className="mx-1 hidden h-6 w-px bg-purple-900/50 sm:block" />
        <Button
          variant="ghost"
          size="sm"
          className="hidden sm:inline-flex text-zinc-300 hover:text-white hover:bg-white/10 rounded-xl"
          onClick={onPreview}
        >
          <Eye className="size-4" /> Visualizar
        </Button>
        <button
          type="button"
          onClick={() => onExport("pdf")}
          className="flex items-center gap-1.5 rounded-xl border border-purple-500/50 bg-[#1e0f38] hover:bg-[#2b154e] hover:border-pink-500/60 text-white font-bold text-xs uppercase px-3 py-1.5 shadow-[0_0_12px_rgba(168,85,247,0.25)] transition-all cursor-pointer"
        >
          <FileDown className="size-4 text-pink-400" /> <span className="hidden sm:inline">SALVAR</span> PDF
        </button>
        <button
          type="button"
          onClick={() => onExport("png")}
          className="hidden sm:flex items-center gap-1.5 rounded-xl border border-purple-500/50 bg-[#1e0f38] hover:bg-[#2b154e] hover:border-pink-500/60 text-white font-bold text-xs uppercase px-3 py-1.5 shadow-[0_0_12px_rgba(168,85,247,0.25)] transition-all cursor-pointer"
        >
          <FileImage className="size-4 text-purple-300" /> SALVAR PNG
        </button>
        <button
          type="button"
          onClick={() => onExport("projeto")}
          className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 hover:brightness-110 text-white font-bold text-xs uppercase px-3.5 py-1.5 shadow-[0_0_16px_rgba(236,72,153,0.45)] transition-all cursor-pointer"
        >
          <FolderArchive className="size-4" /> <span className="hidden md:inline">SALVAR PROJETO</span>
        </button>
        {onBackToWiseMagic && (
          <button
            type="button"
            onClick={onBackToWiseMagic}
            className="flex items-center gap-1.5 rounded-xl border border-pink-500/40 bg-pink-950/30 hover:bg-pink-600/30 text-white font-bold text-xs px-3 py-1.5 transition-all cursor-pointer ml-1"
            title="Voltar ao WiseMagic"
          >
            <ArrowLeft className="size-3.5" />
            <span className="hidden lg:inline">WiseMagic</span>
          </button>
        )}
        </div>
      </div>
    </header>
  );
}

function StageToolbar() {
  const zoomPct = useEditor((s) => s.zoomPct);
  const requestZoom = useEditor((s) => s.requestZoom);
  const requestFit = useEditor((s) => s.requestFit);
  const update = useEditor((s) => s.update);
  const moldResizeMode = useEditor((s) => s.moldResizeMode);
  const frameResizeMode = useEditor((s) => s.frameResizeMode);
  const setFrameResizeMode = useEditor((s) => s.setFrameResizeMode);
  const canUndo = useEditor((s) => s.past.length > 0);
  const setPowerclip = useEditor((s) => s.setPowerclip);
  const selectedSlot = useEditor((s) => s.selectedSlot);
  const activeSlot = useEditor((s) => s.activeSlot);
  const selection = useEditor((s) => s.selection);
  const project = useEditor((s) => s.project)!;
  const variant = project.variants.find((v) => v.id === project.activeVariantId)!;
  const centralMode = project.split.mode === "center-rect" || project.split.mode === "center-square";
  const mirrorSlot = project.split.mode === "parts"
    ? (selectedSlot !== null && selectedSlot < project.template.parts.length
        ? selectedSlot
        : activeSlot < project.template.parts.length ? activeSlot : 0)
    : 0;
  const mirrorThisPaper = !!project.mirrorDown &&
    (project.split.mode !== "parts" || (project.mirrorDownSlot ?? 0) === mirrorSlot);
  const mirrorUpThisPaper = !!project.mirrorUp &&
    (project.split.mode !== "parts" || (project.mirrorUpSlot ?? 0) === mirrorSlot);
  const sideSlot = (selectedSlot ?? activeSlot) as SlotId;
  const repeatThisPaper = !!project.repeatSides?.[sideSlot];
  const centeredImage = selection.length === 1
    ? project.objects.find((o) => o.id === selection[0] && o.type === "image")
    : null;

  const removeSelectedPaper = () => {
    if (selectedSlot === null || !variant.papers[selectedSlot]) return;
    update("Apagar estampa selecionada", (d) => {
      d.variants.find((v) => v.id === d.activeVariantId)!.papers[selectedSlot] = null;
    });
    useEditor.getState().selectSlot(null);
  };

  return (
    <>
      {!moldResizeMode && (
        <div className="absolute left-2 right-2 top-2 z-10 hidden sm:flex flex-wrap items-center gap-1.5 sm:left-3 sm:right-auto">
          <label className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-[#10081d]/95 px-2.5 py-1.5 text-xs font-semibold shadow-lg backdrop-blur text-white">
            Folha
            <select
              aria-label="Tamanho da folha visível na área de edição"
              value={project.print.sheet}
              onChange={(e) => {
                const kind = e.target.value as SheetKind;
                update("Escolher folha " + kind, (d) => void (d.print.sheet = kind));
                if (kind === "custom") useEditor.getState().setTab("formato");
              }}
              className="max-w-[130px] rounded-lg border border-purple-900/50 bg-[#1a0e30] px-2 py-1 text-xs text-white outline-none cursor-pointer"
            >
              <option value="A4">A4</option>
              <option value="A3">A3</option>
              <option value="custom">Personalizada</option>
              <option value="original">Tamanho original</option>
              <option value="plotter60">Plotter 61 cm</option>
              <option value="plotter100">Plotter 100 cm</option>
              <option value="plotter150">Bobina 150 cm</option>
            </select>
          </label>
          {project.print.sheet === "original" ? (
            <span className="rounded-xl border border-purple-500/30 bg-[#10081d]/95 px-3 py-1.5 text-xs text-zinc-400 shadow-lg backdrop-blur">
              Orientação automática
            </span>
          ) : (
            <div
              role="group"
              aria-label="Orientação da folha"
              className="flex items-center gap-1 rounded-xl border border-purple-500/40 bg-[#10081d]/95 px-2.5 py-1.5 text-xs shadow-lg backdrop-blur text-white"
            >
              <span className="mr-1 font-semibold text-zinc-300">Orientação</span>
              {(["portrait", "landscape"] as const).map((orientation) => (
                <button
                  key={orientation}
                  type="button"
                  aria-pressed={project.print.orientation === orientation}
                  onClick={() => {
                    if (project.print.orientation === orientation) return;
                    update(
                      orientation === "portrait" ? "Folha em retrato" : "Folha em paisagem",
                      (d) => {
                        d.print.orientation = orientation;
                        if (d.print.items.length) arrangePrint(d);
                      },
                    );
                    requestFit();
                  }}
                  className={cn(
                    "rounded-lg px-2 py-1 font-semibold transition-all cursor-pointer text-xs",
                    project.print.orientation === orientation
                      ? "bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-[0_0_12px_rgba(236,72,153,0.4)]"
                      : "text-zinc-400 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {orientation === "portrait" ? "Retrato ↕" : "Paisagem ↔"}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            className={cn(
              "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur transition-all cursor-pointer",
              mirrorThisPaper
                ? "border-pink-500/80 bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-[0_0_14px_rgba(236,72,153,0.4)]"
                : "border-purple-500/40 bg-[#10081d]/95 text-white hover:border-pink-500/50 hover:bg-[#1f0f3a]",
            )}
            title="Duplica apenas o papel digital para baixo, espelhado na vertical."
            aria-pressed={mirrorThisPaper}
            onClick={() =>
              update(
                mirrorThisPaper ? "Desativar duplicação da estampa" : "Duplicar estampa para baixo (espelhado)",
                (d) => {
                  d.mirrorDown = !mirrorThisPaper;
                  d.mirrorDownSlot = mirrorSlot;
                  if (d.mirrorDown) d.mirrorUp = false;
                },
              )
            }
          >
            <RotateCcw className="size-3.5" /> {mirrorThisPaper ? "Estampa embaixo ✓" : "Duplicar estampa embaixo (espelhado)"}
          </button>
          <button
            type="button"
            className={cn(
              "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur transition-all cursor-pointer",
              mirrorUpThisPaper
                ? "border-pink-500/80 bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-[0_0_14px_rgba(236,72,153,0.4)]"
                : "border-purple-500/40 bg-[#10081d]/95 text-white hover:border-pink-500/50 hover:bg-[#1f0f3a]",
            )}
            title="Duplica apenas o papel digital para cima, espelhado na vertical."
            aria-pressed={mirrorUpThisPaper}
            onClick={() =>
              update(
                mirrorUpThisPaper ? "Desativar duplicação da estampa" : "Duplicar estampa para cima (espelhado)",
                (d) => {
                  d.mirrorUp = !mirrorUpThisPaper;
                  d.mirrorUpSlot = mirrorSlot;
                  if (d.mirrorUp) d.mirrorDown = false;
                },
              )
            }
          >
            <RotateCw className="size-3.5" /> {mirrorUpThisPaper ? "Estampa em cima ✓" : "Duplicar estampa para cima (espelhado)"}
          </button>
          <button
            type="button"
            className={cn(
              "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur transition-all cursor-pointer",
              repeatThisPaper
                ? "border-pink-500/80 bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-[0_0_14px_rgba(236,72,153,0.4)]"
                : "border-purple-500/40 bg-[#10081d]/95 text-white hover:border-pink-500/50 hover:bg-[#1f0f3a]",
            )}
            title="Repete o papel selecionado lado a lado no molde, sem aumentar os desenhos."
            aria-pressed={repeatThisPaper}
            onClick={() => update(
              repeatThisPaper ? "Desativar duplicação lateral" : "Duplicar estampa para os lados",
              (d) => {
                d.repeatSides ??= [false, false, false];
                d.repeatSides[sideSlot] = !d.repeatSides[sideSlot];
              },
            )}
          >
            <CopyIcon className="size-3.5" /> {repeatThisPaper ? "Laterais duplicadas ✓" : "Duplicar estampa para os lados ↔"}
          </button>
        </div>
      )}
      <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-purple-500/40 bg-[#10081d]/95 p-1 shadow-lg backdrop-blur text-white sm:bottom-3 sm:left-auto sm:right-3 sm:translate-x-0">
        <button
          type="button"
          onClick={() => requestZoom(1 / 1.25)}
          aria-label="Diminuir zoom"
          className="flex size-7 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <Minus className="size-3.5" />
        </button>
        <span className="w-12 text-center font-mono text-xs">{Math.round(zoomPct / 3.78)}%</span>
        <button
          type="button"
          onClick={() => requestZoom(1.25)}
          aria-label="Aumentar zoom"
          className="flex size-7 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <Plus className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={requestFit}
          title="Ajustar visualização à tela"
          className="flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-lg text-zinc-300 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <Maximize className="size-3.5" /> <span className="hidden sm:inline">Ajustar</span>
        </button>
      </div>
      {!moldResizeMode && (
        <button
          type="button"
          disabled={project.moldLocked}
          className="absolute bottom-14 left-2 z-10 hidden sm:flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-[#10081d]/95 hover:border-pink-500/60 hover:bg-[#1f0f3a] px-3 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur sm:bottom-3 sm:left-3 cursor-pointer transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          title={project.moldLocked ? "Molde travado — destrave o molde para redimensionar." : "Ajustar as medidas do molde inteiro, mantendo as estampas, textos e imagens proporcionais."}
          onClick={() => useEditor.getState().setMoldResizeMode(true)}
        >
          <Maximize className="size-3.5 text-pink-400" /> Redimensionar molde + arte
        </button>
      )}
      {centralMode && !moldResizeMode && (
        <div className="pointer-events-auto absolute bottom-28 left-2 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-lilac/50 bg-panel/95 p-2 text-xs shadow-card backdrop-blur sm:bottom-16 sm:left-3">
          <span className="hidden font-semibold text-foreground lg:inline">
            {frameResizeMode ? "Puxe os cantos e as bordas da moldura" : "Retângulo central"}
          </span>
          <Button variant={frameResizeMode ? "brand" : "soft"} size="xs" onClick={() => setFrameResizeMode(!frameResizeMode)}>
            {frameResizeMode ? <Check /> : <Maximize />}
            {frameResizeMode ? "Concluir" : "Editar moldura"}
          </Button>
          <Button variant="ghost" size="xs" disabled={!canUndo} onClick={() => useEditor.getState().undo()}>
            <Undo2 /> Desfazer
          </Button>
          <Button
            variant="ghost"
            size="xs"
            className="text-destructive"
            onClick={() => {
              setFrameResizeMode(false);
              update("Apagar moldura central", (d) => void (d.split.mode = "single"));
            }}
          >
            <Trash2 /> Apagar moldura
          </Button>
        </div>
      )}
      <div className="pointer-events-none absolute left-1/2 top-[92px] flex -translate-x-1/2 flex-col items-center gap-2 sm:top-14">
        {selectedSlot !== null && variant.papers[selectedSlot] ? (
          <div className="pointer-events-auto flex max-w-[calc(100vw-1rem)] flex-wrap items-center justify-center gap-2 rounded-xl border border-lilac/60 bg-panel/95 px-3 py-2 text-xs shadow-glow backdrop-blur">
            <Wand2 className="size-4 text-lilac" />
            <span className="hidden sm:inline">
              {project.papers[selectedSlot].name} — arraste para mover, use os cantos para
              aumentar ou diminuir e ↻ para girar.
            </span>
            <span className="sm:hidden">Movendo a estampa</span>
            <Button variant="brand" size="xs" onClick={() => setPowerclip(false)}>
              <Check /> Concluir
            </Button>
            <Button variant="ghost" size="xs" className="text-destructive" onClick={removeSelectedPaper}>
              <Trash2 /> Apagar
            </Button>
          </div>
        ) : null}
        {selection.length > 0 && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-lilac/60 bg-panel/95 px-3 py-2 text-xs shadow-glow backdrop-blur">
            <span className="font-semibold text-foreground">
              {selection.length === 1 ? "Imagem ou texto selecionado" : `${selection.length} elementos selecionados`}
            </span>
            {centeredImage?.type === "image" && (
              <Button
                variant="soft"
                size="xs"
                title="Centraliza a imagem e reduz seu tamanho para caber em um quadrado no meio do molde, sem deformar."
                onClick={() => update("Centralizar imagem menor no molde", (d) => {
                  const image = d.objects.find((o) => o.id === centeredImage.id);
                  if (!image || image.type !== "image") return;
                  const ab = artboardSize(d.template);
                  const maxSide = Math.min(ab.w, ab.h) * 0.4;
                  const currentSide = Math.max(image.w, image.h);
                  const factor = currentSide > 0 ? Math.min(1, maxSide / currentSide) : 1;
                  image.w *= factor;
                  image.h *= factor;
                  image.x = ab.w / 2;
                  image.y = ab.h / 2;
                })}
              >
                □ Centralizar menor
              </Button>
            )}
            {isTwoSidedTemplate(project.template) && (
              <Button
                variant="soft"
                size="xs"
                title="Copia somente os elementos selecionados para a outra face do molde. A arte original fica onde está."
                onClick={() => {
                  let duplicated: string[] = [];
                  update("Duplicar elementos no outro lado do molde", (d) => {
                    duplicated = duplicateObjectsToOtherSide(d, selection);
                  });
                  if (duplicated.length) {
                    useEditor.getState().select(duplicated);
                    toast.success("Elemento duplicado no outro lado. Você pode reposicioná-lo.");
                  }
                }}
              >
                <CopyIcon /> Duplicar no outro lado
              </Button>
            )}
            {project.template.id === "builtin:frasqueira-a3" && project.template.parts.length === 2 && (
              <>
                <Button
                  variant="soft"
                  size="xs"
                  title="Coloca apenas o PNG/texto selecionado dentro do recorte curvo original da tampa, como PowerClip."
                  onClick={() => update("Encaixar elemento dentro da tampa", (d) => {
                    for (const o of d.objects) if (selection.includes(o.id)) {
                      o.clip = true;
                      o.clipPartIndex = 1;
                    }
                  })}
                >
                  Dentro da tampa
                </Button>
                <Button
                  variant="soft"
                  size="xs"
                  title="Aplica o elemento selecionado somente no corpo, sem vazar para a tampa."
                  onClick={() => update("Encaixar elemento no corpo", (d) => {
                    for (const o of d.objects) if (selection.includes(o.id)) {
                      o.clip = true;
                      o.clipPartIndex = 0;
                    }
                  })}
                >
                  Dentro do corpo
                </Button>
              </>
            )}
            <Button
              variant="soft"
              size="xs"
              title="Cria uma nova cópia apenas quando você clicar; a cópia mantém a posição editável."
              onClick={() => duplicateObjects(selection)}
            >
              <CopyIcon /> Duplicar selecionado
            </Button>
            <Button
              variant="ghost"
              size="xs"
              className="text-destructive"
              onClick={() => deleteObjects(selection)}
            >
              <Trash2 /> Apagar
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
