import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Copy,
  Download,
  MoreVertical,
  Pencil,
  Plus,
  Printer,
  Scissors,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { projectsDb } from "@/lib/studio/db";
import {
  downloadBlob,
  exportProjectPackage,
  safeName,
} from "@/lib/studio/exporter";
import { duplicateProject, newProject } from "@/lib/studio/project";
import type { StoredProject, Template } from "@/lib/studio/types";
import { MixedPlotterDialog } from "./MixedPlotterDialog";
import { TemplateGrid } from "./panels/TemplatePanel";

export interface ProjectsLibraryProps {
  onOpenProject?: (projectId: string) => void;
  onBackToWiseMagic?: () => void;
}

export function ProjectsLibrary({ onOpenProject, onBackToWiseMagic }: ProjectsLibraryProps = {}) {
  const [projects, setProjects] = useState<StoredProject[] | null>(null);
  const [picking, setPicking] = useState(false);
  const [plotterOpen, setPlotterOpen] = useState(false);
  const [toDelete, setToDelete] = useState<StoredProject | null>(null);

  const refresh = async () => {
    try {
      let list = await projectsDb.list();
      // Limpeza automática de projetos fictícios antigos gerados pelo código anterior
      const legacyMockProjects = list.filter(
        (p) =>
          typeof p.thumbnail === "string" &&
          p.thumbnail.startsWith("data:image/svg+xml") &&
          (p.thumbnail.includes("%23180b2c") || p.thumbnail.includes("%23fff8f2")),
      );
      if (legacyMockProjects.length > 0) {
        for (const mockP of legacyMockProjects) {
          await projectsDb.delete(mockP.id);
        }
        list = await projectsDb.list();
      }
      setProjects(list);
    } catch (err) {
      console.error("Erro ao carregar projetos:", err);
      setProjects([]);
    }
  };
  useEffect(() => void refresh(), []);

  const handleDelete = async (p: StoredProject) => {
    try {
      await projectsDb.delete(p.id);
      setProjects((prev) => (prev ? prev.filter((item) => item.id !== p.id) : []));
      toast.success(`Projeto "${p.name}" excluído.`);
    } catch (err) {
      console.error("Erro ao excluir projeto:", err);
      toast.error("Não foi possível excluir o projeto.");
    }
  };

  const create = async (t: Template) => {
    const p = newProject(t);
    await projectsDb.put(p);
    if (onOpenProject) {
      onOpenProject(p.id);
    }
  };

  return (
    <div className="min-h-dvh bg-[#090314] text-white">
      <header className="sticky top-0 z-40 border-b border-purple-900/40 bg-[#090314]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[96%] xl:max-w-[1720px] items-center gap-3 px-4 sm:px-6">
          <span className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-600 via-pink-600 to-pink-500 font-display text-sm font-black text-white shadow-[0_0_15px_rgba(236,72,153,0.5)] lg:text-base">
            SM
          </span>
          <div>
            <div className="font-display text-base lg:text-lg font-extrabold tracking-wide text-white">STUDIO DE MOLDES</div>
            <div className="text-[11px] lg:text-sm text-zinc-400">Sublimação e costura criativa</div>
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            {onBackToWiseMagic && (
              <button
                type="button"
                onClick={onBackToWiseMagic}
                className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-[#180a2e] px-4 py-2 text-xs lg:text-sm font-bold uppercase text-white transition-all hover:border-pink-500/60 hover:bg-[#250e47] cursor-pointer"
                title="Voltar ao WiseMagic"
              >
                <ArrowLeft className="size-3.5 text-pink-400" />
                <span className="hidden sm:inline">VOLTAR AO WISEMAGIC</span>
                <span className="sm:hidden">VOLTAR</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 px-4 py-2 text-xs lg:text-sm font-bold uppercase text-white shadow-[0_0_15px_rgba(236,72,153,0.45)] transition-all hover:shadow-[0_0_22px_rgba(236,72,153,0.65)] hover:brightness-110 cursor-pointer"
            >
              <Plus className="size-4" /> NOVO PROJETO
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[96%] xl:max-w-[1720px] px-4 sm:px-6 py-8">
        <section className="relative mb-10 overflow-hidden rounded-[28px] border border-purple-700/50 bg-gradient-to-br from-[#1c0c32] via-[#120722] to-[#0a0314] p-8 md:p-12 shadow-2xl">
          <div className="pointer-events-none absolute -right-20 -top-24 size-96 rounded-full bg-pink-500/15 blur-3xl" />
          <div className="pointer-events-none absolute right-1/3 -bottom-24 size-80 rounded-full bg-purple-600/15 blur-3xl" />
          <div className="relative max-w-2xl lg:max-w-4xl">
            <div className="text-xs lg:text-sm font-extrabold tracking-wider text-pink-500 uppercase mb-3">
              Sem CorelDRAW, sem complicação
            </div>
            <h1 className="text-3xl md:text-5xl lg:text-6xl font-black leading-tight tracking-tight text-white">
              Escolha o molde, aplique a estampa e{" "}
              <span className="bg-gradient-to-r from-purple-400 via-pink-400 to-pink-500 bg-clip-text text-transparent">
                imprima na medida certa.
              </span>
            </h1>
            <p className="mt-4 text-sm md:text-base lg:text-lg leading-relaxed text-zinc-300">
              Até três papéis digitais dentro do contorno, nomes, frases e bonequinhas. Depois crie
              10 ou 20 variações da mesma peça trocando só a estampa.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 px-5 py-3 text-xs lg:text-sm font-bold uppercase tracking-wider text-white shadow-[0_0_20px_rgba(236,72,153,0.5)] transition hover:brightness-110 hover:shadow-[0_0_28px_rgba(236,72,153,0.7)] cursor-pointer"
              >
                <Scissors className="size-4" /> ESCOLHER UM GABARITO
              </button>
              <button
                type="button"
                onClick={() => setPlotterOpen(true)}
                className="flex items-center gap-2 rounded-xl border border-purple-500/40 bg-[#160c24]/90 px-5 py-3 text-xs lg:text-sm font-bold uppercase tracking-wider text-white transition hover:border-purple-500/70 hover:bg-[#25123d] cursor-pointer"
              >
                <Printer className="size-4" /> MONTAGEM PARA PLOTTER
              </button>
            </div>
          </div>
        </section>

        <div className="mb-4 flex items-end justify-between">
          <div>
            <div className="text-[11px] lg:text-sm font-extrabold tracking-wider text-pink-500 uppercase">Meus projetos</div>
            <h2 className="mt-0.5 text-xl md:text-2xl lg:text-3xl font-extrabold text-white">Continue de onde parou</h2>
          </div>
          {projects && (
            <span className="text-xs lg:text-sm text-zinc-400">
              {projects.length} projeto(s) salvos neste aparelho
            </span>
          )}
        </div>

        {projects === null ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-white/5" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="rounded-[24px] border border-dashed border-purple-800/50 bg-[#0d0519]/60 p-12 text-center">
            <Scissors className="mx-auto size-12 text-pink-500/60 mb-3" />
            <p className="text-base lg:text-lg font-bold text-white">Nenhum projeto salvo ainda</p>
            <p className="mt-1 text-xs lg:text-sm text-zinc-400 max-w-sm lg:max-w-md mx-auto">
              Você ainda não tem projetos criados neste navegador ou dispositivo. Clique no botão abaixo para escolher um gabarito e começar!
            </p>
            <button
              type="button"
              onClick={() => setPicking(true)}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 px-5 py-2.5 text-xs lg:text-sm font-bold uppercase tracking-wider text-white shadow-[0_0_15px_rgba(236,72,153,0.4)] transition hover:brightness-110 hover:shadow-[0_0_22px_rgba(236,72,153,0.6)] cursor-pointer"
            >
              <Plus className="size-4" /> ESCOLHER UM GABARITO
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {projects.map((p) => (
              <article
                key={p.id}
                className="group overflow-hidden rounded-2xl border border-border bg-surface-gradient shadow-card transition hover:border-primary/60"
              >
                <button
                  className="block w-full cursor-pointer"
                  onClick={() => onOpenProject?.(p.id)}
                >
                  <div className="flex aspect-square items-center justify-center bg-stage p-4">
                    {p.thumbnail ? (
                      <img
                        src={p.thumbnail}
                        alt={p.name}
                        className="max-h-full max-w-full drop-shadow-lg"
                      />
                    ) : (
                      <Scissors className="size-8 text-muted-foreground" />
                    )}
                  </div>
                </button>
                <div className="flex items-start gap-1 p-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm lg:text-base font-semibold">{p.name}</h3>
                    <p className="text-[11px] lg:text-sm text-muted-foreground">
                      Editado em {new Date(p.updatedAt).toLocaleDateString("pt-BR")} às{" "}
                      {new Date(p.updatedAt).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                      {p.variants?.length > 1 ? ` · ${p.variants.length} artes` : ""}
                    </p>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label="Opções do projeto">
                        <MoreVertical />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="studio-moldes-portal max-h-[80dvh] overflow-y-auto border-border bg-[#120e1e] text-white shadow-2xl">
                      <DropdownMenuItem
                        onClick={() => onOpenProject?.(p.id)}
                      >
                        <Pencil /> Abrir e editar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={async () => {
                          const name = prompt("Novo nome do projeto", p.name);
                          if (!name?.trim()) return;
                          await projectsDb.put({ ...p, name: name.trim(), updatedAt: Date.now() });
                          await refresh();
                        }}
                      >
                        <Pencil /> Renomear
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={async () => {
                          await projectsDb.put({ ...duplicateProject(p), thumbnail: p.thumbnail });
                          await refresh();
                          toast.success("Projeto duplicado");
                        }}
                      >
                        <Copy /> Duplicar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={async () =>
                          downloadBlob(
                            await exportProjectPackage(p),
                            `${safeName(p.name)}.studiomoldes.zip`,
                          )
                        }
                      >
                        <Download /> Exportar pacote
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className="bg-white/10" />
                      <DropdownMenuItem
                        className="cursor-pointer text-red-400 focus:bg-red-500/15 focus:text-red-400"
                        onSelect={(e) => {
                          e.preventDefault();
                          setToDelete(p);
                        }}
                      >
                        <Trash2 className="size-4 mr-2" /> Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      <Dialog open={picking} onOpenChange={setPicking}>
        <DialogContent className="studio-moldes-portal max-h-[92vh] overflow-y-auto border border-pink-500/30 bg-[#10081d] text-white sm:max-w-4xl shadow-2xl rounded-3xl p-6 sm:p-8">
          <DialogHeader className="mb-4 text-left">
            <DialogTitle className="text-2xl font-bold text-white tracking-tight">Escolha um gabarito</DialogTitle>
            <DialogDescription className="text-sm text-zinc-400 mt-1 lg:text-base">
              Cada molde já vem com a medida real. Você pode trocar depois sem perder a arte.
            </DialogDescription>
          </DialogHeader>
          <TemplateGrid onPick={(t) => void create(t)} />
        </DialogContent>
      </Dialog>

      <MixedPlotterDialog open={plotterOpen} onOpenChange={setPlotterOpen} projects={projects ?? []} />

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="studio-moldes-portal border border-purple-800/60 bg-[#120722] text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir “{toDelete?.name}”?</AlertDialogTitle>
            <AlertDialogDescription className="text-zinc-400">
              O projeto será apagado deste aparelho permanentemente. Se quiser guardar uma cópia, exporte o pacote antes.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-purple-800 bg-[#1c0c32] text-zinc-300 hover:bg-[#250e47] hover:text-white cursor-pointer">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700 cursor-pointer"
              onClick={async () => {
                if (toDelete) {
                  const target = toDelete;
                  setToDelete(null);
                  await handleDelete(target);
                }
              }}
            >
              Excluir projeto
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

