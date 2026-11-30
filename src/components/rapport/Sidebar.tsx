import { useState } from "react";
import { toast } from "sonner";
import {
  Boxes,
  FlipHorizontal2,
  FlipVertical2,
  FolderArchive,
  Grid2x2,
  ImagePlus,
  Images,
  Layers,
  Link2,
  Loader2,
  Palette,
  Plus,
  Ruler,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { RapportStore } from "@/hooks/use-rapport";
import { assetFromFile, assetFromUrl, detectReadyTileSourceRepeats, detectReadyTileWhiteEdgeTrim, isAcceptedFile } from "@/lib/rapport/images";
import { separateTransparentSheet } from "@/lib/rapport/sheet";
import type { ImageAsset } from "@/lib/rapport/types";
import { NumberField, Section, SliderRow, useFilePicker } from "./controls";
import { ActivePanel } from "./ActivePanel";
import { LayersList } from "./LayersList";
import { UrlDialog } from "./UrlDialog";
import { DrivePickerModal } from "@/components/studio/DrivePickerModal";
import type { DriveItem } from "@/lib/drive/driveStorage";

async function loadFiles(files: File[]) {
  const ok = files.filter(isAcceptedFile);
  if (ok.length < files.length) toast.error("Alguns arquivos foram ignorados. Use PNG, JPG, JPEG ou WEBP.");
  const out: ImageAsset[] = [];
  for (const f of ok) {
    try {
      out.push(await assetFromFile(f));
    } catch {
      toast.error(`Não foi possível abrir "${f.name}".`);
    }
  }
  return out;
}

const HEX = /^#([0-9a-f]{6})$/i;

export function Sidebar({ store, onOpenAIStudio }: { store: RapportStore; onOpenAIStudio: () => void }) {
  const { doc, setSettings, selection, selectedElement } = store;
  const s = doc.settings;
  const [urlTarget, setUrlTarget] = useState<"element" | "background" | "new-collection" | null>(null);
  const [drivePickerTarget, setDrivePickerTarget] = useState<"element" | "background" | null>(null);
  const [hex, setHex] = useState(s.baseColor);
  const [processingSheet, setProcessingSheet] = useState(false);
  const [repeatCountText, setRepeatCountText] = useState("50");
  const parsedRepeatCount = Number(repeatCountText);
  const validRepeatCount = repeatCountText.trim() !== "" &&
    Number.isInteger(parsedRepeatCount) && parsedRepeatCount >= 50 && parsedRepeatCount <= 200;
  // The multiply workflow belongs to ONE motif only. Ordinary multi-element
  // compositions and cartela batches are never changed by these controls.
  const sameMultiplicationBatch = doc.elements.length > 1 &&
    doc.elements[0]?.batchOrigin === "multiplicado" &&
    doc.elements.every((element) =>
      element.batchOrigin === "multiplicado" && element.batchId === doc.elements[0]?.batchId);
  const multiplyTarget = doc.elements.length === 1
    ? doc.elements[0]
    : sameMultiplicationBatch ? (selectedElement ?? doc.elements[0]) : null;
  const newCollectionOpen = urlTarget === "new-collection";
  const setNewCollectionOpen = (open: boolean) => setUrlTarget(open ? "new-collection" : null);

  const elementPicker = useFilePicker(async (files) => {
    const [a] = await loadFiles(files.slice(0, 1));
    if (a) store.addElement(a);
  });
  const batchPicker = useFilePicker(async (files) => {
    const assets = await loadFiles(files);
    if (assets.length) {
      store.addToBatch(assets);
      toast.success(`${assets.length} ${assets.length === 1 ? "imagem carregada" : "imagens carregadas"} no lote.`);
    }
  }, true);
  const bgPicker = useFilePicker(async (files) => {
    const [a] = await loadFiles(files.slice(0, 1));
    if (a) store.setBackground(a);
  });
  const sheetPicker = useFilePicker(async (files) => {
    const [sheet] = await loadFiles(files.slice(0, 1));
    if (!sheet) return;
    setProcessingSheet(true);
    try {
      const separated = await separateTransparentSheet(sheet);
      store.composeSheet(separated);
      toast.success(`${separated.length} elementos separados e distribuídos delicadamente!`);
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      const message = code === "cartela-sem-transparencia"
        ? "A cartela precisa de fundo transparente para separar automaticamente os desenhos."
        : code === "cartela-sem-elementos-separados"
          ? "Não foi possível identificar desenhos separados. Experimente uma cartela com espaços entre eles."
          : code === "cartela-fragmentada"
            ? "A cartela tem muitos fragmentos. Envie uma cartela mais organizada ou adicione os elementos separadamente."
            : "Não foi possível separar essa cartela. Verifique o PNG e tente novamente.";
      toast.error(message);
    } finally {
      setProcessingSheet(false);
    }
  });
  const readyTilePicker = useFilePicker(async (files) => {
    const [a] = await loadFiles(files.slice(0, 1));
    if (a) {
      const sourceRepeats = detectReadyTileSourceRepeats(a);
      const whiteEdgeTrim = detectReadyTileWhiteEdgeTrim(a, sourceRepeats);
      store.setReadyTile(a, sourceRepeats, whiteEdgeTrim);
      toast.success("Kit pronto carregado. Ajuste o tamanho de todos os desenhos no controle da Opção 3.");
    }
  });

  const flipTarget = selection?.type === "background" ? "fundo" : selectedElement ? "elemento" : null;
  const flip = (axis: "x" | "y") => {
    if (selection?.type === "background" && doc.background) {
      store.updateBackground(axis === "x" ? { flipX: !doc.background.flipX } : { flipY: !doc.background.flipY });
    } else if (selectedElement) {
      store.updateElement(
        selectedElement.id,
        axis === "x" ? { flipX: !selectedElement.flipX } : { flipY: !selectedElement.flipY },
      );
    }
  };

  const applyHex = (v: string) => {
    setHex(v);
    const val = v.startsWith("#") ? v : `#${v}`;
    if (HEX.test(val)) setSettings({ baseColor: val.toLowerCase(), transparent: false });
  };

  return (
    <div className="flex flex-col gap-7 p-6">
      {elementPicker.input}
      {batchPicker.input}
      {bgPicker.input}
      {sheetPicker.input}
      {readyTilePicker.input}

      {/* brand */}
      <div className="flex items-center gap-3.5">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand shadow-glow">
          <Grid2x2 className="h-6 w-6 text-primary-foreground" />
        </div>
        <div className="min-w-0">
          <h1 className="font-display text-base font-extrabold leading-tight tracking-tight">
            Rapport Magic <span className="text-brand">Pro</span>
          </h1>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-lilac/85">
            Gerador de estampas em malha
          </p>
        </div>
      </div>

      <button
        type="button"
        disabled={processingSheet}
        onClick={() => setNewCollectionOpen(true)}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-pink-900/40 bg-[#1e0e22] px-4 text-xs font-bold text-white transition-all hover:bg-[#2b1430] cursor-pointer"
      >
        <Trash2 className="size-4 text-pink-400" /> Limpar toda a estampa
      </button>

      <Dialog open={newCollectionOpen} onOpenChange={setNewCollectionOpen}>
        <DialogContent className="border border-purple-900/50 bg-[#140a25] sm:max-w-sm text-white">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-white">Começar uma nova coleção?</DialogTitle>
            <DialogDescription className="text-zinc-400">
              Os desenhos, a estampa pronta, o fundo e os ajustes desta coleção serão limpos.
              Isso não pode ser desfeito depois da confirmação.
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="rounded-xl border border-purple-900/60 bg-[#160d26] py-2 text-xs font-bold text-white hover:bg-white/5"
              onClick={() => setNewCollectionOpen(false)}
            >
              Cancelar
            </button>
            <Button
              variant="brand"
              onClick={() => {
                store.newCollection();
                setHex("#ffffff");
                setNewCollectionOpen(false);
                toast.success("Nova coleção pronta! Envie seus elementos para começar.");
              }}
            >
              <RotateCcw /> Limpar tudo
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Section icon={<Ruler />} label="Dimensões do módulo">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Largura (cm)"
            value={s.moduleW}
            min={0.1}
            max={300}
            step={0.1}
            onChange={(v) => setSettings({ moduleW: v })}
          />
          <NumberField
            label="Altura (cm)"
            value={s.moduleH}
            min={0.1}
            max={300}
            step={0.1}
            onChange={(v) => setSettings({ moduleH: v })}
          />
        </div>
      </Section>

      <Section icon={<Boxes />} label="Malha de repetição">
        <div className="grid grid-cols-2 gap-2">
          <NumberField
            label="Colunas"
            value={s.cols}
            min={1}
            max={100}
            step={1}
            integer
            onChange={(v) => setSettings({ cols: v })}
          />
          <NumberField
            label="Linhas"
            value={s.rows}
            min={1}
            max={100}
            step={1}
            integer
            onChange={(v) => setSettings({ rows: v })}
          />
        </div>
      </Section>

      <Section icon={<Palette />} label="Cor base">
        <div className="flex items-center gap-2">
          <label
            className={cn(
              "relative h-10 w-12 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-purple-900/60 bg-[#160d26]",
              s.transparent && "bg-checker",
            )}
            title="Escolher cor"
          >
            <input
              type="color"
              value={s.baseColor}
              onChange={(e) => {
                setHex(e.target.value);
                setSettings({ baseColor: e.target.value, transparent: false });
              }}
              className="absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)] cursor-pointer border-0 p-0"
              style={{ opacity: s.transparent ? 0 : 1 }}
              aria-label="Seletor de cor base"
            />
          </label>
          <input
            value={s.transparent ? "Transparente" : hex}
            onChange={(e) => applyHex(e.target.value)}
            onFocus={() => s.transparent && setHex(s.baseColor)}
            maxLength={12}
            className="h-10 min-w-0 flex-1 rounded-xl border border-purple-900/60 bg-[#160d26] px-3 font-mono text-xs uppercase text-white outline-none focus:border-pink-500/60"
            aria-label="Cor base em hexadecimal"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            className={cn(
              "rounded-xl border border-purple-900/60 bg-[#160d26] py-2 text-xs font-bold uppercase transition-all cursor-pointer",
              !s.transparent && s.baseColor === "#ffffff" ? "border-pink-500 text-pink-400 shadow-[0_0_10px_rgba(236,72,153,0.35)]" : "text-white hover:border-pink-500/50",
            )}
            onClick={() => {
              setHex("#ffffff");
              setSettings({ baseColor: "#ffffff", transparent: false });
            }}
          >
            Branco
          </button>
          <button
            type="button"
            className={cn(
              "rounded-xl border border-purple-900/60 bg-[#160d26] py-2 text-xs font-bold uppercase transition-all cursor-pointer",
              s.transparent ? "border-pink-500 text-pink-400 shadow-[0_0_10px_rgba(236,72,153,0.35)]" : "text-white hover:border-pink-500/50",
            )}
            onClick={() => setSettings({ transparent: true })}
          >
            Transparente
          </button>
        </div>
      </Section>

      {flipTarget && (
        <Section icon={<FlipHorizontal2 />} label={flipTarget === "fundo" ? "Espelhar fundo" : "Espelhar elemento"}>
          <div className="space-y-2">
            <button
              type="button"
              className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-purple-900/60 bg-[#160d26] text-xs font-bold text-white hover:border-pink-500/60 transition cursor-pointer"
              onClick={() => flip("x")}
            >
              <FlipHorizontal2 className="size-4" /> Espelhar horizontal
            </button>
            <button
              type="button"
              className="flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-purple-900/60 bg-[#160d26] text-xs font-bold text-white hover:border-pink-500/60 transition cursor-pointer"
              onClick={() => flip("y")}
            >
              <FlipVertical2 className="size-4" /> Espelhar vertical
            </button>
          </div>
        </Section>
      )}

      <ActivePanel store={store} onReplaceBackground={bgPicker.open} />

      <Section icon={<ImagePlus />} label="Papel digital (fundo)">
        <div className="space-y-2">
          <div className="flex gap-2">
            <Button variant="brand" className="h-11 flex-1 rounded-xl uppercase font-bold text-xs" onClick={bgPicker.open}>
              <ImagePlus /> Fundo do computador
            </Button>
            <button
              type="button"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-purple-900/60 bg-[#160d26] text-white hover:border-pink-500/60 transition cursor-pointer"
              onClick={() => setUrlTarget("background")}
              title="Adicionar fundo por link"
              aria-label="Adicionar fundo por link"
            >
              <Link2 className="size-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setDrivePickerTarget("background")}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-purple-600/20 px-3 text-xs font-bold text-amber-200 transition-all hover:border-amber-400 hover:shadow-[0_0_15px_rgba(245,158,11,0.25)] cursor-pointer"
          >
            <FolderArchive className="size-4 text-amber-400" /> Pegar do Drive de Arquivos
          </button>
        </div>
      </Section>

      <Section icon={<Sparkles />} label="Opção 1 · Passo a passo">
        <div className="space-y-2">
          <div className="flex gap-2">
            <Button variant="brand" className="h-11 flex-1 rounded-xl uppercase font-bold text-xs" onClick={elementPicker.open}>
              <Plus /> Adicionar elemento
            </Button>
            <button
              type="button"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-purple-900/60 bg-[#160d26] text-white hover:border-pink-500/60 transition cursor-pointer"
              onClick={() => setUrlTarget("element")}
              title="Adicionar elemento por link"
              aria-label="Adicionar elemento por link"
            >
              <Link2 className="size-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setDrivePickerTarget("element")}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/20 via-orange-500/20 to-purple-600/20 px-3 text-xs font-bold text-amber-200 transition-all hover:border-amber-400 hover:shadow-[0_0_15px_rgba(245,158,11,0.25)] cursor-pointer"
          >
            <FolderArchive className="size-4 text-amber-400" /> Pegar do Drive de Arquivos
          </button>
        </div>
        <p className="text-[10px] leading-relaxed text-zinc-400 mt-1">
          Cada desenho entra na estampa e se repete na malha na hora. Envie quantos quiser, um de cada vez.
        </p>
        <div className="rounded-2xl border border-purple-900/40 bg-[#140a25] p-4 text-xs text-zinc-300 mt-2">
          <p className="text-xs font-bold text-pink-400">Multiplicar um único desenho automaticamente</p>
          <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
            Envie apenas um desenho. Escolha de 50 a 200 cópias:
            elas serão espalhadas e giradas em ângulos diferentes, prontas para formar a estampa.
          </p>
          {!multiplyTarget && (
            <p className="mt-2 rounded-xl border border-purple-900/50 bg-black/40 p-2.5 text-[10px] leading-relaxed text-pink-300">
              {doc.elements.length > 1
                ? "Esta função é só para um desenho. Seus outros elementos e cartelas não serão alterados."
                : "Use Adicionar elemento, logo acima, para enviar um lacinho."}
            </p>
          )}
          <label className="mt-3 block rounded-xl border border-purple-900/60 bg-[#160d26] px-3 py-2 focus-within:border-pink-500/70">
            <span className="block font-display text-[9px] font-extrabold uppercase tracking-[0.14em] text-pink-400">
              Quantidade total de desenhos (50 a 200)
            </span>
            <input
              type="number"
              min={50}
              max={200}
              step={1}
              inputMode="numeric"
              value={repeatCountText}
              onChange={(event) => setRepeatCountText(event.target.value)}
              className="w-full bg-transparent text-sm font-bold text-white outline-none"
              aria-label="Quantidade de cópias do único desenho"
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Quantidades sugeridas">
            {[50, 70, 100, 150, 200].map((quantity) => (
              <button
                key={quantity}
                type="button"
                onClick={() => setRepeatCountText(String(quantity))}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer",
                  parsedRepeatCount === quantity
                    ? "border-pink-500 bg-[#250935] text-white shadow-[0_0_10px_rgba(236,72,153,0.35)]"
                    : "border-purple-900/60 bg-[#160d26] text-zinc-300 hover:border-pink-500/50 hover:text-white",
                )}
              >
                {quantity}
              </button>
            ))}
          </div>
          {!validRepeatCount && (
            <p className="mt-2 text-[10px] text-pink-400 font-medium">
              Digite uma quantidade inteira entre 50 e 200.
            </p>
          )}
          <Button
            variant="brand"
            className="mt-3 min-h-10 w-full whitespace-normal text-center"
            disabled={!multiplyTarget || !validRepeatCount}
            onClick={() => {
              if (!multiplyTarget || !validRepeatCount) return;
              store.multiplyElement(multiplyTarget.id, parsedRepeatCount);
              toast.success(`${parsedRepeatCount} desenhos distribuídos e girados automaticamente!`);
            }}
          >
            <Shuffle /> Multiplicar, girar e espalhar
          </Button>
          {sameMultiplicationBatch && (
            <div className="mt-3 space-y-3 rounded-xl border border-purple-900/60 bg-[#140a25] p-3">
              <p className="text-xs font-bold text-pink-400">Aumentar todos ficou mais fácil</p>
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Clique em qualquer desenho na estampa. Na caixa do desenho selecionado, escolha
                “Todos os laços” e aumente pela escala ou pelos botões + e −.
                Para mexer em um só, escolha “Só este laço”.
              </p>
              <Button
                variant="soft"
                className="min-h-10 w-full whitespace-normal text-center"
                disabled={!validRepeatCount}
                onClick={() => {
                  if (!multiplyTarget || !validRepeatCount) return;
                  store.multiplyElement(multiplyTarget.id, parsedRepeatCount);
                  toast.success(`${parsedRepeatCount} desenhos refeitos com tamanhos equilibrados!`);
                }}
              >
                <Shuffle /> Refazer todos do mesmo tamanho
              </Button>
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Use este botão se algum desenho ficou enorme: ele corrige os tamanhos e espalha todos de novo.
              </p>
            </div>
          )}
          <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
            Depois de multiplicar, clique em um laço: a escala permite aumentar todos ou editar só um.
            O rapport mantém a continuidade nas bordas.
          </p>
        </div>
      </Section>

      <Section icon={<Wand2 />} label="Opção 2 · Automática em lote">
        <Button variant="brand" className="h-11 w-full" onClick={batchPicker.open}>
          <Images /> Adicionar vários elementos
        </Button>
        <Button variant="brand" className="min-h-11 w-full whitespace-normal px-2 text-center text-[10px] tracking-[0.07em]" disabled={processingSheet} onClick={sheetPicker.open}>
          {processingSheet ? <Loader2 className="animate-spin" /> : <ImagePlus />}
          {processingSheet ? "Separando elementos..." : "Enviar cartela e separar elementos"}
        </Button>
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Envie uma cartela PNG com fundo transparente. Os desenhos separados serão recortados e espalhados automaticamente.
          Letras próximas de uma mesma palavra serão mantidas juntas sempre que possível.
          Você pode usar o papel digital ou mudar a cor de fundo nos controles acima.
        </p>
        {store.hasSheet && (
          <div className="rounded-xl border border-purple-900/60 bg-[#140a25] p-3">
            <SliderRow
              label="Escala de todos os elementos"
              value={store.sheetScale}
              display={`${Math.round(store.sheetScale * 100)}%`}
              min={0.7}
              max={3}
              step={0.1}
              onChange={store.setSheetScale}
              onStep={(direction) => store.setSheetScale(store.sheetScale + direction * 0.1)}
            />
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
              Aumente ou diminua todos os desenhos da cartela de uma vez, sem alterar as proporções.
            </p>
            <Button
              variant="soft"
              className="mt-3 min-h-10 w-full"
              disabled={!store.canSpreadSheet}
              onClick={store.spreadSheet}
            >
              <Shuffle /> Espalhar mais os desenhos
            </Button>
            <Button
              variant="soft"
              className="mt-2 min-h-10 w-full"
              disabled={!store.canTightenSheet}
              onClick={store.tightenSheet}
            >
              <Undo2 /> Aproximar os desenhos
            </Button>
            <Button
              variant="panel"
              className="mt-2 min-h-10 w-full border-lilac/40"
              disabled={!store.canResetSheetSpacing}
              onClick={store.resetSheetSpacing}
            >
              <Grid2x2 /> Espaçamento equilibrado
            </Button>
            <Button
              variant="panel"
              className="mt-2 min-h-10 w-full"
              disabled={!store.canUndoSheetSpacing}
              onClick={store.undoSheetSpacing}
            >
              <Undo2 /> Desfazer último ajuste
            </Button>
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
              Espalhar e Aproximar mudam a distância entre os desenhos sem aumentar cada um nem
              alterar o tamanho total da estampa. Se o espaçamento chegar ao limite, use o botão
              contrário. Espaçamento equilibrado volta ao padrão de 4 × 4 repetições de uma
              vez, mesmo que você tenha espalhado demais. Desfazer recupera o último ajuste.
            </p>
          </div>
        )}
        {store.pendingBatch.length > 0 && (
          <div className="rounded-xl border border-purple-900/60 bg-[#160d26] p-2">
            <div className="mb-1.5 flex items-center justify-between px-0.5">
              <span className="text-[10px] text-muted-foreground">
                {store.pendingBatch.length} {store.pendingBatch.length === 1 ? "imagem" : "imagens"} no lote
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {store.pendingBatch.map((a) => (
                <div key={a.id} className="group relative aspect-square overflow-hidden rounded-md bg-checker">
                  <img src={a.src} alt={a.name} className="h-full w-full object-contain" />
                  <button
                    type="button"
                    onClick={() => store.removeFromBatch(a.id)}
                    className="absolute right-0.5 top-0.5 hidden h-4 w-4 items-center justify-center rounded-full bg-background/85 text-foreground group-hover:flex"
                    aria-label={`Remover ${a.name} do lote`}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
        <Button
          variant="brand"
          className="h-10 w-full"
          disabled={store.pendingBatch.length === 0}
          onClick={store.createComposition}
        >
          <Wand2 /> Criar composição automática
        </Button>
        {store.hasSeparateBatch && !sameMultiplicationBatch && (
          <div className="rounded-xl border border-purple-900/60 bg-[#140a25] p-3">
            <SliderRow
              label="Tamanho de todos os desenhos"
              value={store.batchScale}
              display={`${Math.round(store.batchScale * 100)}%`}
              min={0.3}
              max={3}
              step={0.1}
              onChange={store.setBatchScale}
              onStep={(direction) => store.setBatchScale(store.batchScale + direction * 0.1)}
            />
            <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
              Aumente ou diminua todos os desenhos enviados separados, um a um ou em lote, sem distorcer.
              Depois, clique em qualquer desenho na estampa para ajustar somente aquele.
            </p>
          </div>
        )}
        <Button variant="soft" className="h-9 w-full" disabled={!store.hasBatch} onClick={store.regenerateComposition}>
          <Shuffle /> Gerar outra composição
        </Button>
      </Section>

      <Section icon={<Grid2x2 />} label="Opção 3 · Repetir arte pronta">
        <Button variant="brand" className="h-11 w-full" onClick={readyTilePicker.open}>
          <ImagePlus /> Enviar kit digital pronto
        </Button>
        {doc.readyTile && (
          <>
            <div className="flex items-center gap-2 rounded-xl border border-purple-900/60 bg-[#160d26] p-2">
              <img
                src={doc.readyTile.src}
                alt="Arte pronta carregada"
                className="h-12 w-12 shrink-0 rounded-md bg-checker object-contain"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-white">{doc.readyTile.name}</p>
                <p className="text-[10px] text-pink-400">Arte pronta inteira, sem separar os elementos</p>
              </div>
              <button
                type="button"
                className="rounded-lg border border-pink-900/40 bg-[#1e0e22] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#2b1430] cursor-pointer"
                onClick={store.removeReadyTile}
              >
                Remover
              </button>
            </div>
            <div className="space-y-3 rounded-xl border border-purple-900/60 bg-[#140a25] p-3">
              <p className="text-xs font-bold text-pink-400">Aumentar ou diminuir a estampa pronta</p>
              <p className="text-[10px] text-muted-foreground">
                O programa ajusta todas as flores e desenhos juntos, sem separar nenhum elemento nem alterar a medida do papel.
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="brand"
                  className="min-h-10 whitespace-normal text-center text-[10px]"
                  disabled={s.cols <= 1 && s.rows <= 1}
                  onClick={() => store.setReadyTileRepeats(Math.max(1, Math.max(s.cols, s.rows) - 1))}
                >
                  + Aumentar desenhos
                </Button>
                <Button
                  variant="panel"
                  className="min-h-10 whitespace-normal text-center text-[10px]"
                  disabled={s.cols >= 10 || s.rows >= 10}
                  onClick={() => store.setReadyTileRepeats(Math.max(s.cols, s.rows) + 1)}
                >
                  − Diminuir desenhos
                </Button>
              </div>
              <p className="text-[10px] text-lilac">
                {s.cols} × {s.rows} repetições · papel inteiro {Math.round(s.cols * s.moduleW * 100) / 100} × {Math.round(s.rows * s.moduleH * 100) / 100} cm
              </p>
              <p className="text-[10px] leading-relaxed text-muted-foreground">
                Use somente os dois botões acima: o + aumenta TODOS os desenhos do kit;
                o − diminui. O tamanho do papel permanece igual.
                {doc.readyTileSourceRepeats && doc.readyTileSourceRepeats > 1
                  ? ` A imagem já veio com ${doc.readyTileSourceRepeats} × ${doc.readyTileSourceRepeats} repetições internas; elas foram identificadas para manter as emendas.`
                  : " Aumente dentro do limite da arte pronta; para não perder qualidade, use o arquivo original."}
              </p>
            </div>
          </>
        )}
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Envie a arte já montada. Ela será repetida inteira, lado a lado e de cima para baixo, sem separar os desenhos.
          Para não aparecerem emendas, as bordas do arquivo original precisam combinar.
        </p>
      </Section>

      <Section icon={<Sparkles />} label="Opção 4 · Criar estampas com IA">
        <Button variant="brand" className="h-11 w-full" onClick={onOpenAIStudio}>
          <Wand2 /> Enviar elemento para IA
        </Button>
        <p className="text-[10px] leading-relaxed text-muted-foreground">
          Escolha a composição e o estilo do papel para criar 3 ou 4 estampas. A conexão com sua IA será feita depois.
        </p>
      </Section>

      <Section icon={<Layers />} label="Elementos carregados">
        {(doc.elements.length > 0 || doc.background || doc.readyTile) && (
          <button
            type="button"
            className="mb-3 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-pink-900/40 bg-[#1e0e22] px-4 text-xs font-bold text-white transition-all hover:bg-[#2b1430] cursor-pointer"
            disabled={processingSheet}
            onClick={() => setNewCollectionOpen(true)}
          >
            <Trash2 className="size-4 text-pink-400" /> Apagar todos os elementos
          </button>
        )}
        <LayersList store={store} />
      </Section>

      <UrlDialog
        open={urlTarget === "element" || urlTarget === "background"}
        onOpenChange={(o) => !o && setUrlTarget(null)}
        title={urlTarget === "background" ? "Fundo por link" : "Elemento por link"}
        onSubmit={async (url) => {
          const asset = await assetFromUrl(url);
          if (urlTarget === "background") store.setBackground(asset);
          else store.addElement(asset);
        }}
      />

      <DrivePickerModal
        open={drivePickerTarget !== null}
        onOpenChange={(o) => !o && setDrivePickerTarget(null)}
        title={drivePickerTarget === "background" ? "Pegar Fundo do Drive" : "Pegar Elemento do Drive"}
        filterKind={drivePickerTarget === "background" ? "fundo" : "elemento"}
        onPick={async (item: DriveItem) => {
          try {
            const asset = await assetFromUrl(item.url);
            if (drivePickerTarget === "background") {
              store.setBackground(asset);
              toast.success(`Fundo "${item.title}" aplicado do Drive!`);
            } else {
              store.addElement(asset);
              toast.success(`Elemento "${item.title}" adicionado do Drive!`);
            }
          } catch {
            toast.error("Não foi possível carregar imagem do Drive.");
          } finally {
            setDrivePickerTarget(null);
          }
        }}
      />
    </div>
  );
}
