import { Grid3x3, Ruler, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { uid } from "@/lib/studio/id";
import { useEditor } from "@/lib/studio/store";
import { artboardSize } from "@/lib/studio/templates";
import { Hint, NumberField, PanelHeader, Section, ToggleRow } from "../ui";

export function CosturaPanel() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const showGrid = useEditor((s) => s.showGrid);
  const showRulers = useEditor((s) => s.showRulers);
  const snap = useEditor((s) => s.snap);
  const toggle = useEditor((s) => s.toggle);
  const m = project.marks;
  const ab = artboardSize(project.template);

  return (
    <div>
      <PanelHeader eyebrow="Medidas e costura" title="Réguas, guias, corte e sangria" />
      <Hint>
        Estas opções são só marcações: elas nunca mudam a medida original do gabarito. Ative apenas
        quando quiser usá-las.
      </Hint>

      <Section title="Linhas da peça">
        <ToggleRow
          label="Linha de corte"
          hint="Contorno exato do molde, em rosa."
          checked={m.cutLine}
          onChange={(v) => update("Linha de corte", (d) => void (d.marks.cutLine = v))}
        />
        <ToggleRow
          label="Linha de costura"
          hint="Tracejada, para dentro do molde."
          checked={m.seamLine}
          onChange={(v) => update("Linha de costura", (d) => void (d.marks.seamLine = v))}
        />
        {m.seamLine && (
          <div className="mb-2 mt-1">
            <NumberField
              label="Margem de costura"
              unit="cm"
              value={m.seamMarginMm / 10}
              min={0.1}
              max={5}
              digits={2}
              onCommit={(v) => update("Margem de costura", (d) => void (d.marks.seamMarginMm = v * 10))}
            />
          </div>
        )}
        <ToggleRow
          label="Sangria para sublimação"
          hint="A estampa passa um pouco além do corte para não ficar borda branca."
          checked={m.bleed}
          onChange={(v) => update("Sangria", (d) => void (d.marks.bleed = v))}
        />
        {m.bleed && (
          <div className="mt-1">
            <NumberField
              label="Sangria"
              unit="cm"
              value={m.bleedMm / 10}
              min={0.05}
              max={2}
              digits={2}
              onCommit={(v) => update("Tamanho da sangria", (d) => void (d.marks.bleedMm = v * 10))}
            />
          </div>
        )}
      </Section>

      <Section title="Ajudas de alinhamento">
        <ToggleRow
          label="Réguas em centímetros"
          checked={showRulers}
          onChange={() => toggle("showRulers")}
        />
        <ToggleRow label="Grade de 1 cm" checked={showGrid} onChange={() => toggle("showGrid")} />
        <ToggleRow
          label="Encaixe magnético"
          hint="Puxa os elementos para o centro, as bordas e as guias."
          checked={snap}
          onChange={() => toggle("snap")}
        />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button
            variant="soft"
            size="sm"
            onClick={() =>
              update("Guias centrais", (d) => {
                d.guides.push(
                  { id: uid("guide"), axis: "x", pos: ab.w / 2 },
                  { id: uid("guide"), axis: "y", pos: ab.h / 2 },
                );
              })
            }
          >
            <Grid3x3 /> Guias no centro
          </Button>
          <Button
            variant="soft"
            size="sm"
            disabled={!project.guides.length}
            onClick={() => update("Limpar guias", (d) => void (d.guides = []))}
          >
            <Trash2 /> Limpar guias
          </Button>
        </div>
        <p className="mt-3 flex gap-1.5 text-xs text-muted-foreground">
          <Ruler className="size-3.5 shrink-0" /> Puxe uma guia arrastando a partir da régua. Para
          apagar, arraste-a de volta para a régua.
        </p>
      </Section>

      {project.guides.length > 0 && (
        <Section title={`Guias (${project.guides.length})`}>
          {project.guides.map((g) => (
            <div key={g.id} className="mb-2 grid grid-cols-[1fr_auto] items-end gap-2">
              <NumberField
                label={
                  g.axis === "x"
                    ? "Guia vertical — distância da esquerda"
                    : "Guia horizontal — distância do topo"
                }
                unit="cm"
                value={g.pos / 10}
                onCommit={(v) =>
                  update(
                    "Mover guia",
                    (d) => void (d.guides.find((x) => x.id === g.id)!.pos = v * 10),
                  )
                }
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Apagar guia"
                onClick={() =>
                  update(
                    "Apagar guia",
                    (d) => void (d.guides = d.guides.filter((x) => x.id !== g.id)),
                  )
                }
              >
                <Trash2 />
              </Button>
            </div>
          ))}
        </Section>
      )}
    </div>
  );
}
