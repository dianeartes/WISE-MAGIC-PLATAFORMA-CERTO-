import React, { useRef, useState } from 'react';
import {
  LayoutDashboard,
  Image as ImageIcon,
  FolderTree,
  Lightbulb,
  Video as VideoIcon,
  Download,
  Settings,
  ArrowLeft,
  Upload,
  Trash2,
  Copy,
  Star,
  Sparkles,
  Flame,
  Search,
  Plus,
  Pencil,
  Check,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AdminSection, Categoria, DownloadLog, Figurinha, Ideia, VideoItem } from './types';
import { StoryLogo } from './Logo';
import {
  createCategoria,
  createIdeia,
  createVideo,
  deleteCategoria,
  deleteFigurinha,
  deleteIdeia,
  deleteVideo,
  duplicateFigurinha,
  updateCategoriaCapa,
  updateCategoriaNome,
  updateFigurinha,
  updateIdeia,
  updateVideo,
  uploadFigurinha,
} from './storage';

interface AdminPanelProps {
  categorias: Categoria[];
  figurinhas: Figurinha[];
  ideias: Ideia[];
  videos: VideoItem[];
  downloads: DownloadLog[];
  onRefresh: () => Promise<void>;
  onBackToApp: () => void;
  onExitWiseMagic?: () => void;
}

const ADMIN_NAV: Array<{ id: AdminSection; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'figurinhas', label: 'Figurinhas', icon: ImageIcon },
  { id: 'categorias', label: 'Categorias', icon: FolderTree },
  { id: 'ideias', label: 'Ideias', icon: Lightbulb },
  { id: 'videos', label: 'Vídeos', icon: VideoIcon },
  { id: 'downloads', label: 'Downloads', icon: Download },
  { id: 'configuracoes', label: 'Configurações', icon: Settings },
];

export const AdminPanel: React.FC<AdminPanelProps> = ({
  categorias,
  figurinhas,
  ideias,
  videos,
  downloads,
  onRefresh,
  onBackToApp,
  onExitWiseMagic,
}) => {
  const [section, setSection] = useState<AdminSection>('dashboard');

  return (
    <div className="galeria-story-app min-h-[100dvh] w-full overflow-x-hidden sc-bg-main text-white md:grid md:grid-cols-[260px_1fr]">
      {/* Desktop Sidebar */}
      <aside className="hidden border-r sc-border-subtle sc-bg-card/60 p-5 md:flex md:flex-col">
        <StoryLogo />
        <div className="mt-2 text-xs font-medium uppercase tracking-wider sc-text-muted">
          Painel Admin
        </div>

        <nav className="mt-6 space-y-1 flex-1">
          {ADMIN_NAV.map((it) => {
            const active = section === it.id;
            const Icon = it.icon;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => setSection(it.id)}
                className={`flex w-full min-h-[44px] items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'sc-bg-gradient-brand text-white sc-shadow-brand'
                    : 'sc-text-muted hover:sc-bg-card hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {it.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-6 space-y-2 border-t sc-border-subtle pt-4">
          <button
            type="button"
            onClick={onBackToApp}
            className="flex w-full min-h-[40px] items-center gap-2 text-xs sc-text-muted hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Voltar à galeria
          </button>
          {onExitWiseMagic && (
            <button
              type="button"
              onClick={onExitWiseMagic}
              className="flex w-full min-h-[40px] items-center gap-2 text-xs text-[#ff4fd8] hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Voltar ao Wise Magic
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="min-w-0 flex flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b sc-border-subtle sc-glass px-3 py-2.5 md:px-8 md:py-3">
          <div className="min-w-0 md:hidden">
            <StoryLogo size={32} />
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onBackToApp}
              className="min-h-[44px] sm:min-h-[38px] rounded-full border sc-border-subtle sc-bg-card px-3.5 sm:px-4 py-1.5 text-xs font-semibold text-white hover:border-[#ff4fd8]/60 cursor-pointer"
            >
              Ver app
            </button>
            {onExitWiseMagic && (
              <button
                type="button"
                onClick={onExitWiseMagic}
                className="min-h-[44px] sm:min-h-[38px] rounded-full border sc-border-subtle sc-bg-main px-3 py-1.5 text-xs sc-text-muted hover:text-white cursor-pointer"
              >
                Wise Magic
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8">
          {section === 'dashboard' && (
            <AdminDashboard
              figurinhasCount={figurinhas.length}
              categoriasCount={categorias.length}
              ideiasCount={ideias.length}
              videosCount={videos.length}
              downloadsCount={downloads.length}
              onGoTo={setSection}
            />
          )}
          {section === 'figurinhas' && (
            <AdminFigurinhas
              categorias={categorias}
              figurinhas={figurinhas}
              onRefresh={onRefresh}
            />
          )}
          {section === 'categorias' && (
            <AdminCategorias categorias={categorias} onRefresh={onRefresh} />
          )}
          {section === 'ideias' && <AdminIdeias ideias={ideias} onRefresh={onRefresh} />}
          {section === 'videos' && <AdminVideos videos={videos} onRefresh={onRefresh} />}
          {section === 'downloads' && <AdminDownloads downloads={downloads} />}
          {section === 'configuracoes' && (
            <AdminConfig
              figurinhasCount={figurinhas.length}
              categoriasCount={categorias.length}
              ideiasCount={ideias.length}
              videosCount={videos.length}
            />
          )}
        </main>

        {/* Mobile Admin Bottom Bar (scrollable so every label is legible) */}
        <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center gap-1 overflow-x-auto sc-no-scrollbar border-t sc-border-subtle sc-glass px-2 py-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] md:hidden">
          {ADMIN_NAV.map((it) => {
            const active = section === it.id;
            const Icon = it.icon;
            return (
              <button
                key={it.id}
                type="button"
                onClick={() => setSection(it.id)}
                className={`flex min-h-[48px] min-w-[68px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] leading-tight cursor-pointer ${
                  active ? 'sc-bg-gradient-brand-soft text-[#ff4fd8] font-semibold' : 'sc-text-muted'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{it.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};

/* ---------------- DASHBOARD ---------------- */
function AdminDashboard({
  figurinhasCount,
  categoriasCount,
  ideiasCount,
  videosCount,
  downloadsCount,
  onGoTo,
}: {
  figurinhasCount: number;
  categoriasCount: number;
  ideiasCount: number;
  videosCount: number;
  downloadsCount: number;
  onGoTo: (s: AdminSection) => void;
}) {
  const stats = [
    { label: 'Figurinhas', value: figurinhasCount, icon: ImageIcon, target: 'figurinhas' as AdminSection },
    { label: 'Categorias', value: categoriasCount, icon: FolderTree, target: 'categorias' as AdminSection },
    { label: 'Ideias', value: ideiasCount, icon: Lightbulb, target: 'ideias' as AdminSection },
    { label: 'Vídeos', value: videosCount, icon: VideoIcon, target: 'videos' as AdminSection },
    { label: 'Downloads', value: downloadsCount, icon: Download, target: 'downloads' as AdminSection },
  ];

  return (
    <div>
      <h1 className="sc-font-display text-3xl font-bold text-white">Dashboard</h1>
      <p className="mt-1 text-sm sc-text-muted">Visão geral do conteúdo da galeria.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {stats.map((st) => {
          const Icon = st.icon;
          return (
            <button
              key={st.label}
              type="button"
              onClick={() => onGoTo(st.target)}
              className="rounded-2xl border sc-border-subtle sc-bg-card p-5 text-left sc-shadow-card transition-all hover:border-[#ff4fd8]/50 cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium uppercase tracking-wider sc-text-muted">
                  {st.label}
                </span>
                <div className="grid h-9 w-9 place-items-center rounded-xl sc-bg-gradient-brand-soft text-[#ff4fd8]">
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 sc-font-display text-3xl font-bold text-white">{st.value}</div>
            </button>
          );
        })}
      </div>

      <div className="mt-8 rounded-2xl border sc-border-subtle sc-bg-card p-5">
        <h2 className="text-sm font-semibold text-white">Ações rápidas</h2>
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => onGoTo('figurinhas')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl sc-bg-gradient-brand px-4 py-2 text-xs font-bold text-white sc-shadow-brand cursor-pointer"
          >
            <Upload className="h-4 w-4" /> Enviar figurinhas em lote
          </button>
          <button
            type="button"
            onClick={() => onGoTo('categorias')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border sc-border-subtle sc-bg-main px-4 py-2 text-xs font-semibold text-white hover:border-[#ff4fd8]/60 cursor-pointer"
          >
            <FolderTree className="h-4 w-4" /> Gerenciar categorias e capas
          </button>
          <button
            type="button"
            onClick={() => onGoTo('ideias')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border sc-border-subtle sc-bg-main px-4 py-2 text-xs font-semibold text-white hover:border-[#ff4fd8]/60 cursor-pointer"
          >
            <Lightbulb className="h-4 w-4" /> Publicar ideia de story
          </button>
          <button
            type="button"
            onClick={() => onGoTo('videos')}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border sc-border-subtle sc-bg-main px-4 py-2 text-xs font-semibold text-white hover:border-[#ff4fd8]/60 cursor-pointer"
          >
            <VideoIcon className="h-4 w-4" /> Publicar vídeo
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------- FIGURINHAS ---------------- */
function AdminFigurinhas({
  categorias,
  figurinhas,
  onRefresh,
}: {
  categorias: Categoria[];
  figurinhas: Figurinha[];
  onRefresh: () => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [categoriaId, setCategoriaId] = useState<string>('');
  const [busca, setBusca] = useState('');
  const [enviando, setEnviando] = useState({ done: 0, total: 0 });
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editNome, setEditNome] = useState('');

  const catMap = new Map(categorias.map((c) => [c.id, c]));

  async function onUpload(files: FileList | null) {
    if (!files || !files.length) return;
    if (!categoriaId) {
      toast.error('Selecione a categoria primeiro');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }

    const list = Array.from(files);
    setEnviando({ done: 0, total: list.length });
    let done = 0;

    for (const file of list) {
      try {
        await uploadFigurinha(file, categoriaId);
      } catch (e: unknown) {
        console.error(e);
        toast.error(`${file.name}: erro ao salvar`);
      }
      done++;
      setEnviando({ done, total: list.length });
    }

    setEnviando({ done: 0, total: 0 });
    if (fileRef.current) fileRef.current.value = '';
    await onRefresh();
    toast.success(`${done} ${done === 1 ? 'figurinha enviada' : 'figurinhas enviadas'}!`);
  }

  async function toggleFlag(id: string, field: 'destaque' | 'novidade' | 'em_alta', value: boolean) {
    await updateFigurinha(id, { [field]: value });
    await onRefresh();
  }

  async function handleSaveName(id: string) {
    const trimmed = editNome.trim();
    if (!trimmed) return;
    await updateFigurinha(id, { nome: trimmed });
    setEditId(null);
    await onRefresh();
    toast.success('Nome atualizado');
  }

  async function handleDelete(id: string) {
    await deleteFigurinha(id);
    setConfirmDeleteId(null);
    await onRefresh();
    toast.success('Figurinha excluída');
  }

  async function handleDuplicate(id: string) {
    await duplicateFigurinha(id);
    await onRefresh();
    toast.success('Figurinha duplicada');
  }

  async function handleMoveCategoria(id: string, novaCatId: string) {
    await updateFigurinha(id, { categoria_id: novaCatId || null });
    await onRefresh();
    toast.success('Categoria atualizada');
  }

  const visible = figurinhas.filter(
    (f) => !busca.trim() || f.nome.toLowerCase().includes(busca.toLowerCase())
  );

  return (
    <div>
      <div>
        <h1 className="sc-font-display text-3xl font-bold text-white">Figurinhas</h1>
        <p className="mt-1 text-sm sc-text-muted">{figurinhas.length} cadastradas</p>
      </div>

      <div className="mt-6 rounded-2xl border sc-border-subtle sc-bg-card p-5">
        <h2 className="text-sm font-semibold text-white">Upload em lote</h2>
        <p className="mt-1 text-xs sc-text-muted">
          Selecione a categoria e envie quantas figurinhas quiser (10, 50, 100, 500+).
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-[260px_1fr]">
          <select
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            className="min-h-[44px] rounded-xl border sc-border-subtle sc-bg-main px-3 py-2.5 text-base sm:text-sm text-white outline-none focus:border-[#ff4fd8]"
          >
            <option value="">Selecione a categoria...</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
          <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed sc-border-subtle sc-bg-main/60 px-5 py-4 text-sm font-medium text-white hover:border-[#ff4fd8] transition-colors">
            <Upload className="h-4 w-4 text-[#ff4fd8]" />
            {enviando.total > 0
              ? `Enviando ${enviando.done}/${enviando.total}...`
              : 'Selecionar arquivos (PNG / JPG / WEBP)'}
            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              className="hidden"
              onChange={(e) => onUpload(e.target.files)}
              disabled={enviando.total > 0}
            />
          </label>
        </div>
        {enviando.total > 0 && (
          <div className="mt-3 h-2 overflow-hidden rounded-full sc-bg-main">
            <div
              className="h-full sc-bg-gradient-brand transition-all"
              style={{ width: `${(enviando.done / enviando.total) * 100}%` }}
            />
          </div>
        )}
      </div>

      <div className="mt-6 relative">
        <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 sc-text-muted" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar figurinhas..."
          className="w-full min-h-[44px] rounded-full border sc-border-subtle sc-bg-card py-2.5 pl-11 pr-4 text-base sm:text-sm text-white placeholder:text-[#bdbdbd] outline-none focus:border-[#ff4fd8]"
        />
      </div>

      {visible.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed sc-border-subtle sc-bg-card/40 p-10 text-center text-sm sc-text-muted">
          Nenhuma figurinha encontrada. Selecione uma categoria acima e faça seu primeiro envio!
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {visible.map((f) => {
            const cat = f.categoria_id ? catMap.get(f.categoria_id) : null;
            return (
              <div
                key={f.id}
                className="overflow-hidden rounded-2xl border sc-border-subtle sc-bg-card sc-shadow-card"
              >
                <div className="flex aspect-square items-center justify-center sc-bg-stage p-2">
                  <img
                    src={f.imagem_url}
                    alt={f.nome}
                    className="max-h-full max-w-full object-contain"
                    loading="lazy"
                  />
                </div>
                <div className="p-3">
                  {editId === f.id ? (
                    <div className="flex items-center gap-1 mb-1">
                      <input
                        autoFocus
                        value={editNome}
                        onChange={(e) => setEditNome(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveName(f.id);
                          if (e.key === 'Escape') setEditId(null);
                        }}
                        className="w-full rounded-md border sc-border-subtle sc-bg-main px-2 py-1 text-base sm:text-xs text-white outline-none focus:border-[#ff4fd8]"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveName(f.id)}
                        className="grid h-9 w-9 sm:h-7 sm:w-7 shrink-0 place-items-center rounded-md sc-bg-gradient-brand text-white cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditId(null)}
                        className="grid h-9 w-9 sm:h-7 sm:w-7 shrink-0 place-items-center rounded-md border sc-border-subtle sc-text-muted cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-1">
                      <div className="truncate text-sm font-medium text-white" title={f.nome}>
                        {f.nome}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setEditId(f.id);
                          setEditNome(f.nome);
                        }}
                        title="Renomear"
                        className="grid h-8 w-8 sm:h-6 sm:w-6 shrink-0 place-items-center rounded text-[#bdbdbd] hover:text-white cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
                      </button>
                    </div>
                  )}

                  <div className="truncate text-[11px] sc-text-muted">{cat?.nome ?? 'Sem categoria'}</div>

                  <div className="mt-2 flex flex-wrap gap-1">
                    <button
                      type="button"
                      onClick={() => toggleFlag(f.id, 'destaque', !f.destaque)}
                      className={`inline-flex min-h-[28px] items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium cursor-pointer ${
                        f.destaque
                          ? 'sc-bg-gradient-brand text-white'
                          : 'border sc-border-subtle sc-text-muted'
                      }`}
                    >
                      <Star className="h-3 w-3" /> Destaque
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFlag(f.id, 'novidade', !f.novidade)}
                      className={`inline-flex min-h-[28px] items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium cursor-pointer ${
                        f.novidade
                          ? 'sc-bg-gradient-brand text-white'
                          : 'border sc-border-subtle sc-text-muted'
                      }`}
                    >
                      <Sparkles className="h-3 w-3" /> Novidade
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleFlag(f.id, 'em_alta', !f.em_alta)}
                      className={`inline-flex min-h-[28px] items-center gap-1 rounded-full px-2 py-1 text-[10px] font-medium cursor-pointer ${
                        f.em_alta
                          ? 'sc-bg-gradient-brand text-white'
                          : 'border sc-border-subtle sc-text-muted'
                      }`}
                    >
                      <Flame className="h-3 w-3" /> Em alta
                    </button>
                  </div>

                  <div className="mt-2 flex items-center gap-1">
                    <select
                      value={f.categoria_id ?? ''}
                      onChange={(e) => handleMoveCategoria(f.id, e.target.value)}
                      className="flex-1 min-w-0 min-h-[36px] sm:min-h-[30px] truncate rounded-md border sc-border-subtle sc-bg-main px-2 py-1 text-base sm:text-[11px] text-white"
                    >
                      <option value="">Sem categoria</option>
                      {categorias.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleDuplicate(f.id)}
                      title="Duplicar"
                      className="grid h-9 w-9 sm:h-7 sm:w-7 shrink-0 place-items-center rounded-md border sc-border-subtle sc-text-muted hover:text-white cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    {confirmDeleteId === f.id ? (
                      <button
                        type="button"
                        onClick={() => handleDelete(f.id)}
                        title="Confirmar exclusão"
                        className="rounded-md bg-red-600 px-2 h-9 sm:h-7 text-[10px] font-bold text-white cursor-pointer"
                      >
                        Apagar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(f.id)}
                        title="Excluir"
                        className="grid h-9 w-9 sm:h-7 sm:w-7 shrink-0 place-items-center rounded-md border sc-border-subtle text-red-400 hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ---------------- CATEGORIAS ---------------- */
function AdminCategorias({
  categorias,
  onRefresh,
}: {
  categorias: Categoria[];
  onRefresh: () => Promise<void>;
}) {
  const [nome, setNome] = useState('');
  const [capa, setCapa] = useState('');
  const [capaFile, setCapaFile] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editNome, setEditNome] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function criar() {
    if (!nome.trim()) {
      toast.error('Digite o nome da categoria');
      return;
    }
    setSalvando(true);
    try {
      await createCategoria({ nome: nome.trim(), capaFile, capaUrl: capa });
      setNome('');
      setCapa('');
      setCapaFile(null);
      if (fileRef.current) fileRef.current.value = '';
      await onRefresh();
      toast.success('Categoria criada');
    } catch {
      toast.error('Erro ao criar categoria');
    } finally {
      setSalvando(false);
    }
  }

  async function trocarCapa(id: string, file: File) {
    try {
      await updateCategoriaCapa(id, file);
      await onRefresh();
      toast.success('Capa atualizada');
    } catch {
      toast.error('Falha ao atualizar capa');
    }
  }

  async function salvarNome(id: string) {
    const novo = editNome.trim();
    if (!novo) {
      toast.error('Nome vazio');
      return;
    }
    await updateCategoriaNome(id, novo);
    setEditId(null);
    await onRefresh();
    toast.success('Nome atualizado');
  }

  async function excluir(id: string) {
    await deleteCategoria(id);
    setConfirmDeleteId(null);
    await onRefresh();
    toast.success('Categoria excluída');
  }

  return (
    <div>
      <h1 className="sc-font-display text-3xl font-bold text-white">Categorias</h1>
      <p className="mt-1 text-sm sc-text-muted">{categorias.length} categorias cadastradas</p>

      <div className="mt-6 rounded-2xl border sc-border-subtle sc-bg-card p-5">
        <h2 className="text-sm font-semibold text-white">Nova categoria</h2>
        <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Nome da categoria"
            className="min-h-[44px] rounded-xl border sc-border-subtle sc-bg-main px-3 py-2 text-base sm:text-sm text-white outline-none focus:border-[#ff4fd8]"
          />
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border-2 border-dashed sc-border-subtle sc-bg-main/60 px-3 py-2 text-sm text-white hover:border-[#ff4fd8]">
            <Upload className="h-4 w-4 sc-text-muted shrink-0" />
            <span className="truncate">{capaFile ? capaFile.name : 'Selecionar foto de capa'}</span>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => setCapaFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <button
            type="button"
            onClick={criar}
            disabled={salvando}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl sc-bg-gradient-brand px-5 py-2 text-sm font-bold text-white sc-shadow-brand disabled:opacity-60 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> {salvando ? 'Salvando...' : 'Adicionar'}
          </button>
        </div>
        <input
          value={capa}
          onChange={(e) => setCapa(e.target.value)}
          placeholder="Ou cole uma URL de capa (opcional)"
          className="mt-3 w-full min-h-[44px] sm:min-h-0 rounded-xl border sc-border-subtle sc-bg-main px-3 py-2 text-base sm:text-xs text-white outline-none focus:border-[#ff4fd8]"
        />
      </div>

      {/* Mobile Categorias Cards */}
      <div className="mt-6 space-y-3 md:hidden">
        {categorias.map((c) => (
          <div
            key={c.id}
            className="rounded-2xl border sc-border-subtle sc-bg-card p-3.5"
          >
            <div className="flex items-center gap-3">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl sc-bg-main/60 ring-1 ring-white/10">
                {c.capa_url ? (
                  <img src={c.capa_url} alt={c.nome} className="h-full w-full object-cover" />
                ) : (
                  <div className="grid h-full w-full place-items-center sc-text-muted">
                    <ImageIcon className="h-5 w-5" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                {editId === c.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      autoFocus
                      value={editNome}
                      onChange={(e) => setEditNome(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') salvarNome(c.id);
                        if (e.key === 'Escape') setEditId(null);
                      }}
                      className="min-w-0 flex-1 rounded-lg border sc-border-subtle sc-bg-main px-2.5 py-1.5 text-base text-white outline-none focus:border-[#ff4fd8]"
                    />
                    <button
                      type="button"
                      onClick={() => salvarNome(c.id)}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full sc-bg-gradient-brand text-white cursor-pointer"
                      aria-label="Salvar"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditId(null)}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full border sc-border-subtle sc-text-muted cursor-pointer"
                      aria-label="Cancelar"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold text-white">{c.nome}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditId(c.id);
                        setEditNome(c.nome);
                      }}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full sc-text-muted hover:text-[#ff4fd8] cursor-pointer"
                      aria-label="Editar nome"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <div className="truncate text-xs sc-text-muted">{c.slug}</div>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-2">
              <label className="inline-flex min-h-[44px] flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border sc-border-subtle px-3 py-2 text-xs font-semibold text-white hover:border-[#ff4fd8]">
                <Upload className="h-3.5 w-3.5" /> Trocar capa
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) trocarCapa(c.id, f);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
              {confirmDeleteId === c.id ? (
                <button
                  type="button"
                  onClick={() => excluir(c.id)}
                  className="min-h-[44px] rounded-full bg-red-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Confirmar
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(c.id)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full border sc-border-subtle px-4 py-2 text-xs text-red-400 hover:bg-red-500/15 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Excluir
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Desktop Categorias Table */}
      <div className="mt-6 hidden overflow-x-auto rounded-2xl border sc-border-subtle sc-bg-card md:block">
        <table className="w-full text-sm">
          <thead className="sc-bg-main/60 text-left text-xs uppercase sc-text-muted">
            <tr>
              <th className="px-4 py-3">Capa</th>
              <th className="px-4 py-3">Nome</th>
              <th className="px-4 py-3 hidden sm:table-cell">Slug</th>
              <th className="px-4 py-3 text-right">Ações</th>
            </tr>
          </thead>
          <tbody>
            {categorias.map((c) => (
              <tr key={c.id} className="border-t sc-border-subtle">
                <td className="px-4 py-3">
                  <div className="h-12 w-12 overflow-hidden rounded-lg sc-bg-main/60 ring-1 ring-white/10">
                    {c.capa_url ? (
                      <img src={c.capa_url} alt={c.nome} className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full w-full place-items-center sc-text-muted">
                        <ImageIcon className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 font-medium text-white">
                  {editId === c.id ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        autoFocus
                        value={editNome}
                        onChange={(e) => setEditNome(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') salvarNome(c.id);
                          if (e.key === 'Escape') setEditId(null);
                        }}
                        className="rounded-lg border sc-border-subtle sc-bg-main px-2 py-1 text-sm text-white outline-none focus:border-[#ff4fd8]"
                      />
                      <button
                        type="button"
                        onClick={() => salvarNome(c.id)}
                        className="grid h-8 w-8 place-items-center rounded-full sc-bg-gradient-brand text-white cursor-pointer"
                        aria-label="Salvar"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditId(null)}
                        className="grid h-8 w-8 place-items-center rounded-full border sc-border-subtle sc-text-muted cursor-pointer"
                        aria-label="Cancelar"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span>{c.nome}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setEditId(c.id);
                          setEditNome(c.nome);
                        }}
                        className="grid h-7 w-7 place-items-center rounded-full sc-text-muted hover:text-[#ff4fd8] cursor-pointer"
                        aria-label="Editar nome"
                        title="Editar nome"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 sc-text-muted hidden sm:table-cell">{c.slug}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-full border sc-border-subtle px-3 py-1.5 text-xs text-white hover:border-[#ff4fd8]">
                      <Upload className="h-3.5 w-3.5" /> Trocar capa
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) trocarCapa(c.id, f);
                          e.currentTarget.value = '';
                        }}
                      />
                    </label>
                    {confirmDeleteId === c.id ? (
                      <button
                        type="button"
                        onClick={() => excluir(c.id)}
                        className="min-h-[34px] rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white cursor-pointer"
                      >
                        Confirmar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-full border sc-border-subtle px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/15 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Excluir
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- IDEIAS ---------------- */
function AdminIdeias({ ideias, onRefresh }: { ideias: Ideia[]; onRefresh: () => Promise<void> }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitulo, setEditTitulo] = useState('');
  const [editDescricao, setEditDescricao] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function onUpload(files: FileList | null) {
    if (!files || !files.length) return;
    if (!titulo.trim()) {
      toast.error('Digite um título para a ideia');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setEnviando(true);
    try {
      await createIdeia({ titulo, descricao, file: files[0] });
      toast.success('Ideia publicada!');
      setTitulo('');
      setDescricao('');
      if (fileRef.current) fileRef.current.value = '';
      await onRefresh();
    } catch {
      toast.error('Erro ao publicar ideia');
    } finally {
      setEnviando(false);
    }
  }

  async function salvarEdit() {
    if (!editId) return;
    await updateIdeia(editId, {
      titulo: editTitulo.trim() || 'Sem título',
      descricao: editDescricao.trim() || null,
    });
    setEditId(null);
    await onRefresh();
    toast.success('Ideia atualizada');
  }

  async function excluir(id: string) {
    await deleteIdeia(id);
    setConfirmDeleteId(null);
    await onRefresh();
    toast.success('Ideia excluída');
  }

  return (
    <div>
      <h1 className="sc-font-display text-3xl font-bold text-white">Ideias de Story</h1>
      <p className="mt-1 text-sm sc-text-muted">{ideias.length} inspirações publicadas</p>

      <div className="mt-6 rounded-2xl border sc-border-subtle sc-bg-card p-5">
        <h2 className="text-sm font-semibold text-white">Nova inspiração</h2>
        <p className="mt-1 text-xs sc-text-muted">
          Envie uma foto pronta (já com figurinhas/textos aplicados) e dê um título curto.
        </p>
        <div className="mt-4 grid gap-3">
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Título (ex.: PARA SEU FIM DE SEMANA)"
            className="min-h-[44px] rounded-xl border sc-border-subtle sc-bg-main px-3 py-2.5 text-base sm:text-sm text-white outline-none focus:border-[#ff4fd8]"
          />
          <input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Descrição curta (opcional)"
            className="min-h-[44px] rounded-xl border sc-border-subtle sc-bg-main px-3 py-2.5 text-base sm:text-sm text-white outline-none focus:border-[#ff4fd8]"
          />
          <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed sc-border-subtle sc-bg-main/60 px-5 py-4 text-sm font-medium text-white hover:border-[#ff4fd8]">
            <Upload className="h-4 w-4 text-[#ff4fd8]" />
            {enviando ? 'Enviando...' : 'Selecionar imagem (PNG / JPG / WEBP)'}
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => onUpload(e.target.files)}
              disabled={enviando}
            />
          </label>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {ideias.map((i) => (
          <div
            key={i.id}
            className="overflow-hidden rounded-2xl border sc-border-subtle sc-bg-card sc-shadow-card"
          >
            <div className="relative aspect-[9/14] sc-bg-main">
              <img
                src={i.imagem_url}
                alt={i.titulo}
                className="h-full w-full object-cover"
                loading="lazy"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-3">
                <div className="text-[10px] uppercase tracking-wider text-white/70">
                  Ideias de stories
                </div>
                <div className="sc-font-display text-sm font-bold leading-tight text-white">
                  {i.titulo}
                </div>
              </div>
            </div>
            <div className="p-3">
              {editId === i.id ? (
                <div className="space-y-2">
                  <input
                    value={editTitulo}
                    onChange={(e) => setEditTitulo(e.target.value)}
                    className="w-full rounded-md border sc-border-subtle sc-bg-main px-2 py-1 text-base sm:text-xs text-white"
                  />
                  <input
                    value={editDescricao}
                    onChange={(e) => setEditDescricao(e.target.value)}
                    placeholder="Descrição"
                    className="w-full rounded-md border sc-border-subtle sc-bg-main px-2 py-1 text-base sm:text-xs text-white"
                  />
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={salvarEdit}
                      className="flex-1 min-h-[36px] sm:min-h-0 rounded-md sc-bg-gradient-brand py-1 text-xs text-white cursor-pointer"
                    >
                      <Check className="mx-auto h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditId(null)}
                      className="flex-1 min-h-[36px] sm:min-h-0 rounded-md border sc-border-subtle py-1 text-xs text-white cursor-pointer"
                    >
                      <X className="mx-auto h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-white">{i.titulo}</div>
                    {i.descricao && (
                      <div className="truncate text-[11px] sc-text-muted">{i.descricao}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditId(i.id);
                      setEditTitulo(i.titulo);
                      setEditDescricao(i.descricao ?? '');
                    }}
                    className="grid h-9 w-9 sm:h-7 sm:w-7 shrink-0 place-items-center rounded-md border sc-border-subtle sc-text-muted hover:text-white cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {confirmDeleteId === i.id ? (
                    <button
                      type="button"
                      onClick={() => excluir(i.id)}
                      className="rounded-md bg-red-600 px-2 h-9 sm:h-7 text-[10px] font-bold text-white cursor-pointer"
                    >
                      Apagar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(i.id)}
                      className="grid h-9 w-9 sm:h-7 sm:w-7 shrink-0 place-items-center rounded-md border sc-border-subtle text-red-400 hover:bg-red-500/15 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- VÍDEOS ---------------- */
function AdminVideos({
  videos,
  onRefresh,
}: {
  videos: VideoItem[];
  onRefresh: () => Promise<void>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [titulo, setTitulo] = useState('');
  const [descricao, setDescricao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editTitulo, setEditTitulo] = useState('');
  const [editDescricao, setEditDescricao] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  async function onUpload(files: FileList | null) {
    if (!files || !files.length) return;
    if (!titulo.trim()) {
      toast.error('Digite um título para o vídeo');
      if (fileRef.current) fileRef.current.value = '';
      return;
    }
    setEnviando(true);
    try {
      await createVideo({ titulo, descricao, file: files[0] });
      toast.success('Vídeo publicado!');
      setTitulo('');
      setDescricao('');
      if (fileRef.current) fileRef.current.value = '';
      await onRefresh();
    } catch {
      toast.error('Erro ao publicar vídeo');
    } finally {
      setEnviando(false);
    }
  }

  async function salvarEdit() {
    if (!editId) return;
    await updateVideo(editId, {
      titulo: editTitulo.trim() || 'Sem título',
      descricao: editDescricao.trim() || null,
    });
    setEditId(null);
    await onRefresh();
    toast.success('Vídeo atualizado');
  }

  async function excluir(id: string) {
    await deleteVideo(id);
    setConfirmDeleteId(null);
    await onRefresh();
    toast.success('Vídeo excluído');
  }

  return (
    <div>
      <h1 className="sc-font-display text-3xl font-bold text-white">Vídeos</h1>
      <p className="mt-1 text-sm sc-text-muted">{videos.length} vídeos publicados</p>

      <div className="mt-6 rounded-2xl border sc-border-subtle sc-bg-card p-5">
        <h2 className="text-sm font-semibold text-white">Novo vídeo</h2>
        <p className="mt-1 text-xs sc-text-muted">
          Envie um vídeo curto (MP4 / MOV / WEBM). Recomendado: vertical 9:16 e até 30s.
        </p>
        <div className="mt-4 grid gap-3">
          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Título do vídeo"
            className="min-h-[44px] rounded-xl border sc-border-subtle sc-bg-main px-3 py-2.5 text-base sm:text-sm text-white outline-none focus:border-[#ff4fd8]"
          />
          <input
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            placeholder="Descrição curta (opcional)"
            className="min-h-[44px] rounded-xl border sc-border-subtle sc-bg-main px-3 py-2.5 text-base sm:text-sm text-white outline-none focus:border-[#ff4fd8]"
          />
          <label className="flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed sc-border-subtle sc-bg-main/60 px-5 py-4 text-sm font-medium text-white hover:border-[#ff4fd8]">
            <Upload className="h-4 w-4 text-[#ff4fd8]" />
            {enviando ? 'Enviando...' : 'Selecionar vídeo (MP4 / MOV / WEBM)'}
            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(e) => onUpload(e.target.files)}
              disabled={enviando}
            />
          </label>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {videos.map((v) => (
          <div
            key={v.id}
            className="overflow-hidden rounded-2xl border sc-border-subtle sc-bg-card sc-shadow-card"
          >
            <div className="relative aspect-[9/14] bg-black">
              <video
                src={v.video_url}
                className="h-full w-full object-cover"
                controls
                preload="metadata"
                playsInline
              />
            </div>
            <div className="p-3">
              {editId === v.id ? (
                <div className="space-y-2">
                  <input
                    value={editTitulo}
                    onChange={(e) => setEditTitulo(e.target.value)}
                    className="w-full rounded-md border sc-border-subtle sc-bg-main px-2 py-1 text-base sm:text-xs text-white"
                  />
                  <input
                    value={editDescricao}
                    onChange={(e) => setEditDescricao(e.target.value)}
                    placeholder="Descrição"
                    className="w-full rounded-md border sc-border-subtle sc-bg-main px-2 py-1 text-base sm:text-xs text-white"
                  />
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={salvarEdit}
                      className="flex-1 min-h-[36px] sm:min-h-0 rounded-md sc-bg-gradient-brand py-1 text-xs text-white cursor-pointer"
                    >
                      <Check className="mx-auto h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditId(null)}
                      className="flex-1 min-h-[36px] sm:min-h-0 rounded-md border sc-border-subtle py-1 text-xs text-white cursor-pointer"
                    >
                      <X className="mx-auto h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-white">{v.titulo}</div>
                    {v.descricao && (
                      <div className="truncate text-[11px] sc-text-muted">{v.descricao}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditId(v.id);
                      setEditTitulo(v.titulo);
                      setEditDescricao(v.descricao ?? '');
                    }}
                    className="grid h-9 w-9 sm:h-7 sm:w-7 shrink-0 place-items-center rounded-md border sc-border-subtle sc-text-muted hover:text-white cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  {confirmDeleteId === v.id ? (
                    <button
                      type="button"
                      onClick={() => excluir(v.id)}
                      className="rounded-md bg-red-600 px-2 h-9 sm:h-7 text-[10px] font-bold text-white cursor-pointer"
                    >
                      Apagar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(v.id)}
                      className="grid h-9 w-9 sm:h-7 sm:w-7 shrink-0 place-items-center rounded-md border sc-border-subtle text-red-400 hover:bg-red-500/15 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- DOWNLOADS ---------------- */
function AdminDownloads({ downloads }: { downloads: DownloadLog[] }) {
  return (
    <div>
      <h1 className="sc-font-display text-3xl font-bold text-white">Downloads</h1>
      <p className="mt-1 text-sm sc-text-muted">Últimos {downloads.length} downloads</p>
      {/* Mobile Downloads List */}
      <div className="mt-6 space-y-2 md:hidden">
        {downloads.length === 0 ? (
          <div className="rounded-2xl border sc-border-subtle sc-bg-card px-4 py-8 text-center text-sm sc-text-muted">
            Nenhum download registrado ainda.
          </div>
        ) : (
          downloads.map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-3 rounded-2xl border sc-border-subtle sc-bg-card px-4 py-3"
            >
              <span className="truncate text-sm font-medium text-white">{r.figurinha_nome}</span>
              <span className="shrink-0 text-[11px] sc-text-muted">
                {new Date(r.created_at).toLocaleString('pt-BR')}
              </span>
            </div>
          ))
        )}
      </div>

      {/* Desktop Downloads Table */}
      <div className="mt-6 hidden overflow-hidden rounded-2xl border sc-border-subtle sc-bg-card md:block">
        <table className="w-full text-sm">
          <thead className="sc-bg-main/60 text-left text-xs uppercase sc-text-muted">
            <tr>
              <th className="px-4 py-3">Data</th>
              <th className="px-4 py-3">Figurinha</th>
            </tr>
          </thead>
          <tbody>
            {downloads.length === 0 ? (
              <tr>
                <td colSpan={2} className="px-4 py-8 text-center sc-text-muted">
                  Nenhum download registrado ainda.
                </td>
              </tr>
            ) : (
              downloads.map((r) => (
                <tr key={r.id} className="border-t sc-border-subtle">
                  <td className="px-4 py-3 text-xs sc-text-muted">
                    {new Date(r.created_at).toLocaleString('pt-BR')}
                  </td>
                  <td className="px-4 py-3 text-white">{r.figurinha_nome}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- CONFIGURAÇÕES ---------------- */
function AdminConfig({
  figurinhasCount,
  categoriasCount,
  ideiasCount,
  videosCount,
}: {
  figurinhasCount: number;
  categoriasCount: number;
  ideiasCount: number;
  videosCount: number;
}) {
  return (
    <div>
      <h1 className="sc-font-display text-3xl font-bold text-white">Configurações</h1>
      <p className="mt-1 text-sm sc-text-muted">Detalhes da plataforma.</p>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border sc-border-subtle sc-bg-card p-5">
          <h2 className="sc-font-display text-lg font-semibold text-white">Identidade</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="sc-text-muted">Nome</dt>
              <dd className="text-white font-medium">Story Criativo</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="sc-text-muted">Slogan</dt>
              <dd className="text-white text-right">Sua criatividade organizada em um só lugar</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="sc-text-muted">Acesso</dt>
              <dd className="text-emerald-400 font-medium">Liberado e ilimitado</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border sc-border-subtle sc-bg-card p-5">
          <h2 className="sc-font-display text-lg font-semibold text-white">Armazenamento</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="sc-text-muted">Banco local</dt>
              <dd className="text-white">IndexedDB (alta capacidade)</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="sc-text-muted">Total publicado</dt>
              <dd className="text-white">
                {figurinhasCount} figurinhas · {categoriasCount} categorias · {ideiasCount} ideias ·{' '}
                {videosCount} vídeos
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
