import "./theme.css";
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "../../../lib/space-client";
import {
Bot,
Check,
Copy,
Heart,
ImagePlus,
KeyRound,
Loader2,
Pencil,
Plus,
ScanSearch,
Search,
Sparkles,
Trash2,
Upload,
Wand2,
X,
} from "lucide-react";
import {
SafeAreaTopScrim,
fileToBase64,
setFailureNoticeText,
} from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../../../server/apps/magic-prompts/actions";

setFailureNoticeText((error) => {
  if (error instanceof Error && error.message) return error.message;
  return "Algo deu errado. Tente de novo.";
});

const FIELDS = actionFields<typeof Actions>();

type Prompt = ApiResponse<typeof api, "listPrompts">["prompts"][number];
type Category = ApiResponse<typeof api, "listCategories">["categories"][number];
type AiConfig = ApiResponse<typeof api, "getAiConfig">;

type PickedImage = { dataBase64: string; mimeType: string };

const inputCls =
  "w-full rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--dim)] outline-none focus:border-[var(--accent-violet)]";
const labelCls = "mb-1.5 block text-sm font-semibold text-[var(--text)]";

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

function PromptCard({
  prompt,
  onEdit,
  onDeleteRequest,
  onConfirmDelete,
  confirmDelete,
  onCancelDelete,
  onToggleFavorite,
  onCopied,
  deleting,
}: {
  prompt: Prompt;
  onEdit: (p: Prompt) => void;
  onDeleteRequest: (id: number) => void;
  onConfirmDelete: (id: number) => void;
  confirmDelete: boolean;
  onCancelDelete: () => void;
  onToggleFavorite: (p: Prompt) => void;
  onCopied: (id: number) => void;
  deleting: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);

  async function handleCopy() {
    const ok = await copyText(prompt.promptText);
    if (ok) {
      setCopied(true);
      setCopyFailed(false);
      onCopied(prompt.id);
      window.setTimeout(() => setCopied(false), 2000);
    } else {
      setCopyFailed(true);
    }
  }

  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
      {prompt.imageUrl ? (
        <img
          src={prompt.imageUrl}
          alt={`Foto de referência do prompt ${prompt.title}`}
          className="aspect-[4/3] w-full object-cover"
        />
      ) : (
        <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-[var(--surface-2)] text-[var(--dim)]">
          <ImagePlus className="h-8 w-8" aria-hidden />
          <span className="text-xs lg:text-sm">Sem foto de referência</span>
        </div>
      )}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-base font-bold leading-snug">
              {prompt.title}
            </h3>
            <p className="mt-0.5 text-xs lg:text-sm font-medium uppercase tracking-wide text-[var(--accent)]">
              {prompt.categoryName}
            </p>
          </div>
          <button
            type="button"
            aria-label={
              prompt.isFavorite
                ? `Desmarcar ${prompt.title} dos favoritos`
                : `Marcar ${prompt.title} como favorito`
            }
            aria-pressed={prompt.isFavorite}
            onClick={() => onToggleFavorite(prompt)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--accent-pink)]"
          >
            <Heart
              className={`h-4 w-4 ${prompt.isFavorite ? "fill-[var(--accent-pink)] text-[var(--accent-pink)]" : ""}`}
              aria-hidden
            />
          </button>
        </div>
        {prompt.description && (
          <p className="mt-2 text-sm lg:text-base text-[var(--dim)]">{prompt.description}</p>
        )}
        <div className="mt-3 max-h-36 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-3">
          <p className="whitespace-pre-wrap font-mono text-xs lg:text-sm leading-relaxed text-[var(--text)]">
            {prompt.promptText}
          </p>
        </div>
        {copyFailed && (
          <p role="alert" className="mt-2 text-xs lg:text-sm text-[var(--danger)]">
            Não foi possível copiar automaticamente. Segure o texto para
            selecionar e copiar.
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopy}
            className="accent-gradient inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm lg:text-base font-bold text-white"
          >
            {copied ? (
              <Check className="h-4 w-4" aria-hidden />
            ) : (
              <Copy className="h-4 w-4" aria-hidden />
            )}
            {copied ? "Copiado!" : "Copiar prompt"}
          </button>
          <span className="text-xs lg:text-sm text-[var(--dim)]">
            {prompt.copies === 1
              ? "1 cópia"
              : `${prompt.copies} cópias`}
          </span>
          <span className="ml-auto flex gap-1.5">
            <button
              type="button"
              aria-label={`Editar prompt ${prompt.title}`}
              onClick={() => onEdit(prompt)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
            >
              <Pencil className="h-4 w-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`Excluir prompt ${prompt.title}`}
              onClick={() => onDeleteRequest(prompt.id)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--danger)]"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
            </button>
          </span>
        </div>
        {confirmDelete && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
            <p className="text-sm lg:text-base text-[var(--dim)]">
              Excluir <strong className="text-[var(--text)]">{prompt.title}</strong>?
            </p>
            <button
              type="button"
              onClick={() => onConfirmDelete(prompt.id)}
              disabled={deleting}
              className="rounded-full bg-[var(--danger)] px-4 py-1.5 text-xs lg:text-sm font-bold text-white disabled:opacity-60"
            >
              Excluir
            </button>
            <button
              type="button"
              onClick={onCancelDelete}
              className="rounded-full border border-[var(--border)] px-4 py-1.5 text-xs lg:text-sm text-[var(--dim)] hover:text-[var(--text)]"
            >
              Cancelar
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function AppInner() {
  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.listCategories({}),
  });
  const promptsQuery = useQuery({
    queryKey: ["prompts"],
    queryFn: () => api.listPrompts({}),
  });
  const aiQuery = useQuery({
    queryKey: ["ai-config"],
    queryFn: () => api.getAiConfig({}),
  });

  const categories: Category[] = categoriesQuery.data?.categories ?? [];
  const prompts: Prompt[] = promptsQuery.data?.prompts ?? [];
  const aiConfig: AiConfig | undefined = aiQuery.data;

  // ---- prompt form state ----
  const formRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [description, setDescription] = useState("");
  const [promptText, setPromptText] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);
  const [pickedImage, setPickedImage] = useState<PickedImage | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState(false);
  const [previewCopied, setPreviewCopied] = useState(false);

  // ---- category state ----
  const [newCategory, setNewCategory] = useState("");
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // ---- list state ----
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>("all"); // all | favorites | category id as string
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  // ---- AI form state (synced from server once loaded, user edits after) ----
  const [aiTouched, setAiTouched] = useState(false);
  const [aiProvider, setAiProvider] = useState("gemini");
  const [aiModel, setAiModel] = useState("");
  const [aiKeyInput, setAiKeyInput] = useState("");
  const [aiClearKey, setAiClearKey] = useState(false);
  const [aiAnalyze, setAiAnalyze] = useState(true);
  const [aiCreateFromImage, setAiCreateFromImage] = useState(true);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSavedNote, setAiSavedNote] = useState(false);

  const invalidatePrompts = () => {
    void queryClient.invalidateQueries({ queryKey: ["prompts"] });
    void queryClient.invalidateQueries({ queryKey: ["categories"] });
  };

  const createPrompt = useMutation({
    mutationFn: async (input: {
      title: string;
      categoryId: number;
      description: string;
      promptText: string;
      isFavorite: boolean;
      image: PickedImage | null;
    }) => await api.createPrompt(input),
    onSuccess: () => {
      invalidatePrompts();
      resetForm();
      setSavedNote(true);
    },
    onError: (error) =>
      setFormError(
        error instanceof Error ? error.message : "Não foi possível salvar o prompt.",
      ),
  });

  const updatePrompt = useMutation({
    mutationFn: async (input: {
      id: number;
      title: string;
      categoryId: number;
      description: string;
      promptText: string;
      isFavorite: boolean;
      image: PickedImage | null;
      removeImage: boolean;
    }) => await api.updatePrompt(input),
    onSuccess: () => {
      invalidatePrompts();
      resetForm();
      setSavedNote(true);
    },
    onError: (error) =>
      setFormError(
        error instanceof Error ? error.message : "Não foi possível salvar o prompt.",
      ),
  });

  const addCategory = useMutation({
    mutationFn: async (catName: string) => await api.addCategory({ name: catName }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
      setNewCategory("");
      setCategoryError(null);
    },
    onError: (error) =>
      setCategoryError(
        error instanceof Error ? error.message : "Não foi possível adicionar a categoria.",
      ),
  });

  const deleteCategory = useMutation({
    mutationFn: async (id: number) => await api.deleteCategory({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
      setCategoryError(null);
    },
    onError: (error) =>
      setCategoryError(
        error instanceof Error ? error.message : "Não foi possível excluir a categoria.",
      ),
  });

  const deletePrompt = useMutation({
    mutationFn: async (id: number) => await api.deletePrompt({ id }),
    onSuccess: () => {
      invalidatePrompts();
      setConfirmDeleteId(null);
    },
    onError: () => setConfirmDeleteId(null),
  });

  const toggleFavorite = useMutation({
    mutationFn: async (input: { id: number; isFavorite: boolean }) =>
      await api.toggleFavorite(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["prompts"] });
    },
  });

  const registerCopy = useMutation({
    mutationFn: async (id: number) => await api.registerCopy({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["prompts"] });
    },
  });

  const saveAi = useMutation({
    mutationFn: async () =>
      await api.saveAiConfig({
        provider: aiProvider === "openai" ? "openai" : "gemini",
        model: aiModel.trim(),
        apiKey: aiKeyInput.trim(),
        clearKey: aiClearKey,
        analyzePhotoEnabled: aiAnalyze,
        createFromImageEnabled: aiCreateFromImage,
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["ai-config"] });
      setAiKeyInput("");
      setAiClearKey(false);
      setAiSavedNote(true);
      setAiError(null);
    },
    onError: (error) =>
      setAiError(
        error instanceof Error ? error.message : "Não foi possível salvar a configuração.",
      ),
  });

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setCategoryName("");
    setDescription("");
    setPromptText("");
    setIsFavorite(false);
    setPickedImage(null);
    setExistingImageUrl(null);
    setRemoveImage(false);
    setFormError(null);
    setPreviewCopied(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function startEdit(prompt: Prompt) {
    setEditingId(prompt.id);
    setTitle(prompt.title);
    setCategoryName(prompt.categoryName);
    setDescription(prompt.description);
    setPromptText(prompt.promptText);
    setIsFavorite(prompt.isFavorite);
    setPickedImage(null);
    setExistingImageUrl(prompt.imageUrl);
    setRemoveImage(false);
    setFormError(null);
    setSavedNote(false);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleImagePick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFormError("Escolha um arquivo de imagem (PNG ou JPG).");
      return;
    }
    try {
      const { dataBase64, mimeType } = await fileToBase64(file);
      setPickedImage({ dataBase64, mimeType });
      setRemoveImage(false);
      setFormError(null);
    } catch {
      setFormError("Não foi possível ler essa imagem. Tente outra.");
    }
  }

  async function resolveCategoryId(): Promise<number> {
    const wanted = categoryName.trim();
    const found = categories.find(
      (c) => c.name.toLocaleLowerCase("pt-BR") === wanted.toLocaleLowerCase("pt-BR"),
    );
    if (found) return found.id;
    const created = await api.addCategory({ name: wanted });
    void queryClient.invalidateQueries({ queryKey: ["categories"] });
    return created.id;
  }

  async function handleSubmit() {
    setFormError(null);
    setSavedNote(false);
    if (!title.trim()) {
      setFormError("Dê um título ao prompt.");
      return;
    }
    if (!categoryName.trim()) {
      setFormError("Escreva a categoria do prompt.");
      return;
    }
    if (!promptText.trim()) {
      setFormError("Cole o texto do prompt — é ele que a cliente vai copiar.");
      return;
    }
    try {
      const categoryId = await resolveCategoryId();
      const base = {
        title: title.trim(),
        categoryId,
        description: description.trim(),
        promptText: promptText.trim(),
        isFavorite,
        image: pickedImage,
      };
      if (editingId !== null) {
        updatePrompt.mutate({ id: editingId, ...base, removeImage });
      } else {
        createPrompt.mutate(base);
      }
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Não foi possível salvar o prompt.",
      );
    }
  }

  function handleAddCategory() {
    setCategoryError(null);
    if (!newCategory.trim()) {
      setCategoryError("Escreva o nome da nova categoria.");
      return;
    }
    addCategory.mutate(newCategory.trim());
  }

  async function handlePreviewCopy() {
    if (!promptText.trim()) return;
    const ok = await copyText(promptText);
    if (ok) {
      setPreviewCopied(true);
      window.setTimeout(() => setPreviewCopied(false), 2000);
    }
  }

  function syncAiFromServer() {
    if (!aiConfig) return;
    setAiProvider(aiConfig.provider);
    setAiModel(aiConfig.model);
    setAiAnalyze(aiConfig.analyzePhotoEnabled);
    setAiCreateFromImage(aiConfig.createFromImageEnabled);
    setAiKeyInput("");
    setAiClearKey(false);
    setAiTouched(true);
  }

  const filteredPrompts = useMemo(() => {
    let list = prompts;
    if (filter === "favorites") list = list.filter((p) => p.isFavorite);
    else if (filter !== "all") list = list.filter((p) => String(p.categoryId) === filter);
    const q = search.trim().toLocaleLowerCase("pt-BR");
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLocaleLowerCase("pt-BR").includes(q) ||
          p.categoryName.toLocaleLowerCase("pt-BR").includes(q) ||
          p.promptText.toLocaleLowerCase("pt-BR").includes(q),
      );
    }
    return list;
  }, [prompts, filter, search]);

  const totalCopies = useMemo(
    () => prompts.reduce((sum, p) => sum + p.copies, 0),
    [prompts],
  );
  const favoriteCount = useMemo(
    () => prompts.filter((p) => p.isFavorite).length,
    [prompts],
  );

  const saving = createPrompt.isPending || updatePrompt.isPending;
  const previewSrc = pickedImage
    ? `data:${pickedImage.mimeType};base64,${pickedImage.dataBase64}`
    : !removeImage
      ? existingImageUrl
      : null;

  const loading =
    categoriesQuery.isPending || promptsQuery.isPending || aiQuery.isPending;
  const loadError =
    categoriesQuery.error ?? promptsQuery.error ?? aiQuery.error;

  // Initialize the AI form from the server the first time it loads.
  if (aiConfig && !aiTouched) {
    syncAiFromServer();
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-4xl px-4 pb-16 pt-6 sm:px-6 md:max-w-5xl lg:max-w-[1600px]">
        {/* Brand strip */}
        <div className="flex items-center gap-3 border-b border-[var(--border)] pb-4">
          <span className="accent-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
            <Wand2 className="h-5 w-5 text-white" aria-hidden />
          </span>
          <div>
            <p className="font-display text-base font-bold leading-tight">
              Magic <span className="text-gradient">Prompts</span>
            </p>
            <p className="text-xs lg:text-sm text-[var(--dim)]">
              Admin — acervo de engenharia de prompts
            </p>
          </div>
          <span className="ml-auto hidden text-xs lg:text-sm text-[var(--dim)] sm:block">
            Só você vê esta tela
          </span>
        </div>

        <div ref={formRef} className="scroll-mt-6">
          <p className="mt-8 text-xs lg:text-sm font-semibold uppercase tracking-[0.2em] text-[var(--accent)]">
            — Acervo de engenharia de prompts
          </p>
          <h1 className="font-display mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {editingId !== null ? (
              <>
                Editar <span className="text-gradient">prompt</span>
              </>
            ) : (
              <>
                Prompts para <span className="text-gradient">destravar</span>{" "}
                ideias.
              </>
            )}
          </h1>
          <p className="mt-2 max-w-xl text-sm lg:text-base text-[var(--dim)]">
            Uma coleção visual de prompts testados para criação de fotografias,
            modelos, artesanatos, marcas e cenários hiper-realistas. Cadastre a
            foto, cole o texto — e a cliente copia do outro lado.
          </p>
        </div>

        {loading ? (
          <p className="mt-10 flex items-center gap-2 text-sm lg:text-base text-[var(--dim)]">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Carregando…
          </p>
        ) : loadError ? (
          <p className="mt-10 text-sm lg:text-base text-[var(--danger)]">
            Não foi possível carregar os dados. Feche e abra o painel de novo.
          </p>
        ) : (
          <>
            {/* Stats */}
            <div className="mt-6 grid grid-cols-3 gap-3">
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <p className="font-display text-2xl font-extrabold">{prompts.length}</p>
                <p className="text-xs lg:text-sm text-[var(--dim)]">prompts cadastrados</p>
              </div>
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <p className="font-display text-2xl font-extrabold">{favoriteCount}</p>
                <p className="text-xs lg:text-sm text-[var(--dim)]">favoritos</p>
              </div>
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <p className="font-display text-2xl font-extrabold">{totalCopies}</p>
                <p className="text-xs lg:text-sm text-[var(--dim)]">cópias do texto</p>
              </div>
            </div>

            {/* ---------- Prompt form + live preview ---------- */}
            <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
              <section
                aria-label={editingId !== null ? "Editar prompt" : "Cadastrar novo prompt"}
                className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7"
              >
                <h2 className="font-display text-lg font-bold">
                  {editingId !== null ? "Editar prompt" : "Cadastrar novo prompt"}
                </h2>

                <div className="mt-5">
                  <span className={labelCls}>Foto do prompt</span>
                  <p className="mb-2 text-xs lg:text-sm text-[var(--dim)]">
                    É a foto que a cliente vê para saber do que o prompt se trata.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="accent-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm lg:text-base font-semibold text-white"
                    >
                      <Upload className="h-4 w-4" aria-hidden />
                      Escolher foto
                    </button>
                    {previewSrc ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPickedImage(null);
                          if (editingId !== null) setRemoveImage(true);
                          else setExistingImageUrl(null);
                          if (fileInputRef.current) fileInputRef.current.value = "";
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs lg:text-sm text-[var(--dim)] hover:text-[var(--text)]"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                        Remover foto
                      </button>
                    ) : (
                      <span className="text-xs lg:text-sm text-[var(--dim)]">
                        Nenhuma foto escolhida
                      </span>
                    )}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      aria-label="Escolher foto do prompt"
                      className="hidden"
                      onChange={handleImagePick}
                    />
                  </div>
                </div>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prompt-title" className={labelCls}>
                      Título
                    </label>
                    <input
                      id="prompt-title"
                      {...FIELDS.createPrompt.title}
                      className={inputCls}
                      placeholder="Ex.: Foto de produto em fundo mágico"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div>
                    <label htmlFor="prompt-category" className={labelCls}>
                      Categoria
                    </label>
                    <input
                      id="prompt-category"
                      {...FIELDS.addCategory.name}
                      className={inputCls}
                      placeholder="Ex.: Artesanato"
                      value={categoryName}
                      onChange={(e) => setCategoryName(e.target.value)}
                      list="prompt-category-suggestions"
                    />
                    <datalist id="prompt-category-suggestions">
                      {categories.map((c) => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="mt-4">
                  <label htmlFor="prompt-description" className={labelCls}>
                    Descrição curta (opcional)
                  </label>
                  <input
                    id="prompt-description"
                    {...FIELDS.createPrompt.description}
                    className={inputCls}
                    placeholder="Uma frase sobre o que esse prompt cria..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                <div className="mt-4">
                  <label htmlFor="prompt-text" className={labelCls}>
                    Texto do prompt
                  </label>
                  <textarea
                    id="prompt-text"
                    {...FIELDS.createPrompt.promptText}
                    className="min-h-40 w-full rounded-3xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 font-mono text-sm lg:text-base text-[var(--text)] placeholder:text-[var(--dim)] outline-none focus:border-[var(--accent-violet)]"
                    placeholder="Cole aqui o texto completo do prompt — é esse texto que a cliente vai copiar e colar..."
                    value={promptText}
                    onChange={(e) => setPromptText(e.target.value)}
                  />
                </div>

                <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-sm lg:text-base">
                  <input
                    type="checkbox"
                    checked={isFavorite}
                    onChange={(e) => setIsFavorite(e.target.checked)}
                    className="h-5 w-5 accent-[#ec4899]"
                  />
                  Marcar como favorito (aparece no filtro Favoritos da cliente)
                </label>

                {formError && (
                  <p role="alert" className="mt-4 text-sm lg:text-base text-[var(--danger)]">
                    {formError}
                  </p>
                )}
                {savedNote && !formError && (
                  <p className="mt-4 flex items-center gap-1.5 text-sm lg:text-base text-emerald-400">
                    <Check className="h-4 w-4" aria-hidden />
                    Prompt salvo! Ele já aparece na coleção abaixo.
                  </p>
                )}

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={saving}
                    className="accent-gradient inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm lg:text-base font-bold text-white disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
                    {editingId !== null ? "Salvar alterações" : "Salvar prompt"}
                  </button>
                  {editingId !== null && (
                    <button
                      type="button"
                      onClick={resetForm}
                      className="rounded-full border border-[var(--border)] px-5 py-2.5 text-sm lg:text-base text-[var(--dim)] hover:text-[var(--text)]"
                    >
                      Cancelar edição
                    </button>
                  )}
                </div>
              </section>

              {/* Live preview — exactly how the client sees the card */}
              <aside
                aria-label="Prévia de como a cliente vê o prompt"
                className="h-fit rounded-3xl border border-dashed border-[var(--border)] p-4 lg:sticky lg:top-6"
              >
                <p className="mb-3 flex items-center gap-1.5 text-xs lg:text-sm font-semibold uppercase tracking-wide text-[var(--dim)]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  Como a cliente vai ver
                </p>
                <article className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
                  {previewSrc ? (
                    <img
                      src={previewSrc}
                      alt="Prévia da foto do prompt"
                      className="aspect-[4/3] w-full object-cover"
                    />
                  ) : (
                    <div className="flex aspect-[4/3] w-full flex-col items-center justify-center gap-2 bg-[var(--surface-2)] text-[var(--dim)]">
                      <ImagePlus className="h-8 w-8" aria-hidden />
                      <span className="px-4 text-center text-xs lg:text-sm">
                        A foto aparece aqui, em cima
                      </span>
                    </div>
                  )}
                  <div className="p-4">
                    <h3 className="font-display text-base font-bold leading-snug">
                      {title.trim() || "Título do prompt"}
                    </h3>
                    <p className="mt-0.5 text-xs lg:text-sm font-medium uppercase tracking-wide text-[var(--accent)]">
                      {categoryName.trim() || "Categoria"}
                    </p>
                    {description.trim() && (
                      <p className="mt-2 text-sm lg:text-base text-[var(--dim)]">
                        {description.trim()}
                      </p>
                    )}
                    <div className="mt-3 max-h-32 overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-3">
                      <p className="whitespace-pre-wrap font-mono text-xs lg:text-sm leading-relaxed">
                        {promptText.trim() ||
                          "O texto do prompt aparece aqui embaixo, pronto pra copiar..."}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handlePreviewCopy}
                      disabled={!promptText.trim()}
                      className="accent-gradient mt-4 inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm lg:text-base font-bold text-white disabled:opacity-50"
                    >
                      {previewCopied ? (
                        <Check className="h-4 w-4" aria-hidden />
                      ) : (
                        <Copy className="h-4 w-4" aria-hidden />
                      )}
                      {previewCopied ? "Copiado!" : "Copiar prompt"}
                    </button>
                  </div>
                </article>
              </aside>
            </div>

            {/* ---------- Categories ---------- */}
            <section aria-label="Categorias" className="mt-12">
              <h2 className="font-display text-xl font-extrabold tracking-tight">
                Categorias
              </h2>
              <p className="mt-1 text-sm lg:text-base text-[var(--dim)]">
                São as mesmas da tela da cliente: Fotografia, Conteúdo, Marca,
                Produto e Artesanato — e você pode adicionar outras.
              </p>
              <div className="mt-4 flex gap-2">
                <label htmlFor="new-category" className="sr-only">
                  Nova categoria
                </label>
                <input
                  id="new-category"
                  {...FIELDS.addCategory.name}
                  className={inputCls}
                  placeholder="Nova categoria (ex.: Datas Comemorativas)"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleAddCategory();
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddCategory}
                  disabled={addCategory.isPending}
                  className="accent-gradient inline-flex shrink-0 items-center gap-1.5 rounded-full px-5 py-2.5 text-sm lg:text-base font-bold text-white disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" aria-hidden />
                  Adicionar
                </button>
              </div>
              {categoryError && (
                <p role="alert" className="mt-3 text-sm lg:text-base text-[var(--danger)]">
                  {categoryError}
                </p>
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {categories.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)] py-1.5 pl-4 pr-1.5 text-sm lg:text-base"
                  >
                    {c.name}
                    <span className="text-xs lg:text-sm text-[var(--dim)]">
                      {c.promptCount > 0
                        ? c.promptCount === 1
                          ? "· 1 prompt"
                          : `· ${c.promptCount} prompts`
                        : ""}
                    </span>
                    <button
                      type="button"
                      aria-label={`Excluir categoria ${c.name}`}
                      onClick={() => deleteCategory.mutate(c.id)}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-[var(--dim)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </span>
                ))}
                {categories.length === 0 && (
                  <p className="text-sm lg:text-base text-[var(--dim)]">
                    Nenhuma categoria ainda. Adicione a primeira acima.
                  </p>
                )}
              </div>
            </section>

            {/* ---------- AI / API ---------- */}
            <section
              aria-label="Inteligência Artificial e API"
              className="mt-12 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7"
            >
              <div className="flex flex-wrap items-center gap-3">
                <span className="accent-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
                  <Bot className="h-5 w-5 text-white" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-lg font-bold leading-tight">
                    Inteligência Artificial — API do aplicativo
                  </h2>
                  <p className="text-xs lg:text-sm text-[var(--dim)]">
                    Uma chave só, para todos os recursos de IA da WiseMesk
                  </p>
                </div>
                <span
                  className={`ml-auto rounded-full px-3 py-1.5 text-xs font-bold ${
                    aiConfig?.status === "configured"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : "bg-amber-500/15 text-amber-300"
                  }`}
                >
                  {aiConfig?.status === "configured"
                    ? "API cadastrada"
                    : "Aguardando cadastro da API"}
                </span>
              </div>

              <p className="mt-4 text-sm lg:text-base leading-relaxed text-[var(--dim)]">
                Quando você cadastrar a chave da API aqui, ela passa a valer
                para o aplicativo inteiro: é ela que liga o{" "}
                <strong className="text-[var(--text)]">Analisar Foto com IA</strong>{" "}
                e o{" "}
                <strong className="text-[var(--text)]">
                  Criar Prompt com Imagem
                </strong>{" "}
                do Magic Prompts — e os demais recursos de IA das outras
                ferramentas. Enquanto a chave não é cadastrada, esses botões
                ficam aguardando, e a biblioteca de prompts funciona normalmente
                com copiar e colar.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="ai-provider" className={labelCls}>
                    Provedor da IA
                  </label>
                  <select
                    id="ai-provider"
                    className={inputCls}
                    value={aiProvider}
                    onChange={(e) => {
                      setAiProvider(e.target.value);
                      setAiSavedNote(false);
                    }}
                  >
                    <option value="gemini">Google Gemini</option>
                    <option value="openai">OpenAI (ChatGPT)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="ai-model" className={labelCls}>
                    Modelo (opcional)
                  </label>
                  <input
                    id="ai-model"
                    {...FIELDS.saveAiConfig.model}
                    className={inputCls}
                    placeholder={
                      aiProvider === "openai"
                        ? "Ex.: gpt-4o-mini"
                        : "Ex.: gemini-2.0-flash"
                    }
                    value={aiModel}
                    onChange={(e) => {
                      setAiModel(e.target.value);
                      setAiSavedNote(false);
                    }}
                  />
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="ai-key" className={labelCls}>
                  <span className="inline-flex items-center gap-1.5">
                    <KeyRound className="h-4 w-4" aria-hidden />
                    Chave da API
                  </span>
                </label>
                <input
                  id="ai-key"
                  type="password"
                  autoComplete="off"
                  {...FIELDS.saveAiConfig.apiKey}
                  className={inputCls}
                  placeholder={
                    aiConfig?.hasKey && !aiClearKey
                      ? `Chave salva: ${aiConfig.maskedKey ?? ""} — digite só para trocar`
                      : "Cole aqui a chave da API"
                  }
                  value={aiKeyInput}
                  onChange={(e) => {
                    setAiKeyInput(e.target.value);
                    setAiSavedNote(false);
                  }}
                />
                <p className="mt-1.5 text-xs lg:text-sm text-[var(--dim)]">
                  A chave fica guardada no servidor e nunca aparece inteira na
                  tela — só os 4 últimos caracteres.
                </p>
                {aiConfig?.hasKey && (
                  <label className="mt-2 flex cursor-pointer items-center gap-2.5 text-sm lg:text-base">
                    <input
                      type="checkbox"
                      checked={aiClearKey}
                      onChange={(e) => setAiClearKey(e.target.checked)}
                      className="h-5 w-5 accent-[#ec4899]"
                    />
                    Remover a chave salva (os recursos de IA voltam a aguardar)
                  </label>
                )}
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                  <p className="flex items-center gap-2 text-sm lg:text-base font-semibold">
                    <ScanSearch className="h-4 w-4 text-[var(--accent)]" aria-hidden />
                    Analisar Foto com IA
                  </p>
                  <p className="mt-1 text-xs lg:text-sm leading-relaxed text-[var(--dim)]">
                    {aiConfig?.status === "configured"
                      ? "Pronto para ativar com a API cadastrada."
                      : "Aguardando a API — a cliente envia uma foto e a IA extrai o prompt dela."}
                  </p>
                  <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm lg:text-base">
                    <input
                      type="checkbox"
                      checked={aiAnalyze}
                      onChange={(e) => {
                        setAiAnalyze(e.target.checked);
                        setAiSavedNote(false);
                      }}
                      className="h-5 w-5 accent-[#ec4899]"
                    />
                    Ativar quando a API estiver cadastrada
                  </label>
                </div>
                <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
                  <p className="flex items-center gap-2 text-sm lg:text-base font-semibold">
                    <Wand2 className="h-4 w-4 text-[var(--accent)]" aria-hidden />
                    Criar Prompt com Imagem
                  </p>
                  <p className="mt-1 text-xs lg:text-sm leading-relaxed text-[var(--dim)]">
                    {aiConfig?.status === "configured"
                      ? "Pronto para ativar com a API cadastrada."
                      : "Aguardando a API — gera o texto do prompt a partir de qualquer foto."}
                  </p>
                  <label className="mt-3 flex cursor-pointer items-center gap-2.5 text-sm lg:text-base">
                    <input
                      type="checkbox"
                      checked={aiCreateFromImage}
                      onChange={(e) => {
                        setAiCreateFromImage(e.target.checked);
                        setAiSavedNote(false);
                      }}
                      className="h-5 w-5 accent-[#ec4899]"
                    />
                    Ativar quando a API estiver cadastrada
                  </label>
                </div>
              </div>

              {aiError && (
                <p role="alert" className="mt-4 text-sm lg:text-base text-[var(--danger)]">
                  {aiError}
                </p>
              )}
              {aiSavedNote && !aiError && (
                <p className="mt-4 flex items-center gap-1.5 text-sm lg:text-base text-emerald-400">
                  <Check className="h-4 w-4" aria-hidden />
                  Configuração salva!
                  {aiConfig?.status === "configured"
                    ? " A API está cadastrada e vale para o aplicativo inteiro."
                    : ""}
                </p>
              )}

              <button
                type="button"
                onClick={() => {
                  setAiError(null);
                  setAiSavedNote(false);
                  saveAi.mutate();
                }}
                disabled={saveAi.isPending}
                className="accent-gradient mt-6 inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm lg:text-base font-bold text-white disabled:opacity-60"
              >
                {saveAi.isPending && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                )}
                Salvar configuração da IA
              </button>
            </section>

            {/* ---------- Registered prompts ---------- */}
            <section aria-label="Prompts cadastrados" className="mt-12">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-extrabold tracking-tight">
                  Prompts cadastrados
                  {prompts.length > 0 && (
                    <span className="ml-2 text-sm lg:text-base font-medium text-[var(--dim)]">
                      {prompts.length}
                    </span>
                  )}
                </h2>
                <div className="relative w-full sm:w-72">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dim)]"
                    aria-hidden
                  />
                  <input
                    aria-label="Buscar prompt"
                    className={`${inputCls} pl-10`}
                    placeholder="Buscar por título, categoria ou palavra do prompt..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filtrar prompts">
                <button
                  type="button"
                  aria-pressed={filter === "all"}
                  onClick={() => setFilter("all")}
                  className={`rounded-full px-4 py-2 text-sm font-semibold ${
                    filter === "all"
                      ? "accent-gradient text-white"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)] hover:text-[var(--text)]"
                  }`}
                >
                  Todos os prompts
                </button>
                <button
                  type="button"
                  aria-pressed={filter === "favorites"}
                  onClick={() => setFilter("favorites")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ${
                    filter === "favorites"
                      ? "accent-gradient text-white"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)] hover:text-[var(--text)]"
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" aria-hidden />
                  Favoritos
                </button>
                {categories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={filter === String(c.id)}
                    onClick={() => setFilter(String(c.id))}
                    className={`rounded-full px-4 py-2 text-sm font-semibold ${
                      filter === String(c.id)
                        ? "accent-gradient text-white"
                        : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)] hover:text-[var(--text)]"
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>

              {filteredPrompts.length > 0 ? (
                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  {filteredPrompts.map((p) => (
                    <PromptCard
                      key={p.id}
                      prompt={p}
                      onEdit={startEdit}
                      onDeleteRequest={(id) => setConfirmDeleteId(id)}
                      onConfirmDelete={(id) => deletePrompt.mutate(id)}
                      confirmDelete={confirmDeleteId === p.id}
                      onCancelDelete={() => setConfirmDeleteId(null)}
                      onToggleFavorite={(prompt) =>
                        toggleFavorite.mutate({
                          id: prompt.id,
                          isFavorite: !prompt.isFavorite,
                        })
                      }
                      onCopied={(id) => registerCopy.mutate(id)}
                      deleting={deletePrompt.isPending}
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-5 rounded-3xl border border-dashed border-[var(--border)] px-5 py-10 text-center">
                  <span className="accent-gradient mx-auto flex h-12 w-12 items-center justify-center rounded-2xl">
                    <Sparkles className="h-6 w-6 text-white" aria-hidden />
                  </span>
                  <p className="font-display mt-4 font-bold">
                    {prompts.length === 0
                      ? "Nenhum prompt disponível no momento"
                      : "Nenhum prompt encontrado"}
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-sm lg:text-base text-[var(--dim)]">
                    {prompts.length === 0
                      ? "A biblioteca está limpa e pronta para receber novos prompts pelo administrador! Cadastre o primeiro no formulário acima: foto em cima, texto do prompt embaixo."
                      : "Tente outra busca ou outro filtro de categoria."}
                  </p>
                </div>
              )}
            </section>
          </>
        )}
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
        <div className="sticky top-0 z-50 flex items-center gap-3 border-b border-white/10 bg-black/95 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm lg:text-base font-bold text-white hover:bg-white/10"
          >
            ← Voltar
          </button>
          <span className="text-xs lg:text-sm font-bold uppercase tracking-wider text-white/60">
            WiseMagic
          </span>
        </div>
      ) : null}
      <AppInner />
    </QueryClientProvider>
  );
}
