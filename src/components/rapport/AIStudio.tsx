import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Download, ImagePlus, Loader2, Sparkles, UploadCloud, Wand2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { isAcceptedFile } from "@/lib/rapport/images";
import { createZip } from "@/lib/rapport/zip";
import {
  AI_GENERATION_CONNECTED,
  COMPOSITION_STYLES,
  PATTERN_STYLES,
  generateAIStamps,
  type AIStampResult,
  type CompositionStyle,
  type ElementScale,
  type PatternDensity,
  type PatternStyle,
} from "@/lib/rapport/ai";

type Option = { id: string; label: string };

function ChoiceGroup({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly Option[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={value === option.id}
            onClick={() => onChange(option.id)}
            className={cn(
              "min-h-9 rounded-lg border px-3 py-2 text-[11px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lilac",
              value === option.id
                ? "border-pink-400/70 bg-gradient-to-r from-violet-600/50 to-pink-500/40 text-white shadow-glow-sm"
                : "border-purple-900/60 bg-[#160d26] text-white hover:border-pink-500/60",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function AIStudio({
  open,
  onOpenChange,
  onUseInRapport,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUseInRapport: (result: AIStampResult) => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [sourcePreview, setSourcePreview] = useState<string | null>(null);
  const [composition, setComposition] = useState<CompositionStyle>("organico");
  const [pattern, setPattern] = useState<PatternStyle>("floral");
  const [elementScale, setElementScale] = useState<ElementScale>("medio");
  const [density, setDensity] = useState<PatternDensity>("media");
  const [quantity, setQuantity] = useState<3 | 4>(4);
  const [results, setResults] = useState<AIStampResult[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);

  useEffect(() => {
    return () => {
      if (sourcePreview) URL.revokeObjectURL(sourcePreview);
    };
  }, [sourcePreview]);

  function pickSource(file?: File) {
    if (!file) return;
    if (!isAcceptedFile(file)) {
      toast.error("Envie um elemento em PNG, JPG, JPEG ou WEBP.");
      return;
    }
    setSourceFile(file);
    setSourcePreview(URL.createObjectURL(file));
    setResults([]);
    setSelectedId(null);
  }

  async function handleGenerate() {
    if (!sourceFile || !AI_GENERATION_CONNECTED || busy) return;
    setBusy(true);
    try {
      const generated = await generateAIStamps({
        originalElement: sourceFile,
        compositionStyle: composition,
        patternStyle: pattern,
        elementScale,
        density,
        quantity,
        seamless: true,
        preserveOriginalElement: true,
        coordinatedPalette: true,
      });
      setResults(generated);
      setSelectedId(generated[0]?.id ?? null);
      toast.success(`${generated.length} estampas criadas! Escolha suas favoritas.`);
    } catch {
      toast.error("Não foi possível gerar. Verifique a conexão com a IA.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDownload(result: AIStampResult) {
    try {
      const response = await fetch(result.src);
      if (!response.ok) throw new Error("download");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${result.name.replace(/[^a-z0-9_-]+/gi, "-") || "estampa"}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Não foi possível baixar esta estampa.");
    }
  }

  async function handleDownloadAll() {
    if (!results.length || downloadingAll) return;
    setDownloadingAll(true);
    try {
      const files = await Promise.all(results.map(async (result, index) => {
        const response = await fetch(result.src);
        if (!response.ok) throw new Error("download");
        return {
          name: `estampa-${index + 1}-${result.name.replace(/[^a-z0-9_-]+/gi, "-")}.png`,
          bytes: new Uint8Array(await response.arrayBuffer()),
        };
      }));
      const url = URL.createObjectURL(createZip(files));
      const link = document.createElement("a");
      link.href = url;
      link.download = "estampas-rapport-magic-pro.zip";
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error("Não foi possível baixar todas as estampas.");
    } finally {
      setDownloadingAll(false);
    }
  }

  async function handleUse(result: AIStampResult) {
    setApplyingId(result.id);
    try {
      await onUseInRapport(result);
    } catch {
      toast.error("Não foi possível abrir a estampa no rapport.");
    } finally {
      setApplyingId(null);
    }
  }

  const slotCount = results.length || quantity;

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && !applyingId && onOpenChange(next)}>
      <DialogContent className="max-h-[94dvh] w-[calc(100vw-1rem)] max-w-[calc(100vw-1rem)] overflow-y-auto border-lilac/35 bg-background p-0 shadow-sheet sm:max-w-6xl">
        <div className="border-b border-lilac/20 bg-panel px-5 py-5 pr-12 sm:px-7">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-3 font-display text-xl font-extrabold sm:text-2xl">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white shadow-glow">
                <Sparkles className="h-5 w-5" />
              </span>
              <span>Criar estampas com <span className="text-lilac">IA</span></span>
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Opção 4 · Envie um elemento, escolha os estilos e prepare 3 ou 4 estampas combinando entre si.
            </DialogDescription>
          </DialogHeader>
        </div>

        <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,370px)_minmax(0,1fr)]">
          <div className="space-y-4">
            <section className="rounded-2xl border border-lilac/25 bg-panel p-4 shadow-glow-sm">
              <h3 className="mb-3 flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.13em] text-foreground">
                <span className="rounded-md bg-brand px-2 py-1 text-[10px] text-white">01</span> Sua arte
              </h3>
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(event) => {
                  pickSource(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
              {sourcePreview ? (
                <div className="space-y-2">
                  <div className="flex min-h-44 items-center justify-center rounded-xl border border-dashed border-lilac/45 bg-checker p-4">
                    <img src={sourcePreview} alt="Elemento enviado" className="max-h-44 max-w-full object-contain" />
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground" title={sourceFile?.name}>
                      {sourceFile?.name}
                    </p>
                    <Button variant="soft" size="sm" onClick={() => fileRef.current?.click()}>Trocar</Button>
                    <Button
                      variant="icon"
                      size="icon-sm"
                      aria-label="Remover elemento enviado"
                      onClick={() => {
                        setSourcePreview(null);
                        setSourceFile(null);
                        setResults([]);
                      }}
                    ><X /></Button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex min-h-48 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-lilac/40 bg-panel-2/60 p-4 text-center transition-colors hover:border-pink-400/70 hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lilac"
                >
                  <UploadCloud className="h-8 w-8 text-lilac" />
                  <span className="text-sm font-bold">Enviar um elemento</span>
                  <span className="text-xs text-muted-foreground">PNG, JPG ou WEBP · uma imagem por vez</span>
                </button>
              )}
            </section>

            <section className="space-y-4 rounded-2xl border border-lilac/25 bg-panel p-4">
              <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.13em]">
                <span className="rounded-md bg-brand px-2 py-1 text-[10px] text-white">02</span> Montagem criativa
              </h3>
              <ChoiceGroup
                label="Tamanho do elemento"
                options={[{ id: "pequeno", label: "Pequeno" }, { id: "medio", label: "Médio" }, { id: "grande", label: "Grande" }]}
                value={elementScale}
                onChange={(v) => { setElementScale(v as ElementScale); setResults([]); }}
              />
              <ChoiceGroup
                label="Quantidade de elementos"
                options={[{ id: "baixa", label: "Baixa" }, { id: "media", label: "Moderada" }, { id: "alta", label: "Alta" }]}
                value={density}
                onChange={(v) => { setDensity(v as PatternDensity); setResults([]); }}
              />
              <ChoiceGroup
                label="Quantas estampas criar?"
                options={[{ id: "3", label: "3 estampas" }, { id: "4", label: "4 estampas" }]}
                value={String(quantity)}
                onChange={(v) => { setQuantity(v === "3" ? 3 : 4); setResults([]); }}
              />
            </section>

            <section className="space-y-4 rounded-2xl border border-lilac/25 bg-panel p-4">
              <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.13em]">
                <span className="rounded-md bg-brand px-2 py-1 text-[10px] text-white">03</span> Estilo da estampa
              </h3>
              <ChoiceGroup
                label="Composição"
                options={COMPOSITION_STYLES}
                value={composition}
                onChange={(v) => { setComposition(v as CompositionStyle); setResults([]); }}
              />
              <ChoiceGroup
                label="Estilo do papel digital"
                options={PATTERN_STYLES}
                value={pattern}
                onChange={(v) => { setPattern(v as PatternStyle); setResults([]); }}
              />
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                A proposta é preservar seu desenho original e criar estampas em rapport, com bordas que se encaixam.
              </p>
            </section>

            <Button
              variant="brand"
              size="lg"
              className="w-full"
              disabled={!sourceFile || !AI_GENERATION_CONNECTED || busy}
              onClick={() => void handleGenerate()}
            >
              {busy ? <Loader2 className="animate-spin" /> : <Wand2 />}
              {busy ? "Gerando estampas..." : `Gerar ${quantity} estampas`}
            </Button>
            {!AI_GENERATION_CONNECTED && (
              <p className="rounded-xl border border-pink-400/25 bg-soft px-3 py-3 text-center text-xs leading-relaxed text-foreground/85">
                <strong className="text-lilac">Em breve:</strong> a geração será ativada quando sua API de IA for conectada.
                Nenhuma imagem é enviada para fora do aplicativo agora.
              </p>
            )}
          </div>

          <section className="flex min-h-96 flex-col rounded-2xl border border-lilac/30 bg-panel p-4 shadow-glow-sm sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-[0.13em]">
                <span className="rounded-md bg-brand px-2 py-1 text-[10px] text-white">04</span> Galeria de resultados
              </h3>
              <span className="rounded-full border border-lilac/30 bg-panel-2 px-3 py-1 text-[10px] font-semibold text-lilac">
                {results.length ? `${results.length} estampas prontas` : `${quantity} espaços para estampas`}
              </span>
            </div>

            {results.length > 0 && (
              <Button variant="soft" className="mb-4 w-full" disabled={downloadingAll} onClick={() => void handleDownloadAll()}>
                {downloadingAll ? <Loader2 className="animate-spin" /> : <Download />}
                {downloadingAll ? "Preparando ZIP..." : "Baixar todas as estampas (ZIP)"}
              </Button>
            )}

            <div className="grid flex-1 auto-rows-max grid-cols-1 gap-3 sm:grid-cols-2">
              {Array.from({ length: slotCount }, (_, index) => {
                const result = results[index];
                return (
                  <div
                    key={result?.id ?? `empty-${index}`}
                    className={cn(
                      "overflow-hidden rounded-xl border bg-panel-2/60",
                      result && selectedId === result.id ? "border-pink-400/70 shadow-glow-sm" : "border-lilac/20",
                    )}
                  >
                    {result ? (
                      <>
                        <button
                          type="button"
                          className="relative block w-full bg-checker focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lilac"
                          onClick={() => setSelectedId(result.id)}
                          aria-label={`Selecionar ${result.name}`}
                        >
                          <img src={result.src} alt={result.name} className="aspect-square w-full object-contain" />
                          {selectedId === result.id && (
                            <span className="absolute right-2 top-2 rounded-full bg-brand p-1.5 text-white"><Check className="h-4 w-4" /></span>
                          )}
                        </button>
                        <div className="space-y-2 p-3">
                          <p className="truncate text-xs font-bold text-foreground">{result.name}</p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            <Button variant="panel" size="sm" onClick={() => void handleDownload(result)}>
                              <Download /> Baixar
                            </Button>
                            <Button
                              variant="brand"
                              size="sm"
                              disabled={applyingId !== null}
                              onClick={() => void handleUse(result)}
                            >
                              {applyingId === result.id ? <Loader2 className="animate-spin" /> : <ArrowRight />}
                              Levar ao rapport
                            </Button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="flex aspect-square min-h-48 flex-col items-center justify-center gap-3 border border-dashed border-lilac/15 p-5 text-center">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-soft text-lilac">
                          <ImagePlus className="h-6 w-6" />
                        </span>
                        <span className="font-display text-xs font-bold text-foreground/70">Estampa {index + 1}</span>
                        <span className="text-[11px] text-muted-foreground">Aguardando a conexão com a IA</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 rounded-xl border border-lilac/20 bg-panel-2 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
              Após a geração, cada estampa poderá ser <span className="font-semibold text-foreground">baixada separadamente</span>
              {" "}ou enviada à <span className="font-semibold text-lilac">Opção 3 · Repetir arte pronta</span> para ampliar a área
              por repetição, sem esticar o desenho.
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
