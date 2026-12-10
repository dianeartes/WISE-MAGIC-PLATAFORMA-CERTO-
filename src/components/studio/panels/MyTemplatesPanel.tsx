import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Copy,
  Download,
  Lock,
  Pencil,
  Save,
  Trash2,
  Unlock,
  Upload,
  FileUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api as studioApi, toServerTemplate } from "@/lib/studio/api";
import { useAuth } from "@/auth/AuthContext";
import { downloadBlob, safeName } from "@/lib/studio/exporter";
import { fmtNum } from "@/lib/studio/id";
import { useLibrary } from "@/lib/studio/library-store";
import { useEditor } from "@/lib/studio/store";
import { centerProjectMold } from "@/lib/studio/project";
import { addAssetFromBlob } from "@/lib/studio/assets";
import {
  exportTemplateJson,
  importTemplateJson,
} from "@/lib/studio/template-import";
import {
  artboardSize,
  cloneTemplate,
  layoutParts,
  resizePart,
} from "@/lib/studio/templates";
import type { Template } from "@/lib/studio/types";
import { TemplateThumb } from "../TemplateThumb";
import { TemplateGrid } from "./TemplatePanel";
import { FieldLabel, NumberField, PanelHeader, Section, ToggleRow } from "../ui";

export function MyTemplatesPanel() {
  const templates = useLibrary((s) => s.templates);
  const refresh = useLibrary((s) => s.refreshTemplates);
  const load = useLibrary((s) => s.load);
  const update = useEditor((s) => s.update);
  const requestFit = useEditor((s) => s.requestFit);
  // Só a dona edita os moldes publicados por ela; a cliente edita só os
  // dela (renomear, apagar e mudar a pasta). Duplicar continua liberado:
  // vira uma cópia própria da cliente.
  const { user } = useAuth();
  const isOwner = user?.role === "owner";

  useEffect(() => void load(), [load]);

  const applyTemplate = (t: Template) => {
    update(`Usar molde ${t.name}`, (d) => {
      d.template = structuredClone(t);
      d.moldScale = 1;
      d.print.items = [];
      // Molde enviado: cada parte guarda a sua folha e a impressão usa a folha dela.
      if (t.sheet) {
        const ab = artboardSize(t);
        d.print.sheet = t.sheet;
        d.print.orientation = ab.w > ab.h ? "landscape" : "portrait";
      }
      // O molde abre no meio da folha, não encostado no topo.
      centerProjectMold(d);
    });
    requestFit();
  };

  const saveAndUse = async (t: Template) => {
    try {
      await studioApi.saveTemplate({ template: toServerTemplate(t) });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar o gabarito.");
      return;
    }
    await refresh();
    applyTemplate(t);
    toast.success(`Molde “${t.name}” adicionado ao catálogo`);
  };

  // Gabaritos agrupados por pasta, para renomear a pasta inteira de uma vez
  // (ex.: a pasta "Peça" do envio antigo vira "Capa de Vacina") e renomear
  // cada cartão com o nome real da parte.
  const groups = useMemo(() => {
    const map = new Map<string, Template[]>();
    for (const t of templates) {
      const list = map.get(t.category) ?? [];
      list.push(t);
      map.set(t.category, list);
    }
    return [...map.entries()];
  }, [templates]);

  const renameCategory = async (oldName: string) => {
    const name = prompt("Novo nome da pasta", oldName);
    if (!name?.trim() || name.trim() === oldName) return;
    const next = name.trim();
    // A cliente só renomeia as pastas dela; a pasta da dona (ex.: "Capa de
    // Vacina") só a dona renomeia — o servidor também barra.
    const targets = templates.filter(
      (x) => x.category === oldName && (isOwner || !x.sharedByOwner),
    );
    if (targets.length === 0) {
      toast.error("Só a dona pode renomear esta pasta.");
      return;
    }
    try {
      for (const t of targets) {
        await studioApi.saveTemplate({ template: toServerTemplate({ ...t, category: next }) });
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível renomear a pasta.");
      return;
    }
    await refresh();
    toast.success(`Pasta “${oldName}” virou “${next}”.`);
  };

  return (
    <div>
      <PanelHeader eyebrow="Biblioteca de moldes" title="Gabaritos salvos no Studio" />

      <Section title="Escolha um gabarito do catálogo">
        <TemplateGrid compact onPick={applyTemplate} />
      </Section>
      <CurrentMold />

      <Section title={`Administrar meus gabaritos pessoais (${templates.length})`}>
        {templates.length === 0 && (
          <p className="text-xs text-muted-foreground">
            Se você salvar uma versão personalizada, poderá renomeá-la, duplicá-la ou excluí-la aqui.
          </p>
        )}
        <div className="space-y-4">
          {groups.map(([category, list]) => (
            <div key={category}>
              <div className="mb-1.5 flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                  {category} ({list.length})
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Renomear pasta ${category}`}
                  title="Renomear pasta"
                  onClick={() => void renameCategory(category)}
                >
                  <Pencil />
                </Button>
              </div>
              <div className="space-y-2">
                {list.map((t) => {
                  const ab = artboardSize(t);
                  return (
                    <div
                      key={t.id}
                      className="flex items-center gap-2.5 rounded-lg border border-border bg-background/40 p-2"
                    >
                      <button
                        onClick={() => applyTemplate(t)}
                        className="size-11 shrink-0 rounded-md bg-stage p-1.5"
                        title="Usar este molde"
                      >
                        <TemplateThumb template={t} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold">{t.name}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {fmtNum(ab.w / 10)} × {fmtNum(ab.h / 10)} cm · {t.category}
                        </div>
                      </div>
                      {/** Molde da dona: a cliente vê e usa, mas não renomeia nem apaga. Duplicar continua liberado (vira cópia dela). */}
                      {(isOwner || !t.sharedByOwner) && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Renomear"
                          onClick={async () => {
                            const name = prompt("Novo nome do molde", t.name);
                            if (!name?.trim()) return;
                            try {
                              await studioApi.saveTemplate({
                                template: toServerTemplate({ ...t, name: name.trim() }),
                              });
                              await refresh();
                            } catch (err) {
                              toast.error(
                                err instanceof Error ? err.message : "Não foi possível renomear.",
                              );
                            }
                          }}
                        >
                          <Pencil />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Duplicar"
                        onClick={async () => {
                          try {
                            await studioApi.saveTemplate({
                              template: toServerTemplate(cloneTemplate(t)),
                            });
                            await refresh();
                          } catch (err) {
                            toast.error(
                              err instanceof Error ? err.message : "Não foi possível duplicar.",
                            );
                          }
                        }}
                      >
                        <Copy />
                      </Button>
                      {(isOwner || !t.sharedByOwner) && (
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Excluir"
                          className="text-destructive"
                          onClick={async () => {
                            if (
                              !confirm(
                                `Excluir o molde “${t.name}” do catálogo? Projetos que já usam este molde não são afetados.`,
                              )
                            )
                              return;
                            try {
                              await studioApi.deleteTemplate({ id: t.id });
                              await refresh();
                            } catch (err) {
                              toast.error(
                                err instanceof Error ? err.message : "Não foi possível excluir.",
                              );
                            }
                          }}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </Section>
      <details className="mt-4 rounded-xl border border-border bg-surface p-3">
        <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">Compartilhar um gabarito com outra artesã</summary>
        <div className="mt-3"><Sharer onImport={saveAndUse} /></div>
      </details>
    </div>
  );
}

function CurrentMold() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const requestFit = useEditor((s) => s.requestFit);
  const refresh = useLibrary((s) => s.refreshTemplates);
  const [keep, setKeep] = useState(true);
  const t = project.template;
  const locked = project.templateLocked;

  const resize = (i: number, dim: "w" | "h", mm: number) => {
    update("Alterar tamanho do molde", (d) => {
      const p = d.template.parts[i]!;
      const ratio = p.w / p.h;
      const w = dim === "w" ? mm : keep ? mm * ratio : p.w;
      const h = dim === "h" ? mm : keep ? mm / ratio : p.h;
      d.template.parts[i] = resizePart(p, w, h);
      d.template.parts = layoutParts(d.template.parts);
      d.print.items = [];
    });
    requestFit();
  };

  return (
    <Section
      title={`Molde atual: ${t.name}`}
      right={
        <Button
          variant="chip"
          size="xs"
          data-active={locked}
          onClick={() =>
            update(
              locked ? "Destravar medidas" : "Travar medidas",
              (d) => void (d.templateLocked = !d.templateLocked),
            )
          }
        >
          {locked ? <Lock /> : <Unlock />} {locked ? "Medidas travadas" : "Destravado"}
        </Button>
      }
    >
      <p className="mb-3 text-xs text-muted-foreground">
        <b className="text-foreground">Alterar tamanho do molde</b> muda a medida real da peça. É
        diferente de aumentar a estampa ou um elemento. {locked && "Destrave para editar."}
      </p>
      {t.parts.map((p, i) => (
        <div key={p.id} className="mb-2">
          {t.parts.length > 1 && <FieldLabel>{p.name}</FieldLabel>}
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="Largura"
              unit="cm"
              value={p.w / 10}
              min={1}
              disabled={locked}
              onCommit={(v) => resize(i, "w", v * 10)}
            />
            <NumberField
              label="Altura"
              unit="cm"
              value={p.h / 10}
              min={1}
              disabled={locked}
              onCommit={(v) => resize(i, "h", v * 10)}
            />
          </div>
        </div>
      ))}
      {!locked && <ToggleRow label="Manter proporção" checked={keep} onChange={setKeep} />}
      <Button
        variant="soft"
        size="sm"
        className="mt-1 w-full"
        onClick={async () => {
          const copy = cloneTemplate(
            t,
            `${t.name.replace(/ \(cópia\)$/, "")} ${fmtNum(artboardSize(t).w / 10)}×${fmtNum(artboardSize(t).h / 10)}`,
          );
          try {
            await studioApi.saveTemplate({ template: toServerTemplate(copy) });
          } catch (err) {
            toast.error(err instanceof Error ? err.message : "Não foi possível salvar o molde.");
            return;
          }
          await refresh();
          toast.success("Molde salvo em “Gabaritos criados”");
        }}
      >
        <Save /> Salvar este molde no meu catálogo
      </Button>
    </Section>
  );
}

function Sharer({ onImport }: { onImport: (t: Template) => void }) {
  const project = useEditor((s) => s.project)!;
  const input = useRef<HTMLInputElement>(null);
  return (
    <Section title="Compartilhar moldes">
      <p className="mb-3 text-xs text-muted-foreground">
        Envie o molde atual para outra artesã ou para outro aparelho. O arquivo .json guarda o
        formato e as medidas.
      </p>
      <div className="grid gap-2">
        <Button
          variant="soft"
          onClick={async () =>
            downloadBlob(
              await exportTemplateJson(project.template),
              `${safeName(project.template.name)}.molde.json`,
            )
          }
        >
          <Download /> Baixar molde atual
        </Button>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              onImport(await importTemplateJson(f));
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Arquivo inválido");
            }
          }}
        />
        <Button variant="soft" onClick={() => input.current?.click()}>
          <Upload /> Abrir molde recebido (.json)
        </Button>
      </div>
    </Section>
  );
}
