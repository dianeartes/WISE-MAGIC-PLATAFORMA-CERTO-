import { useEffect, useMemo, useState } from "react";
import { Search, Pencil, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useLibrary } from "@/lib/studio/library-store";
import { api as studioApi, toServerTemplate } from "@/lib/studio/api";
import { useAuth } from "@/auth/AuthContext";
import { builtinTemplates, isTwoSidedTemplate, TEMPLATE_CATEGORIES } from "@/lib/studio/templates";
import { useEditor } from "@/lib/studio/store";
import type { Template } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { fmtCm, fmtNum } from "@/lib/studio/id";
import {
  BLANK_TEMPLATE_ID,
  centerProjectMold,
  fitProjectMoldToA4,
  removeProjectTemplate,
  rotateProjectMold,
  scaleProjectMold,
} from "@/lib/studio/project";
import { arrangePrint, addPrintCopies } from "@/lib/studio/print-actions";
import { artboardSize } from "@/lib/studio/templates";
import { TemplateThumb } from "../TemplateThumb";
import { PanelHeader } from "../ui";
import { UploadTemplateDialog } from "./UploadTemplateDialog";

export function TemplateGrid({
  onPick,
  activeId,
  compact,
  // Renomear só na aba Gabarito: o mesmo grid é usado no Costura, nos
  // projetos e em "Meus gabaritos", e lá nada muda.
  showRename,
  onListChange,
}: {
  onPick: (t: Template) => void;
  activeId?: string;
  compact?: boolean;
  showRename?: boolean;
  onListChange?: (info: { cat: string; list: Template[]; allInCat: Template[] }) => void;
}) {
  const custom = useLibrary((s) => s.templates);
  const load = useLibrary((s) => s.load);
  useEffect(() => void load(), [load]);
  const [q, setQ] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null);
  const refreshTemplates = useLibrary((s) => s.refreshTemplates);
  // Molde da dona: a cliente vê e usa, mas não apaga (só a dona apaga).
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  const deleteTemplate = async (t: Template | null) => {
    if (!t) return;
    try {
      await studioApi.deleteTemplate({ id: t.id });
      await refreshTemplates();
      setDeleteTarget(null);
      toast.success(`Gabarito “${t.name}” apagado da biblioteca.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível apagar o gabarito.");
    }
  };
  // Renomear o cartão: só o nome muda, o molde continua igual. Mesma regra
  // do apagar — molde da dona só a dona renomeia.
  const renameTemplate = async (t: Template) => {
    const name = prompt("Novo nome do molde", t.name);
    if (!name?.trim() || name.trim() === t.name) return;
    try {
      await studioApi.saveTemplate({ template: toServerTemplate({ ...t, name: name.trim() }) });
      await refreshTemplates();
      toast.success(`Molde renomeado para “${name.trim()}”.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível renomear.");
    }
  };
  // Renomear a pasta: só o nome da pasta muda, os moldes dentro dela
  // continuam iguais e nenhum outro molde é tocado.
  const renameCategory = async (oldName: string) => {
    const name = prompt("Novo nome da pasta", oldName);
    if (!name?.trim() || name.trim() === oldName) return;
    const next = name.trim();
    // A cliente só renomeia as pastas dela; a pasta da dona só a dona
    // renomeia — o servidor também barra.
    const targets = custom.filter(
      (x) => (x.category || "Personalizados") === oldName && (isOwner || !x.sharedByOwner),
    );
    if (targets.length === 0) {
      toast.error("Só a dona pode renomear esta pasta.");
      return;
    }
    try {
      for (const t of targets) {
        await studioApi.saveTemplate({ template: toServerTemplate({ ...t, category: next }) });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível renomear a pasta.");
      return;
    }
    await refreshTemplates();
    setCat(next);
    toast.success(`Pasta “${oldName}” virou “${next}”.`);
  };
  const [cat, setCat] = useState<string>(
    activeId?.startsWith("builtin:tag-") || activeId?.startsWith("builtin:sacola-papel-") || activeId?.startsWith("builtin:caixa-presente-visor-") || activeId?.startsWith("builtin:caixinha-papel-") || activeId === "builtin:caixa-duas-folhas" ? "Papelaria Criativa" : "Todos",
  );
  const all = useMemo(() => {
    // A caixinha combinada era uma única miniatura que carregava dois moldes.
    // Ela permanece legível nos projetos antigos, mas deixa de ser uma opção
    // no catálogo: agora Tampa e Base são duas entradas independentes.
    const builtins = builtinTemplates().filter((t) => t.id !== "builtin:caixa-duas-folhas");
    const builtinIds = new Set(builtins.map((t) => t.id));
    // Não reintroduzir modelos que Diane pediu para retirar, mesmo se cópias
    // antigas estiverem salvas no banco local do navegador.
    const oldPortaCanetas = /^builtin:porta-canetas-(?:tampa-berco|encaixe)-(?:floral|sem-arte)$/;
    return [
      ...custom
        .filter((t) => !builtinIds.has(t.id) && !oldPortaCanetas.test(t.id) && t.id !== "builtin:sacola-papel-fundo-dobrado" && t.id !== "builtin:caixa-duas-folhas")
        .map((t) => ({ ...t, category: t.category || "Personalizados" })),
      ...builtins,
    ];
  }, [custom]);
  // A Papelaria fica sempre à vista e nunca é excluída do catálogo "Todos".
  const knownCats: Set<string> = new Set(TEMPLATE_CATEGORIES);
  const cats = [
    "Todos",
    "Papelaria Criativa",
    ...TEMPLATE_CATEGORIES.filter((c) => c !== "Papelaria Criativa" && all.some((t) => t.category === c)),
    // Categorias criadas pelo "Enviar molde" (ex.: "Capa de Vacina"): cada
    // molde enviado vira uma pasta com o nome dele, com as partes separadas dentro.
    ...[...new Set(all.map((t) => t.category))].filter(
      (c) => c !== "Papelaria Criativa" && !knownCats.has(c),
    ),
  ];
  const list = useMemo(
    () =>
      all.filter(
        (t) =>
          (cat === "Todos" || t.category === cat) && t.name.toLowerCase().includes(q.toLowerCase()),
      ),
    [all, cat, q],
  );
  // Avisa o pai (ex.: o botão "Puxar molde" do Costura) qual categoria
  // está escolhida e quais moldes estão visíveis — para o "Enviar todos".
  // O `allInCat` é a pasta inteira, sem o filtro da busca: o "Enviar todos"
  // puxa todos os gabaritos da pasta, mesmo que a busca esteja mostrando
  // só um deles na grade.
  const allInCat = useMemo(
    () => all.filter((t) => cat === "Todos" || t.category === cat),
    [all, cat],
  );
  useEffect(() => {
    onListChange?.({ cat, list, allInCat });
  }, [cat, list, allInCat, onListChange]);
  // O botão de renomear a pasta só aparece quando a pasta aberta é uma
  // pasta com gabaritos que a pessoa pode renomear (nunca em "Todos" e
  // nunca numa pasta só com moldes prontos que não são dela).
  const canRenameCategory =
    showRename &&
    cat !== "Todos" &&
    custom.some((t) => (t.category || "Personalizados") === cat && (isOwner || !t.sharedByOwner));

  return (
    <div>
      <div className="relative mb-3.5">
        <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-pink-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar molde…"
          className="h-10 w-full rounded-xl border border-purple-500/50 bg-[#100622] pl-10 pr-4 text-base text-white placeholder:text-zinc-500 shadow-sm transition focus:border-pink-500 focus:outline-none focus:ring-1 focus:ring-pink-500"
        />
      </div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {cats.map((c) => {
          const isActive = cat === c;
          return (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={cn(
                "rounded-full px-3 py-1 text-sm font-semibold transition-all cursor-pointer",
                isActive
                  ? "border-2 border-pink-500 bg-[#250935] text-white shadow-[0_0_12px_rgba(236,72,153,0.35)]"
                  : "border border-purple-900/60 bg-[#120726] text-zinc-300 hover:border-pink-500/50 hover:text-white",
              )}
            >
              {c}
            </button>
          );
        })}
        {canRenameCategory && (
          <button
            type="button"
            onClick={() => void renameCategory(cat)}
            title="Renomear esta pasta"
            className="flex items-center gap-1.5 rounded-full border border-purple-900/60 bg-[#120726] px-3 py-1 text-sm font-semibold text-zinc-300 transition-all cursor-pointer hover:border-pink-500/50 hover:text-white"
          >
            <Pencil className="size-3.5" /> Renomear pasta
          </button>
        )}
      </div>
      <div
        className={cn(
          "grid gap-2.5",
          compact ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
        )}
      >
        {cat === "Todos" && (
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="group relative flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-pink-500/50 bg-[#120726] p-2 text-center transition-all duration-200 cursor-pointer hover:border-pink-500 hover:shadow-[0_0_15px_rgba(236,72,153,0.25)]"
          >
            <span className="flex size-11 items-center justify-center rounded-full bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 shadow-[0_0_15px_rgba(236,72,153,0.45)]">
              <Upload className="size-5 text-white" />
            </span>
            <span className="text-base font-bold leading-tight text-white group-hover:text-pink-100 transition">
              Enviar molde
            </span>
            <span className="px-1 text-sm leading-snug text-zinc-400">
              Seu PDF ou SVG vira um molde editável
            </span>
          </button>
        )}
        {list.map((t) => {
          const ab = artboardSize(t);
          const isActive = activeId === t.id;
          const isCustom = !t.id.startsWith("builtin:");
          return (
            <div key={t.id} className="group relative flex flex-col">
              <button
                onClick={() => onPick(t)}
                className={cn(
                  "relative rounded-2xl border p-2 text-left transition-all duration-200 cursor-pointer bg-[#120726] flex flex-1 flex-col justify-between",
                  isActive
                    ? "border-2 border-[#ff2a85] shadow-[0_0_22px_rgba(255,42,133,0.55)]"
                    : "border-purple-900/40 hover:border-pink-500/70 hover:shadow-[0_0_15px_rgba(236,72,153,0.25)]",
                )}
              >
                <div className="aspect-square w-full rounded-xl bg-[#06020c] p-3 flex items-center justify-center border border-white/5 group-hover:border-pink-500/20 transition">
                  <TemplateThumb template={t} className="drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]" />
                </div>
                <div className="mt-2 px-0.5">
                  <div className="line-clamp-1 text-sm font-bold leading-tight text-white group-hover:text-pink-100 transition">
                    {t.name}
                  </div>
                  <div className="mt-0.5 font-mono text-sm text-zinc-400">
                    {t.id === "builtin:caixa-duas-folhas"
                      ? "Tampa 20 × 19 cm · Base 22 × 17,5 cm"
                      : <>{fmtNum(ab.w / 10)} × {fmtNum(ab.h / 10)} cm{t.sheet === "A3" ? " · A3" : ""}{t.parts.length > 1 ? ` · ${t.parts.length} peças` : ""}</>}
                  </div>
                </div>
              </button>
              {showRename && isCustom && (isOwner || !t.sharedByOwner) && (
                <button
                  type="button"
                  aria-label={`Renomear ${t.name}`}
                  title="Renomear gabarito"
                  onClick={(e) => {
                    e.stopPropagation();
                    void renameTemplate(t);
                  }}
                  className="absolute left-2 top-2 z-10 flex size-8 items-center justify-center rounded-full border border-purple-500/50 bg-black/70 text-zinc-200 transition hover:bg-purple-950 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                >
                  <Pencil className="size-4" />
                </button>
              )}
              {isCustom && (isOwner || !t.sharedByOwner) && (
                <button
                  type="button"
                  aria-label={`Apagar ${t.name}`}
                  title="Apagar gabarito"
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteTarget(t);
                  }}
                  className="absolute right-2 top-2 z-10 flex size-8 items-center justify-center rounded-full border border-red-500/50 bg-black/70 text-red-300 transition hover:bg-red-950 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {list.length === 0 && (
        <p className="rounded-xl border border-zinc-800 bg-[#120a1f] p-6 text-center text-sm text-zinc-400">
          Nenhum gabarito encontrado nesta categoria.
        </p>
      )}
      <UploadTemplateDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        onCreated={(c) => setCat(c)}
      />
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}>
        <AlertDialogContent className="studio-moldes-portal border border-purple-800/60 bg-[#120722] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar este gabarito?</AlertDialogTitle>
            <AlertDialogDescription>
              O gabarito “{deleteTarget?.name}” será apagado da biblioteca. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 hover:bg-red-700"
              onClick={() => void deleteTemplate(deleteTarget)}
            >
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

export function TemplatePanel() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const requestFit = useEditor((s) => s.requestFit);
  const size = artboardSize(project.template);
  const moldResizeMode = useEditor((s) => s.moldResizeMode);
  const setMoldResizeMode = useEditor((s) => s.setMoldResizeMode);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const hasTemplate = project.template.id !== BLANK_TEMPLATE_ID;

  const restoreOriginal = () => {
    if (useEditor.getState().project?.moldLocked) {
      toast.info("Molde travado — destrave o molde para mudar o tamanho.");
      return;
    }
    let oversize: string[] = [];
    update("Restaurar tamanho original do molde", (d) => {
      scaleProjectMold(d, 1);
      if (d.print.items.length) oversize = arrangePrint(d);
    });
    requestFit();
    if (oversize.length) toast.warning("Confira o encaixe das peças na impressão.");
  };

  const reduceToA4 = () => {
    if (useEditor.getState().project?.moldLocked) {
      toast.info("Molde travado — destrave o molde para ajustar à A4.");
      return;
    }
    const suggestion = fitProjectMoldToA4(project);
    if (!suggestion) {
      toast.error("Não foi possível ajustar à A4 com estas margens.");
      return;
    }
    let oversize: string[] = [];
    update("Ajustar molde à folha A4", (d) => {
      scaleProjectMold(d, suggestion.scale);
      d.print.sheet = "A4";
      d.print.orientation = suggestion.orientation;
      if (d.print.items.length) oversize = arrangePrint(d);
    });
    requestFit();
    if (oversize.length) {
      toast.warning("O molde foi ajustado, mas confira as outras peças na impressão.");
    } else {
      toast.success("Molde ajustado para caber na folha A4.");
    }
  };

  const rotateMold = () => {
    if (useEditor.getState().project?.moldLocked) {
      toast.info("Molde travado — destrave o molde para girar.");
      return;
    }
    let oversize: string[] = [];
    update("Girar molde 90°", (d) => {
      rotateProjectMold(d, 90);
      if (d.print.items.length) oversize = arrangePrint(d);
    });
    requestFit();
    if (oversize.length) toast.warning("Confira o encaixe das peças na impressão.");
    else toast.success("Molde girado 90°. A arte gira junto.");
  };

  return (
    <div>
      <PanelHeader eyebrow="BIBLIOTECA DE MOLDES" title="Escolha seu gabarito" />
      <div className="mb-4 rounded-2xl border border-purple-500/30 bg-[#120726] p-4 shadow-lg">
        {hasTemplate ? (
          <>
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <span className="text-sm font-medium text-zinc-400">Medida real atual</span>
                <div className="mt-0.5 font-mono text-xl sm:text-2xl font-black tracking-wide text-white">
                  {project.template.id === "builtin:caixa-duas-folhas"
                    ? `Tampa ${fmtCm(project.template.parts[0]!.w)} × ${fmtCm(project.template.parts[0]!.h)}`
                    : `${fmtCm(size.w)} × ${fmtCm(size.h)}`}
                </div>
                {project.template.id === "builtin:caixa-duas-folhas" && (
                  <div className="mt-0.5 text-sm text-zinc-400">Base {fmtCm(project.template.parts[1]!.w)} × {fmtCm(project.template.parts[1]!.h)} · cada uma em sua A4</div>
                )}
              </div>
              <button
                type="button"
                onClick={restoreOriginal}
                disabled={project.moldLocked}
                title={project.moldLocked ? "Molde travado — destrave o molde para mudar o tamanho." : undefined}
                className="text-sm font-semibold text-zinc-300 hover:text-white transition cursor-pointer pt-0.5 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Tamanho original
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={project.moldLocked}
                title={project.moldLocked ? "Molde travado — destrave o molde para puxar os cantos." : undefined}
                className={cn(
                  "w-full rounded-xl px-4 py-2.5 text-sm font-bold transition-all cursor-pointer flex items-center justify-center shadow-md disabled:opacity-50 disabled:cursor-not-allowed",
                  moldResizeMode
                    ? "border border-pink-500/70 bg-[#250938] text-white"
                    : "bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 text-white shadow-[0_0_15px_rgba(236,72,153,0.4)] hover:brightness-110",
                )}
                onClick={() => {
                  setMoldResizeMode(true);
                  requestFit();
                  if (window.matchMedia("(max-width: 767px)").matches) {
                    useEditor.getState().setPanelOpen(false);
                  }
                }}
              >
                Puxar os cantos
              </button>
              <button
                type="button"
                disabled={project.moldLocked}
                title={project.moldLocked ? "Molde travado — destrave o molde para ajustar à A4." : undefined}
                className="w-full rounded-xl border border-purple-500/40 bg-[#1f0c38] hover:bg-[#2b124e] hover:border-pink-500/60 text-white font-bold text-sm py-2.5 px-4 transition-all cursor-pointer flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={reduceToA4}
              >
                Ajustar A4
              </button>
            </div>
            <div className="mt-2">
              <button
                type="button"
                disabled={project.moldLocked}
                title={project.moldLocked ? "Molde travado — destrave o molde para girar." : undefined}
                className="w-full rounded-xl border border-purple-500/40 bg-[#1f0c38] hover:bg-[#2b124e] hover:border-pink-500/60 text-white font-bold text-sm py-2.5 px-4 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={rotateMold}
              >
                ↻ Girar molde 90°
              </button>
            </div>
            <div className="mt-2">
              <button
                type="button"
                className={cn(
                  "w-full rounded-xl border px-4 py-2.5 text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  project.moldLocked
                    ? "border-pink-500 bg-pink-950/40 text-pink-200 shadow-[0_0_12px_rgba(236,72,153,0.3)]"
                    : "border-purple-500/40 bg-[#1f0c38] hover:bg-[#2b124e] hover:border-pink-500/60 text-white",
                )}
                onClick={() => {
                  update(project.moldLocked ? "Destravar molde" : "Travar molde", (d) => {
                    d.moldLocked = !d.moldLocked;
                  });
                  // Travar sai do modo "Puxar os cantos" para os cantos
                  // não ficarem ativos com o molde parado.
                  if (!project.moldLocked) setMoldResizeMode(false);
                  toast.success(project.moldLocked ? "Molde destravado — pode mover de novo." : "Molde travado — não sai do lugar enquanto você faz a arte.");
                }}
              >
                {project.moldLocked ? "🔒 Molde travado" : "🔓 Travar molde"}
              </button>
            </div>
            <div className="mt-2">
              <button
                type="button"
                disabled={project.moldLocked}
                title={project.moldLocked ? "Molde travado — destrave o molde para centralizar." : undefined}
                className="w-full rounded-xl border border-purple-500/40 bg-[#1f0c38] hover:bg-[#2b124e] hover:border-pink-500/60 text-white font-bold text-sm py-2.5 px-4 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={() => {
                  if (project.moldLocked) {
                    toast.info("Molde travado — destrave o molde para centralizar.");
                    return;
                  }
                  update("Centralizar molde na folha", (d) => centerProjectMold(d));
                  requestFit();
                  toast.success("Molde centralizado no meio da folha.");
                }}
              >
                🎯 Centralizar na Folha
              </button>
            </div>

            <button
              type="button"
              className="w-full mt-2 rounded-xl border border-pink-500/50 bg-pink-950/30 hover:bg-pink-900/40 text-pink-200 font-bold text-sm py-2.5 px-4 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md"
              onClick={() => {
                update("Duplicar gabarito com arte", (d) => {
                  const parts = d.template.parts.length > 1 ? d.template.parts.map((_, i) => i) : [-1];
                  addPrintCopies(d, [d.activeVariantId], parts, 1);
                  arrangePrint(d);
                });
                requestFit();
                toast.success("Gabarito duplicado com a arte na folha!");
              }}
            >
              📋 Duplicar gabarito com arte
            </button>
            <p className="mt-3 mb-3.5 text-sm leading-relaxed text-zinc-400">
              Puxe os cantos com o mouse ou o dedo; também pode fazer pinça no celular.
              O molde inteiro e as artes mudam de tamanho proporcionalmente. Para girar, use
              o botão “Girar molde 90°” ou arraste a setinha ↻ que aparece em cima do molde
              quando “Puxar os cantos” está ligado — o molde e a arte giram juntos, em passos
              de 90°.
            </p>
            <button
              type="button"
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-950/20 hover:bg-red-900/30 text-red-400 font-bold text-sm py-2.5 transition-all cursor-pointer"
              onClick={() => setConfirmRemove(true)}
            >
              <Trash2 className="size-3.5" /> Remover gabarito da montagem
            </button>
          </>
        ) : (
          <div className="py-2 text-center">
            <p className="text-base font-semibold text-white">Nenhum gabarito selecionado</p>
            <p className="mt-1 text-sm text-zinc-400">
              Sua folha está livre. Escolha outro gabarito abaixo.
            </p>
          </div>
        )}
      </div>
      <TemplateGrid
        compact
        showRename
        activeId={project.template.id}
        onPick={(t) => {
          update("Trocar molde para " + t.name, (d) => {
            d.template = structuredClone(t);
            d.moldScale = 1;
            d.print.items = [];
            // Whole-design mirroring never carries over to a different mold.
            d.mirrorDown = false;
            d.mirrorDownSlot = 0;
            d.mirrorUp = false;
            d.mirrorUpSlot = 0;
            d.repeatSides = [false, false, false];
            // Molde enviado: cada parte guarda a sua folha (corpo na A3, demais
            // na A4) e a impressão desta parte usa a folha dela.
            if (t.sheet) {
              const nab = artboardSize(t);
              d.print.sheet = t.sheet;
              d.print.orientation = nab.w > nab.h ? "landscape" : "portrait";
            }
            if (t.id.startsWith("builtin:caixa-presente-visor-")) {
              d.flapColorEnabled = true;
              d.flapColor ??= "#be1830";
              d.print.sheet = t.id.endsWith("-alta") ? "A3" : "A4";
              d.print.orientation = "portrait";
              d.print.marginMm = 2;
            }
            if (t.id === "builtin:caixa-duas-folhas" || t.id.startsWith("builtin:caixinha-papel-")) {
              d.print.sheet = "A4";
              d.print.orientation = "landscape";
              d.print.marginMm = 2;
            }
            // Porta-canetas: não aplicar estampa pré-definida. Se a artesã já
            // enviou seu próprio papel, preservá-lo ao trocar de gabarito.
            if (isTwoSidedTemplate(t) || (t.id === "builtin:frasqueira-a3" && t.parts.length === 2)) {
              d.split.mode = "parts"; // Papéis independentes para frente e verso.
              for (const slot of d.papers.slice(0, 2)) {
                slot.offsetX = 0;
                slot.offsetY = 0;
                slot.scale = 1;
              }
            } else if (d.split.mode === "parts" && t.parts.length < 2) {
              d.split.mode = "single";
            }
            if (t.id === "builtin:caixa-duas-folhas") d.split.mode = "caixa-duas-folhas";
            else if (t.id === "builtin:caixinha-papel-tampa") d.split.mode = "caixa-tampa";
            else if (t.id === "builtin:caixinha-papel-base") d.split.mode = "single";
            else if (d.split.mode === "caixa-duas-folhas" || d.split.mode === "caixa-tampa") d.split.mode = "layers";
            // O molde abre no meio da folha, não encostado no topo — igual a
            // um projeto novo. A arte acompanha o molde no mesmo deslocamento.
            centerProjectMold(d);
          });
          setMoldResizeMode(true);
          requestFit();
        }}
      />
      <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
        <AlertDialogContent className="studio-moldes-portal border border-purple-800/60 bg-[#120722] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Remover este gabarito da montagem?</AlertDialogTitle>
            <AlertDialogDescription>
              O molde sairá somente desta arte. Ele continuará na biblioteca e seus papéis,
              textos e elementos serão preservados. Você poderá escolher outro logo depois.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                update("Remover gabarito da montagem", removeProjectTemplate);
                setMoldResizeMode(false);
                requestFit();
                toast.success("Gabarito removido. Escolha outro na biblioteca.");
              }}
            >
              Remover da montagem
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
