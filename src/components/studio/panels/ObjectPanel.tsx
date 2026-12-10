import { useState } from "react";
import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  Copy,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  Loader2,
  Lock,
  Minus,
  MousePointerClick,
  Plus,
  Trash2,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getImage } from "@/lib/studio/assets";
import { fmtCm } from "@/lib/studio/id";
import { activeVariant } from "@/lib/studio/project";
import { objectSize } from "@/lib/studio/render";
import { removeBackgroundFromAsset, shortBgStage } from "@/lib/studio/remove-bg";
import { useEditor } from "@/lib/studio/store";
import { artboardSize } from "@/lib/studio/templates";
import type { SceneObject } from "@/lib/studio/types";
import { PaperControls } from "../PaperControls";
import { EmptyNote, Hint, NumberField, PanelHeader, Section, SliderRow, ToggleRow } from "../ui";
import { deleteObjects, duplicateObjects } from "./LayersPanel";
import { EffectsSection, ElementPicker } from "./EffectsSection";

export function ObjectPanel() {
  const project = useEditor((s) => s.project)!;
  const selection = useEditor((s) => s.selection);
  const selectedSlot = useEditor((s) => s.selectedSlot);
  const update = useEditor((s) => s.update);
  const objs = project.objects.filter((o) => selection.includes(o.id));
  const ab = artboardSize(project.template);

  if (!objs.length) {
    if (selectedSlot !== null && activeVariant(project).papers[selectedSlot]) {
      return (
        <div>
          <PanelHeader
            eyebrow="Objeto selecionado"
            title={`${project.papers[selectedSlot].name} (estampa)`}
          />
          <ElementPicker />
          <Hint>
            Aqui você aumenta a estampa dentro do molde. O tamanho do molde não muda — para isso use
            “Meu gabarito”.
          </Hint>
          <Section>
            <PaperControls slot={selectedSlot} />
          </Section>
        </div>
      );
    }
    return (
      <div>
        <PanelHeader eyebrow="Objeto" title="Editar tamanho e efeitos" />
        <ElementPicker />
        <EmptyNote
          icon={<MousePointerClick className="size-6" />}
          title="Nada selecionado"
          text="Toque em um elemento, texto ou papel sobre o molde para ajustar."
        />
      </div>
    );
  }

  const ids = objs.map((o) => o.id);
  const firstLocked = objs[0]?.locked ?? false;
  const single = objs.length === 1 ? objs[0] : null;
  const size = single ? objectSize(single) : null;
  const [removingBg, setRemovingBg] = useState(false);
  const [bgStage, setBgStage] = useState("");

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
  const setAll = (label: string, fn: (o: SceneObject) => void, key?: string) =>
    update(label, (d) => d.objects.forEach((o) => ids.includes(o.id) && fn(o)), key);

  const scaleBy = (f: number) =>
    setAll("Aumentar elemento", (o) => {
      if (o.type === "image") {
        o.w *= f;
        o.h *= f;
      } else {
        o.fontSizeMm *= f;
        o.strokeWidthMm *= f;
      }
    });

  const setSize = (dim: "w" | "h", mm: number) => {
    if (!single || !size) return;
    const f = mm / (dim === "w" ? size.w : size.h);
    if (!isFinite(f) || f <= 0) return;
    scaleBy(f);
  };

  return (
    <div>
      <PanelHeader
        eyebrow="Objeto selecionado"
        title={single ? single.name : `${objs.length} itens`}
      />
      <ElementPicker />
      <Section title="Aumentar elemento">
        <p className="mb-3 text-xs text-muted-foreground">
          Muda só o tamanho deste elemento. A estampa e o molde continuam iguais.
        </p>
        <div className="mb-3 flex gap-2">
          <Button variant="soft" size="sm" className="flex-1" onClick={() => scaleBy(1 / 1.1)}>
            <Minus /> Diminuir
          </Button>
          <Button variant="soft" size="sm" className="flex-1" onClick={() => scaleBy(1.1)}>
            <Plus /> Aumentar
          </Button>
        </div>
        {single && size && (
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="Largura"
              unit="cm"
              value={size.w / 10}
              min={0.1}
              onCommit={(v) => setSize("w", v * 10)}
            />
            <NumberField
              label="Altura"
              unit="cm"
              value={size.h / 10}
              min={0.1}
              onCommit={(v) => setSize("h", v * 10)}
            />
          </div>
        )}
        {single?.type === "image" &&
          (() => {
            const img = getImage(single.assetId);
            if (!img) return null;
            const dpi = img.naturalWidth / (single.w / 25.4);
            return (
              <p
                className={
                  dpi < 150 ? "mt-2 text-xs text-warning" : "mt-2 text-xs text-muted-foreground"
                }
              >
                Resolução na impressão: <b className="font-mono">{Math.round(dpi)} DPI</b>
                {dpi < 150 && " — baixa resolução, pode sair pixelado."}
              </p>
            );
          })()}
      </Section>

      {single?.type === "image" && (
        <Section title="Contorno e cor do PNG">
          <ToggleRow
            label="Contorno fino ao redor"
            checked={single.outlineEnabled ?? false}
            onChange={(v) =>
              setAll(
                "Contorno do PNG",
                (o) => {
                  if (o.type === "image") o.outlineEnabled = v;
                },
                "pngoutline",
              )
            }
          />
          {single.outlineEnabled && (
            <div className="mt-3 space-y-3">
              <PngColorField
                label="Cor do contorno"
                value={single.outlineColor ?? "#ffffff"}
                onChange={(v) =>
                  setAll(
                    "Cor do contorno",
                    (o) => {
                      if (o.type === "image") o.outlineColor = v;
                    },
                    "pngoutlinecolor",
                  )
                }
              />
              <SliderRow
                label="Espessura do contorno"
                value={single.outlineWidthMm ?? 0.6}
                min={0.1}
                max={3}
                step={0.1}
                format={(v) => fmtCm(v, 2)}
                onChange={(v) =>
                  setAll(
                    "Espessura do contorno",
                    (o) => {
                      if (o.type === "image") o.outlineWidthMm = v;
                    },
                    "pngoutlinewidth",
                  )
                }
              />
            </div>
          )}
          <div className="mt-3">
            <ToggleRow
              label="Mudar a cor da figura"
              checked={single.tintEnabled ?? false}
              onChange={(v) =>
                setAll(
                  "Colorir PNG",
                  (o) => {
                    if (o.type === "image") o.tintEnabled = v;
                  },
                  "pngtint",
                )
              }
            />
          </div>
          {single.tintEnabled && (
            <div className="mt-3">
              <PngColorField
                label="Nova cor da figura"
                value={single.tintColor ?? "#c2185b"}
                onChange={(v) =>
                  setAll(
                    "Cor da figura",
                    (o) => {
                      if (o.type === "image") o.tintColor = v;
                    },
                    "pngtintcolor",
                  )
                }
              />
              <p className="mt-2 text-[11px] text-muted-foreground">
                Aplica uma cor única e mantém as áreas transparentes do PNG.
              </p>
            </div>
          )}
          <p className="mt-3 text-[11px] text-muted-foreground">
            O contorno acompanha a silhueta da figura, não a borda quadrada do arquivo.
          </p>
        </Section>
      )}

      <EffectsSection objs={objs} />

      {single && (
        <Section title="Posição e rotação">
          <div className="mb-3 grid grid-cols-2 gap-2">
            <NumberField
              label="Centro X"
              unit="cm"
              value={single.x / 10}
              onCommit={(v) => setAll("Posição", (o) => void (o.x = v * 10))}
            />
            <NumberField
              label="Centro Y"
              unit="cm"
              value={single.y / 10}
              onCommit={(v) => setAll("Posição", (o) => void (o.y = v * 10))}
            />
          </div>
          <SliderRow
            label="Girar"
            value={Math.round(single.rotation > 180 ? single.rotation - 360 : single.rotation)}
            min={-180}
            max={180}
            step={1}
            format={(v) => `${v}°`}
            onChange={(v) =>
              setAll("Girar elemento", (o) => void (o.rotation = (v + 360) % 360), "rot")
            }
          />
          <SliderRow
            label="Transparência"
            value={single.opacity}
            min={0.1}
            max={1}
            step={0.01}
            format={(v) => `${Math.round(v * 100)}%`}
            onChange={(v) => setAll("Opacidade", (o) => void (o.opacity = v), "op")}
          />
        </Section>
      )}

      <Section title="Ações">
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="soft"
            size="sm"
            onClick={() => setAll("Centralizar na horizontal", (o) => void (o.x = ab.w / 2))}
          >
            <AlignCenterVertical /> Centro horizontal
          </Button>
          <Button
            variant="soft"
            size="sm"
            onClick={() => setAll("Centralizar na vertical", (o) => void (o.y = ab.h / 2))}
          >
            <AlignCenterHorizontal /> Centro vertical
          </Button>
          <Button
            variant="soft"
            size="sm"
            onClick={() => setAll("Espelhar", (o) => void (o.flipX = !o.flipX))}
          >
            <FlipHorizontal2 /> Espelhar ↔
          </Button>
          <Button
            variant="soft"
            size="sm"
            onClick={() => setAll("Espelhar", (o) => void (o.flipY = !o.flipY))}
          >
            <FlipVertical2 /> Espelhar ↕
          </Button>
          <Button variant="soft" size="sm" onClick={() => duplicateObjects(ids)}>
            <Copy /> Duplicar
          </Button>
          <Button
            variant="soft"
            size="sm"
            onClick={() =>
              setAll(
                firstLocked ? "Desbloquear" : "Bloquear",
                (o) => void (o.locked = !firstLocked),
              )
            }
          >
            {firstLocked ? <Unlock /> : <Lock />} {firstLocked ? "Destravar" : "Travar"}
          </Button>
          {single?.type === "image" && (
            <Button
              variant="brand"
              size="sm"
              className="col-span-2"
              disabled={removingBg || single.locked}
              onClick={handleRemoveBg}
            >
              {removingBg ? <Loader2 className="animate-spin" /> : <Eraser />}
              {removingBg ? bgStage : "Remover fundo"}
            </Button>
          )}
          <Button
            variant="destructive"
            size="sm"
            className="col-span-2"
            onClick={() => deleteObjects(ids)}
          >
            <Trash2 /> Excluir
          </Button>
        </div>
        <ToggleRow
          label="Manter dentro do molde"
          hint="Desligado, o elemento pode passar da linha de corte."
          checked={objs.every((o) => o.clip)}
          onChange={(v) => setAll("Recorte do elemento", (o) => void (o.clip = v))}
        />
      </Section>
    </div>
  );
}

function PngColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex h-9 items-center gap-2 rounded-lg border border-input bg-background/60 px-1.5">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <span className="font-mono text-xs text-muted-foreground">{value}</span>
      </div>
    </label>
  );
}
