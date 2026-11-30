import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  FileType,
  Italic,
  Monitor,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addFontFile,
  customFontFamilies,
  ensureFonts,
  FONT_ACCEPT,
  GOOGLE_FONTS,
} from "@/lib/studio/fonts";
import { newTextObject } from "@/lib/studio/project";
import { fmtCm } from "@/lib/studio/id";
import { clearMeasureCache } from "@/lib/studio/render";
import { useEditor } from "@/lib/studio/store";
import type { TextObject } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { deleteObjects } from "./LayersPanel";
import { FieldLabel, NumberField, PanelHeader, Section, Seg, SliderRow, ToggleRow } from "../ui";

export function TextPanel() {
  const project = useEditor((s) => s.project)!;
  const selection = useEditor((s) => s.selection);
  const update = useEditor((s) => s.update);
  const select = useEditor((s) => s.select);
  const [newText, setNewText] = useState("");
  const [customFonts, setCustomFonts] = useState<string[]>(customFontFamilies());
  const fontInput = useRef<HTMLInputElement>(null);
  const texts = project.objects.filter((o): o is TextObject => o.type === "text");
  const t = texts.find((o) => selection.includes(o.id)) ?? null;

  useEffect(() => {
    if (t) void ensureFonts([t.fontFamily]).then(() => clearMeasureCache());
  }, [t?.fontFamily]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = () => {
    const obj = newTextObject(project, newText.trim() || "Seu nome aqui");
    update("Adicionar texto", (d) => void d.objects.push(obj));
    select([obj.id]);
    setNewText("");
  };

  const set = (label: string, fn: (o: TextObject) => void, key?: string) =>
    t &&
    update(
      label,
      (d) => {
        const o = d.objects.find((x) => x.id === t.id);
        if (o && o.type === "text") fn(o);
      },
      key ? `${key}-${t.id}` : undefined,
    );

  const [pcFonts, setPcFonts] = useState<string[]>([]);
  useEffect(() => {
    try {
      setPcFonts(JSON.parse(localStorage.getItem("sm-pc-fonts") || "[]"));
    } catch {
      setPcFonts([]);
    }
  }, []);
  const loadPcFonts = async () => {
    const q = (window as unknown as { queryLocalFonts?: () => Promise<{ family: string }[]> })
      .queryLocalFonts;
    if (!q) {
      toast.error("Este navegador não libera as fontes do computador.", {
        description:
          "Use o Chrome ou o Edge no computador, ou toque em “Importar arquivo de fonte”.",
      });
      return;
    }
    try {
      const list = [...new Set((await q()).map((f) => f.family))].sort((a, b) =>
        a.localeCompare(b, "pt-BR"),
      );
      localStorage.setItem("sm-pc-fonts", JSON.stringify(list));
      setPcFonts(list);
      toast.success(`${list.length} fontes do computador disponíveis`, {
        description:
          "Elas funcionam neste computador. Para levar o projeto a outro aparelho, importe o arquivo da fonte.",
      });
    } catch {
      toast.error("Permissão negada para ler as fontes do computador.");
    }
  };
  const fonts = [...new Set([...customFonts, ...GOOGLE_FONTS, ...pcFonts])];

  return (
    <div>
      <PanelHeader eyebrow="Editor de textos" title="Adicione quantos textos quiser" />
      <Section title="Novo texto">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <Input
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Ex.: Melissa 1 Aninho"
            className="h-9"
          />
          <Button type="submit" variant="brand" size="sm">
            <Plus /> Inserir
          </Button>
        </form>
      </Section>

      {texts.length > 0 && (
        <Section title="Texto selecionado para editar">
          <div className="flex gap-2">
            <select
              value={t?.id ?? ""}
              onChange={(e) => select([e.target.value])}
              className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-background/60 px-2 text-sm font-semibold text-foreground"
            >
              <option value="" disabled>
                Escolha um texto…
              </option>
              {texts.map((x, i) => (
                <option key={x.id} value={x.id}>
                  Texto {i + 1}: “{x.text.split("\n")[0]?.slice(0, 28)}”
                </option>
              ))}
            </select>
            <Button
              variant="destructive"
              size="sm"
              disabled={!t}
              onClick={() => t && deleteObjects([t.id])}
            >
              <Trash2 /> Excluir
            </Button>
          </div>
        </Section>
      )}

      {!t ? (
        <p className="text-sm text-muted-foreground">
          Selecione um texto na arte (ou crie um novo) para editar fonte, cor, contorno e sombra.
        </p>
      ) : (
        <>
          <Section title="Conteúdo">
            <Textarea
              value={t.text}
              rows={2}
              onChange={(e) =>
                set(
                  "Editar texto",
                  (o) => (
                    (o.text = e.target.value),
                    (o.name = e.target.value.slice(0, 24) || "Texto")
                  ),
                  "txt",
                )
              }
              className="font-medium"
            />
          </Section>

          <Section
            title="Fonte"
            right={
              <>
                <input
                  ref={fontInput}
                  type="file"
                  accept={FONT_ACCEPT}
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (!f) return;
                    try {
                      const family = await addFontFile(f);
                      setCustomFonts(customFontFamilies());
                      clearMeasureCache();
                      set("Importar fonte", (o) => void (o.fontFamily = family));
                      toast.success(`Fonte “${family}” instalada`);
                    } catch {
                      toast.error("Arquivo de fonte inválido. Use TTF, OTF ou WOFF.");
                    }
                  }}
                />
              </>
            }
          >
            <div className="mb-3 grid grid-cols-2 gap-2">
              <Button variant="soft" size="sm" className="h-auto min-h-9 whitespace-normal py-1.5 text-xs" onClick={() => void loadPcFonts()}>
                <Monitor /> Carregar fontes do PC
              </Button>
              <Button variant="soft" size="sm" className="h-auto min-h-9 whitespace-normal py-1.5 text-xs" onClick={() => fontInput.current?.click()}>
                <FileType /> Importar arquivo de fonte
              </Button>
            </div>
            <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1">
              {fonts.map((f) => (
                <button
                  key={f}
                  onClick={() => set("Trocar fonte", (o) => void (o.fontFamily = f))}
                  className={cn(
                    "truncate rounded-lg border px-2 py-2 text-left text-[15px]",
                    t.fontFamily === f
                      ? "border-primary bg-brand-soft"
                      : "border-border bg-background/40 hover:border-lilac/60",
                  )}
                  style={{ fontFamily: `"${f}"` }}
                  title={f}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <label>
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">Peso</div>
                <select
                  value={t.bold ? "700" : "400"}
                  onChange={(e) =>
                    set("Peso da fonte", (o) => void (o.bold = e.target.value === "700"))
                  }
                  className="h-9 w-full rounded-lg border border-input bg-background/60 px-2 text-sm"
                >
                  <option value="400">Normal</option>
                  <option value="700">Forte (negrito)</option>
                </select>
              </label>
              <label>
                <div className="mb-1.5 text-xs font-medium text-muted-foreground">Estilo</div>
                <select
                  value={t.italic ? "i" : "n"}
                  onChange={(e) =>
                    set("Estilo da fonte", (o) => void (o.italic = e.target.value === "i"))
                  }
                  className="h-9 w-full rounded-lg border border-input bg-background/60 px-2 text-sm"
                >
                  <option value="n">Reto</option>
                  <option value="i">Itálico</option>
                </select>
              </label>
            </div>
            <div className="mt-3">
              <SliderRow
                label="Tamanho da fonte"
                value={t.fontSizeMm}
                min={2}
                max={150}
                step={0.5}
                format={(v) => fmtCm(v, 2)}
                onChange={(v) => set("Tamanho do texto", (o) => void (o.fontSizeMm = v), "fs")}
              />
            </div>
            <div className="mt-3 grid grid-cols-[1fr_auto_auto] items-end gap-2">
              <NumberField
                label="Tamanho (altura da letra)"
                unit="cm"
                value={t.fontSizeMm / 10}
                min={0.1}
                digits={2}
                onCommit={(v) => set("Tamanho do texto", (o) => void (o.fontSizeMm = v * 10))}
              />
              <Button
                variant="chip"
                size="icon"
                data-active={t.bold}
                aria-label="Negrito"
                onClick={() => set("Negrito", (o) => void (o.bold = !o.bold))}
              >
                <Bold />
              </Button>
              <Button
                variant="chip"
                size="icon"
                data-active={t.italic}
                aria-label="Itálico"
                onClick={() => set("Itálico", (o) => void (o.italic = !o.italic))}
              >
                <Italic />
              </Button>
            </div>
            <div className="mt-3">
              <Seg
                cols={3}
                value={t.align}
                onChange={(v) => set("Alinhamento", (o) => void (o.align = v))}
                options={[
                  { value: "left", label: "Esquerda", icon: <AlignLeft className="size-3.5" /> },
                  { value: "center", label: "Centro", icon: <AlignCenter className="size-3.5" /> },
                  { value: "right", label: "Direita", icon: <AlignRight className="size-3.5" /> },
                ]}
              />
            </div>
          </Section>

          <Section title="Cor, contorno e sombra">
            <div className="mb-3 grid grid-cols-2 gap-3">
              <ColorField
                label="Cor do texto"
                value={t.color}
                onChange={(v) => set("Cor do texto", (o) => void (o.color = v), "color")}
              />
              {(t.strokeEnabled ?? t.strokeWidthMm > 0) && (
                <ColorField
                  label="Cor do contorno"
                  value={t.strokeColor}
                  onChange={(v) => set("Cor do contorno", (o) => void (o.strokeColor = v), "scolor")}
                />
              )}
            </div>
            <ToggleRow
              label="Contorno do texto"
              checked={t.strokeEnabled ?? t.strokeWidthMm > 0}
              onChange={(v) =>
                set("Contorno do texto", (o) => {
                  o.strokeEnabled = v;
                  if (v && o.strokeWidthMm <= 0) o.strokeWidthMm = 0.6;
                })
              }
            />
            {(t.strokeEnabled ?? t.strokeWidthMm > 0) && (
              <div className="mt-2">
                <SliderRow
                  label="Espessura do contorno"
                  value={t.strokeWidthMm}
                  min={0.1}
                  max={5}
                  step={0.1}
                  format={(v) => fmtCm(v, 2)}
                  onChange={(v) => set("Contorno", (o) => void (o.strokeWidthMm = v), "sw")}
                />
              </div>
            )}
            <ToggleRow
              label="Sombra"
              checked={t.shadow}
              onChange={(v) => set("Sombra", (o) => void (o.shadow = v))}
            />
            {t.shadow && (
              <>
                <ColorField
                  label="Cor da sombra"
                  value={toHex(t.shadowColor)}
                  onChange={(v) => set("Cor da sombra", (o) => void (o.shadowColor = v), "shc")}
                />
                <div className="mt-3" />
                <SliderRow
                  label="Desfoque"
                  value={t.shadowBlurMm}
                  min={0}
                  max={6}
                  step={0.1}
                  format={(v) => fmtCm(v, 2)}
                  onChange={(v) => set("Sombra", (o) => void (o.shadowBlurMm = v), "shb")}
                />
                <SliderRow
                  label="Distância"
                  value={t.shadowOffsetMm}
                  min={0}
                  max={6}
                  step={0.1}
                  format={(v) => fmtCm(v, 2)}
                  onChange={(v) => set("Sombra", (o) => void (o.shadowOffsetMm = v), "sho")}
                />
              </>
            )}
          </Section>

          <Section title="Texto em curva">
            <Seg
              value={t.curve ?? "none"}
              onChange={(v) =>
                set("Curvatura do texto", (o) => {
                  o.curve = v;
                  if (v !== "none" && o.curveAmountMm === undefined)
                    o.curveAmountMm = Math.max(6, Math.min(40, o.fontSizeMm * 1.2));
                })
              }
              options={[
                { value: "none", label: "Reto" },
                { value: "up", label: "Curva ↑" },
                { value: "down", label: "Curva ↓" },
              ]}
            />
            {t.curve && t.curve !== "none" && (
              <div className="mt-3">
                <SliderRow
                  label="Intensidade da curva"
                  value={t.curveAmountMm ?? 12}
                  min={0}
                  max={70}
                  step={1}
                  format={(v) => fmtCm(v, 2)}
                  onChange={(v) =>
                    set("Intensidade da curva", (o) => void (o.curveAmountMm = v), "curve")
                  }
                />
                <p className="mt-2 text-[11px] text-muted-foreground">
                  As letras acompanham a curva sem virar imagem. A estampa continua editável.
                </p>
              </div>
            )}
          </Section>

          <Section title="Espaçamento e rotação">
            <SliderRow
              label="Espaço entre letras"
              value={t.letterSpacingMm}
              min={-2}
              max={10}
              step={0.1}
              format={(v) => fmtCm(v, 2)}
              onChange={(v) => set("Espaçamento", (o) => void (o.letterSpacingMm = v), "ls")}
            />
            <SliderRow
              label="Espaço entre linhas"
              value={t.lineHeight}
              min={0.7}
              max={2.5}
              step={0.05}
              format={(v) => v.toFixed(2)}
              onChange={(v) => set("Entrelinhas", (o) => void (o.lineHeight = v), "lh")}
            />
            <SliderRow
              label="Rotação"
              value={Math.round(t.rotation > 180 ? t.rotation - 360 : t.rotation)}
              min={-180}
              max={180}
              step={1}
              format={(v) => `${v}°`}
              onChange={(v) =>
                set("Girar texto", (o) => void (o.rotation = (v + 360) % 360), "trot")
              }
            />
          </Section>
        </>
      )}
    </div>
  );
}

function toHex(c: string) {
  if (c.startsWith("#")) return c;
  const m = c.match(/\d+/g);
  if (!m) return "#000000";
  return (
    "#" +
    m
      .slice(0, 3)
      .map((n) => Number(n).toString(16).padStart(2, "0"))
      .join("")
  );
}

function ColorField({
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
      <FieldLabel>{label}</FieldLabel>
      <div className="flex h-9 items-center gap-2 rounded-lg border border-input bg-background/60 px-1.5">
        <input
          type="color"
          value={toHex(value)}
          onChange={(e) => onChange(e.target.value)}
          className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
        />
        <span className="font-mono text-xs text-muted-foreground">{toHex(value)}</span>
      </div>
    </label>
  );
}
