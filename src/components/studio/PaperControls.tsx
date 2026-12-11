import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Crosshair,
  FlipHorizontal2,
  FlipVertical2,
  Lock,
  Maximize,
  RotateCcw,
  RotateCw,
  Unlock,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getImage, useAssetsVersion } from "@/lib/studio/assets";
import { computeRegions } from "@/lib/studio/geometry";
import { activeVariant, canMovePaperOrder, movePaperOrder } from "@/lib/studio/project";
import { coverScale, paperDpi } from "@/lib/studio/render";
import { useEditor } from "@/lib/studio/store";
import type { SlotId } from "@/lib/studio/types";
import { fmtNum } from "@/lib/studio/id";
import { Seg, SliderRow } from "./ui";

export function PaperControls({ slot }: { slot: SlotId }) {
  useAssetsVersion();
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const sp = project.papers[slot];
  const variant = activeVariant(project);
  const img = getImage(variant.papers[slot]);
  const region = computeRegions(project).find((r) => r.slot === slot);
  const mirrorThisPaper = !!project.mirrorDown &&
    (project.split.mode !== "parts" || (project.mirrorDownSlot ?? 0) === slot);
  const mirrorUpThisPaper = !!project.mirrorUp &&
    (project.split.mode !== "parts" || (project.mirrorUpSlot ?? 0) === slot);
  const repeatThisPaper = !!project.repeatSides?.[slot];

  if (!variant.papers[slot]) return null;

  const dpi = img && region ? paperDpi(sp, region, img) : null;
  const set = (label: string, fn: (s: typeof sp) => void, key?: string) =>
    update(label, (d) => fn(d.papers[slot]), key ? `${key}-${slot}` : undefined);

  // Trava do molde: o mesmo estado do botão "Travar molde" do painel do
  // gabarito. Travar sai do modo "Puxar os cantos" para os cantos não
  // ficarem ativos com o molde parado.
  const toggleMoldLock = () => {
    const locking = !project.moldLocked;
    update(locking ? "Travar molde" : "Destravar molde", (d) => void (d.moldLocked = locking));
    if (locking) useEditor.getState().setMoldResizeMode(false);
    toast.success(
      locking
        ? "Molde travado — não sai do lugar enquanto você faz a arte."
        : "Molde destravado — pode mover de novo.",
    );
  };

  const autoFill = () => {
    if (!img || !region) return;
    // scale so the rotated image fully covers the region
    const r = (sp.rotation * Math.PI) / 180;
    const c = Math.abs(Math.cos(r));
    const s = Math.abs(Math.sin(r));
    const needW = region.coverW * c + region.coverH * s;
    const needH = region.coverW * s + region.coverH * c;
    const base = coverScale(img, region);
    const k = Math.max(needW / img.width, needH / img.height) / base;
    set("Preencher automaticamente", (p) => {
      p.fit = "cover";
      p.offsetX = 0;
      p.offsetY = 0;
      p.scale = Math.max(1, k);
    });
  };

  const resizeSmallStep = (factor: number) => {
    set(factor > 1 ? "Aumentar zoom da estampa" : "Diminuir zoom da estampa", (p) => {
      if (p.fit === "repeat") {
        p.tileMm = Math.max(5, Math.min(400, +(p.tileMm * factor).toFixed(2)));
      } else {
        p.scale = Math.max(0.1, Math.min(6, +(p.scale * factor).toFixed(3)));
      }
    }, "paper-step");
  };

  return (
    <div className="space-y-3">
      {/* Prominent lock/unlock status banner */}
      {sp.locked ? (
        <div className="flex items-center justify-between rounded-xl border border-amber-500/50 bg-amber-500/15 p-2.5 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <Lock className="size-4 text-amber-400 shrink-0" />
            <span>
              <strong>Estampa travada:</strong> Fica protegida no fundo. Você pode mexer na estampa de cima e nos elementos sem que ela saia do lugar.
            </span>
          </div>
          <Button
            variant="soft"
            size="xs"
            onClick={() => set("Destravar estampa", (p) => void (p.locked = false))}
            className="shrink-0 bg-amber-500/25 hover:bg-amber-500/40 text-amber-100 border border-amber-500/40"
          >
            <Unlock className="size-3.5" /> Destravar
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-purple-500/30 bg-[#16092b] p-2 text-xs text-zinc-300">
          <span className="text-[11px]">Trave a estampa base para trabalhar com calma nas de cima:</span>
          <Button
            variant="soft"
            size="xs"
            onClick={() => set("Travar estampa", (p) => void (p.locked = true))}
            className="shrink-0 text-white bg-purple-900/50 hover:bg-purple-800/60 border border-purple-500/40"
          >
            <Lock className="size-3.5" /> Travar estampa
          </Button>
        </div>
      )}

      {/* Trava do molde, junto do "Travar estampa": fixa o molde no lugar
          enquanto a artesã mexe na arte, para ele não se mover junto e a
          arte não sair do lugar. */}
      {project.moldLocked ? (
        <div className="flex items-center justify-between rounded-xl border border-amber-500/50 bg-amber-500/15 p-2.5 text-xs text-amber-200">
          <div className="flex items-center gap-2">
            <Lock className="size-4 text-amber-400 shrink-0" />
            <span>
              <strong>Molde travado:</strong> o molde não sai do lugar. Mexa à vontade nas estampas, elementos e textos.
            </span>
          </div>
          <Button
            variant="soft"
            size="xs"
            onClick={toggleMoldLock}
            className="shrink-0 bg-amber-500/25 hover:bg-amber-500/40 text-amber-100 border border-amber-500/40"
          >
            <Unlock className="size-3.5" /> Destravar molde
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-purple-500/30 bg-[#16092b] p-2 text-xs text-zinc-300">
          <span className="text-[11px]">Trave o molde para ele não sair do lugar enquanto você mexe na arte:</span>
          <Button
            variant="soft"
            size="xs"
            onClick={toggleMoldLock}
            className="shrink-0 text-white bg-purple-900/50 hover:bg-purple-800/60 border border-purple-500/40"
          >
            <Lock className="size-3.5" /> Travar molde
          </Button>
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Arraste a estampa com o mouse para posicioná-la no molde. Use os botões de <strong>Zoom</strong> (+ e −) ou puxe os cantos para ajustar o tamanho.
      </p>

      {/* Quick zoom controls */}
      <div className="rounded-xl border border-purple-900/40 bg-[#0d0517] p-2.5 space-y-2">
        <div className="flex items-center justify-between text-xs font-semibold text-zinc-200">
          <span className="flex items-center gap-1.5">
            <ZoomIn className="size-3.5 text-pink-400" />
            Zoom da estampa:
          </span>
          <span className="font-mono text-pink-300">
            {sp.fit === "cover" ? `${Math.round(sp.scale * 100)}%` : `${fmtNum(sp.tileMm / 10)} cm`}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button
            variant="soft"
            size="sm"
            onClick={() => resizeSmallStep(0.9)}
            className="flex items-center justify-center gap-1.5 bg-white/5 hover:bg-white/10 text-white"
          >
            <ZoomOut className="size-4 text-pink-400" /> − Zoom (Diminuir)
          </Button>
          <Button
            variant="soft"
            size="sm"
            onClick={() => resizeSmallStep(1.1)}
            className="flex items-center justify-center gap-1.5 bg-white/5 hover:bg-white/10 text-white"
          >
            <ZoomIn className="size-4 text-pink-400" /> + Zoom (Aumentar)
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="soft" size="sm" onClick={autoFill}>
          <Maximize /> Preencher automaticamente
        </Button>
        <Button
          variant={mirrorThisPaper ? "brand" : "soft"}
          size="sm"
          aria-pressed={mirrorThisPaper}
          onClick={() => update(
            mirrorThisPaper ? "Desativar duplicação do papel" : `Duplicar Papel ${slot + 1} para baixo`,
            (d) => {
              d.mirrorDown = !mirrorThisPaper;
              d.mirrorDownSlot = slot;
              if (d.mirrorDown) d.mirrorUp = false;
            },
          )}
          title="Repete este papel digital embaixo, espelhado na vertical, sem duplicar as outras estampas ou elementos."
        >
          <RotateCcw /> {mirrorThisPaper ? "Duplicação embaixo ✓" : "Duplicar para baixo (espelhado)"}
        </Button>
        <Button
          variant={mirrorUpThisPaper ? "brand" : "soft"}
          size="sm"
          aria-pressed={mirrorUpThisPaper}
          onClick={() => update(
            mirrorUpThisPaper ? "Desativar duplicação do papel" : `Duplicar Papel ${slot + 1} para cima`,
            (d) => {
              d.mirrorUp = !mirrorUpThisPaper;
              d.mirrorUpSlot = slot;
              if (d.mirrorUp) d.mirrorDown = false;
            },
          )}
          title="Repete este papel digital em cima, espelhado na vertical, sem duplicar as outras estampas ou elementos."
        >
          <RotateCw /> {mirrorUpThisPaper ? "Duplicação em cima ✓" : "Duplicar para cima (espelhado)"}
        </Button>
        <Button
          variant={repeatThisPaper ? "brand" : "soft"}
          size="sm"
          aria-pressed={repeatThisPaper}
          title="Repete a estampa lado a lado na largura do molde, sem espelhar, ampliar ou esticar."
          onClick={() => update(
            repeatThisPaper ? "Parar duplicação lateral" : `Duplicar Papel ${slot + 1} para os lados`,
            (d) => {
              d.repeatSides ??= [false, false, false];
              d.repeatSides[slot] = !d.repeatSides[slot];
            },
          )}
        >
          <FlipHorizontal2 /> {repeatThisPaper ? "Laterais duplicadas ✓" : "Duplicar para os lados ↔"}
        </Button>
      </div>

      <Seg
        cols={2}
        value={sp.fit}
        onChange={(v) =>
          set(v === "cover" ? "Ajustar para cobrir" : "Repetir estampa", (p) => void (p.fit = v))
        }
        options={[
          { value: "cover", label: "Ajustar para cobrir" },
          { value: "repeat", label: "Repetir estampa" },
        ]}
      />

      {sp.fit === "cover" ? (
        <SliderRow
          label="Tamanho / Zoom da estampa"
          value={sp.scale}
          min={0.2}
          max={6}
          step={0.01}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => set("Ajustar zoom da estampa", (p) => void (p.scale = v), "pscale")}
        />
      ) : (
        <SliderRow
          label="Tamanho dos desenhos (largura de 1 repetição)"
          value={sp.tileMm}
          min={5}
          max={400}
          step={1}
          format={(v) => `${fmtNum(v / 10)} cm`}
          onChange={(v) => set("Tamanho da repetição", (p) => void (p.tileMm = v), "ptile")}
        />
      )}
      <SliderRow
        label="Girar estampa"
        value={Math.round(sp.rotation)}
        min={-180}
        max={180}
        step={1}
        format={(v) => `${v}°`}
        onChange={(v) => set("Girar estampa", (p) => void (p.rotation = v), "prot")}
      />

      {/* Espelhar / centralizar / restaurar / travar: em 2 colunas para o
          texto de 20px do computador caber inteiro sem cortar — em 3
          colunas os botões ficavam amontoados e o texto cortado. Os dois
          primeiros são os botões de ESPELHAR a arte (antes só diziam
          "Horizontal"/"Vertical" e a dona não achava o espelhar). */}
      <div className="paper-tools-grid grid grid-cols-2 gap-2">
        <Button
          variant={sp.flipX ? "brand" : "soft"}
          size="xs"
          aria-pressed={sp.flipX}
          onClick={() => set("Espelhar estampa", (p) => void (p.flipX = !p.flipX))}
        >
          <FlipHorizontal2 /> Espelhar ↔
        </Button>
        <Button
          variant={sp.flipY ? "brand" : "soft"}
          size="xs"
          aria-pressed={sp.flipY}
          onClick={() => set("Espelhar estampa", (p) => void (p.flipY = !p.flipY))}
        >
          <FlipVertical2 /> Espelhar ↕
        </Button>
        <Button
          variant="soft"
          size="xs"
          onClick={() => set("Centralizar estampa", (p) => ((p.offsetX = 0), (p.offsetY = 0)))}
        >
          <Crosshair /> Centralizar
        </Button>
        <Button
          variant="soft"
          size="xs"
          onClick={() =>
            set("Restaurar estampa", (p) => {
              p.scale = 0.75;
              p.offsetX = 0;
              p.offsetY = 0;
              p.rotation = 0;
              p.flipX = false;
              p.flipY = false;
              p.tileMm = 60;
            })
          }
        >
          <RotateCcw /> Restaurar
        </Button>
        <Button
          variant="soft"
          size="xs"
          className="col-span-2"
          onClick={() =>
            set(
              sp.locked ? "Desbloquear papel" : "Bloquear papel",
              (p) => void (p.locked = !p.locked),
            )
          }
        >
          {sp.locked ? <Unlock /> : <Lock />} {sp.locked ? "Destravar" : "Travar"}
        </Button>
      </div>

      {/* Ordem das camadas: esta estampa na frente ou atrás das outras. */}
      <div>
        <p className="mb-1.5 text-xs text-muted-foreground">
          Coloque esta estampa na frente ou atrás das outras, sem mudar o desenho.
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            variant="soft"
            size="xs"
            disabled={sp.locked || !canMovePaperOrder(project, slot, -1)}
            onClick={() =>
              update("Enviar estampa para trás", (d) => movePaperOrder(d, slot, -1))
            }
          >
            <ArrowDown /> Para Trás
          </Button>
          <Button
            variant="brand"
            size="xs"
            disabled={sp.locked || !canMovePaperOrder(project, slot, 1)}
            onClick={() =>
              update("Trazer estampa para frente", (d) => movePaperOrder(d, slot, 1))
            }
          >
            <ArrowUp /> Para Frente
          </Button>
        </div>
      </div>

      {dpi !== null && (
        <div
          className={
            dpi < 150
              ? "flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-2.5 text-xs text-warning"
              : "text-xs text-muted-foreground"
          }
        >
          {dpi < 150 && <AlertTriangle className="mt-0.5 size-4 shrink-0" />}
          <span>
            Resolução na impressão: <b className="font-mono">{Math.round(dpi)} DPI</b>
            {dpi < 150
              ? " — imagem com baixa resolução, pode sair pixelada. Diminua a estampa ou use um arquivo maior."
              : dpi < 250
                ? " — boa."
                : " — excelente."}
          </span>
        </div>
      )}
    </div>
  );
}
