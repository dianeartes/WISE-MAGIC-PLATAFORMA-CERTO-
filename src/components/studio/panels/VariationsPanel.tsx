import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CheckSquare,
  Copy,
  Eye,
  EyeOff,
  Pencil,
  Printer,
  Square,
  Trash2,
  Wand2,
  Download,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { assetName, assetUrl, loadImages, useAssetsVersion } from "@/lib/studio/assets";
import { downloadBlob, exportPiecePng, safeName, zipBlobs } from "@/lib/studio/exporter";
import { regionCount } from "@/lib/studio/geometry";
import { uid } from "@/lib/studio/id";
import { BEGINNER_TIPS } from "@/lib/studio/library";
import { useLibrary } from "@/lib/studio/library-store";
import { createVariations, duplicateVariant } from "@/lib/studio/project";
import { renderDesignToCanvas } from "@/lib/studio/render";
import { useEditor } from "@/lib/studio/store";
import type { Project, SlotId } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { Hint, PanelHeader, Section, Seg } from "../ui";

function useVariantThumbs(project: Project) {
  const v = useAssetsVersion();
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const key = useMemo(
    () =>
      JSON.stringify([
        project.template,
        project.papers,
        project.split,
        project.objects,
        project.variants,
        project.marks.bleed,
      ]),
    [project],
  );
  useEffect(() => {
    let alive = true;
    const t = setTimeout(async () => {
      await loadImages(project.variants.flatMap((x) => x.papers));
      if (!alive) return;
      const out: Record<string, string> = {};
      for (const variant of project.variants)
        out[variant.id] = renderDesignToCanvas(project, variant, 180).toDataURL("image/webp", 0.75);
      setThumbs(out);
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [key, v]); // eslint-disable-line react-hooks/exhaustive-deps
  return thumbs;
}

export function VariationsPanel() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const setTab = useEditor((s) => s.setTab);
  const kits = useLibrary((s) => s.kits);
  const load = useLibrary((s) => s.load);
  useEffect(() => {
    void load();
  }, [load]);
  const thumbs = useVariantThumbs(project);
  const n = regionCount(project.split, project.template);

  const [slot, setSlot] = useState<SlotId>(0);
  const [kitId, setKitId] = useState<string>("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const kit = kits.find((k) => k.id === kitId) ?? kits[0];

  const active = project.variants.find((v) => v.id === project.activeVariantId)!;

  const create = () => {
    if (!picked.length) return void toast.error("Escolha pelo menos uma estampa.");
    const vs = createVariations(
      project,
      slot,
      picked,
      (i) => `Arte ${project.variants.length + i + 1} · ${assetName(picked[i] ?? "")}`,
    );
    update(`Criar ${vs.length} variações`, (d) => void d.variants.push(...vs));
    toast.success(`${vs.length} variações criadas`, {
      description: "Mesmo molde, nome e elementos — só a estampa mudou.",
    });
    setPicked([]);
  };

  const sendToPrint = () => {
    update("Enviar variações para impressão", (d) => {
      const existing = new Set(d.print.items.map((i) => i.variantId));
      for (const v of d.variants) {
        if (existing.has(v.id)) continue;
        d.print.items.push({
          id: uid("pi"),
          variantId: v.id,
          partIndex: -1,
          sheetIndex: 0,
          x: d.print.marginMm,
          y: d.print.marginMm,
          rotation: 0,
          scale: 1,
        });
      }
    });
    setTab("formato");
    toast.message("Variações na montagem", {
      description: "Toque em “Organizar automaticamente” para distribuir nas folhas.",
    });
  };

  const exportAll = async () => {
    setBusy(true);
    try {
      const files = [];
      for (const [i, v] of project.variants.entries()) {
        const blob = await exportPiecePng(project, v, {
          dpi: 300,
          transparent: true,
          mirror: false,
          partIndex: -1,
          cutLines: false,
        });
        files.push({ name: `${String(i + 1).padStart(2, "0")}-${safeName(v.name)}.png`, blob });
      }
      downloadBlob(await zipBlobs(files), `${safeName(project.name)}-variacoes.zip`);
      toast.success(`${files.length} PNGs em 300 DPI exportados`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falha ao exportar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PanelHeader
        eyebrow="Variações de estampa"
        title="Mesma peça, várias estampas"
        right={
          <span className="rounded-full border border-primary/50 bg-brand-soft px-2.5 py-1 text-xs font-semibold text-foreground">
            {project.variants.length} artes
          </span>
        }
      />
      <Hint>{BEGINNER_TIPS.variations}</Hint>

      <Section title="1. Criar variações a partir de um kit">
        <div className="mb-2 text-xs text-muted-foreground">Qual papel vai mudar em cada arte?</div>
        <Seg
          cols={3}
          value={String(slot) as "0" | "1" | "2"}
          onChange={(v) => setSlot(Number(v) as SlotId)}
          options={Array.from({ length: n }, (_, i) => ({
            value: String(i) as "0" | "1" | "2",
            label: `Papel ${i + 1}`,
          }))}
        />
        <div className="mb-2 mt-3 text-xs text-muted-foreground">
          Escolha o kit e marque as estampas:
        </div>
        <select
          className="mb-3 h-9 w-full rounded-lg border border-input bg-background/60 px-2 text-sm text-foreground"
          value={kit?.id ?? ""}
          onChange={(e) => {
            setKitId(e.target.value);
            setPicked([]);
          }}
        >
          {kits.map((k) => (
            <option key={k.id} value={k.id}>
              {k.name} ({k.assetIds.length})
            </option>
          ))}
        </select>
        {kit && (
          <>
            <div className="mb-2 flex justify-between">
              <Button
                variant="ghost"
                size="xs"
                onClick={() =>
                  setPicked(picked.length === kit.assetIds.length ? [] : [...kit.assetIds])
                }
              >
                {picked.length === kit.assetIds.length ? <Square /> : <CheckSquare />}{" "}
                {picked.length === kit.assetIds.length ? "Desmarcar todas" : "Marcar todas"}
              </Button>
              <span className="text-xs text-muted-foreground">{picked.length} marcada(s)</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {kit.assetIds.map((id) => {
                const on = picked.includes(id);
                return (
                  <button
                    key={id}
                    onClick={() => setPicked(on ? picked.filter((x) => x !== id) : [...picked, id])}
                    className={cn(
                      "relative aspect-square overflow-hidden rounded-md border-2 transition",
                      on
                        ? "border-primary shadow-glow"
                        : "border-transparent opacity-80 hover:opacity-100",
                    )}
                  >
                    {assetUrl(id) && (
                      <img
                        src={assetUrl(id)!}
                        alt={assetName(id)}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    )}
                    {on && (
                      <CheckSquare className="absolute right-0.5 top-0.5 size-4 rounded bg-primary text-primary-foreground" />
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <Button variant="brand" className="mt-3 w-full" onClick={create} disabled={!picked.length}>
          <Wand2 /> Criar {picked.length || ""} variação(ões)
        </Button>
      </Section>

      <Section
        title="2. Suas artes"
        right={
          <Button
            variant="ghost"
            size="xs"
            onClick={() =>
              update("Duplicar arte", (d) => {
                const v = duplicateVariant(d, d.activeVariantId);
                d.variants.push(v);
                d.activeVariantId = v.id;
              })
            }
          >
            <Copy /> Duplicar atual
          </Button>
        }
      >
        <div className="grid grid-cols-2 gap-2">
          {project.variants.map((v, i) => (
            <div
              key={v.id}
              className={cn(
                "group rounded-lg border bg-background/40 p-1.5 transition",
                v.id === project.activeVariantId
                  ? "border-primary shadow-glow"
                  : "border-border hover:border-lilac/60",
              )}
            >
              <button
                className="block w-full"
                onClick={() => update("Trocar arte ativa", (d) => void (d.activeVariantId = v.id))}
              >
                <div className="flex aspect-square items-center justify-center rounded-md bg-stage p-1.5">
                  {thumbs[v.id] ? (
                    <img src={thumbs[v.id]} alt={v.name} className="max-h-full max-w-full" />
                  ) : (
                    <div className="h-full w-full animate-pulse rounded bg-muted" />
                  )}
                </div>
              </button>
              <div className="mt-1.5 flex items-center gap-1">
                <span className="w-5 shrink-0 text-center font-mono text-[10px] text-muted-foreground">
                  {i + 1}
                </span>
                <span
                  className="min-w-0 flex-1 truncate text-[11px] text-foreground"
                  title={v.name}
                >
                  {v.name}
                </span>
                <button
                  className="text-muted-foreground hover:text-foreground"
                  aria-label="Renomear"
                  onClick={() => {
                    const name = prompt("Nome da arte", v.name);
                    if (name?.trim())
                      update(
                        "Renomear arte",
                        (d) => void (d.variants.find((x) => x.id === v.id)!.name = name.trim()),
                      );
                  }}
                >
                  <Pencil className="size-3.5" />
                </button>
                {project.variants.length > 1 && (
                  <button
                    className="text-muted-foreground hover:text-destructive"
                    aria-label="Excluir arte"
                    onClick={() => {
                      if (!confirm(`Excluir “${v.name}”?`)) return;
                      update("Excluir arte", (d) => {
                        d.variants = d.variants.filter((x) => x.id !== v.id);
                        d.print.items = d.print.items.filter((x) => x.variantId !== v.id);
                        if (d.activeVariantId === v.id) d.activeVariantId = d.variants[0]!.id;
                      });
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </Section>

      {project.objects.length > 0 && (
        <Section title={`3. Elementos nesta arte (${active.name})`}>
          <p className="mb-2 text-xs text-muted-foreground">
            Todos os textos e elementos aparecem em todas as artes. Oculte aqui o que não quiser só
            nesta.
          </p>
          {project.objects.map((o) => {
            const hidden = active.hiddenObjects.includes(o.id);
            return (
              <button
                key={o.id}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted"
                onClick={() =>
                  update(hidden ? "Mostrar nesta arte" : "Ocultar nesta arte", (d) => {
                    const v = d.variants.find((x) => x.id === d.activeVariantId)!;
                    v.hiddenObjects = hidden
                      ? v.hiddenObjects.filter((x) => x !== o.id)
                      : [...v.hiddenObjects, o.id];
                  })
                }
              >
                <span className={cn("truncate", hidden && "text-muted-foreground line-through")}>
                  {o.name}
                </span>
                {hidden ? (
                  <EyeOff className="size-4 text-muted-foreground" />
                ) : (
                  <Eye className="size-4 text-lilac" />
                )}
              </button>
            );
          })}
        </Section>
      )}

      <Section title="4. Imprimir e exportar o kit">
        <div className="grid gap-2">
          <Button variant="brand" onClick={sendToPrint}>
            <Printer /> Colocar todas na montagem de impressão
          </Button>
          <Button variant="soft" onClick={() => void exportAll()} disabled={busy}>
            <Download />{" "}
            {busy
              ? "Gerando PNGs…"
              : `Baixar as ${project.variants.length} artes em PNG 300 DPI (ZIP)`}
          </Button>
        </div>
      </Section>
    </div>
  );
}
