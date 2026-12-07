import "./theme.css";
import { useMemo, useState, type FormEvent } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "../../../lib/space-client";
import { SafeAreaTopScrim } from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import {
ArrowDown,
ArrowUp,
Check,
Clapperboard,
Eye,
EyeOff,
FolderOpen,
GraduationCap,
LayoutDashboard,
Link2,
MonitorPlay,
Pencil,
Play,
Plus,
Search,
Trash2,
TriangleAlert,
X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../../../server/apps/tutoriais/actions";

const FIELDS = actionFields<typeof Actions>();

type Overview = ApiResponse<typeof api, "getOverview">;
type Tutorial = Overview["tutorials"][number];
type Category = Overview["categories"][number];
type Section = "inicio" | "tutoriais" | "categorias" | "cliente";

const UNCATEGORIZED = "sem-categoria";

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Algo deu errado. Tente de novo.";
}

/** Same formats the server accepts, mirrored for the live form preview. */
function extractVideoId(raw: string): string | null {
  const s = raw.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const patterns = [
    /youtube\.com\/watch\?(?:[^#\s]*&)?v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/live\/([A-Za-z0-9_-]{11})/,
    /youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const id = s.match(pattern)?.[1];
    if (id) return id;
  }
  return null;
}

function thumbnailUrl(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function categoryName(
  categories: Category[],
  categoryId: number | null,
): string {
  if (categoryId === null) return "Sem categoria";
  return categories.find((c) => c.id === categoryId)?.name ?? "Sem categoria";
}

// ---------------------------------------------------------------------------
// Small pieces
// ---------------------------------------------------------------------------

function StatusBadge({ published }: { published: boolean }) {
  return published ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/15 px-2 py-0.5 text-xs font-medium text-emerald-300 lg:text-sm">
      <Eye className="h-3 w-3" aria-hidden /> Publicado
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-xs font-medium text-amber-300 lg:text-sm">
      <EyeOff className="h-3 w-3" aria-hidden /> Rascunho
    </span>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center gap-2 text-[var(--dim)]">
        {icon}
        <span className="text-xs font-medium uppercase tracking-wide lg:text-sm">
          {label}
        </span>
      </div>
      <p className="mt-2 text-3xl font-semibold text-[var(--text)]">{value}</p>
    </div>
  );
}

function PlayerModal({
  tutorial,
  onClose,
}: {
  tutorial: Tutorial;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Assistir: ${tutorial.title}`}
    >
      <div className="w-full max-w-3xl rounded-t-3xl bg-[var(--surface)] p-4 sm:rounded-3xl">
        <div className="mb-3 flex items-start justify-between gap-3">
          <h3 className="text-lg font-semibold text-[var(--text)]">
            {tutorial.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar vídeo"
            className="rounded-full border border-[var(--border)] p-2 text-[var(--dim)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
          <iframe
            title={tutorial.title}
            src={`https://www.youtube-nocookie.com/embed/${tutorial.videoId}?autoplay=1&rel=0`}
            className="h-full w-full"
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
        {tutorial.description ? (
          <p className="mt-3 text-sm text-[var(--dim)] lg:text-base">
            {tutorial.description}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function ConfirmDialog({
  title,
  body,
  confirmLabel,
  pending,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: string;
  confirmLabel: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="w-full max-w-sm rounded-3xl bg-[var(--surface)] p-5">
        <div className="flex items-center gap-2 text-[var(--danger)]">
          <TriangleAlert className="h-5 w-5" aria-hidden />
          <h3 className="text-lg font-semibold text-[var(--text)]">{title}</h3>
        </div>
        <p className="mt-2 text-sm text-[var(--dim)] lg:text-base">{body}</p>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--text)] lg:text-base"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="flex-1 rounded-xl bg-red-500/90 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 lg:text-base"
          >
            {pending ? "Excluindo…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tutorial form (create + edit) with live YouTube preview
// ---------------------------------------------------------------------------

function TutorialForm({
  categories,
  initial,
  onDone,
}: {
  categories: Category[];
  initial?: Tutorial;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [youtubeUrl, setYoutubeUrl] = useState(initial?.youtubeUrl ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [categoryId, setCategoryId] = useState<string>(
    initial?.categoryId != null ? String(initial.categoryId) : "",
  );
  const [published, setPublished] = useState(initial?.published ?? true);
  const [formError, setFormError] = useState<string | null>(null);

  const previewId = extractVideoId(youtubeUrl);
  const linkTouched = youtubeUrl.trim().length > 0;

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title,
        description,
        youtubeUrl,
        categoryId: categoryId === "" ? null : Number(categoryId),
        published,
      };
      return initial
        ? await api.updateTutorial({ id: initial.id, ...payload })
        : await api.createTutorial(payload);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["overview"] });
      onDone();
    },
    onError: (error) => setFormError(errorMessage(error)),
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!linkTouched || !previewId) {
      setFormError(
        "Cole um link de vídeo do YouTube válido (youtube.com ou youtu.be).",
      );
      return;
    }
    if (!title.trim()) {
      setFormError("Dê um título ao tutorial, é ele que o cliente vai ler.");
      return;
    }
    mutation.mutate();
  }

  const inputClass =
    "w-full rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none lg:text-base";

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="tutorial-youtube-url"
          className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-[var(--text)] lg:text-base"
        >
          <Link2 className="h-4 w-4 text-[var(--accent)]" aria-hidden />
          Link do YouTube
        </label>
        <input
          id="tutorial-youtube-url"
          {...FIELDS.createTutorial.youtubeUrl}
          value={youtubeUrl}
          onChange={(e) => setYoutubeUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=…"
          inputMode="url"
          className={inputClass}
        />
        {linkTouched && !previewId ? (
          <p className="mt-1.5 text-xs text-[var(--danger)] lg:text-sm">
            Esse link ainda não parece ser de um vídeo do YouTube.
          </p>
        ) : null}
        {previewId ? (
          <div className="mt-3 overflow-hidden rounded-xl border border-[var(--border)]">
            <div className="aspect-video w-full bg-black">
              <img
                src={thumbnailUrl(previewId)}
                alt="Miniatura do vídeo do YouTube"
                className="h-full w-full object-cover"
                loading="lazy"
              />
            </div>
            <p className="bg-[var(--surface-2)] px-3 py-2 text-xs text-[var(--dim)] lg:text-sm">
              Vídeo reconhecido — é essa miniatura que vai aparecer para os
              clientes.
            </p>
          </div>
        ) : null}
      </div>

      <div>
        <label
          htmlFor="tutorial-title"
          className="mb-1.5 block text-sm font-medium text-[var(--text)] lg:text-base"
        >
          Título do tutorial
        </label>
        <input
          id="tutorial-title"
          {...FIELDS.createTutorial.title}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Ex.: Como criar seu primeiro molde"
          className={inputClass}
        />
      </div>

      <div>
        <label
          htmlFor="tutorial-description"
          className="mb-1.5 block text-sm font-medium text-[var(--text)] lg:text-base"
        >
          Descrição <span className="text-[var(--dim)]">(opcional)</span>
        </label>
        <textarea
          id="tutorial-description"
          {...FIELDS.createTutorial.description}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="O que a pessoa aprende nesse vídeo?"
          rows={3}
          className={inputClass}
        />
      </div>

      <div>
        <label
          htmlFor="tutorial-category"
          className="mb-1.5 block text-sm font-medium text-[var(--text)] lg:text-base"
        >
          Categoria
        </label>
        <select
          id="tutorial-category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className={inputClass}
        >
          <option value="">Sem categoria</option>
          {categories.map((cat) => (
            <option key={cat.id} value={String(cat.id)}>
              {cat.name}
            </option>
          ))}
        </select>
        {categories.length === 0 ? (
          <p className="mt-1.5 text-xs text-[var(--dim)] lg:text-sm">
            Você ainda não criou categorias. Dá para criar na aba Categorias e
            organizar os tutoriais depois.
          </p>
        ) : null}
      </div>

      <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5">
        <input
          type="checkbox"
          checked={published}
          onChange={(e) => setPublished(e.target.checked)}
          className="h-5 w-5 accent-fuchsia-500"
        />
        <span className="text-sm text-[var(--text)] lg:text-base">
          Publicado
          <span className="block text-xs text-[var(--dim)] lg:text-sm">
            Marcado, o vídeo aparece para os clientes. Desmarcado, fica como
            rascunho, só aqui no admin.
          </span>
        </span>
      </label>

      {formError ? (
        <p role="alert" className="text-sm text-[var(--danger)] lg:text-base">
          {formError}
        </p>
      ) : null}

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={onDone}
          className="rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium text-[var(--text)] lg:text-base"
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={mutation.isPending}
          className="accent-gradient flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 lg:text-base"
        >
          {mutation.isPending
            ? "Salvando…"
            : initial
              ? "Salvar alterações"
              : "Adicionar tutorial"}
        </button>
      </div>
    </form>
  );
}

function TutorialFormModal({
  categories,
  initial,
  onClose,
}: {
  categories: Category[];
  initial?: Tutorial;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={initial ? "Editar tutorial" : "Novo tutorial"}
    >
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-[var(--surface)] p-5 sm:rounded-3xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 className="font-display text-xl font-semibold text-[var(--text)]">
            {initial ? "Editar tutorial" : "Novo tutorial"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar formulário"
            className="rounded-full border border-[var(--border)] p-2 text-[var(--dim)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <TutorialForm
          key={initial?.id ?? "new"}
          categories={categories}
          initial={initial}
          onDone={onClose}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tutorial cards
// ---------------------------------------------------------------------------

function TutorialCard({
  tutorial,
  categories,
  canMoveUp,
  canMoveDown,
  onPlay,
  onEdit,
  onTogglePublished,
  onMove,
  onDelete,
}: {
  tutorial: Tutorial;
  categories: Category[];
  canMoveUp: boolean;
  canMoveDown: boolean;
  onPlay: () => void;
  onEdit: () => void;
  onTogglePublished: () => void;
  onMove: (direction: "up" | "down") => void;
  onDelete: () => void;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Assistir: ${tutorial.title}`}
        className="relative block aspect-video w-full bg-black"
      >
        <img
          src={thumbnailUrl(tutorial.videoId)}
          alt={`Miniatura do vídeo: ${tutorial.title}`}
          className="h-full w-full object-cover"
          loading="lazy"
        />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="accent-gradient flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg">
            <Play className="ml-0.5 h-5 w-5" aria-hidden />
          </span>
        </span>
        {!tutorial.published ? (
          <span className="absolute inset-0 bg-black/55" aria-hidden />
        ) : null}
      </button>
      <div className="p-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge published={tutorial.published} />
          <span className="rounded-full bg-[var(--surface-2)] px-2 py-0.5 text-xs text-[var(--dim)] lg:text-sm">
            {categoryName(categories, tutorial.categoryId)}
          </span>
          <span className="ml-auto inline-flex items-center gap-1 text-xs text-[var(--dim)] lg:text-sm">
            <Eye className="h-3.5 w-3.5" aria-hidden /> {tutorial.views}
          </span>
        </div>
        <h3 className="mt-2 font-medium leading-snug text-[var(--text)]">
          {tutorial.title}
        </h3>
        {tutorial.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-[var(--dim)] lg:text-base">
            {tutorial.description}
          </p>
        ) : null}
        <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
          Adicionado em {formatDate(tutorial.createdAt)}
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Editar ${tutorial.title}`}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] lg:text-sm"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Editar
          </button>
          <button
            type="button"
            onClick={onTogglePublished}
            aria-label={
              tutorial.published
                ? `Despublicar ${tutorial.title}`
                : `Publicar ${tutorial.title}`
            }
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] lg:text-sm"
          >
            {tutorial.published ? (
              <>
                <EyeOff className="h-3.5 w-3.5" aria-hidden /> Despublicar
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" aria-hidden /> Publicar
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onMove("up")}
            disabled={!canMoveUp}
            aria-label={`Subir ${tutorial.title} na ordem`}
            className="inline-flex items-center rounded-lg border border-[var(--border)] px-2 py-1.5 text-[var(--text)] disabled:opacity-35"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onMove("down")}
            disabled={!canMoveDown}
            aria-label={`Descer ${tutorial.title} na ordem`}
            className="inline-flex items-center rounded-lg border border-[var(--border)] px-2 py-1.5 text-[var(--text)] disabled:opacity-35"
          >
            <ArrowDown className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Excluir ${tutorial.title}`}
            className="ml-auto inline-flex items-center gap-1 rounded-lg border border-red-400/30 px-2.5 py-1.5 text-xs font-medium text-[var(--danger)] lg:text-sm"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden /> Excluir
          </button>
        </div>
      </div>
    </article>
  );
}

function ClientTutorialCard({
  tutorial,
  playing,
  onPlay,
  onStop,
}: {
  tutorial: Tutorial;
  playing: boolean;
  onPlay: () => void;
  onStop: () => void;
}) {
  return (
    <article className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
      {playing ? (
        <div className="aspect-video w-full bg-black">
          <iframe
            title={tutorial.title}
            src={`https://www.youtube-nocookie.com/embed/${tutorial.videoId}?autoplay=1&rel=0`}
            className="h-full w-full"
            allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={onPlay}
          aria-label={`Assistir: ${tutorial.title}`}
          className="relative block aspect-video w-full bg-black"
        >
          <img
            src={thumbnailUrl(tutorial.videoId)}
            alt={`Miniatura do vídeo: ${tutorial.title}`}
            className="h-full w-full object-cover"
            loading="lazy"
          />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="accent-gradient flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg">
              <Play className="ml-0.5 h-5 w-5" aria-hidden />
            </span>
          </span>
        </button>
      )}
      <div className="p-4">
        <h3 className="font-medium leading-snug text-[var(--text)]">
          {tutorial.title}
        </h3>
        {tutorial.description ? (
          <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
            {tutorial.description}
          </p>
        ) : null}
        {playing ? (
          <button
            type="button"
            onClick={onStop}
            className="mt-3 inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] lg:text-sm"
          >
            <X className="h-3.5 w-3.5" aria-hidden /> Fechar vídeo
          </button>
        ) : null}
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Categories manager
// ---------------------------------------------------------------------------

function CategoriesManager({
  categories,
  onRequestDelete,
}: {
  categories: Category[];
  onRequestDelete: (category: Category) => void;
}) {
  const queryClient = useQueryClient();
  const [newName, setNewName] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ["overview"] });

  const createMutation = useMutation({
    mutationFn: async () => await api.createCategory({ name: newName }),
    onSuccess: () => {
      setNewName("");
      setAddError(null);
      invalidate();
    },
    onError: (error) => setAddError(errorMessage(error)),
  });

  const renameMutation = useMutation({
    mutationFn: async (args: { id: number; name: string }) =>
      await api.renameCategory(args),
    onSuccess: () => {
      setEditingId(null);
      setEditError(null);
      invalidate();
    },
    onError: (error) => setEditError(errorMessage(error)),
  });

  function handleAdd(event: FormEvent) {
    event.preventDefault();
    setAddError(null);
    if (!newName.trim()) {
      setAddError("Escreva o nome da categoria.");
      return;
    }
    createMutation.mutate();
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handleAdd}
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
      >
        <label
          htmlFor="new-category-name"
          className="mb-1.5 block text-sm font-medium text-[var(--text)] lg:text-base"
        >
          Nova categoria
        </label>
        <div className="flex gap-2">
          <input
            id="new-category-name"
            {...FIELDS.createCategory.name}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Ex.: Começando na plataforma"
            className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none lg:text-base"
          />
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="accent-gradient inline-flex items-center gap-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50 lg:text-base"
          >
            <Plus className="h-4 w-4" aria-hidden /> Criar
          </button>
        </div>
        {addError ? (
          <p role="alert" className="mt-2 text-sm text-[var(--danger)] lg:text-base">
            {addError}
          </p>
        ) : null}
        <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
          Categorias organizam a área de tutoriais que os clientes veem, como
          “Começando na plataforma”, “Criar Moldes” ou “Financeiro”.
        </p>
      </form>

      {categories.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)] lg:text-base">
          Nenhuma categoria ainda. Os tutoriais sem categoria aparecem juntos
          numa lista só.
        </p>
      ) : (
        <ul className="space-y-2">
          {categories.map((cat) => (
            <li
              key={cat.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
            >
              {editingId === cat.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setEditError(null);
                    if (!editingName.trim()) {
                      setEditError("O nome não pode ficar vazio.");
                      return;
                    }
                    renameMutation.mutate({ id: cat.id, name: editingName });
                  }}
                  className="space-y-2"
                >
                  <label
                    htmlFor={`rename-category-${cat.id}`}
                    className="block text-sm font-medium text-[var(--text)] lg:text-base"
                  >
                    Renomear categoria
                  </label>
                  <div className="flex gap-2">
                    <input
                      id={`rename-category-${cat.id}`}
                      {...FIELDS.renameCategory.name}
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      className="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2.5 text-sm text-[var(--text)] focus:border-[var(--accent)] focus:outline-none lg:text-base"
                    />
                    <button
                      type="submit"
                      disabled={renameMutation.isPending}
                      aria-label="Salvar novo nome"
                      className="accent-gradient inline-flex items-center rounded-xl px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50 lg:text-base"
                    >
                      <Check className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancelar renomear"
                      className="inline-flex items-center rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm text-[var(--text)] lg:text-base"
                    >
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                  {editError ? (
                    <p role="alert" className="text-sm text-[var(--danger)] lg:text-base">
                      {editError}
                    </p>
                  ) : null}
                </form>
              ) : (
                <div className="flex items-center gap-3">
                  <FolderOpen
                    className="h-5 w-5 shrink-0 text-[var(--accent)]"
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-[var(--text)]">
                      {cat.name}
                    </p>
                    <p className="text-xs text-[var(--dim)] lg:text-sm">
                      {cat.tutorialCount}{" "}
                      {cat.tutorialCount === 1 ? "tutorial" : "tutoriais"} ·{" "}
                      {cat.publishedCount} publicado
                      {cat.publishedCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(cat.id);
                      setEditingName(cat.name);
                      setEditError(null);
                    }}
                    aria-label={`Renomear categoria ${cat.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1.5 text-xs font-medium text-[var(--text)] lg:text-sm"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden /> Renomear
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(cat)}
                    aria-label={`Excluir categoria ${cat.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-400/30 px-2.5 py-1.5 text-xs font-medium text-[var(--danger)] lg:text-sm"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden /> Excluir
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// App
// ---------------------------------------------------------------------------

type DeleteTarget =
  | { kind: "tutorial"; tutorial: Tutorial }
  | { kind: "category"; category: Category }
  | null;

const NAV: { id: Section; label: string; icon: React.ReactNode }[] = [
  {
    id: "inicio",
    label: "Início",
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden />,
  },
  {
    id: "tutoriais",
    label: "Tutoriais",
    icon: <Clapperboard className="h-4 w-4" aria-hidden />,
  },
  {
    id: "categorias",
    label: "Categorias",
    icon: <FolderOpen className="h-4 w-4" aria-hidden />,
  },
  {
    id: "cliente",
    label: "Visão do cliente",
    icon: <MonitorPlay className="h-4 w-4" aria-hidden />,
  },
];

function AppInner() {
  const queryClient = useQueryClient();
  const [section, setSection] = useState<Section>("inicio");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Tutorial | undefined>(undefined);
  const [playing, setPlaying] = useState<Tutorial | null>(null);
  const [clientPlayingId, setClientPlayingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("todas");

  const overview = useQuery({
    queryKey: ["overview"],
    queryFn: () => api.getOverview({}),
  });

  const invalidate = () =>
    void queryClient.invalidateQueries({ queryKey: ["overview"] });

  const togglePublishedMutation = useMutation({
    mutationFn: async (args: { id: number; published: boolean }) =>
      await api.setTutorialPublished(args),
    onSuccess: invalidate,
    onError: () => undefined,
  });

  const moveMutation = useMutation({
    mutationFn: async (args: { id: number; direction: "up" | "down" }) =>
      await api.moveTutorial(args),
    onSuccess: invalidate,
    onError: () => undefined,
  });

  const viewMutation = useMutation({
    mutationFn: async (id: number) => await api.registerView({ id }),
    onError: () => undefined,
  });

  const deleteMutation = useMutation({
    mutationFn: async (target: NonNullable<DeleteTarget>) =>
      target.kind === "tutorial"
        ? await api.deleteTutorial({ id: target.tutorial.id })
        : await api.deleteCategory({ id: target.category.id }),
    onSuccess: () => {
      setDeleteTarget(null);
      invalidate();
    },
    onError: () => undefined,
  });

  const data = overview.data;
  const categories = useMemo(() => data?.categories ?? [], [data]);
  const tutorials = useMemo(() => data?.tutorials ?? [], [data]);

  const filteredTutorials = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tutorials.filter((t) => {
      if (categoryFilter === "todas") {
        // keep
      } else if (categoryFilter === UNCATEGORIZED) {
        if (t.categoryId !== null) return false;
      } else if (t.categoryId !== Number(categoryFilter)) {
        return false;
      }
      if (!term) return true;
      return (
        t.title.toLowerCase().includes(term) ||
        t.description.toLowerCase().includes(term)
      );
    });
  }, [tutorials, search, categoryFilter]);

  /** Position of each tutorial inside its own category group, for ordering. */
  const groupPositions = useMemo(() => {
    const groups = new Map<string, number[]>();
    for (const t of tutorials) {
      const key = t.categoryId === null ? UNCATEGORIZED : String(t.categoryId);
      const list = groups.get(key) ?? [];
      list.push(t.id);
      groups.set(key, list);
    }
    const positions = new Map<number, { index: number; size: number }>();
    for (const list of groups.values()) {
      list.forEach((id, index) =>
        positions.set(id, { index, size: list.length }),
      );
    }
    return positions;
  }, [tutorials]);

  const recentTutorials = useMemo(
    () =>
      [...tutorials]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 5),
    [tutorials],
  );

  const clientGroups = useMemo(() => {
    const published = tutorials.filter((t) => t.published);
    const groups: { key: string; name: string; items: Tutorial[] }[] = [];
    for (const cat of categories) {
      const items = published.filter((t) => t.categoryId === cat.id);
      if (items.length > 0)
        groups.push({ key: String(cat.id), name: cat.name, items });
    }
    const uncategorized = published.filter((t) => t.categoryId === null);
    if (uncategorized.length > 0) {
      groups.push({
        key: UNCATEGORIZED,
        name: categories.length > 0 ? "Outros tutoriais" : "Tutoriais",
        items: uncategorized,
      });
    }
    return groups;
  }, [tutorials, categories]);

  function openNewForm() {
    setEditing(undefined);
    setFormOpen(true);
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      <header className="mx-auto w-full max-w-5xl px-4 pt-6 sm:px-6 md:max-w-6xl lg:max-w-[1600px]">
        <p className="text-xs font-medium uppercase tracking-widest text-[var(--dim)] lg:text-sm">
          WiseMesk · Área do dono
        </p>
        <h1 className="font-display mt-1 text-3xl font-semibold">
          Admin <span className="text-gradient">Tutoriais</span>
        </h1>
        <p className="mt-1 max-w-xl text-sm text-[var(--dim)] lg:text-base">
          Cole o link do YouTube dos seus vídeos de passo a passo e eles
          aparecem na área de tutoriais dos clientes.
        </p>
        <nav
          aria-label="Seções do admin de tutoriais"
          className="mt-5 flex flex-wrap gap-1 border-b border-[var(--border)] pb-px"
        >
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              aria-current={section === item.id ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium ${
                section === item.id
                  ? "border-fuchsia-400 text-[var(--text)]"
                  : "border-transparent text-[var(--dim)] hover:text-[var(--text)]"
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6 md:max-w-6xl lg:max-w-[1600px]">
        {overview.isPending ? (
          <p className="py-16 text-center text-sm text-[var(--dim)] lg:text-base">
            Carregando tutoriais…
          </p>
        ) : overview.isError ? (
          <div className="py-16 text-center">
            <p className="text-sm text-[var(--danger)] lg:text-base">
              Não foi possível carregar os tutoriais.
            </p>
            <button
              type="button"
              onClick={() => void overview.refetch()}
              className="mt-3 rounded-xl border border-[var(--border)] px-4 py-2.5 text-sm font-medium lg:text-base"
            >
              Tentar de novo
            </button>
          </div>
        ) : data ? (
          <>
            {section === "inicio" ? (
              <div className="space-y-8">
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
                  <StatCard
                    label="Tutoriais"
                    value={data.stats.total}
                    icon={<Clapperboard className="h-4 w-4" aria-hidden />}
                  />
                  <StatCard
                    label="Publicados"
                    value={data.stats.published}
                    icon={<Eye className="h-4 w-4" aria-hidden />}
                  />
                  <StatCard
                    label="Rascunhos"
                    value={data.stats.drafts}
                    icon={<EyeOff className="h-4 w-4" aria-hidden />}
                  />
                  <StatCard
                    label="Categorias"
                    value={data.stats.categoryCount}
                    icon={<FolderOpen className="h-4 w-4" aria-hidden />}
                  />
                  <StatCard
                    label="Visualizações"
                    value={data.stats.totalViews}
                    icon={<MonitorPlay className="h-4 w-4" aria-hidden />}
                  />
                </div>

                <button
                  type="button"
                  onClick={openNewForm}
                  className="accent-gradient flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-4 text-base font-semibold text-white"
                >
                  <Plus className="h-5 w-5" aria-hidden />
                  Adicionar tutorial colando o link do YouTube
                </button>

                {data.stats.total === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center">
                    <GraduationCap
                      className="mx-auto h-8 w-8 text-[var(--accent)]"
                      aria-hidden
                    />
                    <h2 className="mt-3 font-display text-xl font-semibold">
                      Nenhum tutorial ainda
                    </h2>
                    <p className="mx-auto mt-1 max-w-md text-sm text-[var(--dim)] lg:text-base">
                      Grave o passo a passo, suba no YouTube e cole o link
                      aqui. O vídeo aparece na hora na área de tutoriais dos
                      clientes, sem você precisar mexer em mais nada.
                    </p>
                  </div>
                ) : (
                  <>
                    <section aria-label="Tutoriais recentes">
                      <h2 className="font-display text-xl font-semibold">
                        Adicionados por último
                      </h2>
                      <ul className="mt-3 space-y-2">
                        {recentTutorials.map((t) => (
                          <li
                            key={t.id}
                            className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3"
                          >
                            <img
                              src={thumbnailUrl(t.videoId)}
                              alt=""
                              className="h-12 w-20 shrink-0 rounded-lg object-cover"
                              loading="lazy"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="truncate font-medium">{t.title}</p>
                              <p className="text-xs text-[var(--dim)] lg:text-sm">
                                {categoryName(categories, t.categoryId)} ·{" "}
                                {formatDate(t.createdAt)}
                              </p>
                            </div>
                            <StatusBadge published={t.published} />
                          </li>
                        ))}
                      </ul>
                    </section>

                    {categories.length > 0 ? (
                      <section aria-label="Tutoriais por categoria">
                        <h2 className="font-display text-xl font-semibold">
                          Por categoria
                        </h2>
                        <ul className="mt-3 space-y-2">
                          {categories.map((cat) => (
                            <li
                              key={cat.id}
                              className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
                            >
                              <FolderOpen
                                className="h-4 w-4 shrink-0 text-[var(--accent)]"
                                aria-hidden
                              />
                              <span className="flex-1 truncate font-medium">
                                {cat.name}
                              </span>
                              <span className="text-sm text-[var(--dim)] lg:text-base">
                                {cat.publishedCount} publicado
                                {cat.publishedCount === 1 ? "" : "s"} de{" "}
                                {cat.tutorialCount}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </section>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}

            {section === "tutoriais" ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display mr-auto text-xl font-semibold">
                    Todos os tutoriais
                  </h2>
                  <button
                    type="button"
                    onClick={openNewForm}
                    className="accent-gradient inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold text-white lg:text-base"
                  >
                    <Plus className="h-4 w-4" aria-hidden /> Novo tutorial
                  </button>
                </div>

                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dim)]"
                    aria-hidden
                  />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por título ou descrição…"
                    aria-label="Buscar tutoriais"
                    className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] py-2.5 pl-9 pr-3 text-sm text-[var(--text)] placeholder:text-[var(--dim)] focus:border-[var(--accent)] focus:outline-none lg:text-base"
                  />
                </div>

                <div
                  className="flex flex-wrap gap-1.5"
                  role="group"
                  aria-label="Filtrar por categoria"
                >
                  {[
                    { value: "todas", label: "Todas" },
                    ...categories.map((c) => ({
                      value: String(c.id),
                      label: c.name,
                    })),
                    { value: UNCATEGORIZED, label: "Sem categoria" },
                  ].map((chip) => (
                    <button
                      key={chip.value}
                      type="button"
                      onClick={() => setCategoryFilter(chip.value)}
                      aria-pressed={categoryFilter === chip.value}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                        categoryFilter === chip.value
                          ? "accent-gradient text-white"
                          : "border border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                {filteredTutorials.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)] lg:text-base">
                    {tutorials.length === 0
                      ? "Nenhum tutorial cadastrado ainda. Toque em “Novo tutorial” e cole o link do primeiro vídeo."
                      : "Nenhum tutorial bate com essa busca ou filtro."}
                  </p>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {filteredTutorials.map((t) => {
                      const pos = groupPositions.get(t.id) ?? {
                        index: 0,
                        size: 1,
                      };
                      return (
                        <TutorialCard
                          key={t.id}
                          tutorial={t}
                          categories={categories}
                          canMoveUp={pos.index > 0}
                          canMoveDown={pos.index < pos.size - 1}
                          onPlay={() => setPlaying(t)}
                          onEdit={() => {
                            setEditing(t);
                            setFormOpen(true);
                          }}
                          onTogglePublished={() =>
                            togglePublishedMutation.mutate({
                              id: t.id,
                              published: !t.published,
                            })
                          }
                          onMove={(direction) =>
                            moveMutation.mutate({ id: t.id, direction })
                          }
                          onDelete={() =>
                            setDeleteTarget({ kind: "tutorial", tutorial: t })
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}

            {section === "categorias" ? (
              <CategoriesManager
                categories={categories}
                onRequestDelete={(category) =>
                  setDeleteTarget({ kind: "category", category })
                }
              />
            ) : null}

            {section === "cliente" ? (
              <div className="space-y-8">
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Como os clientes veem
                  </h2>
                  <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
                    Só os tutoriais publicados aparecem aqui, na ordem que
                    você organizou. Rascunhos ficam só no admin.
                  </p>
                </div>
                {clientGroups.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--dim)] lg:text-base">
                    Nenhum tutorial publicado ainda. Publique um tutorial para
                    ele aparecer nesta área.
                  </p>
                ) : (
                  clientGroups.map((group) => (
                    <section key={group.key} aria-label={group.name}>
                      <h3 className="font-display text-lg font-semibold text-[var(--accent)]">
                        {group.name}
                      </h3>
                      <div className="mt-3 grid gap-4 sm:grid-cols-2">
                        {group.items.map((t) => (
                          <ClientTutorialCard
                            key={t.id}
                            tutorial={t}
                            playing={clientPlayingId === t.id}
                            onPlay={() => {
                              setClientPlayingId(t.id);
                              viewMutation.mutate(t.id);
                            }}
                            onStop={() => setClientPlayingId(null)}
                          />
                        ))}
                      </div>
                    </section>
                  ))
                )}
              </div>
            ) : null}
          </>
        ) : null}
      </main>

      {formOpen ? (
        <TutorialFormModal
          categories={categories}
          initial={editing}
          onClose={() => {
            setFormOpen(false);
            setEditing(undefined);
          }}
        />
      ) : null}

      {playing ? (
        <PlayerModal tutorial={playing} onClose={() => setPlaying(null)} />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title={
            deleteTarget.kind === "tutorial"
              ? "Excluir tutorial?"
              : "Excluir categoria?"
          }
          body={
            deleteTarget.kind === "tutorial"
              ? `“${deleteTarget.tutorial.title}” sai da lista e deixa de aparecer para os clientes. O vídeo continua no seu YouTube.`
              : `A categoria “${deleteTarget.category.name}” é excluída, mas os tutoriais dela não são apagados — eles ficam como “Sem categoria”.`
          }
          confirmLabel="Excluir"
          pending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(deleteTarget)}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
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
        <div className="sticky top-0 z-50 flex items-center gap-3 border-b border-white/10 bg-black/95 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white hover:bg-white/10 lg:text-base"
          >
            ← Voltar
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-white/60 lg:text-sm">
            WiseMagic
          </span>
        </div>
      ) : null}
      <AppInner />
    </QueryClientProvider>
  );
}
