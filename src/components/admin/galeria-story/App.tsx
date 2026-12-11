import "./theme.css";
import { useMemo, useRef, useState } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "../../../lib/space-client";
import {
ArrowLeft,
Check,
Download,
Flame,
FolderOpen,
Image as ImageIcon,
LayoutGrid,
Lightbulb,
ListTree,
Loader2,
Pencil,
Search,
Settings,
Sparkles,
Star,
Trash2,
Upload,
Users,
Video,
X,
} from "lucide-react";
import { fileToBase64, setFailureNoticeText } from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../../../server/apps/galeria-story/actions";

setFailureNoticeText((error) => {
  if (error instanceof Error && error.message) return error.message;
  return "Algo deu errado. Tente de novo.";
});

const FIELDS = actionFields<typeof Actions>();

type Sticker = ApiResponse<typeof api, "listStickers">["stickers"][number];
type Category = ApiResponse<typeof api, "listCategories">["categories"][number];

type Section =
  | "dashboard"
  | "figurinhas"
  | "categorias"
  | "downloads"
  | "ideias"
  | "videos"
  | "usuarios"
  | "config";

const NAV: { id: Section; label: string; icon: typeof LayoutGrid }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutGrid },
  { id: "figurinhas", label: "Figurinhas", icon: ImageIcon },
  { id: "categorias", label: "Categorias", icon: ListTree },
  { id: "ideias", label: "Ideias", icon: Lightbulb },
  { id: "videos", label: "Vídeos", icon: Video },
  { id: "usuarios", label: "Usuários", icon: Users },
  { id: "downloads", label: "Downloads", icon: Download },
  { id: "config", label: "Configurações", icon: Settings },
];

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

async function saveDownload(url: string, name: string) {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
  } catch {
    window.open(url, "_blank");
  }
}

function useDownloadSticker() {
  return useMutation({
    mutationFn: (id: number) => api.registerDownload({ id }),
    onSuccess: (data) => {
      void saveDownload(data.url, data.name);
    },
  });
}

function FlagButton({
  active,
  activeClass,
  label,
  onClick,
  children,
}: {
  active: boolean;
  activeClass: string;
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      onClick={onClick}
      className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
        active
          ? activeClass
          : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
      }`}
    >
      {children}
    </button>
  );
}

function StickerCard({
  sticker,
  categories,
}: {
  sticker: Sticker;
  categories: Category[];
}) {
  const queryClient = useQueryClient();
  const download = useDownloadSticker();
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(sticker.name);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["stickers"] });

  const toggle = useMutation({
    mutationFn: (args: { flag: "favorite" | "featured" | "trending"; value: boolean }) =>
      api.toggleStickerFlag({ id: sticker.id, flag: args.flag, value: args.value }),
    onSuccess: invalidate,
  });
  const rename = useMutation({
    mutationFn: (name: string) => api.renameSticker({ id: sticker.id, name }),
    onSuccess: () => {
      setEditing(false);
      invalidate();
    },
  });
  const move = useMutation({
    mutationFn: (categoryId: number) =>
      api.moveSticker({ id: sticker.id, categoryId }),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: () => api.deleteSticker({ id: sticker.id }),
    onSuccess: invalidate,
  });

  return (
    <article className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]">
      <div className="flex aspect-square items-center justify-center bg-[var(--surface-2)] p-5">
        <img
          src={sticker.imageUrl}
          alt={sticker.name}
          className="max-h-full max-w-full object-contain"
          loading="lazy"
        />
      </div>
      <div className="p-3.5">
        {editing ? (
          <div>
            <div className="flex items-center gap-2">
              <input
                {...FIELDS.renameSticker.name}
                aria-label="Nome da figurinha"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1.5 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
              />
              <button
                type="button"
                aria-label="Salvar nome"
                onClick={() => {
                  if (!draftName.trim()) {
                    setNameError("Dê um nome para a figurinha.");
                    return;
                  }
                  setNameError(null);
                  rename.mutate(draftName.trim());
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full accent-gradient text-white"
              >
                <Check size={16} />
              </button>
              <button
                type="button"
                aria-label="Cancelar edição"
                onClick={() => {
                  setEditing(false);
                  setDraftName(sticker.name);
                  setNameError(null);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)]"
              >
                <X size={16} />
              </button>
            </div>
            {nameError ? (
              <p className="mt-1.5 text-xs text-[var(--danger)]">{nameError}</p>
            ) : null}
            <label className="mt-2.5 block text-xs text-[var(--dim)]">
              Mover para a categoria
              <select
                aria-label="Mover para a categoria"
                value={sticker.categoryId}
                onChange={(e) => move.mutate(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-sm text-[var(--text)] outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-[15px] font-semibold text-[var(--text)]">
                  {sticker.name}
                </h3>
                <p className="text-xs text-[var(--dim)]">
                  {sticker.categoryName} · {formatBytes(sticker.sizeBytes)}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Renomear ${sticker.name}`}
                onClick={() => {
                  setDraftName(sticker.name);
                  setEditing(true);
                }}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--dim)] hover:text-[var(--text)]"
              >
                <Pencil size={15} />
              </button>
            </div>
            <div className="mt-3 flex items-center gap-1.5">
              <FlagButton
                label="Favorita"
                active={sticker.isFavorite}
                activeClass="accent-gradient border-transparent text-white"
                onClick={() =>
                  toggle.mutate({ flag: "favorite", value: !sticker.isFavorite })
                }
              >
                <Star size={15} fill={sticker.isFavorite ? "currentColor" : "none"} />
              </FlagButton>
              <FlagButton
                label="Destaque"
                active={sticker.isFeatured}
                activeClass="border-[var(--accent)] text-[var(--accent)]"
                onClick={() =>
                  toggle.mutate({ flag: "featured", value: !sticker.isFeatured })
                }
              >
                <Sparkles size={15} />
              </FlagButton>
              <FlagButton
                label="Em alta"
                active={sticker.isTrending}
                activeClass="border-[var(--amber)] text-[var(--amber)]"
                onClick={() =>
                  toggle.mutate({ flag: "trending", value: !sticker.isTrending })
                }
              >
                <Flame size={15} />
              </FlagButton>
              <span className="flex-1" />
              <span className="flex items-center gap-1 text-xs text-[var(--dim)]">
                <Download size={13} /> {sticker.downloads}
              </span>
              <button
                type="button"
                aria-label={`Baixar ${sticker.name}`}
                onClick={() => download.mutate(sticker.id)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
              >
                <Download size={15} />
              </button>
              <button
                type="button"
                aria-label={`Apagar ${sticker.name}`}
                onClick={() => setConfirmingDelete(true)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--danger)]"
              >
                <Trash2 size={15} />
              </button>
            </div>
            {confirmingDelete ? (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
                <p className="flex-1 text-xs text-[var(--text)]">
                  Apagar esta figurinha?
                </p>
                <button
                  type="button"
                  onClick={() => remove.mutate()}
                  className="rounded-full bg-[var(--danger)] px-3 py-1 text-xs font-semibold text-white"
                >
                  Apagar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--dim)]"
                >
                  Não
                </button>
              </div>
            ) : null}
          </>
        )}
      </div>
    </article>
  );
}

function UploadPanel({ categories }: { categories: Category[] }) {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [staged, setStaged] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const acceptFiles = (files: FileList | File[]) => {
    const imgs = Array.from(files).filter((f) =>
      ["image/png", "image/jpeg", "image/webp"].includes(f.type),
    );
    setError(null);
    setSuccess(null);
    if (imgs.length === 0) {
      setError("Selecione arquivos de imagem PNG ou JPG.");
      return;
    }
    setStaged((prev) => [...prev, ...imgs].slice(0, 500));
  };

  const startUpload = async () => {
    if (categoryId === "") {
      setError("Selecione a categoria das figurinhas antes de enviar.");
      return;
    }
    if (staged.length === 0) {
      setError("Selecione os arquivos das figurinhas.");
      return;
    }
    setError(null);
    setSuccess(null);
    const total = staged.length;
    let done = 0;
    setProgress({ done: 0, total });
    try {
      const CHUNK = 10;
      for (let i = 0; i < staged.length; i += CHUNK) {
        const slice = staged.slice(i, i + CHUNK);
        const payload = await Promise.all(
          slice.map(async (f) => {
            const { dataBase64, mimeType } = await fileToBase64(f);
            return { name: f.name, dataBase64, mimeType };
          }),
        );
        await api.uploadStickers({ categoryId, files: payload });
        done += slice.length;
        setProgress({ done, total });
      }
      setStaged([]);
      setSuccess(
        total === 1
          ? "1 figurinha enviada com sucesso."
          : `${total} figurinhas enviadas com sucesso.`,
      );
      await queryClient.invalidateQueries();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Algo deu errado no envio. Tente de novo.",
      );
    } finally {
      setProgress(null);
    }
  };

  const uploading = progress !== null;

  return (
    <section className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
      <h2 className="text-base font-semibold text-[var(--text)]">Upload em lote</h2>
      <p className="mt-0.5 text-sm text-[var(--dim)]">
        Selecione a categoria e envie quantas figurinhas quiser (10, 50, 100, 500, 1000+).
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <select
          aria-label="Categoria das figurinhas"
          value={categoryId}
          onChange={(e) =>
            setCategoryId(e.target.value === "" ? "" : Number(e.target.value))
          }
          className="w-full shrink-0 rounded-full border border-[var(--accent-pink)] bg-[var(--bg)] px-4 py-2.5 text-sm text-[var(--text)] outline-none sm:w-64"
        >
          <option value="">Selecione a categoria...</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div
          role="button"
          tabIndex={0}
          aria-label="Selecionar arquivos de figurinhas (PNG ou JPG)"
          onClick={() => fileInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") fileInputRef.current?.click();
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            acceptFiles(e.dataTransfer.files);
          }}
          className={`flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-[var(--radius)] border border-dashed px-4 py-3 text-sm transition ${
            dragOver
              ? "border-[var(--accent)] bg-[var(--surface-2)] text-[var(--text)]"
              : "border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
          }`}
        >
          <Upload size={16} />
          {staged.length > 0
            ? `${staged.length} arquivo(s) selecionado(s) — toque para adicionar mais`
            : "Selecionar arquivos (PNG / JPG)"}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
          onChange={(e) => {
            if (e.target.files) acceptFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {staged.length > 0 && !uploading ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void startUpload()}
            className="accent-gradient rounded-full px-5 py-2 text-sm font-semibold text-white"
          >
            Enviar {staged.length} figurinha(s)
          </button>
          <button
            type="button"
            onClick={() => setStaged([])}
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm text-[var(--dim)]"
          >
            Limpar seleção
          </button>
          <span className="text-xs text-[var(--dim)]">
            {staged.slice(0, 3).map((f) => f.name).join(", ")}
            {staged.length > 3 ? ` e mais ${staged.length - 3}…` : ""}
          </span>
        </div>
      ) : null}

      {uploading && progress ? (
        <div className="mt-3">
          <p className="flex items-center gap-2 text-sm text-[var(--dim)]">
            <Loader2 size={15} className="animate-spin" />
            Enviando {progress.done} de {progress.total} figurinhas…
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="accent-gradient h-full rounded-full transition-all"
              style={{
                width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%`,
              }}
            />
          </div>
        </div>
      ) : null}

      {error ? (
        <p className="mt-3 text-sm text-[var(--danger)]" role="alert">
          {error}
        </p>
      ) : null}
      {success ? (
        <p className="mt-3 flex items-center gap-1.5 text-sm text-emerald-400">
          <Check size={15} /> {success}
        </p>
      ) : null}
    </section>
  );
}

function DashboardSection({ onGoStickers }: { onGoStickers: () => void }) {
  const overview = useQuery({
    queryKey: ["overview"],
    queryFn: () => api.getOverview({}),
  });

  if (overview.isPending) {
    return (
      <p className="flex items-center gap-2 py-16 text-[var(--dim)]">
        <Loader2 className="animate-spin" size={18} /> Carregando o painel…
      </p>
    );
  }
  if (overview.error || !overview.data) {
    return (
      <p className="py-16 text-[var(--danger)]">
        Não foi possível carregar o painel. Tente recarregar a página.
      </p>
    );
  }
  const d = overview.data;
  const maxCount = Math.max(1, ...d.categories.map((c) => c.stickerCount));
  const stats = [
    { label: "Figurinhas cadastradas", value: d.totalStickers, icon: ImageIcon },
    { label: "Categorias", value: d.totalCategories, icon: ListTree },
    { label: "Downloads", value: d.totalDownloads, icon: Download },
    { label: "Favoritas", value: d.totalFavorites, icon: Star },
  ];

  return (
    <div>
      <header>
        <h1 className="font-display text-3xl font-semibold text-[var(--text)] sm:text-4xl">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-[var(--dim)]">
          Visão geral da sua Galeria Story.
        </p>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-4"
          >
            <s.icon size={18} className="text-[var(--accent)]" />
            <p className="font-display mt-2 text-3xl font-semibold text-[var(--text)]">
              {s.value}
            </p>
            <p className="text-xs text-[var(--dim)]">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <section className="rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="text-base font-semibold text-[var(--text)]">
            Figurinhas por categoria
          </h2>
          {d.totalStickers === 0 ? (
            <p className="mt-3 text-sm text-[var(--dim)]">
              Nenhuma figurinha ainda. Envie a primeira leva na aba Figurinhas.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {d.categories
                .filter((c) => c.stickerCount > 0)
                .sort((a, b) => b.stickerCount - a.stickerCount)
                .map((c) => (
                  <li key={c.id}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-[var(--text)]">{c.name}</span>
                      <span className="text-[var(--dim)]">{c.stickerCount}</span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--surface-2)]">
                      <div
                        className="accent-gradient h-full rounded-full"
                        style={{ width: `${(c.stickerCount / maxCount) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </section>

        <section>
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-[var(--text)]">
              Enviadas recentemente
            </h2>
            <button
              type="button"
              onClick={onGoStickers}
              className="text-sm text-[var(--accent)]"
            >
              Ver todas
            </button>
          </div>
          {d.recent.length === 0 ? (
            <div className="mt-3 rounded-[var(--radius)] border border-dashed border-[var(--border)] p-6 text-center">
              <FolderOpen className="mx-auto text-[var(--dim)]" size={26} />
              <p className="mt-2 text-sm text-[var(--dim)]">
                Sua galeria está vazia. Quando você enviar as figurinhas do seu
                arquivo, elas aparecem aqui.
              </p>
              <button
                type="button"
                onClick={onGoStickers}
                className="accent-gradient mt-4 rounded-full px-5 py-2 text-sm font-semibold text-white"
              >
                Enviar figurinhas
              </button>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {d.recent.map((s) => (
                <div
                  key={s.id}
                  className="overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]"
                >
                  <div className="flex aspect-square items-center justify-center bg-[var(--surface-2)] p-3">
                    <img
                      src={s.imageUrl}
                      alt={s.name}
                      className="max-h-full max-w-full object-contain"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-2.5">
                    <p className="truncate text-xs font-medium text-[var(--text)]">
                      {s.name}
                    </p>
                    <p className="text-[11px] text-[var(--dim)]">{s.categoryName}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

    </div>
  );
}

function FigurinhasSection() {
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.listCategories({}),
  });
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const stickers = useQuery({
    queryKey: ["stickers", { categoryId: categoryFilter, search }],
    queryFn: () =>
      api.listStickers({
        ...(categoryFilter != null ? { categoryId: categoryFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      }),
  });
  const cats = categories.data?.categories ?? [];
  const total = useMemo(
    () => cats.reduce((acc, c) => acc + c.stickerCount, 0),
    [cats],
  );

  return (
    <div>
      <header>
        <h1 className="font-display text-3xl font-semibold text-[var(--text)] sm:text-4xl">
          Figurinhas
        </h1>
        <p className="mt-1 text-sm text-[var(--dim)]">
          {total === 0
            ? "Nenhuma cadastrada ainda"
            : total === 1
              ? "1 cadastrada"
              : `${total} cadastradas`}
        </p>
      </header>

      <div className="mt-5">
        <UploadPanel categories={cats} />
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--dim)]"
          />
          <input
            aria-label="Buscar figurinha pelo nome"
            placeholder="Buscar figurinha…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-10 pr-4 text-sm text-[var(--text)] outline-none placeholder:text-[var(--dim)] focus:border-[var(--accent)]"
          />
        </div>
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <button
          type="button"
          onClick={() => setCategoryFilter(null)}
          className={`shrink-0 rounded-full px-4 py-2 text-sm ${
            categoryFilter === null
              ? "accent-gradient font-semibold text-white"
              : "border border-[var(--border)] text-[var(--dim)]"
          }`}
        >
          Todas
        </button>
        {cats.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategoryFilter(c.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm ${
              categoryFilter === c.id
                ? "accent-gradient font-semibold text-white"
                : "border border-[var(--border)] text-[var(--dim)]"
            }`}
          >
            {c.name} · {c.stickerCount}
          </button>
        ))}
      </div>

      {stickers.isPending ? (
        <p className="flex items-center gap-2 py-14 text-[var(--dim)]">
          <Loader2 className="animate-spin" size={18} /> Carregando figurinhas…
        </p>
      ) : stickers.error ? (
        <p className="py-14 text-[var(--danger)]">
          Não foi possível carregar as figurinhas.
        </p>
      ) : stickers.data && stickers.data.stickers.length === 0 ? (
        <div className="mt-4 rounded-[var(--radius)] border border-dashed border-[var(--border)] p-8 text-center">
          <ImageIcon className="mx-auto text-[var(--dim)]" size={28} />
          <p className="mt-2 text-sm text-[var(--dim)]">
            {search || categoryFilter != null
              ? "Nenhuma figurinha encontrada com esse filtro."
              : "Nenhuma figurinha por aqui ainda. Use o upload em lote acima para enviar as primeiras."}
          </p>
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {stickers.data?.stickers.map((s) => (
            <StickerCard key={s.id} sticker={s} categories={cats} />
          ))}
        </div>
      )}
    </div>
  );
}

function CategoriasSection() {
  const queryClient = useQueryClient();
  const categories = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.listCategories({}),
  });
  const [newName, setNewName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["categories"] });

  const add = useMutation({
    mutationFn: (name: string) => api.addCategory({ name }),
    onSuccess: () => {
      setNewName("");
      invalidate();
    },
  });
  const rename = useMutation({
    mutationFn: (args: { id: number; name: string }) => api.renameCategory(args),
    onSuccess: () => {
      setEditingId(null);
      invalidate();
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteCategory({ id }),
    onSuccess: () => {
      setConfirmingId(null);
      invalidate();
    },
  });

  return (
    <div>
      <header>
        <h1 className="font-display text-3xl font-semibold text-[var(--text)] sm:text-4xl">
          Categorias
        </h1>
        <p className="mt-1 text-sm text-[var(--dim)]">
          As categorias que organizam as figurinhas da Galeria Story.
        </p>
      </header>

      <form
        className="mt-5 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (!newName.trim()) {
            setNameError("Escreva o nome da nova categoria.");
            return;
          }
          setNameError(null);
          add.mutate(newName.trim());
        }}
      >
        <input
          {...FIELDS.addCategory.name}
          aria-label="Nome da nova categoria"
          placeholder="Nova categoria…"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          className="flex-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 text-sm text-[var(--text)] outline-none placeholder:text-[var(--dim)] focus:border-[var(--accent)]"
        />
        <button
          type="submit"
          disabled={add.isPending}
          className="accent-gradient rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
        >
          Adicionar categoria
        </button>
      </form>
      {nameError ? (
        <p className="mt-2 text-sm text-[var(--danger)]">{nameError}</p>
      ) : null}

      {categories.isPending ? (
        <p className="flex items-center gap-2 py-12 text-[var(--dim)]">
          <Loader2 className="animate-spin" size={18} /> Carregando categorias…
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-[var(--border)] rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]">
          {categories.data?.categories.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3">
              {editingId === c.id ? (
                <>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <input
                    {...FIELDS.renameCategory.name}
                    aria-label="Novo nome da categoria"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--text)] outline-none focus:border-[var(--accent)]"
                  />
                  <button
                    type="button"
                    aria-label="Salvar nome da categoria"
                    onClick={() => {
                      if (!draft.trim()) {
                        setEditError("O nome da categoria não pode ficar vazio.");
                        return;
                      }
                      setEditError(null);
                      rename.mutate({ id: c.id, name: draft.trim() });
                    }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full accent-gradient text-white"
                  >
                    <Check size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancelar edição da categoria"
                    onClick={() => {
                      setEditingId(null);
                      setEditError(null);
                    }}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)]"
                  >
                    <X size={16} />
                  </button>
                  {editError ? (
                    <span className="basis-full text-xs text-[var(--danger)]">
                      {editError}
                    </span>
                  ) : null}
                  </div>
                </>
              ) : confirmingId === c.id ? (
                <>
                  <p className="flex-1 text-sm text-[var(--text)]">
                    Excluir “{c.name}”?
                    {c.stickerCount > 0
                      ? ` Ela tem ${c.stickerCount} figurinha(s) — mova ou apague antes.`
                      : ""}
                  </p>
                  <button
                    type="button"
                    onClick={() => remove.mutate(c.id)}
                    className="rounded-full bg-[var(--danger)] px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    Excluir
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingId(null)}
                    className="rounded-full border border-[var(--border)] px-4 py-1.5 text-xs text-[var(--dim)]"
                  >
                    Voltar
                  </button>
                </>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[var(--text)]">
                      {c.name}
                    </p>
                    <p className="text-xs text-[var(--dim)]">
                      {c.stickerCount === 1
                        ? "1 figurinha"
                        : `${c.stickerCount} figurinhas`}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Renomear categoria ${c.name}`}
                    onClick={() => {
                      setEditingId(c.id);
                      setDraft(c.name);
                    }}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Excluir categoria ${c.name}`}
                    onClick={() => setConfirmingId(c.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--danger)]"
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DownloadsSection() {
  const overview = useQuery({
    queryKey: ["overview"],
    queryFn: () => api.getOverview({}),
  });
  const download = useDownloadSticker();

  return (
    <div>
      <header>
        <h1 className="font-display text-3xl font-semibold text-[var(--text)] sm:text-4xl">
          Downloads
        </h1>
        <p className="mt-1 text-sm text-[var(--dim)]">
          {overview.data
            ? `${overview.data.totalDownloads} download(s) no total · as figurinhas mais baixadas`
            : "As figurinhas mais baixadas"}
        </p>
      </header>

      {overview.isPending ? (
        <p className="flex items-center gap-2 py-14 text-[var(--dim)]">
          <Loader2 className="animate-spin" size={18} /> Carregando downloads…
        </p>
      ) : overview.data && overview.data.topDownloaded.length === 0 ? (
        <div className="mt-5 rounded-[var(--radius)] border border-dashed border-[var(--border)] p-8 text-center">
          <Download className="mx-auto text-[var(--dim)]" size={28} />
          <p className="mt-2 text-sm text-[var(--dim)]">
            Nenhum download ainda. Quando você baixar figurinhas pelo painel, o
            ranking aparece aqui.
          </p>
        </div>
      ) : (
        <ol className="mt-5 divide-y divide-[var(--border)] rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]">
          {overview.data?.topDownloaded.map((s, i) => (
            <li key={s.id} className="flex items-center gap-3 px-4 py-3">
              <span className="font-display w-6 text-center text-lg text-[var(--dim)]">
                {i + 1}
              </span>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] p-1.5">
                <img
                  src={s.imageUrl}
                  alt={s.name}
                  className="max-h-full max-w-full object-contain"
                  loading="lazy"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--text)]">
                  {s.name}
                </p>
                <p className="text-xs text-[var(--dim)]">{s.categoryName}</p>
              </div>
              <span className="flex items-center gap-1 text-sm text-[var(--dim)]">
                <Download size={14} /> {s.downloads}
              </span>
              <button
                type="button"
                aria-label={`Baixar ${s.name}`}
                onClick={() => download.mutate(s.id)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
              >
                <Download size={15} />
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function SoonSection({ title }: { title: string }) {
  return (
    <div>
      <h1 className="font-display text-3xl font-semibold text-[var(--text)] sm:text-4xl">
        {title}
      </h1>
      <div className="mt-6 rounded-[var(--radius)] border border-dashed border-[var(--border)] p-8 text-center">
        <Sparkles className="mx-auto text-[var(--accent)]" size={28} />
        <p className="mx-auto mt-3 max-w-md text-sm text-[var(--dim)]">
          Esta parte do admin vem na próxima etapa. Estamos fazendo por partes:
          primeiro a Galeria Story, com Dashboard, Figurinhas, Categorias e
          Downloads funcionando.
        </p>
      </div>
    </div>
  );
}

function AppInner() {
  const [section, setSection] = useState<Section>("dashboard");
  const [showBackNote, setShowBackNote] = useState(false);

  const go = (s: Section) => {
    setSection(s);
    setShowBackNote(false);
  };

  const content = () => {
    switch (section) {
      case "dashboard":
        return <DashboardSection onGoStickers={() => go("figurinhas")} />;
      case "figurinhas":
        return <FigurinhasSection />;
      case "categorias":
        return <CategoriasSection />;
      case "downloads":
        return <DownloadsSection />;
      case "ideias":
        return <SoonSection title="Ideias" />;
      case "videos":
        return <SoonSection title="Vídeos" />;
      case "usuarios":
        return <SoonSection title="Usuários" />;
      case "config":
        return <SoonSection title="Configurações" />;
    }
  };

  const brand = (
    <div className="flex items-center gap-3">
      <div className="accent-gradient font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-bold text-white">
        S
      </div>
      <div className="leading-tight">
        <p className="font-display text-[17px] font-semibold text-[var(--text)]">
          Story Criativo
        </p>
        <p className="text-[10px] uppercase tracking-[0.18em] text-[var(--dim)]">
          Premium Stickers
        </p>
      </div>
    </div>
  );

  const navButton = (item: (typeof NAV)[number]) => {
    const active = section === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => go(item.id)}
        aria-current={active ? "page" : undefined}
        className={`flex shrink-0 items-center gap-2.5 rounded-full px-4 py-2.5 text-sm transition lg:w-full ${
          active
            ? "accent-gradient font-semibold text-white"
            : "text-[var(--dim)] hover:text-[var(--text)]"
        }`}
      >
        <item.icon size={17} />
        {item.label}
      </button>
    );
  };

  return (
    <div className="galeria-story-app min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Sidebar — desktop */}
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-[var(--border)] bg-[var(--bg)] px-4 pb-5 pt-safe lg:flex">
        <div className="pt-5">{brand}</div>
        <p className="mt-6 px-1 text-[11px] uppercase tracking-[0.18em] text-[var(--dim)]">
          Painel Admin
        </p>
        <nav aria-label="Seções do admin" className="mt-3 flex flex-col gap-1">
          {NAV.map(navButton)}
        </nav>
        <div className="mt-auto">
          <button
            type="button"
            onClick={() => setShowBackNote((v) => !v)}
            className="flex items-center gap-2 rounded-full px-4 py-2.5 text-sm text-[var(--dim)] hover:text-[var(--text)]"
          >
            <ArrowLeft size={16} /> Voltar ao app
          </button>
          {showBackNote ? (
            <p className="mt-2 px-4 text-xs leading-relaxed text-[var(--dim)]">
              Este painel é só seu, o admin da WiseMesk. As telas do app
              continuam do jeitinho que você criou — aqui a gente só organiza a
              Galeria Story.
            </p>
          ) : null}
        </div>
      </aside>

      {/* Top bar — mobile */}
      <div className="sticky top-0 z-20 border-b border-[var(--border)] bg-[var(--bg)] px-4 pb-3 pt-safe lg:hidden">
        <div className="pt-3">{brand}</div>
        <nav
          aria-label="Seções do admin"
          className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {NAV.map(navButton)}
        </nav>
      </div>

      <main className="px-4 pb-10 pt-5 sm:px-6 lg:ml-60 lg:px-10 lg:pt-8">
        <div className="mx-auto max-w-6xl">{content()}</div>
      </main>
    </div>
  );
}


export function App({ onClose }: { onClose?: () => void }) {
  // Quando o aplicativo abre a partir de um botão da WiseMagic, o App passa
  // onClose e esta barra aparece no topo para voltar à plataforma. No uso
  // isolado (sem onClose) o aplicativo abre exatamente como no espaço.
  return (
    <QueryClientProvider client={queryClient}>
      {onClose ? (
        <div className="galeria-story-app sticky top-0 z-50 flex items-center gap-3 border-b border-white/10 bg-black/95 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white hover:bg-white/10"
          >
            ← Voltar
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-white/60">
            WiseMagic
          </span>
        </div>
      ) : null}
      <AppInner />
    </QueryClientProvider>
  );
}
