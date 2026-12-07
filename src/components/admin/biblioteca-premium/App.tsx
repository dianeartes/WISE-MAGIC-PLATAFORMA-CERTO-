import "./theme.css";
import { useMemo, useRef, useState, type ChangeEvent } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "../../../lib/space-client";
import {
Check,
ExternalLink,
ImagePlus,
Loader2,
Pencil,
Plus,
Search,
Sparkles,
Trash2,
Upload,
X,
} from "lucide-react";
import {
SafeAreaTopScrim,
fileToBase64,
setFailureNoticeText,
} from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../../../server/apps/biblioteca-premium/actions";

setFailureNoticeText((error) => {
  if (error instanceof Error && error.message) return error.message;
  return "Algo deu errado. Tente de novo.";
});

const FIELDS = actionFields<typeof Actions>();

type Project = ApiResponse<typeof api, "listProjects">["projects"][number];
type Category = ApiResponse<typeof api, "listCategories">["categories"][number];

type PickedImage = { dataBase64: string; mimeType: string };

const inputCls =
  "w-full rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5 text-sm lg:text-base text-[var(--text)] placeholder:text-[var(--dim)] outline-none focus:border-[var(--accent-violet)]";
const labelCls = "mb-1.5 block text-sm lg:text-base font-semibold text-[var(--text)]";

function LinkChip({ href, label }: { href: string; label: string }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 text-xs lg:text-sm text-[var(--dim)] hover:text-[var(--text)]"
    >
      <ExternalLink className="h-3 w-3" aria-hidden />
      {label}
    </a>
  );
}

function AppInner() {
  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.listCategories({}),
  });
  const projectsQuery = useQuery({
    queryKey: ["projects"],
    queryFn: () => api.listProjects({}),
  });

  const categories: Category[] = categoriesQuery.data?.categories ?? [];
  const projects: Project[] = projectsQuery.data?.projects ?? [];

  // ---- project form state ----
  const formRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [description, setDescription] = useState("");
  const [driveMolde, setDriveMolde] = useState("");
  const [driveArtes, setDriveArtes] = useState("");
  const [driveDivulgacao, setDriveDivulgacao] = useState("");
  const [youtube, setYoutube] = useState("");
  const [pickedImage, setPickedImage] = useState<PickedImage | null>(null);
  const [existingImageUrl, setExistingImageUrl] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState(false);

  // ---- category state ----
  const [newCategory, setNewCategory] = useState("");
  const [categoryError, setCategoryError] = useState<string | null>(null);

  // ---- list state ----
  const [search, setSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["projects"] });
    void queryClient.invalidateQueries({ queryKey: ["categories"] });
  };

  const createProject = useMutation({
    mutationFn: async (input: {
      name: string;
      categoryId: number;
      description: string;
      driveMoldeUrl: string;
      driveArtesUrl: string;
      driveDivulgacaoUrl: string;
      youtubeUrl: string;
      image: PickedImage | null;
    }) => await api.createProject(input),
    onSuccess: () => {
      invalidate();
      resetForm();
      setSavedNote(true);
    },
    onError: (error) =>
      setFormError(
        error instanceof Error ? error.message : "Não foi possível salvar o projeto.",
      ),
  });

  const updateProject = useMutation({
    mutationFn: async (input: {
      id: number;
      name: string;
      categoryId: number;
      description: string;
      driveMoldeUrl: string;
      driveArtesUrl: string;
      driveDivulgacaoUrl: string;
      youtubeUrl: string;
      image: PickedImage | null;
      removeImage: boolean;
    }) => await api.updateProject(input),
    onSuccess: () => {
      invalidate();
      resetForm();
      setSavedNote(true);
    },
    onError: (error) =>
      setFormError(
        error instanceof Error ? error.message : "Não foi possível salvar o projeto.",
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

  const deleteProject = useMutation({
    mutationFn: async (id: number) => await api.deleteProject({ id }),
    onSuccess: () => {
      invalidate();
      setConfirmDeleteId(null);
      if (editingId !== null) resetForm();
    },
    onError: () => setConfirmDeleteId(null),
  });

  function resetForm() {
    setEditingId(null);
    setName("");
    setCategoryName("");
    setDescription("");
    setDriveMolde("");
    setDriveArtes("");
    setDriveDivulgacao("");
    setYoutube("");
    setPickedImage(null);
    setExistingImageUrl(null);
    setRemoveImage(false);
    setFormError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function startEdit(project: Project) {
    setEditingId(project.id);
    setName(project.name);
    setCategoryName(project.categoryName);
    setDescription(project.description);
    setDriveMolde(project.driveMoldeUrl);
    setDriveArtes(project.driveArtesUrl);
    setDriveDivulgacao(project.driveDivulgacaoUrl);
    setYoutube(project.youtubeUrl);
    setPickedImage(null);
    setExistingImageUrl(project.imageUrl);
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
    if (!name.trim()) {
      setFormError("Dê um nome ao projeto.");
      return;
    }
    if (!categoryName.trim()) {
      setFormError("Escreva a categoria do projeto.");
      return;
    }
    try {
      const categoryId = await resolveCategoryId();
      const base = {
        name: name.trim(),
        categoryId,
        description: description.trim(),
        driveMoldeUrl: driveMolde.trim(),
        driveArtesUrl: driveArtes.trim(),
        driveDivulgacaoUrl: driveDivulgacao.trim(),
        youtubeUrl: youtube.trim(),
        image: pickedImage,
      };
      if (editingId !== null) {
        updateProject.mutate({ id: editingId, ...base, removeImage });
      } else {
        createProject.mutate(base);
      }
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : "Não foi possível salvar o projeto.",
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

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("pt-BR");
    if (!q) return projects;
    return projects.filter(
      (p) =>
        p.name.toLocaleLowerCase("pt-BR").includes(q) ||
        p.categoryName.toLocaleLowerCase("pt-BR").includes(q),
    );
  }, [projects, search]);

  const saving = createProject.isPending || updateProject.isPending;
  const previewSrc = pickedImage
    ? `data:${pickedImage.mimeType};base64,${pickedImage.dataBase64}`
    : !removeImage
      ? existingImageUrl
      : null;

  const loading = categoriesQuery.isPending || projectsQuery.isPending;
  const loadError = categoriesQuery.error ?? projectsQuery.error;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6 sm:px-6 md:max-w-5xl lg:max-w-[1600px]">
        {/* Brand strip from the reference screen */}
        <div className="flex items-center gap-3 border-b border-[var(--border)] pb-4">
          <span className="accent-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
            <Sparkles className="h-5 w-5 text-white" aria-hidden />
          </span>
          <div>
            <p className="text-base font-bold leading-tight">
              Biblioteca <span className="text-gradient">Premium</span>
            </p>
            <p className="text-xs lg:text-sm text-[var(--dim)]">
              Seus projetos, moldes e materiais
            </p>
          </div>
        </div>

        <div ref={formRef} className="scroll-mt-6">
          <h1 className="mt-8 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {editingId !== null ? (
              <>
                Editar <span className="text-gradient">projeto</span>
              </>
            ) : (
              <>
                Cadastrar <span className="text-gradient">novo projeto</span>
              </>
            )}
          </h1>
          <p className="mt-2 text-sm lg:text-base text-[var(--dim)]">
            Assim que salvar, o projeto aparece automaticamente na tela principal.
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
            {/* ---------- Project form ---------- */}
            <section
              aria-label={editingId !== null ? "Editar projeto" : "Cadastrar novo projeto"}
              className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7"
            >
              <span className={labelCls}>Imagem do projeto</span>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="accent-gradient inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm lg:text-base font-semibold text-white"
                >
                  <Upload className="h-4 w-4" aria-hidden />
                  Escolher Imagem
                </button>
                {previewSrc ? (
                  <>
                    <img
                      src={previewSrc}
                      alt="Imagem escolhida para o projeto"
                      className="h-14 w-14 rounded-xl border border-[var(--border)] object-cover"
                    />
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
                      Remover imagem
                    </button>
                  </>
                ) : (
                  <span className="text-xs lg:text-sm text-[var(--dim)]">
                    Nenhuma imagem escolhida (opcional)
                  </span>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  aria-label="Escolher imagem do projeto"
                  className="hidden"
                  onChange={handleImagePick}
                />
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="proj-name" className={labelCls}>
                    Nome
                  </label>
                  <input
                    id="proj-name"
                    {...FIELDS.createProject.name}
                    className={inputCls}
                    placeholder="Necessarie Masculina"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="proj-category" className={labelCls}>
                    Categoria
                  </label>
                  <input
                    id="proj-category"
                    {...FIELDS.addCategory.name}
                    className={inputCls}
                    placeholder="Escreva a categoria (ex.: Páscoa)"
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    list="category-suggestions"
                  />
                  <datalist id="category-suggestions">
                    {categories.map((c) => (
                      <option key={c.id} value={c.name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="proj-description" className={labelCls}>
                  Descrição
                </label>
                <textarea
                  id="proj-description"
                  {...FIELDS.createProject.description}
                  className="min-h-24 w-full rounded-3xl border border-[var(--border)] bg-[var(--surface-2)] px-4 py-3 text-sm lg:text-base text-[var(--text)] placeholder:text-[var(--dim)] outline-none focus:border-[var(--accent-violet)]"
                  placeholder="Uma breve descrição do projeto..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="proj-molde" className={labelCls}>
                    Link Google Drive — Molde
                  </label>
                  <input
                    id="proj-molde"
                    {...FIELDS.createProject.driveMoldeUrl}
                    className={inputCls}
                    placeholder="https://drive.google.com/..."
                    value={driveMolde}
                    onChange={(e) => setDriveMolde(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="proj-artes" className={labelCls}>
                    Link Google Drive — Artes
                  </label>
                  <input
                    id="proj-artes"
                    {...FIELDS.createProject.driveArtesUrl}
                    className={inputCls}
                    placeholder="https://drive.google.com/..."
                    value={driveArtes}
                    onChange={(e) => setDriveArtes(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="proj-divulgacao" className={labelCls}>
                    Link Google Drive — Divulgação
                  </label>
                  <input
                    id="proj-divulgacao"
                    {...FIELDS.createProject.driveDivulgacaoUrl}
                    className={inputCls}
                    placeholder="https://drive.google.com/..."
                    value={driveDivulgacao}
                    onChange={(e) => setDriveDivulgacao(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="proj-youtube" className={labelCls}>
                    Link YouTube — Vídeo
                  </label>
                  <input
                    id="proj-youtube"
                    {...FIELDS.createProject.youtubeUrl}
                    className={inputCls}
                    placeholder="https://youtube.com/..."
                    value={youtube}
                    onChange={(e) => setYoutube(e.target.value)}
                  />
                </div>
              </div>

              {formError && (
                <p role="alert" className="mt-4 text-sm lg:text-base text-[var(--danger)]">
                  {formError}
                </p>
              )}
              {savedNote && !formError && (
                <p className="mt-4 flex items-center gap-1.5 text-sm lg:text-base text-emerald-400">
                  <Check className="h-4 w-4" aria-hidden />
                  Projeto salvo! Ele já aparece na biblioteca.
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
                  {editingId !== null ? "Salvar alterações" : "Salvar projeto"}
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

            {/* ---------- Categories ---------- */}
            <section aria-label="Categorias" className="mt-12">
              <h2 className="text-xl font-extrabold tracking-tight">Categorias</h2>
              <p className="mt-1 text-sm lg:text-base text-[var(--dim)]">
                Adicione quantos nomes quiser — eles aparecem nos filtros da biblioteca.
              </p>
              <div className="mt-4 flex gap-2">
                <label htmlFor="new-category" className="sr-only">
                  Nova categoria
                </label>
                <input
                  id="new-category"
                  {...FIELDS.addCategory.name}
                  className={inputCls}
                  placeholder="Nova categoria (ex.: Femininas)"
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
                      {c.projectCount > 0
                        ? c.projectCount === 1
                          ? "· 1 projeto"
                          : `· ${c.projectCount} projetos`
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

            {/* ---------- Registered projects ---------- */}
            <section aria-label="Projetos cadastrados" className="mt-12">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-extrabold tracking-tight">
                  Projetos cadastrados
                  {projects.length > 0 && (
                    <span className="ml-2 text-sm lg:text-base font-medium text-[var(--dim)]">
                      {projects.length}
                    </span>
                  )}
                </h2>
                <div className="relative w-full sm:w-64">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--dim)]"
                    aria-hidden
                  />
                  <input
                    aria-label="Buscar projeto"
                    className={`${inputCls} pl-10`}
                    placeholder="Buscar projeto ou categoria"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {filteredProjects.map((p) => (
                  <article
                    key={p.id}
                    className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4"
                  >
                    <div className="flex items-center gap-4">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={`Imagem do projeto ${p.name}`}
                          className="h-12 w-12 shrink-0 rounded-2xl border border-[var(--border)] object-cover"
                        />
                      ) : (
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--dim)]">
                          <ImagePlus className="h-5 w-5" aria-hidden />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm lg:text-base font-extrabold uppercase tracking-wide">
                          {p.name}
                        </h3>
                        <p className="text-xs lg:text-sm text-[var(--dim)]">{p.categoryName}</p>
                        {(p.driveMoldeUrl ||
                          p.driveArtesUrl ||
                          p.driveDivulgacaoUrl ||
                          p.youtubeUrl) && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            <LinkChip href={p.driveMoldeUrl} label="Molde" />
                            <LinkChip href={p.driveArtesUrl} label="Artes" />
                            <LinkChip href={p.driveDivulgacaoUrl} label="Divulgação" />
                            <LinkChip href={p.youtubeUrl} label="Vídeo" />
                          </div>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-2">
                        <button
                          type="button"
                          aria-label={`Editar projeto ${p.name}`}
                          onClick={() => startEdit(p)}
                          className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--text)]"
                        >
                          <Pencil className="h-4 w-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          aria-label={`Excluir projeto ${p.name}`}
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] text-[var(--dim)] hover:text-[var(--danger)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    </div>
                    {confirmDeleteId === p.id && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
                        <p className="text-sm lg:text-base text-[var(--dim)]">
                          Excluir <strong className="text-[var(--text)]">{p.name}</strong>{" "}
                          da biblioteca?
                        </p>
                        <button
                          type="button"
                          onClick={() => deleteProject.mutate(p.id)}
                          disabled={deleteProject.isPending}
                          className="rounded-full bg-[var(--danger)] px-4 py-1.5 text-xs lg:text-sm font-bold text-white disabled:opacity-60"
                        >
                          Excluir
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-full border border-[var(--border)] px-4 py-1.5 text-xs lg:text-sm text-[var(--dim)] hover:text-[var(--text)]"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </article>
                ))}
                {filteredProjects.length === 0 && (
                  <p className="rounded-3xl border border-dashed border-[var(--border)] px-5 py-8 text-center text-sm lg:text-base text-[var(--dim)]">
                    {projects.length === 0
                      ? "Nenhum projeto cadastrado ainda. Cadastre o primeiro no formulário acima."
                      : "Nenhum projeto encontrado para essa busca."}
                  </p>
                )}
              </div>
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
