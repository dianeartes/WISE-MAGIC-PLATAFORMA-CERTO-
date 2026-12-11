import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { FolderUp, Pencil, Plus, Sparkles, Star, Trash2 } from "lucide-react";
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
import { assetName, assetUrl, loadImage, useAssetsVersion } from "@/lib/studio/assets";
import { kitsDb } from "@/lib/studio/db";
import { regionCount } from "@/lib/studio/geometry";
import { importKitFiles } from "@/lib/studio/importers";
import { useLibrary } from "@/lib/studio/library-store";
import { activeVariant, newImageObject, placeNewPaper, preservePaperWidth } from "@/lib/studio/project";
import { useEditor } from "@/lib/studio/store";
import type { Kit, SlotId } from "@/lib/studio/types";
import { cn } from "@/lib/utils";
import { EmptyNote, Hint, PanelHeader, Section, Seg } from "../ui";

export function KitsPanel() {
  useAssetsVersion();
  const project = useEditor((s) => s.project)!;
  const update = useEditor((s) => s.update);
  const activeSlot = useEditor((s) => s.activeSlot);
  const selectSlot = useEditor((s) => s.selectSlot);
  const select = useEditor((s) => s.select);
  const kits = useLibrary((s) => s.kits);
  const refreshKits = useLibrary((s) => s.refreshKits);
  const load = useLibrary((s) => s.load);
  const [onlyFav, setOnlyFav] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<Kit | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => void load(), [load]);

  const n = regionCount(project.split, project.template);
  const slot = (activeSlot < n ? activeSlot : 0) as SlotId;
  const list = onlyFav ? kits.filter((k) => k.favorite) : kits;

  const apply = async (assetId: string) => {
    const oldId = activeVariant(project).papers[slot];
    const [nextImg, previousImg] = await Promise.all([
      loadImage(assetId),
      oldId ? loadImage(oldId) : Promise.resolve(null),
    ]);
    if (!nextImg) return void toast.error("Não foi possível abrir a estampa escolhida.");
    if (useEditor.getState().project?.id !== project.id) return;
    update(`Aplicar ${assetName(assetId)} no papel ${slot + 1}`, (d) => {
      const v = d.variants.find((x) => x.id === d.activeVariantId)!;
      if (!v.papers[slot]) placeNewPaper(d, slot);
      else if (v.papers[slot] === oldId) preservePaperWidth(d, slot, previousImg, nextImg);
      v.papers[slot] = assetId;
    });
    selectSlot(slot);
  };

  const asElement = async (assetId: string) => {
    const img = await loadImage(assetId);
    if (!img) return;
    const obj = newImageObject(
      project,
      assetId,
      { width: img.naturalWidth, height: img.naturalHeight },
      assetName(assetId),
    );
    update("Adicionar elemento do kit", (d) => void d.objects.push(obj));
    select([obj.id]);
  };

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      const created = await importKitFiles(
        files,
        `Kit importado ${new Date().toLocaleDateString("pt-BR")}`,
      );
      await refreshKits();
      const total = created.reduce((s, k) => s + k.assetIds.length, 0);
      if (total) toast.success(`${total} estampa(s) importada(s) em ${created.length} kit(s)`);
      else toast.error("Nenhuma imagem PNG, JPG ou WEBP encontrada.");
    } catch {
      toast.error("Não foi possível abrir o arquivo.");
    } finally {
      setBusy(false);
    }
  };

  const saveKit = async (k: Kit) => {
    await kitsDb.put(k);
    await refreshKits();
  };

  return (
    <div>
      <PanelHeader eyebrow="Kits digitais" title="Suas estampas organizadas" />
      <Hint>
        Toque em uma estampa para colocá-la no papel escolhido abaixo. Trocar a estampa não mexe nos
        textos e elementos.
      </Hint>

      <Section title="Importar do computador ou celular">
        <input
          ref={input}
          type="file"
          multiple
          accept="image/png,image/jpeg,image/webp,.zip,application/zip"
          className="hidden"
          onChange={(e) => (void onFiles(e.target.files), (e.target.value = ""))}
        />
        <Button
          variant="brand"
          className="w-full"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <FolderUp /> {busy ? "Importando…" : "Importar PNG, JPG, WEBP ou kit ZIP"}
        </Button>
      </Section>

      <div className="mb-4 rounded-2xl border border-purple-900/40 bg-[#100722] p-4 shadow-lg">
        <div className="mb-2.5 text-sm font-extrabold text-white">Aplicar no</div>
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 3 }, (_, i) => {
            const isActive = slot === i;
            return (
              <button
                key={i}
                type="button"
                onClick={() => selectSlot(i as SlotId)}
                className={cn(
                  "rounded-xl py-2 px-3 text-xs font-bold transition-all cursor-pointer text-center",
                  isActive
                    ? "border-2 border-pink-500 bg-[#250935] text-white shadow-[0_0_12px_rgba(236,72,153,0.35)]"
                    : "border border-purple-800/60 bg-[#160a2c] text-white hover:border-pink-500/50 hover:bg-[#200e3f]",
                )}
              >
                Papel {i + 1}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-white">
          {list.length} KIT(S)
        </span>
        <button
          type="button"
          onClick={() => setOnlyFav(!onlyFav)}
          className={cn(
            "flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
            onlyFav
              ? "border-pink-500 bg-[#250935] text-white shadow-[0_0_10px_rgba(236,72,153,0.35)]"
              : "border-purple-700/60 bg-[#180a2d] hover:bg-[#250e45] text-white",
          )}
        >
          <Star className={cn("size-3.5", onlyFav ? "fill-pink-400 text-pink-400" : "text-zinc-300")} /> Favoritos
        </button>
      </div>

      {list.length === 0 && (
        <div className="mb-3 rounded-2xl border-2 border-dashed border-purple-700/50 bg-[#0d051a]/80 p-8 text-center">
          <Star className="size-6 text-pink-400 mx-auto mb-2" />
          <div className="text-sm font-bold text-white">
            {onlyFav ? "Nenhum kit favorito ainda" : "Nenhum kit ainda"}
          </div>
          <div className="text-xs text-zinc-400 mt-1.5 leading-relaxed">
            {onlyFav
              ? "Toque na estrela de um kit para guardá-lo aqui."
              : "Importe suas estampas (PNG, JPG, WEBP ou ZIP) para montar seu primeiro kit."}
          </div>
        </div>
      )}

      <div className="mb-4 flex items-start gap-1.5 text-xs text-zinc-300 font-medium px-1">
        <Sparkles className="size-4 text-pink-400 shrink-0 mt-0.5" />
        <span>O "+" no canto da miniatura usa a imagem como elemento solto.</span>
      </div>

      {list.map((k) => (
        <Section
          key={k.id}
          title={<span className="truncate">{k.name}</span>}
          right={
            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Favoritar"
                onClick={() => void saveKit({ ...k, favorite: !k.favorite })}
              >
                <Star className={cn(k.favorite && "fill-gold text-gold")} />
              </Button>
              {!k.builtin && (
                <>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Renomear kit"
                    onClick={() => {
                      const name = prompt("Novo nome do kit", k.name);
                      if (name?.trim()) void saveKit({ ...k, name: name.trim() });
                    }}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Excluir kit"
                    className="text-destructive"
                    onClick={() => setToDelete(k)}
                  >
                    <Trash2 />
                  </Button>
                </>
              )}
            </div>
          }
        >
          <div className="grid grid-cols-3 gap-2">
            {k.assetIds.map((id) => (
              <div key={id} className="group relative">
                <button
                  onClick={() => apply(id)}
                  className="block aspect-square w-full overflow-hidden rounded-lg border border-border transition hover:border-primary hover:shadow-glow"
                  title={`Aplicar no papel ${slot + 1}`}
                >
                  {assetUrl(id) ? (
                    <img
                      src={assetUrl(id)!}
                      alt={assetName(id)}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <KitThumbLoader id={id} />
                  )}
                </button>
                <button
                  onClick={() => void asElement(id)}
                  className="absolute right-1 top-1 hidden rounded-md bg-background/80 p-1 text-foreground group-hover:block"
                  title="Usar como elemento"
                >
                  <Plus className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </Section>
      ))}

      <p className="flex items-center gap-1.5 pb-4 text-xs text-muted-foreground">
        <Sparkles className="size-3.5 text-lilac" /> O “+” no canto da miniatura usa a imagem como
        elemento solto.
      </p>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="studio-moldes-portal border border-purple-800/60 bg-[#120722] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o kit “{toDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              As estampas continuam nos projetos que já as usam. Só a pasta do kit some da
              biblioteca.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (toDelete) await kitsDb.delete(toDelete.id);
                await refreshKits();
                setToDelete(null);
              }}
            >
              Excluir kit
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function KitThumbLoader({ id }: { id: string }) {
  useEffect(() => void loadImage(id), [id]);
  return <div className="h-full w-full animate-pulse bg-muted" />;
}
