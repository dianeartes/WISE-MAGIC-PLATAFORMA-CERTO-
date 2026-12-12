import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  FolderArchive,
  ImagePlus,
  Layers,
  Link2,
  Loader2,
  MessageSquareText,
  Palette,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DrivePickerModal } from "../DrivePickerModal";
import type { DriveItem } from "@/lib/drive/driveStorage";
import {
  addAssetFromBlob,
  assetUrl,
  getImage,
  IMAGE_ACCEPT,
  isImageFile,
  loadImage,
  useAssetsVersion,
} from "@/lib/studio/assets";
import { computeRegions, regionCount, resizeCenterFrame } from "@/lib/studio/geometry";
import { importImageFiles, importImageUrl } from "@/lib/studio/importers";
import { fmtCm } from "@/lib/studio/id";
import { BEGINNER_TIPS, PHRASES } from "@/lib/studio/library";
import {
  activeVariant,
  canMovePaperOrder,
  movePaperOrder,
  newImageObject,
  newTextObject,
  placeNewPaper,
  preservePaperWidth,
} from "@/lib/studio/project";
import { removeBackgroundFromAsset, shortBgStage } from "@/lib/studio/remove-bg";
import { coverScale, paperBox } from "@/lib/studio/render";
import { useEditor } from "@/lib/studio/store";
import { builtinTemplates, isTwoSidedTemplate } from "@/lib/studio/templates";
import type { ImageObject, SlotId } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { PaperControls } from "../PaperControls";
import { Hint, PanelHeader, Section, SliderRow, ToggleRow } from "../ui";

type Sub = "fundos" | "elementos" | "frases" | "logo";

const SLOT_COLORS = ["text-pink", "text-lilac", "text-gold"];
const SLOT_TITLES = ["Estampa base", "2ª estampa — por cima", "3ª estampa — por cima"];

export function ImagePanel() {
  const [sub, setSub] = useState<Sub>("fundos");
  const selectedSlot = useEditor((s) => s.selectedSlot);
  // Clicking a blank physical piece should open its digital-paper controls,
  // even if the artisan was previously browsing PNG elements or phrases.
  useEffect(() => {
    if (selectedSlot !== null) setSub("fundos");
  }, [selectedSlot]);
  return (
    <div>
      <PanelHeader eyebrow="Painel de criação" title="Fundos, Elementos, Frases e Logo" />
      <div className="mb-4 grid grid-cols-4 gap-1.5 rounded-2xl border border-purple-900/40 bg-[#0a0414] p-1.5">
        {(
          [
            ["fundos", "3 Fundos", Layers],
            ["elementos", "Elementos", Sparkles],
            ["frases", "Frases", MessageSquareText],
            ["logo", "Logo", ShieldCheck],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            onClick={() => setSub(k)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-[11px] font-semibold transition-all cursor-pointer",
              sub === k
                ? "bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 text-white shadow-[0_0_16px_rgba(236,72,153,0.45)]"
                : "text-zinc-400 hover:text-white hover:bg-white/5",
            )}
          >
            <Icon className={cn("size-4", sub === k ? "text-white" : "text-zinc-400")} />
            {label}
          </button>
        ))}
      </div>
      <SelectedPngTools />
      {sub === "fundos" && <PapersTab onAddElement={() => setSub("elementos")} />}
      {sub === "elementos" && <ElementsTab kind="element" />}
      {sub === "frases" && <PhrasesTab />}
      {sub === "logo" && <ElementsTab kind="logo" />}
    </div>
  );
}

/** Quick actions where PNGs are uploaded; keeps the original element dimensions. */
function SelectedPngTools() {
  const project = useEditor((s) => s.project)!;
  const selection = useEditor((s) => s.selection);
  const update = useEditor((s) => s.update);
  const [removingBg, setRemovingBg] = useState(false);
  const [bgStage, setBgStage] = useState("");
  const selectedImages = project.objects.filter(
    (o): o is ImageObject => o.type === "image" && !o.locked && selection.includes(o.id),
  );
  const ids = selectedImages.map((o) => o.id);
  // A única imagem selecionada, travada ou não — o botão só aparece para ela.
  const selectedImageObjs = project.objects.filter(
    (o): o is ImageObject => o.type === "image" && selection.includes(o.id),
  );
  const single = selectedImageObjs.length === 1 ? selectedImageObjs[0]! : null;

  /** Tira o fundo da imagem selecionada ali mesmo, sem abrir o app separado. */
  const handleRemoveBg = async () => {
    if (!single || single.type !== "image" || removingBg) return;
    const objectId = single.id;
    const assetId = single.assetId;
    const name = single.name;
    setRemovingBg(true);
    setBgStage("Carregando modelo…");
    try {
      const rec = await removeBackgroundFromAsset(assetId, name, (stage) =>
        setBgStage(shortBgStage(stage)),
      );
      // Troca só o asset: o resultado tem as mesmas dimensões, então a
      // imagem sem fundo cai no mesmo lugar e tamanho. O update registra
      // no histórico, então o Desfazer volta a original.
      update("Remover fundo", (d) => {
        const o = d.objects.find((x) => x.id === objectId);
        if (o && o.type === "image") o.assetId = rec.id;
      });
      toast.success("Fundo removido!");
    } catch (e) {
      // Se falhar, nada muda: a original continua intacta.
      toast.error(e instanceof Error ? e.message : "Não foi possível remover o fundo.");
    } finally {
      setRemovingBg(false);
      setBgStage("");
    }
  };

  // Só uma imagem travada selecionada: mostra só o botão, desativado.
  if (!ids.length) {
    if (!single?.locked) return null;
    return (
      <div className="mb-4 rounded-xl border border-primary/40 bg-muted/30 p-3">
        <p className="mb-1 text-sm font-bold text-foreground">Ajustar PNG selecionado</p>
        <p className="mb-3 text-xs text-muted-foreground">
          A imagem está travada — destrave para remover o fundo.
        </p>
        <Button variant="brand" size="sm" className="w-full" disabled>
          <Eraser /> Remover fundo
        </Button>
      </div>
    );
  }

  const mirror = (axis: "flipX" | "flipY") => {
    update(axis === "flipX" ? "Espelhar PNG na horizontal" : "Espelhar PNG na vertical", (draft) => {
      for (const object of draft.objects) {
        if (ids.includes(object.id) && object.type === "image" && !object.locked) {
          object[axis] = !object[axis];
        }
      }
    });
  };

  const reorder = (front: boolean) => {
    update(front ? "Trazer PNG para frente" : "Enviar PNG para trás", (draft) => {
      const chosen = draft.objects.filter((o) => ids.includes(o.id));
      const rest = draft.objects.filter((o) => !ids.includes(o.id));
      // The array is drawn back-to-front, so last always appears above others.
      // Retain the relative order of multiple selected elements.
      draft.objects = front ? [...rest, ...chosen] : [...chosen, ...rest];
    });
  };

  const setOutline = (property: "outlineEnabled" | "outlineColor" | "outlineWidthMm", value: boolean | string | number) => {
    update("Ajustar contorno do PNG", (draft) => {
      for (const object of draft.objects) {
        if (!ids.includes(object.id) || object.type !== "image" || object.locked) continue;
        if (property === "outlineEnabled" && typeof value === "boolean") object.outlineEnabled = value;
        if (property === "outlineColor" && typeof value === "string") object.outlineColor = value;
        if (property === "outlineWidthMm" && typeof value === "number") object.outlineWidthMm = value;
      }
    }, `image-${property}`);
  };

  const first = selectedImages[0]!;
  const outlineActive = selectedImages.every((o) => o.outlineEnabled);

  return (
    <div className="mb-4 rounded-xl border border-primary/40 bg-muted/30 p-3">
      <p className="mb-1 text-sm font-bold text-foreground">
        Ajustar PNG selecionado{ids.length > 1 ? ` (${ids.length})` : ""}
      </p>
      <p className="mb-3 text-xs text-muted-foreground">
        Espelhe ou coloque o elemento na frente dos outros desenhos, sem esticar a imagem.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button size="sm" variant="soft" className="w-full" onClick={() => mirror("flipX")}>
          <FlipHorizontal2 /> Espelhar H
        </Button>
        <Button size="sm" variant="soft" className="w-full" onClick={() => mirror("flipY")}>
          <FlipVertical2 /> Espelhar V
        </Button>
        <Button size="sm" variant="soft" className="w-full" onClick={() => reorder(false)}>
          <ArrowDown /> Para Trás
        </Button>
        <Button size="sm" variant="brand" className="w-full" onClick={() => reorder(true)}>
          <ArrowUp /> Para Frente
        </Button>
      </div>
      <div className="mt-4 border-t border-border pt-3">
        <ToggleRow
          label="Contorno fino no elemento"
          checked={outlineActive}
          onChange={(enabled) => setOutline("outlineEnabled", enabled)}
        />
        {outlineActive && (
          <div className="mt-3 space-y-3">
            <label className="block">
              <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                Cor do contorno
              </span>
              <div className="flex h-9 items-center gap-2 rounded-lg border border-input bg-background/60 px-1.5">
                <input
                  type="color"
                  value={first.outlineColor ?? "#ffffff"}
                  onChange={(event) => setOutline("outlineColor", event.target.value)}
                  aria-label="Escolher cor do contorno do PNG"
                  className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <span className="font-mono text-xs text-muted-foreground">
                  {first.outlineColor ?? "#ffffff"}
                </span>
              </div>
            </label>
            <SliderRow
              label="Espessura do contorno"
              value={first.outlineWidthMm ?? 0.6}
              min={0.1}
              max={3}
              step={0.1}
              format={(value) => fmtCm(value, 2)}
              onChange={(value) => setOutline("outlineWidthMm", value)}
            />
            <p className="text-[11px] text-muted-foreground">
              O contorno acompanha o desenho do PNG, sem formar um quadrado em volta.
            </p>
          </div>
        )}
        {single && (
          <Button
            variant="brand"
            size="sm"
            className="mt-3 w-full"
            disabled={removingBg || single.locked}
            onClick={handleRemoveBg}
          >
            {removingBg ? <Loader2 className="animate-spin" /> : <Eraser />}
            {removingBg ? bgStage : "Remover fundo"}
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Caixinha de cor de cada Papel Digital. A cor é uma camada lisa do próprio
 * slot: sozinha preenche o molde; com estampa, fica por baixo dela e segue a
 * ordem das camadas. Salva na variação, junto com os papéis digitais.
 */
function PaperColorBox({ slot }: { slot: SlotId }) {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const selectSlot = useEditor((s) => s.selectSlot);
  const variant = activeVariant(project);
  const savedColor = variant.paperColors?.[slot] ?? null;
  const [draftColor, setDraftColor] = useState(savedColor ?? "#ec4899");
  const locked = project.papers[slot].locked;

  useEffect(() => {
    if (savedColor) setDraftColor(savedColor);
  }, [savedColor]);

  const applyColor = (color: string) => {
    if (locked) return;
    setDraftColor(color);
    update(
      `Usar cor no Papel Digital ${slot + 1}`,
      (d) => {
        const v = d.variants.find((x) => x.id === d.activeVariantId)!;
        v.paperColors ??= [null, null, null];
        v.paperColors[slot] = color;
        d.papers[slot].visible = true;
      },
      `paper-color-${slot}`,
    );
    selectSlot(slot);
  };

  const removeColor = () => {
    if (locked) return;
    update(`Tirar cor do Papel Digital ${slot + 1}`, (d) => {
      const v = d.variants.find((x) => x.id === d.activeVariantId)!;
      v.paperColors ??= [null, null, null];
      v.paperColors[slot] = null;
    });
    selectSlot(slot);
  };

  return (
    <div className="mt-2 rounded-2xl border border-purple-500/30 bg-[#16092b] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold text-white">
          <Palette className="size-5 shrink-0 text-pink-400" />
          Cor lisa no molde
        </p>
        {savedColor && (
          <span className="rounded-full bg-pink-500/20 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-pink-200">
            Aplicada
          </span>
        )}
      </div>
      <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
        Use só a cor, sem estampa, ou deixe a cor por baixo da estampa. Se a estampa for fechada,
        deixe a cor no papel de baixo e a estampa no papel de cima.
      </p>
      <div className="mt-3 flex flex-col gap-2.5">
        <label
          className={cn(
            "flex w-full min-w-0 items-center gap-3 rounded-2xl border border-purple-500/40 bg-[#090312]/80 px-3 py-3 transition-colors focus-within:border-pink-400 focus-within:ring-2 focus-within:ring-pink-500/40",
            locked ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:border-pink-500/70",
          )}
        >
          <span
            className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border-2 border-white/50 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.25),0_4px_14px_rgba(0,0,0,0.35)]"
            style={{ backgroundColor: draftColor }}
          >
            <input
              type="color"
              value={draftColor}
              disabled={locked}
              onChange={(event) => applyColor(event.target.value)}
              aria-label={`Escolher cor lisa do Papel Digital ${slot + 1}`}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold leading-snug text-white">Cor escolhida</span>
            <span className="block font-mono text-base font-bold uppercase leading-snug text-white">
              {draftColor}
            </span>
            <span className="block text-sm leading-snug text-zinc-300">
              Clique na caixinha para escolher a cor
            </span>
          </span>
        </label>
        {savedColor ? (
          <Button
            type="button"
            variant="soft"
            size="sm"
            disabled={locked}
            onClick={removeColor}
            className="w-full"
          >
            Tirar cor
          </Button>
        ) : (
          <Button
            type="button"
            variant="brand"
            size="sm"
            disabled={locked}
            onClick={() => applyColor(draftColor)}
            className="w-full"
          >
            Usar esta cor
          </Button>
        )}
      </div>
      {locked && (
        <p className="mt-2 text-sm leading-relaxed text-amber-200">
          Este papel está travado — destrave para mudar ou tirar a cor.
        </p>
      )}
      {savedColor && !variant.papers[slot] && (
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            variant="soft"
            size="xs"
            disabled={locked || !canMovePaperOrder(project, slot, -1)}
            onClick={() => update("Enviar cor para trás", (d) => movePaperOrder(d, slot, -1))}
          >
            <ArrowDown /> Para Trás
          </Button>
          <Button
            type="button"
            variant="brand"
            size="xs"
            disabled={locked || !canMovePaperOrder(project, slot, 1)}
            onClick={() => update("Trazer cor para frente", (d) => movePaperOrder(d, slot, 1))}
          >
            <ArrowUp /> Para Frente
          </Button>
        </div>
      )}
    </div>
  );
}

function PapersTab({ onAddElement }: { onAddElement: () => void }) {
  useAssetsVersion();
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const activeSlot = useEditor((s) => s.activeSlot);
  const selectSlot = useEditor((s) => s.selectSlot);
  const frameResizeMode = useEditor((s) => s.frameResizeMode);
  const setFrameResizeMode = useEditor((s) => s.setFrameResizeMode);
  const variant = activeVariant(project);
  const n = regionCount(project.split, project.template);
  const independentParts = isTwoSidedTemplate(project.template);
  const portaCelular = project.template.id === "builtin:porta-celular";
  const portaCanetas = project.template.id.startsWith("builtin:porta-canetas-");
  const caixaPresente = project.template.id.startsWith("builtin:caixa-presente-visor-");
  const caixaDuasFolhas = project.template.id === "builtin:caixa-duas-folhas";
  const caixinhaTampa = project.template.id === "builtin:caixinha-papel-tampa";
  const caixinhaBase = project.template.id === "builtin:caixinha-papel-base";
  const frasqueiraA3 = project.template.id === "builtin:frasqueira-a3" && project.template.parts.length === 2;
  const frasqueiraAntiga = project.template.id === "builtin:frasqueira-a3" && project.template.parts.length === 1;
  const centralMode = project.split.mode === "center-rect" || project.split.mode === "center-square";
  const widthPct = project.split.mode === "center-square"
    ? Math.max(85, Math.round(project.split.d1 * 100))
    : Math.round(project.split.d1 * 100);
  const heightPct = project.split.mode === "center-square"
    ? 38
    : Math.round(project.split.d2 * 100);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const [driveSlot, setDriveSlot] = useState<SlotId | null>(null);

  const setPaperFromDrive = async (slot: SlotId, item: DriveItem) => {
    try {
      const a = await importImageUrl(item.url);
      const originalId = variant.papers[slot];
      const before = originalId ? await loadImage(originalId) : null;
      update(`Aplicar ${item.title} no papel ${slot + 1}`, (d) => {
        const v = d.variants.find((x) => x.id === d.activeVariantId)!;
        if (!v.papers[slot]) placeNewPaper(d, slot);
        else if (v.papers[slot] === originalId) preservePaperWidth(d, slot, before, a);
        v.papers[slot] = a.id;
      });
      selectSlot(slot);
      toast.success(`Estampa "${item.title}" do Drive aplicada no molde!`);
    } catch {
      toast.error("Não foi possível carregar a imagem do Drive.");
    }
  };

  const setPaper = async (slot: SlotId, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/") && !isImageFile(file.name)) {
      toast.error("Formato não suportado. Use PNG, JPG ou WEBP.");
      return;
    }
    const originalId = variant.papers[slot];
    const before = originalId ? await loadImage(originalId) : null;
    try {
      // Guardamos o File antes de limpar o input para permitir reenviar o mesmo arquivo.
      const a = await addAssetFromBlob(file, file.name.replace(/\.[^.]+$/, ""));
      if (useEditor.getState().project?.id !== project.id) return;
      update(`Aplicar ${a.name} no papel ${slot + 1}`, (d) => {
        const v = d.variants.find((x) => x.id === d.activeVariantId)!;
        if (!v.papers[slot]) placeNewPaper(d, slot);
        else if (v.papers[slot] === originalId) preservePaperWidth(d, slot, before, a);
        v.papers[slot] = a.id;
      });
      selectSlot(slot);
      toast.success(originalId ? "Estampa trocada mantendo a largura escolhida." : "Estampa enviada para o molde.");
    } catch {
      toast.error("Não foi possível importar esta imagem. Confira o arquivo e o espaço disponível no navegador.");
    }
  };

  return (
    <div>
      <Hint>{BEGINNER_TIPS.papers}</Hint>
      {(caixinhaTampa || caixinhaBase) && (
        <div className="mb-4 rounded-xl border border-primary/40 bg-primary/5 p-3">
          <p className="mb-1 text-sm font-bold text-foreground">
            {caixinhaTampa ? "Tampa · Duas estampas e um PNG" : "Base · Uma estampa"}
          </p>
          <p className="mb-3 text-xs text-muted-foreground">
            {caixinhaTampa
              ? "Papel 1: áreas amarelas da tampa. Papel 2: somente o painel rosa central. As quatro abas brancas ficam sem estampa."
              : "Papel 1: todas as áreas amarelas da base. As duas abas superiores e a aba trapezoidal inferior continuam brancas."}
            {" "}Este gabarito sai sozinho em sua folha A4 horizontal.
          </p>
          {caixinhaTampa && (
            <Button variant="brand" size="sm" onClick={onAddElement}>
              <ImagePlus /> Adicionar elemento PNG no centro
            </Button>
          )}
        </div>
      )}
      {caixaDuasFolhas && (
        <div className="mb-4 rounded-xl border border-primary/40 bg-primary/5 p-3">
          <p className="mb-1 text-sm font-bold text-foreground">Caixinha · 2 estampas + 1 elemento</p>
          <p className="mb-2 text-xs text-muted-foreground">
            <strong>Papel Digital 1:</strong> fundo estampado das duas folhas, inclusive
            laterais e tampa. <strong>Papel Digital 2:</strong> estampa diferente somente
            no retângulo central da frente (como o xadrez da referência).
          </p>
          <p className="mb-3 text-xs text-muted-foreground">
            <strong>Elemento PNG:</strong> coloque a frase ou desenho central por cima
            das estampas. Ao imprimir, a frente e o verso saem em duas folhas A4 separadas.
          </p>
          <Button variant="brand" size="sm" onClick={onAddElement}>
            <ImagePlus /> Adicionar elemento PNG na frente
          </Button>
        </div>
      )}
      {caixaPresente && (
        <div className="mb-4 rounded-xl border border-primary/40 bg-primary/5 p-3">
          <p className="mb-1 text-sm font-bold text-foreground">Caixa de presente · Abas de outra cor</p>
          <p className="mb-3 text-xs text-muted-foreground">
            A estampa cobre os painéis da caixa. As abas de fechamento e de colagem
            podem ficar lisas, como as partes vermelhas do modelo de Natal.
            O visor continua vazado e os elementos PNG podem ficar por cima.
          </p>
          <ToggleRow
            label="Abas com cor lisa (sem estampa)"
            checked={project.flapColorEnabled !== false}
            onChange={(enabled) => update("Separar cor das abas", (d) => {
              d.flapColorEnabled = enabled;
            })}
          />
          {project.flapColorEnabled !== false && (
            <div className="mt-3 space-y-2">
              <label className="flex items-center justify-between gap-3 text-xs font-semibold text-foreground">
                Escolher a cor das abas
                <input
                  type="color"
                  aria-label="Cor lisa das abas da caixa de presente"
                  value={project.flapColor || "#be1830"}
                  onChange={(event) => update("Alterar cor das abas", (d) => {
                    d.flapColor = event.target.value;
                  }, "caixa-aba-cor")}
                  className="h-9 w-12 cursor-pointer rounded border border-input bg-background p-1"
                />
              </label>
              <div className="flex flex-wrap gap-2">
                {([
                  ["Vermelho", "#be1830"],
                  ["Verde", "#225b3b"],
                  ["Dourado", "#c5a04a"],
                  ["Branco", "#ffffff"],
                ] as const).map(([label, color]) => (
                  <Button
                    key={color}
                    size="xs"
                    variant={project.flapColor === color ? "brand" : "soft"}
                    onClick={() => update("Escolher abas " + label, (d) => {
                      d.flapColor = color;
                    })}
                  >
                    <span className="inline-block size-3 rounded-full border border-border" style={{ backgroundColor: color }} />
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      {project.split.mode === "parts" && n === 2 && (
        <div className="mb-4 rounded-xl border border-lilac/40 bg-lilac/5 p-3">
          <p className="mb-1 text-sm font-bold text-foreground">Estampas nas duas peças</p>
          <p className="mb-3 text-xs text-muted-foreground">
            Você pode repetir a mesma estampa nas duas peças ou colocar outra cor/desenho
            no Papel Digital 2. Cada uma continua ajustável separadamente.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="soft"
              size="sm"
              disabled={!variant.papers[0]}
              onClick={() => {
                if (!variant.papers[0]) return;
                update("Usar o mesmo papel nas duas peças", (d) => {
                  const v = d.variants.find((x) => x.id === d.activeVariantId)!;
                  if (!v.papers[1]) placeNewPaper(d, 1);
                  v.papers[1] = v.papers[0];
                  d.papers[1].visible = true;
                  const image = getImage(v.papers[0]);
                  const regions = computeRegions(d);
                  const first = regions.find((r) => r.slot === 0);
                  const second = regions.find((r) => r.slot === 1);
                  if (image && first && second) {
                    const source = d.papers[0];
                    const target = d.papers[1];
                    target.fit = source.fit;
                    if (source.fit === "repeat") target.tileMm = source.tileMm;
                    else target.scale = paperBox(source, first, image).w /
                      (image.width * coverScale(image, second));
                  }
                });
                selectSlot(1);
              }}
            >
              Mesma estampa nas duas
            </Button>
            <Button
              variant="brand"
              size="sm"
              onClick={() => {
                selectSlot(1);
                inputs.current[1]?.click();
              }}
            >
              Outra estampa no Papel 2
            </Button>
          </div>
          {!variant.papers[0] && (
            <p className="mt-2 text-[11px] text-muted-foreground">
              Envie primeiro o Papel Digital 1 para habilitar a cópia da mesma estampa.
            </p>
          )}
        </div>
      )}
      {frasqueiraAntiga && (
        <div className="mb-4 rounded-xl border border-lilac/40 bg-lilac/5 p-3">
          <p className="mb-1 text-sm font-bold text-foreground">Sua Frasqueira agora tem tampa editável</p>
          <p className="mb-3 text-xs text-muted-foreground">
            Este projeto foi criado com o molde antigo. Ative a tampa para
            usar o Papel Digital 1 no corpo e o Papel Digital 2 na tampa,
            mantendo as artes e elementos que você já colocou.
          </p>
          <Button
            variant="brand"
            size="sm"
            onClick={() => update("Ativar tampa editável da Frasqueira", (d) => {
              const atualizado = builtinTemplates().find((t) => t.id === "builtin:frasqueira-a3");
              if (!atualizado) return;
              d.template.parts = structuredClone(atualizado.parts);
              d.split.mode = "parts";
            })}
          >
            Ativar tampa editável
          </Button>
        </div>
      )}
      {portaCelular && (
        <div className="mb-4 rounded-xl border border-lilac/40 bg-lilac/5 p-3">
          <p className="mb-1 text-sm font-bold text-foreground">Porta Celular · Frente e Verso</p>
          <p className="text-xs text-muted-foreground">
            Use o Papel Digital 1 para estampar a frente e o Papel Digital 2 para estampar o verso.
            Cada lado recebe sua arte separadamente, dentro do contorno original, sem esticar.
          </p>
        </div>
      )}
      {portaCanetas && (
        <div className="mb-4 rounded-xl border border-lilac/40 bg-lilac/5 p-3">
          <p className="mb-1 text-sm font-bold text-foreground">Caixa Porta-Canetas · Artes independentes</p>
          <p className="text-xs text-muted-foreground">
            Papel Digital 1: {project.template.id.includes("tampa-berco") ? "tampa" : "estrutura de encaixe"}.
            Papel Digital 2: {project.template.id.includes("tampa-berco") ? "berço" : "tira lateral"}.
            Coloque suas estampas dentro dos recortes e use “Duplicar para baixo (espelhado)”
            no papel que quiser repetir. A outra peça e a janela vazada não mudam.
          </p>
        </div>
      )}
      {frasqueiraA3 && (
        <div className="mb-4 rounded-xl border border-lilac/40 bg-lilac/5 p-3">
          <p className="mb-1 text-sm font-bold text-foreground">Frasqueira · Corpo e Tampa</p>
          <p className="text-xs text-muted-foreground">
            Papel Digital 1: fundo e laterais do corpo. Papel Digital 2:
            somente a tampa. O botão “Repetir estampa” repete apenas o papel
            escolhido, sem copiar os desenhos para baixo ou girá-los.
          </p>
          <Button
            variant="soft"
            size="sm"
            className="mt-3"
            disabled={!variant.papers[1]}
            onClick={() => {
              update("Encaixar o Papel 2 exatamente na tampa", (d) => {
                const s = d.papers[1];
                s.fit = "cover";
                s.scale = 1;
                s.offsetX = 0;
                s.offsetY = 0;
                s.rotation = 0;
                s.flipX = false;
                s.flipY = false;
                d.mirrorDown = false;
                d.mirrorUp = false;
              });
              selectSlot(1);
            }}
          >
            Encaixar a arte na tampa
          </Button>
          {!variant.papers[1] && (
            <p className="mt-2 text-xs text-muted-foreground">
              Envie a imagem da tampa no Papel Digital 2 para habilitar o encaixe.
            </p>
          )}
        </div>
      )}
       {!independentParts && !frasqueiraA3 && !frasqueiraAntiga && !caixaPresente && (
      <div className="mb-4 rounded-2xl border border-purple-500/30 bg-[#130a21] p-4 shadow-lg">
        <p className="mb-1 text-sm font-bold text-white">Arte retangular no meio</p>
        <p className="mb-3.5 text-xs text-zinc-300 leading-relaxed">
          Para nécessaire box, trapézio ou molde inteiro: o papel 1 fica de fundo e o papel 2
          aparece em uma faixa retangular, mais larga que alta, no centro.
          A estampa acompanha as laterais do gabarito, sem esticar ou achatar o kit digital.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              if (project.split.mode !== "center-rect") {
                update("Aplicar retângulo no centro", (d) => {
                  const legacy = d.split.mode === "center-square";
                  resizeCenterFrame(
                    d,
                    legacy ? Math.max(0.85, d.split.d1) : 0.92,
                    0.38,
                    getImage(variant.papers[1]),
                  );
                });
              }
              selectSlot(1);
            }}
            className={cn(
              "flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider transition-all cursor-pointer border shadow-md",
              centralMode
                ? "border-pink-500/80 bg-gradient-to-r from-purple-600 to-pink-500 text-white shadow-[0_0_16px_rgba(236,72,153,0.45)]"
                : "border-purple-500/60 bg-[#1e0e37] text-white hover:bg-[#2c144e] hover:border-pink-500/60 hover:shadow-[0_0_12px_rgba(168,85,247,0.35)]"
            )}
          >
            <span className="text-sm">▭</span> RETÂNGULO NO MEIO
          </button>
          {centralMode && (
            <button
              type="button"
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/20 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900/30 transition-all cursor-pointer"
              onClick={() => {
                setFrameResizeMode(false);
                update("Remover retângulo central", (d) => void (d.split.mode = "single"));
              }}
            >
              Remover retângulo
            </button>
          )}
        </div>
        {centralMode && (
          <div className="mt-3">
            <Button
              variant={frameResizeMode ? "brand" : "soft"}
              size="sm"
              className="mb-3 w-full"
              onClick={() => setFrameResizeMode(!frameResizeMode)}
            >
              {frameResizeMode ? "Concluir ajuste da moldura" : "Puxar as bordas da moldura no desenho"}
            </Button>
            <label htmlFor="center-rect-width" className="mb-1 flex justify-between gap-2 text-xs font-semibold">
              <span>Largura do retângulo</span>
              <span>{widthPct}%</span>
            </label>
            <input
              id="center-rect-width"
              aria-label="Largura da arte retangular central"
              type="range"
              min={40}
              max={100}
              step={1}
              value={widthPct}
              onChange={(e) => {
                const fraction = Number(e.target.value) / 100;
                update("Ajustar largura do retângulo", (d) => {
                  resizeCenterFrame(d, fraction, heightPct / 100, getImage(variant.papers[1]));
                }, "center-rect-width");
              }}
              className="w-full accent-primary"
            />
            <label htmlFor="center-rect-height" className="mb-1 mt-3 flex justify-between gap-2 text-xs font-semibold">
              <span>Altura do retângulo</span>
              <span>{heightPct}%</span>
            </label>
            <input
              id="center-rect-height"
              aria-label="Altura da arte retangular central"
              type="range"
              min={18}
              max={75}
              step={1}
              value={heightPct}
              onChange={(e) => {
                const fraction = Number(e.target.value) / 100;
                update("Ajustar altura do retângulo", (d) => {
                  resizeCenterFrame(d, widthPct / 100, fraction, getImage(variant.papers[1]));
                }, "center-rect-height");
              }}
              className="w-full accent-primary"
            />
            <p className="text-xs text-muted-foreground">
              As bordas mudam o recorte, não o tamanho do desenho. Use os cantos da estampa
              separadamente para aumentar ou diminuir a arte.
            </p>
            <Button
              variant="ghost"
              size="xs"
              className="mt-2"
              onClick={() => update("Restaurar retângulo central", (d) =>
                resizeCenterFrame(d, 0.92, 0.38, getImage(variant.papers[1]))) }
            >
              Voltar ao tamanho inicial
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">
              Envie sua arte no <strong>papel digital 2</strong>. Depois, clique nela para mover,
              girar ou aumentar o desenho dentro do retângulo, sem deformá-lo.
            </p>
          </div>
        )}
      </div>
      )}
      {Array.from({ length: n }, (_, i) => i as SlotId).map((slot) => {
        const id = variant.papers[slot];
        const url = id ? assetUrl(id) : null;
        const img = id ? getImage(id) : null;
        const active = activeSlot === slot;
        return (
          <Section
            key={slot}
            className={cn(active && "border-primary/70 shadow-glow")}
            title={
              <button
                className={cn("text-left", SLOT_COLORS[slot])}
                onClick={() => selectSlot(slot)}
              >
                {slot + 1}. Papel Digital {slot + 1}{" "}
                <span className="text-muted-foreground">
                  ({project.split.mode === "parts" ? project.template.parts[slot]?.name : SLOT_TITLES[slot]})
                </span>
              </button>
            }
            right={
              id ? (
                <Button
                  variant="ghost"
                  size="xs"
                  className="text-destructive"
                  onClick={() =>
                    update(`Remover papel ${slot + 1}`, (d) => {
                      d.variants.find((x) => x.id === d.activeVariantId)!.papers[slot] = null;
                    })
                  }
                >
                  <Trash2 /> Remover
                </Button>
              ) : null
            }
          >
            <input
              ref={(el) => {
                inputs.current[slot] = el;
              }}
              type="file"
              accept={IMAGE_ACCEPT}
              className="hidden"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0] ?? null;
                e.currentTarget.value = "";
                void setPaper(slot, file);
              }}
            />
            <button
              onClick={() => {
                selectSlot(slot);
                inputs.current[slot]?.click();
              }}
              className="group relative block w-full overflow-hidden rounded-2xl border-2 border-dashed border-purple-400/40 bg-[#090312]/80 hover:border-pink-500 hover:bg-[#150724] p-3 text-center transition-all cursor-pointer"
            >
              {url ? (
                <div className="relative h-20 overflow-hidden rounded-xl">
                  <img
                    src={url}
                    alt=""
                    className="h-full w-full object-cover"
                    style={{ imageRendering: "auto" }}
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs font-bold text-white opacity-0 transition group-hover:opacity-100">
                    Trocar papel (mantém a posição)
                  </div>
                  {img && (
                    <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1.5 font-mono text-[10px] text-zinc-300">
                      {img.naturalWidth}×{img.naturalHeight}px
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex h-20 flex-col items-center justify-center gap-1.5 text-center">
                  <div className="flex size-9 items-center justify-center rounded-xl bg-purple-950/50 text-purple-300 group-hover:scale-110 group-hover:text-pink-400 transition-all">
                    <ImagePlus className="size-5" />
                  </div>
                  <span className="text-xs font-bold text-white group-hover:text-pink-300 transition-colors">
                    Clique para enviar o {slot + 1}º papel digital
                  </span>
                  <span className="text-[11px] text-zinc-400">
                    PNG, JPG ou WEBP — ou escolha em Kits Digitais
                  </span>
                </div>
              )}
            </button>
            <Button
              type="button"
              variant="soft"
              size="sm"
              onClick={() => {
                selectSlot(slot);
                setDriveSlot(slot);
              }}
              className="mt-2 w-full flex items-center justify-center gap-2 border border-purple-500/30 bg-[#16092b] hover:bg-[#281048] text-purple-200 hover:text-white rounded-xl h-9 text-xs font-bold"
            >
              <FolderArchive className="size-3.5 text-pink-400" />
              Pegar do Drive de Arquivos
            </Button>
            <PaperColorBox slot={slot} />
            {id && active && (
              <div className="mt-3">
                <PaperControls slot={slot} />
              </div>
            )}
            {id && !active && (
              <Button variant="soft" size="xs" className="mt-2" onClick={() => selectSlot(slot)}>
                Ajustar este papel
              </Button>
            )}
          </Section>
        );
      })}

      <DrivePickerModal
        open={driveSlot !== null}
        onOpenChange={(open) => {
          if (!open) setDriveSlot(null);
        }}
        title={`Pegar Estampa do Drive — Papel ${driveSlot !== null ? driveSlot + 1 : 1}`}
        filterKind="fundo"
        onPick={(item) => {
          if (driveSlot !== null) {
            void setPaperFromDrive(driveSlot, item);
          }
        }}
      />
    </div>
  );
}

function ElementsTab({ kind }: { kind: ImageObject["kind"] }) {
  useAssetsVersion();
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const select = useEditor((s) => s.select);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [drivePickerOpen, setDrivePickerOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const onPickElementFromDrive = async (item: DriveItem) => {
    try {
      const a = await importImageUrl(item.url);
      await addAsset(a.id, item.title);
      toast.success(`Elemento "${item.title}" adicionado ao molde!`);
    } catch {
      toast.error("Erro ao carregar elemento do Drive.");
    }
  };

  const addAsset = async (id: string, name: string) => {
    const img = await loadImage(id);
    if (!img) return void toast.error("Não foi possível abrir a imagem.");
    const obj = newImageObject(
      project,
      id,
      { width: img.naturalWidth, height: img.naturalHeight },
      name,
      kind,
    );
    update(`Adicionar ${kind === "logo" ? "logo" : "elemento"}`, (d) => void d.objects.push(obj));
    select([obj.id]);
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = await importImageFiles(files);
    if (!list.length) return void toast.error("Use arquivos PNG, JPG ou WEBP.");
    for (const a of list) await addAsset(a.id, a.name);
  };

  const placed = project.objects.filter(
    (o): o is ImageObject => o.type === "image" && o.kind === kind,
  );

  return (
    <div>
      <Section
        title={kind === "logo" ? "Logo da marca / cliente" : "Adicionar elementos extras (PNG)"}
      >
        {kind === "logo" && (
          <p className="mb-3 text-xs text-muted-foreground">
            Coloque a logo da cliente ou a marca do seu ateliê. Use PNG com fundo transparente.
          </p>
        )}
        <input
          ref={input}
          type="file"
          accept={IMAGE_ACCEPT}
          multiple={kind === "element"}
          className="hidden"
          onChange={(e) => (void onFiles(e.target.files), (e.target.value = ""))}
        />
        <button
          onClick={() => input.current?.click()}
          className="group flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-purple-400/40 bg-[#090312]/80 hover:border-pink-500 hover:bg-[#150724] px-4 py-6 text-center transition-all cursor-pointer"
        >
          <div className="flex size-10 items-center justify-center rounded-xl bg-purple-950/50 text-purple-300 group-hover:scale-110 group-hover:text-pink-400 transition-all">
            <UploadCloud className="size-5" />
          </div>
          <span className="text-xs font-bold text-white group-hover:text-pink-300 transition-colors">
            {kind === "logo" ? "Clique para enviar a logo" : "Clique para enviar novo elemento PNG"}
          </span>
          <span className="text-[11px] text-zinc-400">
            Cada envio adiciona um novo item sobre a montagem
          </span>
        </button>

        <Button
          type="button"
          variant="soft"
          size="sm"
          onClick={() => setDrivePickerOpen(true)}
          className="mt-2.5 w-full flex items-center justify-center gap-2 border border-purple-500/30 bg-[#16092b] hover:bg-[#281048] text-purple-200 hover:text-white rounded-xl h-10 text-xs font-bold"
        >
          <FolderArchive className="size-4 text-pink-400" />
          Pegar do Drive de Arquivos
        </Button>
        {kind === "element" && (
          <form
            className="mt-3 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!url.trim()) return;
              setBusy(true);
              try {
                const a = await importImageUrl(url.trim());
                await addAsset(a.id, a.name);
                setUrl("");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Falha ao carregar", {
                  description:
                    "Alguns sites bloqueiam o download. Salve a imagem no aparelho e envie o arquivo.",
                });
              } finally {
                setBusy(false);
              }
            }}
          >
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://site.com/imagem.png"
              className="h-9"
            />
            <Button type="submit" variant="soft" size="sm" disabled={busy}>
              <Link2 /> Carregar
            </Button>
          </form>
        )}
      </Section>

      {placed.length > 0 && (
        <Section title={`${kind === "logo" ? "Logos" : "Elementos"} na arte (${placed.length})`}>
          <div className="grid grid-cols-3 gap-2">
            {placed.map((o) => (
              <button
                key={o.id}
                onClick={() => select([o.id])}
                className="rounded-lg border border-border bg-background/50 p-1.5 text-center hover:border-primary"
              >
                <div className="aspect-square">
                  {assetUrl(o.assetId) && (
                    <img
                      src={assetUrl(o.assetId)!}
                      alt=""
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
                <div className="mt-1 truncate text-[11px] text-muted-foreground">{o.name}</div>
              </button>
            ))}
          </div>
        </Section>
      )}

      <DrivePickerModal
        open={drivePickerOpen}
        onOpenChange={setDrivePickerOpen}
        title={kind === "logo" ? "Pegar Logo do Drive" : "Pegar Elemento do Drive"}
        filterKind={kind === "logo" ? "all" : "elemento"}
        onPick={onPickElementFromDrive}
      />
    </div>
  );
}

function PhrasesTab() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const select = useEditor((s) => s.select);
  const setTab = useEditor((s) => s.setTab);
  const [text, setText] = useState("");
  const add = (t: string, font?: string) => {
    if (!t.trim()) return;
    const obj = newTextObject(project, t.trim(), font);
    update("Adicionar frase", (d) => void d.objects.push(obj));
    select([obj.id]);
  };
  return (
    <div>
      <Section title="Escrever frase da cliente">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add(text);
            setText("");
          }}
        >
          <Input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Ex.: Minha Linda Princesa"
            className="h-9"
          />
          <Button type="submit" variant="brand" size="sm">
            <Plus /> Adicionar
          </Button>
        </form>
        <Button variant="link" size="xs" className="mt-1 px-0" onClick={() => setTab("texto")}>
          Ajustar fonte, cor e contorno no editor de texto →
        </Button>
      </Section>
      {Object.entries(PHRASES).map(([cat, list]) => (
        <div key={cat} className="mb-4 rounded-2xl border border-purple-900/40 bg-[#100722] p-4 shadow-lg">
          <div className="mb-3 text-sm font-extrabold text-white">{cat}</div>
          <div className="grid grid-cols-2 gap-2.5">
            {list.map((ph) => (
              <button
                key={ph.text}
                type="button"
                onClick={() => add(ph.text, ph.font)}
                className="flex min-h-[76px] flex-col items-center justify-center rounded-xl border border-purple-900/60 bg-[#160c2b] p-2.5 text-center transition-all hover:border-pink-500/70 hover:shadow-[0_0_15px_rgba(236,72,153,0.3)] cursor-pointer"
              >
                <div
                  className="text-[17px] text-white leading-tight"
                  style={{ fontFamily: `"${ph.font}", cursive, sans-serif` }}
                >
                  {ph.text}
                </div>
                <div className="mt-1.5 text-[10px] font-extrabold uppercase tracking-wider text-pink-500">
                  {cat} · INSERIR
                </div>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
