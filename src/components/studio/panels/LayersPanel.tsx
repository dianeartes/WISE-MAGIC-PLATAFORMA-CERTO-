import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  Group,
  Image as ImageIcon,
  Layers,
  Lock,
  Trash2,
  Type,
  Ungroup,
  Unlock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { assetUrl } from "@/lib/studio/assets";
import { regionCount } from "@/lib/studio/geometry";
import { uid } from "@/lib/studio/id";
import { activeVariant } from "@/lib/studio/project";
import { objectSize } from "@/lib/studio/render";
import { useEditor } from "@/lib/studio/store";
import type { SceneObject, SlotId } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { fmtCm } from "@/lib/studio/id";
import { PanelHeader } from "../ui";

export function duplicateObjects(ids: string[]) {
  const st = useEditor.getState();
  const newIds: string[] = [];
  st.update("Duplicar", (d) => {
    const groupMap = new Map<string, string>();
    for (const id of ids) {
      const o = d.objects.find((x) => x.id === id);
      if (!o) continue;
      const copy: SceneObject = {
        ...structuredClone(o),
        id: uid("obj"),
        name: `${o.name} (cópia)`,
        x: o.x + 5,
        y: o.y + 5,
      };
      if (o.groupId) {
        if (!groupMap.has(o.groupId)) groupMap.set(o.groupId, uid("grp"));
        copy.groupId = groupMap.get(o.groupId);
      }
      d.objects.push(copy);
      newIds.push(copy.id);
    }
  });
  st.select(newIds);
}

export function deleteObjects(ids: string[]) {
  const st = useEditor.getState();
  st.update("Excluir", (d) => {
    d.objects = d.objects.filter((o) => !ids.includes(o.id));
    for (const v of d.variants) v.hiddenObjects = v.hiddenObjects.filter((x) => !ids.includes(x));
  });
  st.select([]);
}

export function LayersPanel() {
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const selection = useEditor((s) => s.selection);
  const select = useEditor((s) => s.select);
  const selectedSlot = useEditor((s) => s.selectedSlot);
  const selectSlot = useEditor((s) => s.selectSlot);
  const [editing, setEditing] = useState<string | null>(null);
  const variant = activeVariant(project);
  const n = regionCount(project.split, project.template);
  const objs = [...project.objects].reverse();
  const total = objs.length + n;

  const set = (id: string, label: string, fn: (o: SceneObject) => void) =>
    update(label, (d) => {
      const o = d.objects.find((x) => x.id === id);
      if (o) fn(o);
    });

  const move = (id: string, dir: 1 | -1) =>
    update(dir > 0 ? "Trazer para frente" : "Enviar para trás", (d) => {
      const i = d.objects.findIndex((o) => o.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= d.objects.length) return;
      [d.objects[i], d.objects[j]] = [d.objects[j]!, d.objects[i]!];
    });

  const sel = project.objects.filter((o) => selection.includes(o.id));
  const grouped = sel.some((o) => o.groupId);

  return (
    <div>
      <PanelHeader
        eyebrow="Painel de camadas"
        title="Organize a ordem, visibilidade e travas"
        right={
          <span className="shrink-0 rounded-full border border-primary/50 bg-brand-soft px-2.5 py-1 text-xs font-semibold">
            {total} camadas
          </span>
        }
      />

      <div className="mb-3 flex gap-2">
        <Button
          variant="soft"
          size="xs"
          disabled={sel.length < 2}
          onClick={() =>
            update("Agrupar", (d) => {
              const g = uid("grp");
              d.objects.forEach((o) => selection.includes(o.id) && (o.groupId = g));
            })
          }
        >
          <Group /> Agrupar
        </Button>
        <Button
          variant="soft"
          size="xs"
          disabled={!grouped}
          onClick={() =>
            update("Desagrupar", (d) =>
              d.objects.forEach((o) => selection.includes(o.id) && delete o.groupId),
            )
          }
        >
          <Ungroup /> Desagrupar
        </Button>
        <span className="ml-auto self-center text-[11px] text-muted-foreground">
          Shift/Ctrl + clique seleciona vários
        </span>
      </div>

      <div className="space-y-2">
        {objs.map((o, idx) => {
          const active = selection.includes(o.id);
          const s = objectSize(o);
          const realIndex = project.objects.length - 1 - idx;
          return (
            <div
              key={o.id}
              onClick={(e) => {
                if (e.shiftKey || e.metaKey || e.ctrlKey)
                  select(active ? selection.filter((x) => x !== o.id) : [...selection, o.id]);
                else select([o.id]);
              }}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 transition",
                active
                  ? "border-primary bg-brand-soft shadow-glow"
                  : "border-border bg-surface hover:border-lilac/50",
                !o.visible && "opacity-60",
              )}
            >
              <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-primary/40 bg-background/50 text-pink">
                {o.type === "text" ? (
                  <Type className="size-4" />
                ) : assetUrl(o.assetId) ? (
                  <img src={assetUrl(o.assetId)!} alt="" className="h-full w-full object-contain" />
                ) : (
                  <ImageIcon className="size-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                {editing === o.id ? (
                  <input
                    autoFocus
                    defaultValue={o.name}
                    className="w-full rounded bg-background px-1 text-sm text-foreground outline-none ring-1 ring-primary"
                    onClick={(e) => e.stopPropagation()}
                    onBlur={(e) => {
                      set(o.id, "Renomear camada", (x) => void (x.name = e.target.value || x.name));
                      setEditing(null);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                  />
                ) : (
                  <div
                    className="truncate text-sm font-semibold text-foreground"
                    onDoubleClick={() => setEditing(o.id)}
                    title="Dois cliques para renomear"
                  >
                    {o.name}
                    {o.groupId && (
                      <span className="ml-1.5 rounded bg-lilac/20 px-1 text-[10px] text-lilac">
                        grupo
                      </span>
                    )}
                  </div>
                )}
                <div className="truncate font-mono text-[11px] text-lilac">
                  {o.type === "text"
                    ? `Texto: "${o.text.slice(0, 18)}"`
                    : `${fmtCm(s.w)} × ${fmtCm(s.h)}`}
                </div>
              </div>
              <div className="flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
                <IconBtn
                  label="Para frente"
                  disabled={realIndex === project.objects.length - 1}
                  onClick={() => move(o.id, 1)}
                >
                  <ChevronUp />
                </IconBtn>
                <IconBtn
                  label="Para trás"
                  disabled={realIndex === 0}
                  onClick={() => move(o.id, -1)}
                >
                  <ChevronDown />
                </IconBtn>
                <IconBtn
                  label={o.visible ? "Ocultar" : "Mostrar"}
                  onClick={() =>
                    set(
                      o.id,
                      o.visible ? "Ocultar" : "Mostrar",
                      (x) => void (x.visible = !x.visible),
                    )
                  }
                >
                  {o.visible ? <Eye /> : <EyeOff />}
                </IconBtn>
                <IconBtn
                  label={o.locked ? "Desbloquear" : "Bloquear"}
                  onClick={() =>
                    set(
                      o.id,
                      o.locked ? "Desbloquear" : "Bloquear",
                      (x) => void (x.locked = !x.locked),
                    )
                  }
                >
                  {o.locked ? <Lock className="text-pink" /> : <Unlock />}
                </IconBtn>
                <IconBtn label="Duplicar" onClick={() => duplicateObjects([o.id])}>
                  <Copy />
                </IconBtn>
                <IconBtn
                  label="Excluir"
                  className="text-destructive"
                  onClick={() => deleteObjects([o.id])}
                >
                  <Trash2 />
                </IconBtn>
              </div>
            </div>
          );
        })}

        <div className="pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Papéis digitais (sempre no fundo, dentro do molde)
        </div>
        {Array.from({ length: n }, (_, i) => i as SlotId).map((slot) => {
          const sp = project.papers[slot];
          const id = variant.papers[slot];
          const color = variant.paperColors?.[slot] ?? null;
          const active = selectedSlot === slot;
          return (
            <div
              key={slot}
              onClick={() => selectSlot(slot)}
              className={cn(
                "flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 transition",
                active
                  ? "border-lilac bg-lilac/10"
                  : "border-border bg-surface hover:border-lilac/50",
                !sp.visible && "opacity-60",
              )}
            >
              <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-lilac/40 bg-background/50 text-lilac">
                {id && assetUrl(id) ? (
                  <img src={assetUrl(id)!} alt="" className="h-full w-full object-cover" />
                ) : color ? (
                  <span
                    className="h-full w-full"
                    style={{ backgroundColor: color }}
                    aria-label={`Cor lisa ${color}`}
                  />
                ) : (
                  <Layers className="size-4" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-foreground">{sp.name}</div>
                <div className="font-mono text-[11px] text-lilac">
                  {id
                    ? `${sp.fit === "repeat" ? "Repetindo estampa" : `Cobrindo · ${Math.round(sp.scale * 100)}%`}${color ? ` · cor ${color}` : ""}`
                    : color
                      ? `Cor lisa ${color}`
                      : "vazio"}
                </div>
              </div>
              <div className="flex shrink-0 items-center" onClick={(e) => e.stopPropagation()}>
                <IconBtn
                  label={sp.visible ? "Ocultar" : "Mostrar"}
                  onClick={() =>
                    update(
                      "Visibilidade do papel",
                      (d) => void (d.papers[slot].visible = !d.papers[slot].visible),
                    )
                  }
                >
                  {sp.visible ? <Eye /> : <EyeOff />}
                </IconBtn>
                <IconBtn
                  label={sp.locked ? "Desbloquear" : "Bloquear"}
                  onClick={() =>
                    update(
                      "Trava do papel",
                      (d) => void (d.papers[slot].locked = !d.papers[slot].locked),
                    )
                  }
                >
                  {sp.locked ? <Lock className="text-pink" /> : <Unlock />}
                </IconBtn>
                <IconBtn
                  label="Renomear"
                  onClick={() => {
                    const name = prompt("Nome da camada", sp.name);
                    if (name?.trim())
                      update("Renomear papel", (d) => void (d.papers[slot].name = name.trim()));
                  }}
                >
                  <Type />
                </IconBtn>
                <IconBtn
                  label={id && color ? "Remover estampa e cor" : color ? "Remover cor" : "Remover estampa"}
                  className="text-destructive"
                  disabled={!id && !color}
                  onClick={() =>
                    update("Remover papel", (d) => {
                      const v = d.variants.find((x) => x.id === d.activeVariantId)!;
                      v.papers[slot] = null;
                      v.paperColors ??= [null, null, null];
                      v.paperColors[slot] = null;
                    })
                  }
                >
                  <Trash2 />
                </IconBtn>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function IconBtn({
  children,
  label,
  onClick,
  disabled,
  className,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-30 [&_svg]:size-4",
        className,
      )}
    >
      {children}
    </button>
  );
}
