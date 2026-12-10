import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, Loader2, Printer } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { downloadBlob } from "@/lib/studio/exporter";
import { buildMixedPlotter, exportMixedPlotterPdf, type PlotterChoice, type PlotterKind } from "@/lib/studio/mixed-plotter";
import { newProject } from "@/lib/studio/project";
import { builtinTemplates } from "@/lib/studio/templates";
import type { StoredProject, Template } from "@/lib/studio/types";

const THUMB_ALMOFADA = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="10" fill="%23fff8f2"/><circle cx="50" cy="50" r="16" fill="%23e11d48"/><circle cx="50" cy="50" r="7" fill="%23fbbf24"/><circle cx="28" cy="28" r="10" fill="%23ea580c"/><circle cx="28" cy="28" r="4" fill="%23fef08a"/><circle cx="72" cy="72" r="12" fill="%23ea580c"/><circle cx="72" cy="72" r="5" fill="%23fef08a"/><circle cx="76" cy="28" r="9" fill="%23e11d48"/><circle cx="24" cy="74" r="9" fill="%23e11d48"/><path d="M38 42 Q46 34 50 38 Q42 50 38 42 Z" fill="%2316a34a"/><path d="M62 58 Q54 66 50 62 Q58 50 62 58 Z" fill="%2316a34a"/><path d="M62 40 Q70 45 66 50 Q56 45 62 40 Z" fill="%2316a34a"/><path d="M38 60 Q30 55 34 50 Q44 55 38 60 Z" fill="%2316a34a"/></svg>`;
const THUMB_SLIM = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><rect width="100" height="60" rx="8" fill="%23180b2c"/><path d="M14 14 Q14 8 26 8 L74 8 Q86 8 86 14 L90 46 Q90 52 78 52 L22 52 Q10 52 10 46 Z" fill="%23ffffff" stroke="%23c4b5d8" stroke-width="1.5"/><line x1="22" y1="16" x2="78" y2="16" stroke="%239333ea" stroke-width="2.5" stroke-linecap="round"/></svg>`;
const THUMB_ESTOJO = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 60"><rect width="100" height="60" rx="8" fill="%23180b2c"/><rect x="12" y="14" width="76" height="32" rx="6" fill="%23ffffff" stroke="%23c4b5d8" stroke-width="1.5"/><line x1="18" y1="20" x2="82" y2="20" stroke="%23d92672" stroke-width="2.5" stroke-linecap="round"/></svg>`;
const THUMB_CAIXINHA = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="8" fill="%23180b2c"/><path d="M30 10 L70 10 L70 30 L90 30 L90 70 L70 70 L70 90 L30 90 L30 70 L10 70 L10 30 L30 30 Z" fill="%23fef3c7" stroke="%23e11d48" stroke-width="1.5"/><circle cx="50" cy="50" r="10" fill="%23e11d48"/><circle cx="50" cy="50" r="4" fill="%23fbbf24"/><circle cx="50" cy="20" r="5" fill="%23ea580c"/><circle cx="50" cy="80" r="5" fill="%23ea580c"/><circle cx="20" cy="50" r="5" fill="%23ea580c"/><circle cx="80" cy="50" r="5" fill="%23ea580c"/></svg>`;

function getDefaultProjects(): StoredProject[] {
  try {
    const all = builtinTemplates();
    const findT = (matcher: (t: Template) => boolean) => all.find(matcher) || all[0];
    const portaMoedas2 = findT((t) => t.id === "builtin:porta-moedas-2" || t.name === "Porta-moedas 2");
    const slim = findT((t) => t.id === "builtin:necessaire-slim" || t.name === "Necessaire Slim");
    const estojo1 = findT((t) => t.id === "builtin:estojo-1" || t.name === "Estojo 1");
    const caixinhaTampa = findT((t) => t.id === "builtin:caixinha-papel-tampa" || t.name.includes("Caixinha de Papel · Tampa"));

    return [
      { ...newProject(portaMoedas2, "Almofada Coração — novo projeto"), id: "sample-almofada", thumbnail: THUMB_ALMOFADA },
      { ...newProject(slim, "Necessaire Slim — novo projeto"), id: "sample-slim", thumbnail: THUMB_SLIM },
      { ...newProject(estojo1, "Estojo 1 — novo projeto"), id: "sample-estojo", thumbnail: THUMB_ESTOJO },
      { ...newProject(caixinhaTampa, "Caixinha de Papel · Tampa (A4) — novo projeto"), id: "sample-caixinha", thumbnail: THUMB_CAIXINHA },
    ];
  } catch {
    return [];
  }
}

type ChoiceValue = { variantId: string; quantity: number };

export function MixedPlotterDialog({
  open,
  onOpenChange,
  projects,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projects: StoredProject[];
}) {
  const [choices, setChoices] = useState<Record<string, ChoiceValue>>({});
  const [kind, setKind] = useState<PlotterKind>("plotter60");
  const [dpi, setDpi] = useState(300);
  const [cutLines, setCutLines] = useState(true);
  const [mirror, setMirror] = useState(false);
  const [scaleCheck, setScaleCheck] = useState(true);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");

  const effectiveProjects = useMemo(() => {
    if (projects && projects.length > 0) return projects;
    return getDefaultProjects();
  }, [projects]);

  const selected: PlotterChoice[] = useMemo(
    () => Object.entries(choices).map(([projectId, value]) => ({ projectId, ...value })),
    [choices],
  );

  const options = useMemo(
    () => ({
      kind,
      marginMm: 8,
      spacingMm: 5,
      cutLines,
      mirror,
      scaleCheck,
    }),
    [kind, cutLines, mirror, scaleCheck],
  );

  const layout = useMemo(
    () => buildMixedPlotter(effectiveProjects, selected, options),
    [effectiveProjects, selected, options],
  );

  const changeChoice = (id: string, value: ChoiceValue | null) =>
    setChoices((current) => {
      const next = { ...current };
      if (value) next[id] = value;
      else delete next[id];
      return next;
    });

  const exportNow = async () => {
    setBusy(true);
    setProgress("Preparando as estampas…");
    try {
      const blob = await exportMixedPlotterPdf(effectiveProjects, selected, options, dpi, (done, total) =>
        setProgress(`Gerando folha ${done} de ${total}…`),
      );
      downloadBlob(blob, `montagem-plotter-${kind}-${dpi}dpi.pdf`);
      toast.success("Montagem da plotter pronta! Imprima em tamanho real (100%).");
      onOpenChange(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar a montagem.");
    } finally {
      setBusy(false);
      setProgress("");
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !busy && onOpenChange(value)}>
      <DialogContent className="studio-moldes-portal max-h-[94dvh] overflow-y-auto border border-[#361852] bg-[#0f071d] text-white sm:max-w-xl rounded-3xl shadow-2xl p-6 sm:p-7">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="flex items-center gap-2.5 text-lg font-bold text-white tracking-tight">
            <Printer className="size-5 text-[#f43f8e]" />
            <span>Montagem para plotter</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-[#b8a9c9] leading-relaxed">
            Junte artes já prontas de projetos diferentes na mesma folha. Cada molde mantém seu tamanho e sua estampa.
          </DialogDescription>
        </DialogHeader>

        {/* 1. Escolha os projetos */}
        <div className="space-y-2 mt-2">
          <p className="text-sm font-bold text-white">1. Escolha os projetos já estampados</p>
          <div className="max-h-[260px] space-y-2 overflow-y-auto rounded-2xl border border-[#2b1744] bg-[#0c0517]/80 p-2.5">
            {effectiveProjects.map((project) => {
              const choice = choices[project.id];
              return (
                <div
                  key={project.id}
                  className={`flex flex-col gap-2 rounded-xl border p-3 transition-colors ${
                    choice
                      ? "border-[#a22b7c] bg-[#1d0d34]"
                      : "border-[#26153b] bg-[#150a27] hover:border-[#4d2077] hover:bg-[#1c0d33]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Incluir ${project.name} na plotter`}
                      checked={!!choice}
                      onChange={(e) =>
                        changeChoice(
                          project.id,
                          e.target.checked
                            ? { variantId: project.activeVariantId || project.variants[0]?.id || "v1", quantity: 1 }
                            : null,
                        )
                      }
                      className="size-4 shrink-0 rounded border-zinc-600 bg-[#1d0e34] accent-[#d92672] cursor-pointer"
                    />

                    <div className="size-12 shrink-0 rounded-lg overflow-hidden bg-[#201135] border border-white/5 flex items-center justify-center p-0.5">
                      {project.thumbnail ? (
                        <img src={project.thumbnail} alt="" className="size-full object-contain rounded" />
                      ) : (
                        <Printer className="size-5 text-purple-400 opacity-60" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs sm:text-sm font-bold text-white">{project.name}</div>
                      <div className="truncate text-[11px] text-[#9b8cb4]">{project.template.name}</div>
                    </div>
                  </div>

                  {choice && (
                    <div className="mt-1 flex flex-wrap items-center gap-3 pt-2 border-t border-white/5">
                      <label className="flex items-center gap-1.5 text-[11px] text-[#c4b5d8]">
                        <span>Arte:</span>
                        <select
                          aria-label={`Arte de ${project.name}`}
                          value={choice.variantId}
                          onChange={(e) => changeChoice(project.id, { ...choice, variantId: e.target.value })}
                          className="rounded-lg border border-[#3b1d5c] bg-[#100720] px-2 py-1 text-xs text-white"
                        >
                          {project.variants.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-1.5 text-[11px] text-[#c4b5d8]">
                        <span>Cópias:</span>
                        <input
                          aria-label={`Quantidade de ${project.name}`}
                          type="number"
                          min={1}
                          max={50}
                          value={choice.quantity}
                          onChange={(e) =>
                            changeChoice(project.id, {
                              ...choice,
                              quantity: Math.max(1, Math.min(50, Number(e.target.value) || 1)),
                            })
                          }
                          className="w-14 rounded-lg border border-[#3b1d5c] bg-[#100720] px-2 py-1 text-xs text-white text-center"
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Escolha a largura da plotter */}
        <div className="space-y-2 mt-1">
          <p className="text-sm font-bold text-white">2. Escolha a largura da plotter</p>
          <div className="grid grid-cols-3 gap-2.5">
            {([
              ["plotter60", "61 cm"],
              ["plotter100", "100 cm"],
              ["plotter150", "150 cm"],
            ] as const).map(([value, label]) => (
              <button
                type="button"
                key={value}
                aria-pressed={kind === value}
                onClick={() => setKind(value)}
                className={`rounded-2xl py-3 px-2 text-xs sm:text-sm font-bold cursor-pointer transition-all text-center ${
                  kind === value
                    ? "border-2 border-[#d92672] bg-[#270d38] text-white shadow-[0_0_15px_rgba(217,38,114,0.35)]"
                    : "border border-[#2e184a] bg-[#140b24] text-[#c4b5d8] hover:border-purple-400/50 hover:bg-[#1d0f33]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-[#9d8cb5]">
            O Studio organiza automaticamente as peças sem reduzir nenhuma. Se faltar espaço, gera outra folha.
          </p>
        </div>

        {/* Opções de Impressão */}
        <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs text-white my-1">
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={cutLines}
              onChange={(e) => setCutLines(e.target.checked)}
              className="size-3.5 rounded border-zinc-600 bg-[#1d0e34] accent-[#d92672] cursor-pointer"
            />
            <span>Linhas de corte</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={mirror}
              onChange={(e) => setMirror(e.target.checked)}
              className="size-3.5 rounded border-zinc-600 bg-[#1d0e34] accent-[#d92672] cursor-pointer"
            />
            <span>Espelhar para sublimação</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={scaleCheck}
              onChange={(e) => setScaleCheck(e.target.checked)}
              className="size-3.5 rounded border-zinc-600 bg-[#1d0e34] accent-[#d92672] cursor-pointer"
            />
            <span>Conferência 5 × 5 cm</span>
          </label>
          <div className="flex items-center gap-2">
            <span className="text-white">Qualidade</span>
            <select
              value={dpi}
              onChange={(e) => setDpi(Number(e.target.value))}
              className="rounded-lg border border-[#3b1d5c] bg-[#140b24] px-2.5 py-1 text-xs text-white font-medium cursor-pointer focus:outline-none focus:ring-1 focus:ring-pink-500"
            >
              <option value={150}>150 DPI</option>
              <option value={300}>300 DPI</option>
            </select>
          </div>
        </div>

        {/* Resumo da Montagem */}
        <div className="rounded-2xl border border-[#481c6a] bg-[#1b0a30]/90 p-3.5">
          <div className="font-bold text-white text-xs sm:text-sm">
            {layout.pieceCount} peça(s) escolhida(s) · {layout.pages.length} folha(s) de plotter
          </div>
          {layout.oversize.length > 0 ? (
            <p className="mt-1 text-amber-400 text-xs">
              Não cabem nesta largura: {layout.oversize.join(", ")}. Escolha uma largura maior.
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] sm:text-xs text-[#b3a3c9]">
              Medidas originais preservadas. O PDF reúne todas as artes selecionadas.
            </p>
          )}
        </div>

        {/* Botão de Download / Gerar PDF */}
        <button
          type="button"
          disabled={busy || layout.pieceCount === 0 || layout.oversize.length > 0}
          onClick={() => void exportNow()}
          className="w-full bg-gradient-to-r from-[#d92672] via-[#b92473] to-[#8d1d6a] hover:brightness-110 active:scale-[0.99] text-white font-bold py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(217,38,114,0.4)] cursor-pointer text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          <span>{busy ? progress : "Gerar PDF da plotter"}</span>
        </button>

        <p className="text-center text-[11px] text-[#9d8cb5] -mt-1">
          Ao imprimir, escolha “Tamanho real / 100%” para manter a medida de cada gabarito.
        </p>
      </DialogContent>
    </Dialog>
  );
}
