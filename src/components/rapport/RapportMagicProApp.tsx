import { useState } from "react";
import { ArrowLeft, Download, Loader2, Menu, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Sidebar } from "@/components/rapport/Sidebar";
import { AIStudio } from "@/components/rapport/AIStudio";
import { Stage } from "@/components/rapport/Stage";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Toaster } from "@/components/ui/sonner";
import { useRapport } from "@/hooks/use-rapport";
import { assetFromUrl } from "@/lib/rapport/images";
import {
  downloadBlob,
  exportPattern,
  exportPixelSize,
  exportTooLarge,
  seamlessStampGrid,
  type ExportFormat,
  type ExportMode,
} from "@/lib/rapport/export";

interface RapportMagicProAppProps {
  onClose?: () => void;
}

export function RapportMagicProApp({ onClose }: RapportMagicProAppProps) {
  const store = useRapport();
  const [toolsOpen, setToolsOpen] = useState(false);
  // Reuse one dialog state for export and clear; no extra React hook is needed.
  const [exportOpen, setExportOpen] = useState<false | "export" | "clear">(false);
  const [aiStudioOpen, setAiStudioOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [format, setFormat] = useState<ExportFormat>("png");
  const [mode, setMode] = useState<ExportMode>("full");
  const [dpi, setDpi] = useState(300);
  const [widthCm, setWidthCm] = useState(10);
  const [heightCm, setHeightCm] = useState(10);

  const { settings } = store.doc;
  const fullWidth = settings.moduleW * settings.cols;
  const fullHeight = settings.moduleH * settings.rows;

  function openExport() {
    // Avoid preselecting a 100 × 100 cm JPG at 300 DPI: that single bitmap can
    // exhaust browser memory. Larger areas remain available through tiled PDF.
    setWidthCm(Math.min(fullWidth, Math.max(settings.moduleW, 40)));
    setHeightCm(Math.min(fullHeight, Math.max(settings.moduleH, 40)));
    setExportOpen("export");
  }

  const validSize =
    mode === "module" ||
    (Number.isFinite(widthCm) &&
      widthCm > 0 &&
      (mode === "full" || (Number.isFinite(heightCm) && heightCm > 0)));

  const options = { format, mode, dpi, widthCm, heightCm };
  const dimensions = validSize ? exportPixelSize(store.doc, options) : null;
  const stampGrid = validSize && mode === "stamp" ? seamlessStampGrid(store.doc, widthCm, heightCm) : null;
  const tooLarge = dimensions ? exportTooLarge(dimensions.w, dimensions.h, format) : false;

  async function handleExport() {
    if (!validSize || tooLarge || busy) return;
    setBusy(true);
    try {
      const result = await exportPattern(store.doc, options);
      downloadBlob(result.blob, result.filename);
      setExportOpen(false);
      toast.success("Estampa exportada com sucesso!");
    } catch (error) {
      const message =
        error instanceof Error && error.message === "too-large"
          ? "Arquivo muito grande para esse formato. Diminua o tamanho ou DPI; para áreas grandes, escolha PDF."
          : "Não foi possível exportar. Verifique as imagens e tente novamente.";
      toast.error(message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="dark fixed inset-0 z-50 flex h-screen w-screen overflow-hidden bg-[#0c0814] text-white">
      {toolsOpen && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/75 lg:hidden"
          onClick={() => setToolsOpen(false)}
          aria-label="Fechar ferramentas"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[min(96vw,540px)] flex-col border-r border-purple-900/50 bg-[#0c0814] transition-transform duration-200 lg:static lg:z-auto lg:w-[540px] lg:shrink-0 lg:translate-x-0 ${
          toolsOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Painel de ferramentas"
      >
        <div className="flex items-center justify-between border-b border-purple-900/50 bg-[#0c0814] p-2.5">
          <span className="font-display text-sm font-bold pl-2 text-white">
            Rapport Magic <span className="text-lilac">Pro</span>
          </span>
          <div className="flex items-center gap-1">
            {onClose && (
              <Button
                variant="panel"
                size="sm"
                onClick={onClose}
                className="flex items-center gap-1 text-xs text-purple-200 hover:text-white"
                title="Voltar ao WiseMagic"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Voltar</span>
              </Button>
            )}
            <Button
              variant="icon"
              size="icon"
              className="lg:hidden"
              onClick={() => setToolsOpen(false)}
              aria-label="Fechar painel"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
          <Sidebar
            store={store}
            onOpenAIStudio={() => {
              setAiStudioOpen(true);
              setToolsOpen(false);
            }}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between border-b border-purple-900/50 bg-[#0c0814] px-4">
          <div className="flex items-center gap-3">
            <Button
              variant="icon"
              size="icon"
              onClick={() => setToolsOpen(true)}
              aria-label="Abrir ferramentas"
              className="lg:hidden"
            >
              <Menu />
            </Button>
            <span className="font-display text-sm font-bold text-white">
              Rapport Magic <span className="text-lilac">Pro</span>
            </span>
          </div>

          {onClose && (
            <Button
              variant="panel"
              size="sm"
              onClick={onClose}
              className="flex items-center gap-1.5 border border-purple-400/30 text-xs font-bold text-white hover:bg-purple-600/30 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Voltar ao WiseMagic</span>
            </Button>
          )}
        </header>

        <main className="min-h-0 min-w-0 flex-1 relative">
          <Stage store={store} onExport={openExport} onClear={() => !busy && setExportOpen("clear")} />
        </main>
      </div>

      <AIStudio
        open={aiStudioOpen}
        onOpenChange={setAiStudioOpen}
        onUseInRapport={async (result) => {
          const asset = await assetFromUrl(result.src);
          store.setReadyTile(asset);
          setAiStudioOpen(false);
          toast.success("Estampa enviada para a Opção 3. Agora você pode repetir e exportar no tamanho desejado!");
        }}
      />

      <Dialog open={exportOpen === "clear"} onOpenChange={(open) => !busy && setExportOpen(open ? "clear" : false)}>
        <DialogContent className="border border-purple-900/60 bg-[#140a25] shadow-sheet sm:max-w-sm text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl text-white">
              <Trash2 className="h-5 w-5 text-magenta" /> Limpar toda a estampa?
            </DialogTitle>
            <DialogDescription className="text-purple-200/80">
              Isso remove todos os elementos, o papel de fundo e a estampa pronta de uma vez, para você começar uma nova
              coleção. Essa ação não pode ser desfeita.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="panel" onClick={() => setExportOpen(false)}>
              Cancelar
            </Button>
            <Button
              variant="danger"
              className="font-semibold"
              onClick={() => {
                store.newCollection();
                setExportOpen(false);
                toast.success("Estampa limpa! Agora você pode começar outra coleção.");
              }}
            >
              <Trash2 /> Limpar tudo
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={exportOpen === "export"} onOpenChange={(open) => !busy && setExportOpen(open ? "export" : false)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto border border-purple-900/60 bg-[#140a25] shadow-sheet sm:max-w-lg text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 font-display text-xl text-white">
              <Download className="h-5 w-5 text-lilac" /> Exportar estampa
            </DialogTitle>
            <DialogDescription className="text-purple-200/80">
              Escolha o tamanho real e a qualidade para impressão ou sublimação.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <section className="space-y-2">
              <p className="section-label">O que exportar?</p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant={mode === "stamp" ? "soft" : "panel"}
                  className="h-auto min-h-14 whitespace-normal"
                  onClick={() => setMode("stamp")}
                >
                  Rapport emendável (por medida)
                </Button>
                <Button
                  variant={mode === "full" ? "soft" : "panel"}
                  className="h-auto min-h-14 whitespace-normal"
                  onClick={() => setMode("full")}
                >
                  Estampa inteira (igual à tela)
                </Button>
              </div>
              <Button
                variant={mode === "module" ? "soft" : "ghost"}
                className="w-full"
                onClick={() => setMode("module")}
              >
                Só o módulo original
              </Button>
              <p className="text-[11px] leading-relaxed text-muted-foreground">
                {mode === "full"
                  ? `Inclui todas as ${settings.cols} × ${settings.rows} repetições mostradas na tela, sem cortes e sem esticar os desenhos. Ideal para aplicar em moldes maiores.`
                  : mode === "stamp"
                  ? "Salva somente repetições completas. Os desenhos cortados na direita continuam na esquerda, e os de baixo continuam em cima, para você emendar quantas cópias quiser."
                  : "Salva uma única repetição para você emendar depois, sem alterar o tamanho dos desenhos."}
              </p>
            </section>

            <section className="space-y-2">
              <p className="section-label">Formato</p>
              <div className="grid grid-cols-3 gap-2">
                {(["png", "jpg", "pdf"] as const).map((item) => (
                  <Button key={item} variant={format === item ? "soft" : "panel"} onClick={() => setFormat(item)}>
                    {item.toUpperCase()}
                  </Button>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <label htmlFor="rapport-dpi" className="section-label">
                Resolução
              </label>
              <select
                id="rapport-dpi"
                value={dpi}
                onChange={(e) => setDpi(Number(e.target.value))}
                className="h-10 w-full rounded-lg border border-purple-900/60 bg-[#160d26] px-3 text-sm text-white outline-none focus:border-pink-500/60 cursor-pointer"
              >
                <option value={150}>150 DPI</option>
                <option value={300}>300 DPI — recomendado</option>
                <option value={600}>600 DPI</option>
              </select>
              <p className="text-[11px] leading-relaxed text-zinc-400">
                Para sublimação, prefira PNG em 300 DPI: o aplicativo preserva as cores e usa as imagens originais. A
                nitidez final depende da resolução das artes enviadas.
              </p>
            </section>

            <section className="space-y-2">
              <p className="section-label">Dimensões em centímetros</p>
              {mode !== "module" ? (
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1 text-xs text-zinc-300">
                    Largura (cm)
                    <input
                      type="number"
                      inputMode="decimal"
                      min={0.1}
                      step={0.1}
                      value={widthCm}
                      onChange={(e) => setWidthCm(Number(e.target.value))}
                      className="h-10 w-full rounded-lg border border-purple-900/60 bg-[#160d26] px-3 text-sm text-white outline-none focus:border-pink-500/60"
                    />
                  </label>
                  {mode === "full" ? (
                    <div className="space-y-1 text-xs text-zinc-300">
                      Altura automática (cm)
                      <div className="flex h-10 items-center rounded-lg border border-purple-900/60 bg-[#160d26] px-3 text-sm text-white">
                        {dimensions?.hcm.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) ?? "—"}
                      </div>
                    </div>
                  ) : (
                    <label className="space-y-1 text-xs text-zinc-300">
                      {mode === "stamp" ? "Altura desejada (cm)" : "Altura (cm)"}
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0.1}
                        step={0.1}
                        value={heightCm}
                        onChange={(e) => setHeightCm(Number(e.target.value))}
                        className="h-10 w-full rounded-lg border border-purple-900/60 bg-[#160d26] px-3 text-sm text-white outline-none focus:border-pink-500/60"
                      />
                    </label>
                  )}
                </div>
              ) : (
                <p className="rounded-lg border border-purple-900/60 bg-[#160d26] px-3 py-2 text-sm text-white">
                  {settings.moduleW.toLocaleString("pt-BR")} × {settings.moduleH.toLocaleString("pt-BR")} cm
                </p>
              )}

              {dimensions && (
                <p className="text-xs text-muted-foreground">
                  Arquivo final: {dimensions.w.toLocaleString("pt-BR")} × {dimensions.h.toLocaleString("pt-BR")} pixels.
                </p>
              )}

              {mode === "stamp" && dimensions && stampGrid && (
                <p className="text-[11px] leading-relaxed text-lilac">
                  Rapport com {stampGrid.cols} × {stampGrid.rows} repetições completas. Altura final:{" "}
                  {dimensions.hcm.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} cm. Se necessário, a altura é
                  ajustada para os desenhos se encaixarem sem esticar.
                </p>
              )}

              {mode === "full" && (
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Todo o desenho visível será ajustado proporcionalmente ao tamanho escolhido. Para mais nitidez na
                  sublimação, mantenha PNG e 300 DPI e use artes originais de boa resolução.
                </p>
              )}

              {!validSize && <p className="text-xs text-destructive">Informe largura e altura maiores que zero.</p>}
              {tooLarge && (
                <p className="text-xs text-destructive">
                  {format === "pdf"
                    ? "Este PDF ultrapassa o limite de exportação. Reduza o tamanho ou o DPI."
                    : "Essa imagem é grande demais para exportar em JPG/PNG com segurança. Reduza as medidas ou DPI, ou use PDF para uma área maior."}
                </p>
              )}
            </section>

            <Button
              variant="brand"
              size="lg"
              className="w-full"
              disabled={busy || !validSize || tooLarge}
              onClick={() => void handleExport()}
            >
              {busy ? <Loader2 className="animate-spin" /> : <Download />}
              {busy ? "Preparando arquivo..." : mode === "full" ? "Baixar estampa inteira" : "Baixar estampa"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <Toaster position="bottom-center" richColors />
    </div>
  );
}
