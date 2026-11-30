import { Lock, RotateCcw, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { fmtCm } from "@/lib/studio/id";
import { activeVariant } from "@/lib/studio/project";
import { DEFAULT_EFFECTS, effectsOf } from "@/lib/studio/render";
import { useEditor } from "@/lib/studio/store";
import type { BlendMode, ObjectEffects, SceneObject, SlotId } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { Section } from "../ui";

const BLENDS: { value: BlendMode; label: string }[] = [
  { value: "source-over", label: "Normal" },
  { value: "multiply", label: "Multiplicar" },
  { value: "screen", label: "Clarear (tela)" },
  { value: "overlay", label: "Sobrepor" },
  { value: "soft-light", label: "Luz suave" },
  { value: "hard-light", label: "Luz forte" },
  { value: "darken", label: "Escurecer" },
  { value: "lighten", label: "Clarear" },
  { value: "color-dodge", label: "Subexposição de cor" },
  { value: "color-burn", label: "Superexposição de cor" },
  { value: "difference", label: "Diferença" },
  { value: "luminosity", label: "Luminosidade" },
];

/** Dropdown to pick which element (text, image, logo or paper) is being edited. */
export function ElementPicker() {
  const project = useEditor((s) => s.project)!;
  const selection = useEditor((s) => s.selection);
  const selectedSlot = useEditor((s) => s.selectedSlot);
  const select = useEditor((s) => s.select);
  const selectSlot = useEditor((s) => s.selectSlot);
  const update = useEditor((s) => s.update);
  const variant = activeVariant(project);
  const value =
    selection.length === 1 ? `o:${selection[0]}` : selectedSlot !== null ? `p:${selectedSlot}` : "";
  const obj = project.objects.find((o) => o.id === selection[0]);
  const kind = (o: SceneObject) =>
    o.type === "text" ? "texto" : o.kind === "logo" ? "logo" : "imagem";

  return (
    <div className="mb-4">
      <div className="mb-1.5 text-xs font-medium text-muted-foreground">Elemento em edição:</div>
      <select
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          if (v.startsWith("o:")) select([v.slice(2)]);
          else if (v.startsWith("p:")) selectSlot(Number(v.slice(2)) as SlotId);
        }}
        className="h-10 w-full rounded-lg border border-input bg-background/60 px-2.5 text-sm font-semibold text-foreground"
      >
        <option value="" disabled>
          Escolha um item…
        </option>
        {[...project.objects].reverse().map((o) => (
          <option key={o.id} value={`o:${o.id}`}>
            {o.name} ({kind(o)})
          </option>
        ))}
        {([0, 1, 2] as SlotId[])
          .filter((s) => variant.papers[s])
          .map((s) => (
            <option key={s} value={`p:${s}`}>
              {project.papers[s].name} (fundo)
            </option>
          ))}
      </select>
      {obj && (
        <Button
          variant="soft"
          className="mt-2 w-full"
          onClick={() =>
            update(
              obj.locked ? "Destravar objeto" : "Travar objeto",
              (d) => void (d.objects.find((x) => x.id === obj.id)!.locked = !obj.locked),
            )
          }
        >
          {obj.locked ? <Unlock /> : <Lock />}{" "}
          {obj.locked ? "Destravar objeto" : "Travar objeto (fixar na tela)"}
        </Button>
      )}
    </div>
  );
}

function Mini({
  label,
  value,
  min,
  max,
  step,
  fmt,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  fmt: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-start justify-between gap-1 text-[11px] leading-tight">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className="shrink-0 font-mono text-pink">{fmt(value)}</span>
      </div>
      <Slider
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(v) => onChange(v[0] ?? value)}
      />
    </div>
  );
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const cm = (v: number) => fmtCm(v, 2);
const deg = (v: number) => `${Math.round(v)}°`;

export function EffectsSection({ objs }: { objs: SceneObject[] }) {
  const update = useEditor((s) => s.update);
  const ids = objs.map((o) => o.id);
  const first = objs[0];
  if (!first) return null;
  const fx = effectsOf(first);

  const setFx = (label: string, patch: Partial<ObjectEffects>, key?: string) =>
    update(
      label,
      (d) =>
        d.objects.forEach((o) => {
          if (ids.includes(o.id)) o.effects = { ...effectsOf(o), ...patch };
        }),
      key ? `fx-${key}-${ids.join()}` : undefined,
    );
  const setObj = (label: string, fn: (o: SceneObject) => void, key: string) =>
    update(
      label,
      (d) => d.objects.forEach((o) => ids.includes(o.id) && fn(o)),
      `${key}-${ids.join()}`,
    );

  const rot = first.rotation > 180 ? first.rotation - 360 : first.rotation;

  return (
    <Section title="Efeitos">
      <div className="grid grid-cols-2 gap-x-4 gap-y-4">
        <Mini
          label="Esticar largura"
          value={fx.stretchX}
          min={0.2}
          max={3}
          step={0.01}
          fmt={pct}
          onChange={(v) => setFx("Esticar largura", { stretchX: v }, "sx")}
        />
        <Mini
          label="Esticar altura"
          value={fx.stretchY}
          min={0.2}
          max={3}
          step={0.01}
          fmt={pct}
          onChange={(v) => setFx("Esticar altura", { stretchY: v }, "sy")}
        />
        <Mini
          label="Transparência total"
          value={first.opacity}
          min={0.05}
          max={1}
          step={0.01}
          fmt={pct}
          onChange={(v) => setObj("Transparência", (o) => void (o.opacity = v), "op")}
        />
        <Mini
          label="Desfoque gaussiano"
          value={fx.blurMm}
          min={0}
          max={10}
          step={0.1}
          fmt={cm}
          onChange={(v) => setFx("Desfoque", { blurMm: v }, "blur")}
        />
        <Mini
          label="Brilho"
          value={fx.brightness}
          min={0}
          max={2}
          step={0.01}
          fmt={pct}
          onChange={(v) => setFx("Brilho", { brightness: v }, "br")}
        />
        <Mini
          label="Contraste"
          value={fx.contrast}
          min={0}
          max={2}
          step={0.01}
          fmt={pct}
          onChange={(v) => setFx("Contraste", { contrast: v }, "ct")}
        />
        <Mini
          label="Desfoque movimento"
          value={fx.motionMm}
          min={0}
          max={30}
          step={0.5}
          fmt={cm}
          onChange={(v) => setFx("Desfoque de movimento", { motionMm: v }, "mb")}
        />
        <Mini
          label="Direção movimento"
          value={fx.motionAngle}
          min={0}
          max={360}
          step={1}
          fmt={deg}
          onChange={(v) => setFx("Direção do movimento", { motionAngle: v }, "ma")}
        />
        <Mini
          label="Mudança de cor"
          value={fx.hue}
          min={0}
          max={360}
          step={1}
          fmt={deg}
          onChange={(v) => setFx("Mudança de cor", { hue: v }, "hue")}
        />
        <Mini
          label="Sombra"
          value={fx.shadowBlurMm}
          min={0}
          max={15}
          step={0.1}
          fmt={cm}
          onChange={(v) =>
            setFx("Sombra", { shadowBlurMm: v, shadowAlpha: fx.shadowAlpha || 0.5 }, "sb")
          }
        />
        <Mini
          label="Deslocamento X"
          value={fx.shadowX}
          min={-15}
          max={15}
          step={0.1}
          fmt={cm}
          onChange={(v) =>
            setFx("Sombra X", { shadowX: v, shadowAlpha: fx.shadowAlpha || 0.5 }, "sx2")
          }
        />
        <Mini
          label="Deslocamento Y"
          value={fx.shadowY}
          min={-15}
          max={15}
          step={0.1}
          fmt={cm}
          onChange={(v) =>
            setFx("Sombra Y", { shadowY: v, shadowAlpha: fx.shadowAlpha || 0.5 }, "sy2")
          }
        />
        <Mini
          label="Transp. da sombra"
          value={fx.shadowAlpha}
          min={0}
          max={1}
          step={0.01}
          fmt={pct}
          onChange={(v) => setFx("Transparência da sombra", { shadowAlpha: v }, "sa")}
        />
        <Mini
          label="Rotação"
          value={Math.round(rot)}
          min={-180}
          max={180}
          step={1}
          fmt={deg}
          onChange={(v) => setObj("Girar", (o) => void (o.rotation = (v + 360) % 360), "rot")}
        />
        <label className="min-w-0">
          <div className="mb-1.5 text-[11px] font-medium text-muted-foreground">Cor da sombra</div>
          <input
            type="color"
            value={fx.shadowColor}
            onChange={(e) =>
              setFx(
                "Cor da sombra",
                { shadowColor: e.target.value, shadowAlpha: fx.shadowAlpha || 0.5 },
                "sc",
              )
            }
            className="h-7 w-full cursor-pointer rounded border border-input bg-transparent"
          />
        </label>
      </div>
      {(fx.stretchX !== 1 || fx.stretchY !== 1) && (
        <p className="mt-3 text-[11px] text-warning">
          Esticar deforma o elemento. Para aumentar sem deformar, use “Aumentar elemento”.
        </p>
      )}

      <div className="mt-4 grid grid-cols-[auto_1fr] items-end gap-3">
        <div>
          <div className="mb-1.5 text-xs font-medium text-muted-foreground">Ajustes rápidos</div>
          <div className="flex gap-1.5">
            {(
              [
                ["normal", "Cor normal"],
                ["bw", "P&B"],
                ["white", "Branco"],
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                onClick={() => setFx(l, { tone: v })}
                className={cn(
                  "rounded-lg border px-2.5 py-2 text-xs font-semibold",
                  fx.tone === v
                    ? "border-primary bg-brand-soft text-foreground"
                    : "border-border bg-surface text-muted-foreground hover:text-foreground",
                )}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        <label className="min-w-0">
          <div className="mb-1.5 text-xs font-medium text-muted-foreground">
            Efeito de mesclagem
          </div>
          <select
            value={fx.blend}
            onChange={(e) => setFx("Mesclagem", { blend: e.target.value as BlendMode })}
            className="h-9 w-full rounded-lg border border-input bg-background/60 px-2 text-sm"
          >
            {BLENDS.map((b) => (
              <option key={b.value} value={b.value}>
                {b.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 flex justify-end">
        <Button
          variant="soft"
          size="sm"
          onClick={() =>
            update("Restaurar efeitos padrão", (d) =>
              d.objects.forEach((o) => {
                if (!ids.includes(o.id)) return;
                o.effects = { ...DEFAULT_EFFECTS };
                o.opacity = 1;
              }),
            )
          }
        >
          <RotateCcw /> Restaurar efeitos padrão
        </Button>
      </div>
    </Section>
  );
}
