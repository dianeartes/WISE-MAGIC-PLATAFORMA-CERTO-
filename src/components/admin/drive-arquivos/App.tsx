import "./theme.css";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "../../../lib/space-client";
import {
fileToBase64,
setFailureNoticeText,
SafeAreaTopScrim,
} from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import {
Archive,
BarChart3,
Check,
Download,
Eye,
FileImage,
Folder,
FolderOpen,
HardDrive,
ImagePlus,
LayoutDashboard,
Pencil,
Plus,
Search,
Trash2,
Upload,
X,
} from "lucide-react";
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../../../server/apps/drive-arquivos/actions";

setFailureNoticeText((error) => {
  if (error instanceof Error && error.message) return error.message;
  return "Algo deu errado. Tente de novo.";
});

const FIELDS = actionFields<typeof Actions>();

type DriveFile = ApiResponse<typeof api, "listFiles">["files"][number];
type Category = ApiResponse<typeof api, "listCategories">["categories"][number];

function formatSize(bytes: number): string {
  if (bytes <= 0) return "0 KB";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(mb >= 100 ? 0 : 1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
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

function useDownloadFile() {
  return useMutation({
    mutationFn: (id: number) => api.registerDownload({ id }),
    onSuccess: (data) => {
      void saveDownload(data.url, data.name);
    },
  });
}

function FileVisual({
  file,
  className,
}: {
  file: DriveFile;
  className?: string;
}) {
  if (file.previewUrl) {
    return (
      <img
        src={file.previewUrl}
        alt={file.name}
        className={className ?? "h-full w-full object-cover"}
        loading="lazy"
      />
    );
  }
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 bg-[var(--surface-2)] text-[var(--dim)] ${className ?? "h-full w-full"}`}
      aria-label={file.name}
    >
      <Archive className="h-14 w-14" strokeWidth={1.4} />
      <span className="px-3 text-center text-xs lg:text-sm font-semibold tracking-wide uppercase">
        Pacote ZIP sem foto de capa
      </span>
    </div>
  );
}

function FileCard({
  file,
  onPreview,
  onEdit,
  onDelete,
}: {
  file: DriveFile;
  onPreview: (f: DriveFile) => void;
  onEdit: (f: DriveFile) => void;
  onDelete: (f: DriveFile) => void;
}) {
  const download = useDownloadFile();
  return (
    <article className="flex flex-col overflow-hidden rounded-[var(--radius)] border border-[var(--border)] bg-[var(--surface)]">
      <button
        type="button"
        onClick={() => onPreview(file)}
        aria-label={`Ver ${file.name}`}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-[var(--bg-deep)] p-0"
      >
        <FileVisual file={file} />
        {file.kind === "zip" && !file.hasCover && (
          <span className="absolute top-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[11px] lg:text-sm font-bold tracking-wide text-amber-300 uppercase">
            Sem capa
          </span>
        )}
      </button>
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-[var(--surface-3)] px-2.5 py-1 text-[10px] lg:text-sm font-bold tracking-wider text-[var(--accent)] uppercase">
            {file.categoryName}
          </span>
          <span className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[10px] lg:text-sm font-bold tracking-wider text-[var(--dim)] uppercase">
            {file.formatLabel}
          </span>
          <span className="ml-auto text-[11px] lg:text-sm text-[var(--dim)]">
            {formatSize(file.sizeBytes)}
          </span>
        </div>
        <h3 className="font-display text-[17px] leading-snug font-bold">
          {file.name}
        </h3>
        {file.description && (
          <p className="line-clamp-2 text-sm lg:text-base text-[var(--dim)]">
            {file.description}
          </p>
        )}
        <p className="flex items-center gap-1.5 text-xs lg:text-sm text-[var(--dim)]">
          <Download className="h-3.5 w-3.5" aria-hidden />
          {file.downloads}{" "}
          {file.downloads === 1 ? "download" : "downloads"}
        </p>
        <div className="mt-auto flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => download.mutate(file.id)}
            disabled={download.isPending}
            className="flex min-h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--orange)] px-4 text-sm lg:text-base font-extrabold tracking-wide text-white uppercase transition hover:bg-[var(--orange-dark)] disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden />
            Baixar
          </button>
          <button
            type="button"
            onClick={() => onPreview(file)}
            className="flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm lg:text-base font-bold text-[var(--text)] transition hover:bg-[var(--surface-3)]"
          >
            <Eye className="h-4 w-4" aria-hidden />
            Ver
          </button>
          <button
            type="button"
            onClick={() => onEdit(file)}
            aria-label={`Editar ${file.name}`}
            className="flex min-h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--dim)] transition hover:text-[var(--text)]"
          >
            <Pencil className="h-4 w-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => onDelete(file)}
            aria-label={`Excluir ${file.name}`}
            className="flex min-h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--dim)] transition hover:text-[var(--danger)]"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>
    </article>
  );
}

function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:rounded-3xl ${
          wide ? "sm:max-w-2xl" : "sm:max-w-md"
        }`}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--dim)] hover:text-[var(--text)]"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PreviewModal({
  file,
  onClose,
}: {
  file: DriveFile;
  onClose: () => void;
}) {
  const download = useDownloadFile();
  return (
    <Modal title={file.name} onClose={onClose} wide>
      <div className="overflow-hidden rounded-2xl bg-[var(--bg-deep)]">
        <FileVisual file={file} className="max-h-[55vh] w-full object-contain" />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <span className="rounded-full bg-[var(--surface-3)] px-2.5 py-1 text-[10px] lg:text-sm font-bold tracking-wider text-[var(--accent)] uppercase">
          {file.categoryName}
        </span>
        <span className="rounded-full border border-[var(--border)] px-2.5 py-1 text-[10px] lg:text-sm font-bold tracking-wider text-[var(--dim)] uppercase">
          {file.formatLabel}
        </span>
        <span className="text-xs lg:text-sm text-[var(--dim)]">
          {file.fileName} · {formatSize(file.sizeBytes)} · {file.downloads}{" "}
          downloads
        </span>
      </div>
      {file.description && (
        <p className="mt-3 text-sm lg:text-base text-[var(--dim)]">{file.description}</p>
      )}
      {file.kind === "zip" && !file.hasCover && (
        <p className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm lg:text-base text-amber-200">
          Este pacote ZIP ainda não tem foto de capa — a cliente vê só o cartão
          do pacote. Edite o arquivo para colocar a foto.
        </p>
      )}
      <button
        type="button"
        onClick={() => download.mutate(file.id)}
        disabled={download.isPending}
        className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--orange)] px-4 text-sm lg:text-base font-extrabold tracking-wide text-white uppercase transition hover:bg-[var(--orange-dark)] disabled:opacity-60"
      >
        <Download className="h-4 w-4" aria-hidden />
        Baixar arquivo
      </button>
    </Modal>
  );
}

const inputClass =
  "w-full rounded-xl border border-[var(--border)] bg-[var(--bg-deep)] px-3.5 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--dim)] focus:border-[var(--accent-violet)] focus:outline-none";
const labelClass =
  "mb-1.5 block text-xs font-bold tracking-wider text-[var(--dim)] uppercase";

function EditModal({
  file,
  categories,
  onClose,
}: {
  file: DriveFile;
  categories: Category[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(file.name);
  const [description, setDescription] = useState(file.description);
  const [categoryId, setCategoryId] = useState(file.categoryId);
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const update = useMutation({
    mutationFn: async () => {
      const base = { id: file.id, name, description, categoryId };
      if (cover) {
        const { dataBase64, mimeType } = await fileToBase64(cover);
        return api.updateFile({
          ...base,
          cover: { fileName: cover.name, dataBase64, mimeType },
        });
      }
      return api.updateFile(base);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      onClose();
    },
    onError: (e) => {
      setError(e instanceof Error ? e.message : "Não foi possível salvar.");
    },
  });

  return (
    <Modal title="Editar arquivo" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="edit-name" className={labelClass}>
            Nome
          </label>
          <input
            id="edit-name"
            {...FIELDS.updateFile.name}
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="edit-description" className={labelClass}>
            Descrição
          </label>
          <textarea
            id="edit-description"
            {...FIELDS.updateFile.description}
            className={`${inputClass} min-h-20 resize-y`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: Clipart em PNG com fundo transparente."
          />
        </div>
        <div>
          <label htmlFor="edit-category" className={labelClass}>
            Categoria
          </label>
          <select
            id="edit-category"
            className={inputClass}
            value={categoryId}
            onChange={(e) => setCategoryId(Number(e.target.value))}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {file.kind === "zip" && (
          <div>
            <span className={labelClass}>Foto de capa do ZIP</span>
            <div className="flex items-center gap-3">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-deep)]">
                {coverPreview ? (
                  <img
                    src={coverPreview}
                    alt="Nova foto de capa"
                    className="h-full w-full object-cover"
                  />
                ) : file.previewUrl ? (
                  <img
                    src={file.previewUrl}
                    alt={file.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[var(--dim)]">
                    <Archive className="h-8 w-8" aria-hidden />
                  </div>
                )}
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 text-sm lg:text-base font-bold hover:bg-[var(--surface-3)]"
                >
                  <ImagePlus className="h-4 w-4" aria-hidden />
                  {file.hasCover ? "Trocar a foto" : "Colocar foto de capa"}
                </button>
                <p className="mt-1.5 text-xs lg:text-sm text-[var(--dim)]">
                  É essa foto que a cliente vê antes de baixar o pacote.
                </p>
              </div>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                aria-label="Escolher foto de capa"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setCover(f);
                    setCoverPreview(URL.createObjectURL(f));
                  }
                }}
              />
            </div>
          </div>
        )}
        {error && (
          <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm lg:text-base text-red-200">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={update.isPending || !name.trim()}
          onClick={() => {
            setError(null);
            update.mutate();
          }}
          className="accent-gradient flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm lg:text-base font-extrabold tracking-wide text-white uppercase transition disabled:opacity-60"
        >
          <Check className="h-4 w-4" aria-hidden />
          {update.isPending ? "Salvando…" : "Salvar alterações"}
        </button>
      </div>
    </Modal>
  );
}

function UploadPanel({ categories }: { categories: Category[] }) {
  const queryClient = useQueryClient();
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [doneName, setDoneName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);

  const isZip = file
    ? /\.zip$/i.test(file.name) || file.type.includes("zip")
    : false;
  const isImage = file ? file.type.startsWith("image/") : false;
  const effectiveCategoryId = categoryId ?? categories[0]?.id ?? null;

  const upload = useMutation({
    mutationFn: async () => {
      if (!file || effectiveCategoryId == null) {
        throw new Error("Escolha o arquivo e a categoria.");
      }
      const main = await fileToBase64(file);
      const payload: Parameters<typeof api.uploadFile>[0] = {
        categoryId: effectiveCategoryId,
        name: name.trim(),
        description: description.trim(),
        file: {
          fileName: file.name,
          dataBase64: main.dataBase64,
          mimeType: main.mimeType || file.type || "application/octet-stream",
        },
      };
      if (cover) {
        const c = await fileToBase64(cover);
        payload.cover = {
          fileName: cover.name,
          dataBase64: c.dataBase64,
          mimeType: c.mimeType || cover.type,
        };
      }
      return api.uploadFile(payload);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setDoneName(name.trim());
      setFile(null);
      setFilePreview(null);
      setCover(null);
      setCoverPreview(null);
      setName("");
      setDescription("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      if (coverInputRef.current) coverInputRef.current.value = "";
    },
    onError: (e) => {
      setError(
        e instanceof Error ? e.message : "Não foi possível enviar o arquivo.",
      );
    },
  });

  function pickFile(f: File | undefined) {
    if (!f) return;
    setDoneName(null);
    setError(null);
    if (f.size > 48 * 1024 * 1024) {
      setError(
        "Esse arquivo é muito grande para enviar por aqui (limite de 48 MB). Para pacotes maiores, divida o ZIP em partes menores por categoria.",
      );
      return;
    }
    setFile(f);
    setFilePreview(f.type.startsWith("image/") ? URL.createObjectURL(f) : null);
    if (!name.trim()) {
      setName(f.name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim());
    }
  }

  return (
    <section className="mx-auto w-full max-w-2xl">
      <h2 className="font-display text-2xl font-bold">
        Enviar <span className="text-gradient">novo arquivo</span>
      </h2>
      <p className="mt-1 text-sm lg:text-base text-[var(--dim)]">
        Envie do seu computador: papéis e elementos em PNG/JPG, ou pacotes em
        ZIP. Assim que salvar, o arquivo aparece no Drive para a cliente
        baixar.
      </p>

      {doneName && (
        <p className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-sm lg:text-base text-emerald-200">
          <Check className="h-4 w-4 shrink-0" aria-hidden />
          “{doneName}” foi enviado e já está no Drive.
        </p>
      )}

      <div className="mt-5 flex flex-col gap-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
        <div>
          <span className={labelClass}>Arquivo do computador</span>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--bg-deep)] px-4 py-6 text-center transition hover:border-[var(--accent-violet)]"
          >
            {filePreview ? (
              <img
                src={filePreview}
                alt="Prévia do arquivo escolhido"
                className="max-h-44 rounded-xl object-contain"
              />
            ) : isZip ? (
              <Archive className="h-12 w-12 text-[var(--accent)]" aria-hidden />
            ) : (
              <Upload className="h-12 w-12 text-[var(--accent)]" aria-hidden />
            )}
            <span className="text-sm lg:text-base font-bold">
              {file ? file.name : "Toque para escolher o arquivo"}
            </span>
            <span className="text-xs lg:text-sm text-[var(--dim)]">
              {file
                ? formatSize(file.size)
                : "PNG, JPG ou ZIP — até 48 MB"}
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.zip,image/png,image/jpeg,image/webp,application/zip"
            className="hidden"
            aria-label="Escolher arquivo do computador"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
        </div>

        {isZip && (
          <div>
            <span className={labelClass}>Foto de capa do ZIP</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--bg-deep)] text-[var(--dim)] transition hover:border-[var(--accent-violet)]"
                aria-label="Escolher foto de capa do ZIP"
              >
                {coverPreview ? (
                  <img
                    src={coverPreview}
                    alt="Prévia da foto de capa"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImagePlus className="h-8 w-8" aria-hidden />
                )}
              </button>
              <p className="text-sm lg:text-base text-[var(--dim)]">
                Como não dá para ver dentro do ZIP, é esta foto que a cliente
                vê no cartão antes de baixar. Escolha uma imagem que mostre o
                que tem no pacote.
              </p>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                aria-label="Escolher foto de capa do ZIP"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setCover(f);
                    setCoverPreview(URL.createObjectURL(f));
                  }
                }}
              />
            </div>
          </div>
        )}

        <div>
          <label htmlFor="upload-name" className={labelClass}>
            Nome do arquivo
          </label>
          <input
            id="upload-name"
            {...FIELDS.uploadFile.name}
            className={inputClass}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex.: Corujinha Sabedoria Encantada PNG"
          />
        </div>
        <div>
          <label htmlFor="upload-category" className={labelClass}>
            Categoria
          </label>
          <select
            id="upload-category"
            className={inputClass}
            value={effectiveCategoryId ?? ""}
            onChange={(e) => setCategoryId(Number(e.target.value))}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="upload-description" className={labelClass}>
            Descrição
          </label>
          <textarea
            id="upload-description"
            {...FIELDS.uploadFile.description}
            className={`${inputClass} min-h-20 resize-y`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: Clipart em PNG com fundo transparente."
          />
        </div>

        {error && (
          <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm lg:text-base text-red-200">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={upload.isPending || !file || !name.trim()}
          onClick={() => {
            setError(null);
            setDoneName(null);
            upload.mutate();
          }}
          className="accent-gradient flex min-h-12 items-center justify-center gap-2 rounded-xl px-4 text-sm lg:text-base font-extrabold tracking-wide text-white uppercase transition disabled:opacity-50"
        >
          <Upload className="h-4 w-4" aria-hidden />
          {upload.isPending
            ? "Enviando… arquivos grandes podem demorar"
            : "Enviar para o Drive"}
        </button>
        {isImage && (
          <p className="text-center text-xs lg:text-sm text-[var(--dim)]">
            A própria imagem aparece no cartão da cliente, igual à foto do
            aplicativo.
          </p>
        )}
      </div>
    </section>
  );
}

function CategoriesPanel({ categories }: { categories: Category[] }) {
  const queryClient = useQueryClient();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const invalidate = async () => {
    await queryClient.invalidateQueries();
  };
  const onErr = (e: unknown) =>
    setError(e instanceof Error ? e.message : "Algo deu errado.");

  const add = useMutation({
    mutationFn: (name: string) => api.addCategory({ name }),
    onSuccess: async () => {
      setNewName("");
      setError(null);
      await invalidate();
    },
    onError: onErr,
  });
  const rename = useMutation({
    mutationFn: (args: { id: number; name: string }) =>
      api.renameCategory(args),
    onSuccess: async () => {
      setEditingId(null);
      setError(null);
      await invalidate();
    },
    onError: onErr,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api.deleteCategory({ id }),
    onSuccess: async () => {
      setConfirmDeleteId(null);
      setError(null);
      await invalidate();
    },
    onError: onErr,
  });

  return (
    <section className="mx-auto w-full max-w-2xl">
      <h2 className="font-display text-2xl font-bold">
        Categorias do <span className="text-gradient">Drive</span>
      </h2>
      <p className="mt-1 text-sm lg:text-base text-[var(--dim)]">
        São as categorias que aparecem no menu lateral do Drive da cliente.
      </p>

      <form
        className="mt-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (newName.trim()) add.mutate(newName.trim());
        }}
      >
        <input
          {...FIELDS.addCategory.name}
          aria-label="Nome da nova categoria"
          className={`${inputClass} flex-1`}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nova categoria (ex.: Papéis Xadrez)"
        />
        <button
          type="submit"
          disabled={add.isPending || !newName.trim()}
          className="accent-gradient flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-sm lg:text-base font-extrabold tracking-wide text-white uppercase transition disabled:opacity-50"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Adicionar
        </button>
      </form>

      {error && (
        <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm lg:text-base text-red-200">
          {error}
        </p>
      )}

      <ul className="mt-5 flex flex-col gap-2.5">
        {categories.map((c) => (
          <li
            key={c.id}
            className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3"
          >
            <span className="accent-gradient flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white">
              <Folder className="h-5 w-5" aria-hidden />
            </span>
            {editingId === c.id ? (
              <>
                <input
                  {...FIELDS.renameCategory.name}
                  aria-label="Novo nome da categoria"
                  className={`${inputClass} flex-1`}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  autoFocus
                />
                <button
                  type="button"
                  disabled={rename.isPending || !editName.trim()}
                  onClick={() => rename.mutate({ id: c.id, name: editName.trim() })}
                  className="flex min-h-10 items-center gap-1 rounded-xl bg-emerald-500/20 px-3 text-sm lg:text-base font-bold text-emerald-300 disabled:opacity-50"
                >
                  <Check className="h-4 w-4" aria-hidden /> Salvar
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="flex min-h-10 items-center rounded-xl border border-[var(--border)] px-3 text-sm lg:text-base font-bold text-[var(--dim)]"
                >
                  Cancelar
                </button>
              </>
            ) : (
              <>
                <div className="min-w-0 flex-1">
                  <p className="font-display truncate text-base font-bold tracking-wide uppercase">
                    {c.name}
                  </p>
                  <p className="text-xs lg:text-sm text-[var(--dim)]">
                    {c.fileCount}{" "}
                    {c.fileCount === 1 ? "arquivo" : "arquivos"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(c.id);
                    setEditName(c.name);
                    setConfirmDeleteId(null);
                  }}
                  aria-label={`Renomear ${c.name}`}
                  className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--dim)] hover:text-[var(--text)]"
                >
                  <Pencil className="h-4 w-4" aria-hidden />
                </button>
                {confirmDeleteId === c.id ? (
                  <>
                    <button
                      type="button"
                      disabled={remove.isPending}
                      onClick={() => remove.mutate(c.id)}
                      className="flex min-h-10 items-center rounded-xl bg-red-500/20 px-3 text-sm lg:text-base font-bold text-red-300 disabled:opacity-50"
                    >
                      Confirmar exclusão
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="flex min-h-10 items-center rounded-xl border border-[var(--border)] px-3 text-sm lg:text-base font-bold text-[var(--dim)]"
                    >
                      Cancelar
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(c.id)}
                    aria-label={`Excluir ${c.name}`}
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] text-[var(--dim)] hover:text-[var(--danger)]"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function StatCard({
  icon,
  label,
  value,
  sub,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center gap-2 text-[var(--dim)]">
        {icon}
        <span className="text-xs lg:text-sm font-bold tracking-wider uppercase">
          {label}
        </span>
      </div>
      <p className="font-display mt-2 text-3xl font-extrabold">{value}</p>
      <p className="mt-0.5 text-xs lg:text-sm text-[var(--dim)]">{sub}</p>
    </div>
  );
}

type Tab = "inicio" | "arquivos" | "enviar" | "categorias";

function AppInner() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>("arquivos");
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const [search, setSearch] = useState("");
  const [preview, setPreview] = useState<DriveFile | null>(null);
  const [editing, setEditing] = useState<DriveFile | null>(null);
  const [deleting, setDeleting] = useState<DriveFile | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const overview = useQuery({
    queryKey: ["overview"],
    queryFn: () => api.getOverview({}),
  });
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: () => api.listCategories({}),
  });
  const categories = useMemo(
    () => categoriesQuery.data?.categories ?? [],
    [categoriesQuery.data],
  );
  const totalFiles = overview.data?.totalFiles ?? 0;

  const filesQuery = useQuery({
    queryKey: ["files", selectedCategoryId, search.trim()],
    queryFn: () =>
      api.listFiles({
        ...(selectedCategoryId != null
          ? { categoryId: selectedCategoryId }
          : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
      }),
  });
  const files = filesQuery.data?.files ?? [];

  const deleteFile = useMutation({
    mutationFn: (id: number) => api.deleteFile({ id }),
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setDeleting(null);
      setDeleteError(null);
    },
    onError: (e) => {
      setDeleteError(
        e instanceof Error ? e.message : "Não foi possível excluir.",
      );
    },
  });

  const selectedCategory =
    selectedCategoryId != null
      ? categories.find((c) => c.id === selectedCategoryId)
      : undefined;

  const navItems: { id: Tab; label: string; icon: ReactNode }[] = [
    {
      id: "inicio",
      label: "Início",
      icon: <LayoutDashboard className="h-4 w-4" aria-hidden />,
    },
    {
      id: "arquivos",
      label: "Arquivos",
      icon: <FolderOpen className="h-4 w-4" aria-hidden />,
    },
    {
      id: "enviar",
      label: "Enviar arquivo",
      icon: <Upload className="h-4 w-4" aria-hidden />,
    },
    {
      id: "categorias",
      label: "Categorias",
      icon: <Folder className="h-4 w-4" aria-hidden />,
    },
  ];

  const cardHandlers = {
    onPreview: setPreview,
    onEdit: setEditing,
    onDelete: setDeleting,
  };

  return (
    <div className="min-h-screen">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />

      <header className="mx-auto flex w-full max-w-7xl flex-wrap lg:max-w-[1600px] items-center gap-3 px-4 pt-5 pb-3">
        <div className="flex items-center gap-3">
          <span className="accent-gradient flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-lg shadow-fuchsia-900/40">
            <FolderOpen className="h-6 w-6" aria-hidden />
          </span>
          <div>
            <h1 className="font-display text-[22px] leading-tight font-extrabold">
              Drive de <span className="text-gradient">Arquivos</span>
            </h1>
            <p className="text-xs lg:text-sm text-[var(--dim)]">
              Fundos, Elementos, Corujinhas e Ilustrações — painel do
              administrador
            </p>
          </div>
        </div>
        <div className="relative order-3 w-full sm:order-none sm:ml-auto sm:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--dim)]"
            aria-hidden
          />
          <input
            type="search"
            aria-label="Buscar arquivos"
            className="w-full rounded-full border border-[var(--border)] bg-[var(--surface)] py-2.5 pr-4 pl-10 text-sm lg:text-base placeholder:text-[var(--dim)] focus:border-[var(--accent-pink)] focus:outline-none"
            placeholder="Buscar arquivos, corujinhas, fundos, papéis…"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              if (tab !== "arquivos") setTab("arquivos");
            }}
          />
        </div>
      </header>

      <nav
        aria-label="Seções do admin do Drive"
        className="mx-auto flex w-full max-w-7xl gap-2 lg:max-w-[1600px] overflow-x-auto px-4 pb-4"
      >
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-current={tab === item.id ? "page" : undefined}
            className={`flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-bold whitespace-nowrap transition ${
              tab === item.id
                ? "accent-gradient text-white"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)] hover:text-[var(--text)]"
            }`}
          >
            {item.icon}
            {item.label}
          </button>
        ))}
      </nav>

      <main className="mx-auto w-full max-w-7xl px-4 pb-10 lg:max-w-[1600px]">
        {tab === "inicio" && (
          <section>
            {overview.isPending ? (
              <p className="py-10 text-center text-sm lg:text-base text-[var(--dim)]">
                Carregando…
              </p>
            ) : overview.isError ? (
              <p className="py-10 text-center text-sm lg:text-base text-red-300">
                Não foi possível carregar o painel. Tente de novo.
              </p>
            ) : overview.data ? (
              <>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  <StatCard
                    icon={<FolderOpen className="h-4 w-4" aria-hidden />}
                    label="Arquivos"
                    value={String(overview.data.totalFiles)}
                    sub={`${overview.data.totalImages} imagens · ${overview.data.totalZips} pacotes ZIP`}
                  />
                  <StatCard
                    icon={<Download className="h-4 w-4" aria-hidden />}
                    label="Downloads"
                    value={String(overview.data.totalDownloads)}
                    sub="baixados pelas clientes"
                  />
                  <StatCard
                    icon={<HardDrive className="h-4 w-4" aria-hidden />}
                    label="Espaço usado"
                    value={formatSize(overview.data.totalSizeBytes)}
                    sub="arquivos guardados no Drive"
                  />
                  <StatCard
                    icon={<Folder className="h-4 w-4" aria-hidden />}
                    label="Categorias"
                    value={String(overview.data.totalCategories)}
                    sub="no menu lateral da cliente"
                  />
                </div>

                <h2 className="font-display mt-8 mb-3 text-xl font-bold">
                  Enviados recentemente
                </h2>
                {overview.data.recent.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-10 text-center">
                    <FileImage
                      className="mx-auto h-10 w-10 text-[var(--dim)]"
                      aria-hidden
                    />
                    <p className="font-display mt-3 text-lg font-bold">
                      Nenhum arquivo no Drive ainda
                    </p>
                    <p className="mx-auto mt-1 max-w-md text-sm lg:text-base text-[var(--dim)]">
                      Envie o primeiro papel ou elemento em PNG, ou um pacote
                      ZIP com a foto de capa, e ele aparece aqui e no Drive da
                      cliente.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("enviar")}
                      className="accent-gradient mx-auto mt-4 flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm lg:text-base font-extrabold tracking-wide text-white uppercase"
                    >
                      <Upload className="h-4 w-4" aria-hidden />
                      Enviar arquivo
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {overview.data.recent.map((f) => (
                      <FileCard key={f.id} file={f} {...cardHandlers} />
                    ))}
                  </div>
                )}

                {overview.data.topDownloaded.length > 0 && (
                  <>
                    <h2 className="font-display mt-8 mb-3 flex items-center gap-2 text-xl font-bold">
                      <BarChart3 className="h-5 w-5 text-[var(--accent)]" aria-hidden />
                      Mais baixados
                    </h2>
                    <ul className="flex flex-col gap-2">
                      {overview.data.topDownloaded.map((f, i) => (
                        <li
                          key={f.id}
                          className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2.5"
                        >
                          <span className="font-display w-6 text-center text-lg font-extrabold text-[var(--accent)]">
                            {i + 1}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm lg:text-base font-bold">
                              {f.name}
                            </span>
                            <span className="block text-xs lg:text-sm text-[var(--dim)]">
                              {f.categoryName} · {f.formatLabel} ·{" "}
                              {f.downloads} downloads
                            </span>
                          </span>
                          <TopDownloadButton id={f.id} />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </>
            ) : null}
          </section>
        )}

        {tab === "arquivos" && (
          <section className="flex flex-col gap-5 lg:flex-row">
            <aside className="shrink-0 lg:w-72">
              <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 lg:sticky lg:top-4">
                <div className="mb-3 flex items-baseline justify-between px-1">
                  <h2 className="font-display text-lg font-bold">
                    Categorias
                  </h2>
                  <span className="text-xs lg:text-sm text-[var(--dim)]">
                    {categories.length + 1} opções
                  </span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId(null)}
                    aria-current={selectedCategoryId === null ? "true" : undefined}
                    className={`flex min-h-12 shrink-0 items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition lg:w-full ${
                      selectedCategoryId === null
                        ? "accent-gradient text-white"
                        : "bg-[var(--surface-2)] text-[var(--text)] hover:bg-[var(--surface-3)]"
                    }`}
                  >
                    <FolderOpen className="h-5 w-5 shrink-0" aria-hidden />
                    <span>
                      <span className="block text-sm lg:text-base font-extrabold tracking-wide uppercase">
                        Tudo
                      </span>
                      <span
                        className={`block text-xs ${selectedCategoryId === null ? "text-white/80" : "text-[var(--dim)]"}`}
                      >
                        {totalFiles}{" "}
                        {totalFiles === 1 ? "arquivo" : "arquivos"}
                      </span>
                    </span>
                  </button>
                  {categories.map((c) => {
                    const active = selectedCategoryId === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(c.id)}
                        aria-current={active ? "true" : undefined}
                        className={`flex min-h-12 shrink-0 items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition lg:w-full ${
                          active
                            ? "border-[var(--accent-pink)] bg-[var(--surface-3)]"
                            : "border-transparent bg-[var(--surface-2)] hover:bg-[var(--surface-3)]"
                        }`}
                      >
                        <Folder
                          className="h-5 w-5 shrink-0 text-[var(--accent)]"
                          aria-hidden
                        />
                        <span className="min-w-0">
                          <span className="block max-w-44 truncate text-sm lg:text-base font-extrabold tracking-wide uppercase lg:max-w-none">
                            {c.name}
                          </span>
                          <span className="block text-xs lg:text-sm text-[var(--dim)]">
                            {c.fileCount}{" "}
                            {c.fileCount === 1 ? "arquivo" : "arquivos"}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

            </aside>

            <div className="min-w-0 flex-1">
              <div className="mb-4 flex flex-wrap items-center gap-2 px-1">
                <span className="h-2 w-2 rounded-full bg-[var(--accent-pink)]" aria-hidden />
                <h2 className="font-display text-lg font-extrabold tracking-wide uppercase">
                  {selectedCategory ? selectedCategory.name : "Tudo"}
                </h2>
                <span className="rounded-full bg-[var(--surface-3)] px-2.5 py-0.5 text-xs lg:text-sm font-bold text-[var(--accent)]">
                  {files.length} {files.length === 1 ? "item" : "itens"}
                </span>
                <span className="ml-auto hidden text-xs lg:text-sm text-[var(--dim)] md:block">
                  É assim que a cliente vê: foto grande no cartão, com BAIXAR
                  e VER.
                </span>
              </div>

              {filesQuery.isPending ? (
                <p className="py-10 text-center text-sm lg:text-base text-[var(--dim)]">
                  Carregando arquivos…
                </p>
              ) : filesQuery.isError ? (
                <p className="py-10 text-center text-sm lg:text-base text-red-300">
                  Não foi possível carregar os arquivos. Tente de novo.
                </p>
              ) : files.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-12 text-center">
                  <FolderOpen
                    className="mx-auto h-10 w-10 text-[var(--dim)]"
                    aria-hidden
                  />
                  <p className="font-display mt-3 text-lg font-bold">
                    {search.trim()
                      ? "Nenhum arquivo encontrado para essa busca"
                      : "Nenhum arquivo aqui ainda"}
                  </p>
                  <p className="mx-auto mt-1 max-w-md text-sm lg:text-base text-[var(--dim)]">
                    {search.trim()
                      ? "Tente outro nome, ou limpe a busca para ver tudo."
                      : "Envie papéis e elementos em PNG ou pacotes ZIP do seu computador para eles aparecerem no Drive da cliente."}
                  </p>
                  {!search.trim() && (
                    <button
                      type="button"
                      onClick={() => setTab("enviar")}
                      className="accent-gradient mx-auto mt-4 flex min-h-11 items-center gap-2 rounded-xl px-5 text-sm lg:text-base font-extrabold tracking-wide text-white uppercase"
                    >
                      <Upload className="h-4 w-4" aria-hidden />
                      Enviar arquivo
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {files.map((f) => (
                    <FileCard key={f.id} file={f} {...cardHandlers} />
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {tab === "enviar" && <UploadPanel categories={categories} />}

        {tab === "categorias" && <CategoriesPanel categories={categories} />}
      </main>

      {preview && (
        <PreviewModal file={preview} onClose={() => setPreview(null)} />
      )}
      {editing && (
        <EditModal
          file={editing}
          categories={categories}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <Modal title="Excluir arquivo" onClose={() => setDeleting(null)}>
          <p className="text-sm lg:text-base text-[var(--dim)]">
            Excluir <strong className="text-[var(--text)]">{deleting.name}</strong>{" "}
            do Drive? O arquivo some para a cliente também e não dá para
            desfazer.
          </p>
          {deleteError && (
            <p className="mt-3 rounded-xl border border-red-400/30 bg-red-400/10 px-3 py-2 text-sm lg:text-base text-red-200">
              {deleteError}
            </p>
          )}
          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => setDeleting(null)}
              className="flex min-h-11 flex-1 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 text-sm lg:text-base font-bold"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={deleteFile.isPending}
              onClick={() => deleteFile.mutate(deleting.id)}
              className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-red-500 px-4 text-sm lg:text-base font-extrabold tracking-wide text-white uppercase transition disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              {deleteFile.isPending ? "Excluindo…" : "Excluir"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function TopDownloadButton({ id }: { id: number }) {
  const download = useDownloadFile();
  return (
    <button
      type="button"
      onClick={() => download.mutate(id)}
      disabled={download.isPending}
      aria-label="Baixar arquivo"
      className="flex min-h-9 items-center gap-1.5 rounded-lg bg-[var(--orange)] px-3 text-xs lg:text-sm font-extrabold tracking-wide text-white uppercase transition hover:bg-[var(--orange-dark)] disabled:opacity-60"
    >
      <Download className="h-3.5 w-3.5" aria-hidden />
      Baixar
    </button>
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
