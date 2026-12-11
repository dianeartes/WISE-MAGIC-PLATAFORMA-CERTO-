import { useState } from "react";
import { toast } from "sonner";
import { Copy, LayoutGrid, Maximize2, Plus, RotateCw, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { fmtCm, fmtNum, uid } from "@/lib/studio/id";
import { itemBox, pieceSize, SHEETS, sheetCount, sheetSize, tilePages } from "@/lib/studio/layout";
import { BEGINNER_TIPS } from "@/lib/studio/library";
import { addPrintCopies, arrangePrint, optimizeA4Copies } from "@/lib/studio/print-actions";
import { useEditor } from "@/lib/studio/store";
import { rotateProjectMold } from "@/lib/studio/project";
import type { PrintItem, SheetKind } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { usePrintView } from "../PrintStage";
import { FieldLabel, Hint, NumberField, PanelHeader, Section, ToggleRow } from "../ui";

const px300 = (mm: number) => Math.round((mm / 25.4) * 300);

export function PrintPanel() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const selected = useEditor((s) => s.selectedPrintItem);
  const selectPrintItem = useEditor((s) => s.selectPrintItem);
  const setView = useEditor((s) => s.setView);
  const setSheet = usePrintView((s) => s.setSheet);
  const pr = project.print;
  const sheet = sheetSize(project);
  const [variantSel, setVariantSel] = useState<string>("active");
  const [partSel, setPartSel] = useState<string>(
    project.template.id === "builtin:frasqueira-a3" ? "-1" : project.template.parts.length > 1 ? "each" : "-1",
  );
  const [qty, setQty] = useState(1);
  const [scaleAsk, setScaleAsk] = useState<{ item: PrintItem; pct: number } | null>(null);

  const arrange = (label = "Organizar automaticamente") => {
    let over: string[] = [];
    let optimized = false;
    update(label, (d) => {
      optimized = optimizeA4Copies(d);
      over = arrangePrint(d);
    });
    setSheet(0);
    if (optimized)
      toast.success("Mais cópias na mesma folha A4!", {
        description: "Ajustamos orientação, margens e espaçamento, sem diminuir o molde. Confira se sua impressora aceita margens de 0,2 cm.",
      });
    if (over.length)
      toast.warning(`${over.length} peça(s) maior(es) que a folha`, {
        description:
          "Elas serão divididas em páginas com marcas de alinhamento. Veja as opções no painel.",
      });
  };

  const setPr = (label: string, fn: (p: typeof pr) => void, rearrange = true) => {
    let over: string[] = [];
    update(label, (d) => {
      fn(d.print);
      if (rearrange && d.print.items.length) over = arrangePrint(d);
    });
    if (over.length)
      toast.warning(`${over.length} peça(s) não cabem nesta folha`, {
        description: "Serão divididas em páginas — ou escolha outra folha.",
      });
  };

  const add = () => {
    const vids =
      variantSel === "all"
        ? project.variants.map((v) => v.id)
        : [variantSel === "active" ? project.activeVariantId : variantSel];
    const parts = partSel === "each" ? project.template.parts.map((_, i) => i) : [Number(partSel)];
    let over: string[] = [];
    let optimized = false;
    update("Adicionar cópias", (d) => {
      if (d.print.items.length === 1 && qty > 1) {
        d.print.items = [];
      }
      addPrintCopies(d, vids, parts, qty);
      optimized = optimizeA4Copies(d);
      over = arrangePrint(d);
    });
    setSheet(0);
    if (optimized)
      toast.success("Cópias organizadas lado a lado na A4", {
        description: "Mantivemos o tamanho real. Confira se a impressora aceita margens de 0,2 cm.",
      });
    if (over.length)
      toast.warning("Algumas peças são maiores que a folha e serão divididas em páginas.");
  };

  const sel = pr.items.find((i) => i.id === selected) ?? null;
  const tiled = pr.items.filter((i) => i.sheetIndex < 0);
  const total = sheetCount(pr);

  const sheetCards: { kind: SheetKind; title: string; sub: string }[] = [
    { kind: "A4", title: "A4", sub: "21,0 × 29,7 cm" },
    { kind: "A3", title: "A3", sub: "29,7 × 42,0 cm" },
    { kind: "original", title: "Tamanho original", sub: "folha do tamanho da peça" },
    {
      kind: "custom",
      title: "Personalizada",
      sub: `${fmtNum(pr.customW / 10)} × ${fmtNum(pr.customH / 10)} cm`,
    },
    { kind: "plotter60", title: "Plotter 61 cm", sub: "61 × 100 cm" },
    { kind: "plotter100", title: "Plotter 100 cm", sub: "100 × 140 cm" },
  ];

  return (
    <div>
      <PanelHeader eyebrow="Formato final" title="Escolha o tamanho da folha" />
      <Hint>{BEGINNER_TIPS.print}</Hint>
      <p className="mb-3 text-xs text-muted-foreground">
        A folha escolhida aparece atrás do molde, em tamanho real. Se o molde ultrapassar a borda
        lilás, você pode diminuir puxando os cantos em Gabarito.
      </p>
      <Button variant="brand" size="sm" className="mb-4 w-full" onClick={() => setView("print")}>
        <LayoutGrid /> Ver páginas e organizar a impressão
      </Button>

      <div className="mb-4 grid grid-cols-2 gap-2.5">
        {sheetCards.map((c) => {
          const isActive = pr.sheet === c.kind;
          return (
            <button
              key={c.kind}
              type="button"
              onClick={() => setPr(`Folha ${c.title}`, (p) => void (p.sheet = c.kind))}
              className={cn(
                "rounded-2xl border p-3 text-center transition-all cursor-pointer",
                isActive
                  ? "border-2 border-[#ff2a85] bg-[#1d0730] text-white shadow-[0_0_20px_rgba(255,42,133,0.45)]"
                  : "border border-purple-900/60 bg-[#120726] hover:border-pink-500/60 text-white",
              )}
            >
              <div className="font-display text-base font-extrabold text-white">{c.title}</div>
              <div className="font-mono text-[11px] text-zinc-400 mt-0.5">{c.sub}</div>
            </button>
          );
        })}
      </div>

      <div className="mb-4 rounded-2xl border border-purple-900/40 bg-[#100722] p-4 shadow-lg">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-extrabold text-white">Folha atual</span>
          <span className="rounded-lg border border-purple-700/60 bg-transparent px-2.5 py-0.5 font-mono text-[11px] text-zinc-300">
            {px300(sheet.w)} × {px300(sheet.h)} px
          </span>
        </div>
        <div className="font-mono text-xs font-semibold text-zinc-300 mb-3">
          {fmtCm(sheet.w)} × {fmtCm(sheet.h)} · 300 DPI
        </div>
        {pr.sheet !== "original" && (
          <div className="mt-3 flex items-center justify-between border-t border-purple-950/50 pt-3">
            <div>
              <div className="text-xs font-bold text-white">Orientação</div>
              <div className="text-[11px] text-zinc-400">
                {pr.orientation === "portrait" ? "Retrato (vertical)" : "Paisagem (horizontal)"}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="flex items-center gap-1.5 rounded-xl border border-pink-500/50 bg-[#250935] hover:bg-[#350c4d] text-white font-bold text-xs uppercase px-3 py-2 cursor-pointer shadow-md transition-all"
                title="Girar o molde/gabarito em 90°"
                onClick={() => {
                  update("Girar gabarito 90°", (d) => {
                    rotateProjectMold(d, 90);
                    if (d.print.items.length) arrangePrint(d);
                  });
                  useEditor.getState().requestFit();
                  toast.success("Molde girado 90° com sucesso.");
                }}
              >
                <RotateCw className="size-3.5 text-pink-400" /> Girar Molde 90°
              </button>
              <button
                type="button"
                className="flex items-center gap-1.5 rounded-xl border border-purple-600/60 bg-[#1e0d37] hover:bg-[#2b134e] text-white font-bold text-xs uppercase px-3 py-2 cursor-pointer shadow-md transition-all"
                onClick={() =>
                  setPr(
                    "Girar folha",
                    (p) =>
                      void (p.orientation = p.orientation === "portrait" ? "landscape" : "portrait"),
                  )
                }
              >
                <RotateCw className="size-3.5" /> GIRAR 90°
              </button>
            </div>
          </div>
        )}
        {pr.sheet === "custom" && (
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-purple-950/50 pt-3">
            <NumberField
              label="Largura"
              unit="cm"
              value={pr.customW / 10}
              min={5}
              max={500}
              onCommit={(v) => setPr("Medida personalizada", (p) => void (p.customW = v * 10))}
            />
            <NumberField
              label="Altura"
              unit="cm"
              value={pr.customH / 10}
              min={5}
              max={1000}
              onCommit={(v) => setPr("Medida personalizada", (p) => void (p.customH = v * 10))}
            />
          </div>
        )}
        {pr.sheet === "plotter60" || pr.sheet === "plotter100" ? (
          <p className="mt-2 text-xs text-zinc-400">
            {SHEETS[pr.sheet]!.label} — ideal para impressoras de sublimação de rolo.
          </p>
        ) : null}
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-purple-950/50 pt-3">
          <NumberField
            label="Margem da folha"
            unit="cm"
            value={pr.marginMm / 10}
            min={0}
            max={5}
            digits={2}
            onCommit={(v) => setPr("Margem", (p) => void (p.marginMm = v * 10))}
          />
          <NumberField
            label="Espaço entre peças"
            unit="cm"
            value={pr.spacingMm / 10}
            min={0}
            max={5}
            digits={2}
            onCommit={(v) => setPr("Espaçamento", (p) => void (p.spacingMm = v * 10))}
          />
        </div>
      </div>

      <Section title="Colocar peças na folha">
        <div className="grid grid-cols-2 gap-2">
          <label>
            <FieldLabel>Arte</FieldLabel>
            <select
              value={variantSel}
              onChange={(e) => setVariantSel(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-background/60 px-2 text-sm"
            >
              <option value="active">Arte atual</option>
              {project.variants.length > 1 && (
                <option value="all">Todas as {project.variants.length} artes</option>
              )}
              {project.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <FieldLabel>Peça</FieldLabel>
            <select
              value={partSel}
              onChange={(e) => setPartSel(e.target.value)}
              className="h-9 w-full rounded-lg border border-input bg-background/60 px-2 text-sm"
            >
              <option value="-1">
                {project.template.parts.length > 1 ? "Todas juntas" : "Molde inteiro"}
              </option>
              {project.template.parts.length > 1 && (
                <option value="each">Cada peça separada</option>
              )}
              {project.template.parts.length > 1 &&
                project.template.parts.map((p, i) => (
                  <option key={p.id} value={i}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
        </div>
        <div className="mt-2 grid grid-cols-[1fr_auto] items-end gap-2">
          <NumberField
            label="Quantidade de cópias"
            value={qty}
            min={1}
            max={100}
            digits={0}
            onCommit={(v) => setQty(Math.round(v))}
          />
          <Button variant="brand" onClick={add}>
            <Plus /> Adicionar
          </Button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button variant="soft" size="sm" onClick={() => arrange()} disabled={!pr.items.length}>
            <LayoutGrid /> Organizar
          </Button>
          <Button
            variant="soft"
            size="sm"
            disabled={!pr.items.length}
            onClick={() => (
              update("Limpar folha", (d) => ((d.print.items = []), (d.print.scaleCheckPos = null))),
              selectPrintItem(null)
            )}
          >
            <Trash2 /> Limpar
          </Button>
        </div>
        <ToggleRow
          label="Permitir girar peças para caber melhor"
          checked={pr.allowRotate}
          onChange={(v) => setPr("Girar peças", (p) => void (p.allowRotate = v))}
        />
        <p className="text-xs text-muted-foreground">
          {pr.items.length} peça(s) em {total} folha(s). Arraste as peças na folha para posicionar à
          mão.
        </p>
      </Section>

      {sel && (
        <Section title="Peça selecionada na folha">
          {(() => {
            const b = itemBox(project, sel);
            const v = project.variants.find((x) => x.id === sel.variantId);
            return (
              <>
                <div className="mb-2 text-sm text-foreground">
                  {v?.name}
                  {sel.partIndex >= 0 ? ` · ${project.template.parts[sel.partIndex]?.name}` : ""}
                </div>
                <div className="mb-3 font-mono text-xs text-lilac">
                  Medida final: {fmtCm(b.w)} × {fmtCm(b.h)}{" "}
                  {sel.scale !== 1 && (
                    <span className="text-warning">
                      ({Math.round(sel.scale * 100)}% do original)
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="soft"
                    size="sm"
                    onClick={() =>
                      update(
                        "Girar peça",
                        (d) =>
                          void (d.print.items.find((i) => i.id === sel.id)!.rotation =
                            sel.rotation === 90 ? 0 : 90),
                      )
                    }
                  >
                    <RotateCw /> Girar 90°
                  </Button>
                  <Button
                    variant="soft"
                    size="sm"
                    onClick={() => {
                      let over: string[] = [];
                      update("Duplicar peça", (d) => {
                        d.print.items.push({ ...sel, id: uid("pi") });
                        optimizeA4Copies(d);
                        over = arrangePrint(d);
                      });
                      setSheet(0);
                      void over;
                    }}
                  >
                    <Copy /> Duplicar
                  </Button>
                  <Button
                    variant="soft"
                    size="sm"
                    onClick={() => setScaleAsk({ item: sel, pct: Math.round(sel.scale * 100) })}
                  >
                    <Maximize2 /> Redimensionar
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => {
                      update(
                        "Remover peça da folha",
                        (d) => void (d.print.items = d.print.items.filter((i) => i.id !== sel.id)),
                      );
                      selectPrintItem(null);
                    }}
                  >
                    <Trash2 /> Remover
                  </Button>
                  {sel.scale !== 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="col-span-2"
                      onClick={() =>
                        update(
                          "Voltar a 100%",
                          (d) => void (d.print.items.find((i) => i.id === sel.id)!.scale = 1),
                        )
                      }
                    >
                      <Undo2 /> Voltar ao tamanho original (100%)
                    </Button>
                  )}
                </div>
              </>
            );
          })()}
        </Section>
      )}

      {tiled.length > 0 && (
        <Section title="Peças maiores que a folha" className="border-warning/50">
          {tiled.map((it) => {
            const b = itemBox(project, it);
            const t = tilePages(b.w, b.h, sheet.w, sheet.h, pr.marginMm, pr.tileOverlapMm);
            const pw = sheet.w - 2 * pr.marginMm;
            const ph = sheet.h - 2 * pr.marginMm;
            const s = pieceSize(project, it.partIndex);
            const fit = Math.min(
              1,
              Math.max(
                Math.min(pw / s.w, ph / s.h),
                pr.allowRotate ? Math.min(pw / s.h, ph / s.w) : 0,
              ),
            );
            return (
              <div
                key={it.id}
                className="mb-3 rounded-lg border border-border bg-background/40 p-2.5 text-xs"
              >
                <div className="mb-1 font-semibold text-foreground">
                  {project.variants.find((v) => v.id === it.variantId)?.name} · {fmtCm(b.w)} ×{" "}
                  {fmtCm(b.h)}
                </div>
                <div className="mb-2 text-muted-foreground">
                  Será dividida em {t.pages.length} páginas ({t.rows} × {t.cols}) com{" "}
                  {fmtCm(pr.tileOverlapMm, 2)} de sobreposição e marcas de alinhamento para montar.
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {pr.sheet === "A4" && (
                    <Button
                      variant="soft"
                      size="xs"
                      onClick={() => setPr("Folha A3", (p) => void (p.sheet = "A3"))}
                    >
                      Usar folha A3
                    </Button>
                  )}
                  <Button
                    variant="soft"
                    size="xs"
                    onClick={() =>
                      setPr("Folha no tamanho original", (p) => void (p.sheet = "original"))
                    }
                  >
                    Usar folha do tamanho da peça
                  </Button>
                  <Button
                    variant="soft"
                    size="xs"
                    onClick={() => setScaleAsk({ item: it, pct: Math.floor(fit * 100) })}
                  >
                    Reduzir para caber…
                  </Button>
                </div>
              </div>
            );
          })}
          <NumberField
            label="Sobreposição entre páginas"
            unit="cm"
            value={pr.tileOverlapMm / 10}
            min={0}
            max={4}
            digits={2}
            onCommit={(v) => setPr("Sobreposição", (p) => void (p.tileOverlapMm = v * 10), false)}
          />
        </Section>
      )}

      <Section title="Conferência e acabamento">
        <ToggleRow
          label="Quadrado de conferência 5 × 5 cm"
          hint="Meça depois de imprimir para conferir a escala."
          checked={pr.scaleCheck}
          onChange={(v) => setPr("Quadrado de conferência", (p) => void (p.scaleCheck = v))}
        />
        <ToggleRow
          label="Linhas de corte na impressão"
          checked={pr.cutLines}
          onChange={(v) => setPr("Linhas de corte", (p) => void (p.cutLines = v), false)}
        />
        <ToggleRow
          label="Espelhar para sublimação"
          hint="Inverte a folha inteira (textos ficam ao contrário no papel)."
          checked={pr.mirror}
          onChange={(v) => setPr("Espelhar folha", (p) => void (p.mirror = v), false)}
        />
      </Section>

      <AlertDialog open={!!scaleAsk} onOpenChange={(o) => !o && setScaleAsk(null)}>
        <AlertDialogContent className="studio-moldes-portal border border-purple-800/60 bg-[#120722] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Autorizar mudança de tamanho?</AlertDialogTitle>
            <AlertDialogDescription>
              A peça vai sair diferente da medida original do molde. Use só se tiver certeza — na
              costura, a medida faz diferença.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {scaleAsk && (
            <div className="space-y-2">
              <NumberField
                label="Tamanho da peça"
                unit="%"
                value={scaleAsk.pct}
                min={5}
                max={400}
                digits={0}
                onCommit={(v) => setScaleAsk({ ...scaleAsk, pct: Math.round(v) })}
              />
              <p className="font-mono text-xs text-lilac">
                Medida final:{" "}
                {fmtCm(pieceSize(project, scaleAsk.item.partIndex).w * (scaleAsk.pct / 100))} ×{" "}
                {fmtCm(pieceSize(project, scaleAsk.item.partIndex).h * (scaleAsk.pct / 100))}
              </p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Manter 100%</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!scaleAsk) return;
                update(`Redimensionar peça para ${scaleAsk.pct}% (autorizado)`, (d) => {
                  const it = d.print.items.find((i) => i.id === scaleAsk.item.id);
                  if (it) it.scale = scaleAsk.pct / 100;
                  arrangePrint(d);
                });
                setScaleAsk(null);
              }}
            >
              Autorizo
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
