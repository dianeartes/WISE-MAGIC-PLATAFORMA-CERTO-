// @ts-nocheck
import { sessionTokenHeaders } from "../../lib/space-client";
/* Magic Prompts — Biblioteca Criativa & Criar com Imagem */
import React, { useState, useMemo, useRef } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  Heart,
  ImagePlus,
  LayoutGrid,
  Menu,
  Search,
  Sparkles,
  Tag,
  WandSparkles,
  X,
  ArrowLeft,
  Clipboard,
  Download,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';

export type PromptItem = {
  id: string;
  title: string;
  category: string;
  description: string;
  prompt: string;
  image: string;
  accent: string;
  favorite: boolean;
  tags: string[];
};

const defaultCategories = ['Fotografia', 'Conteúdo', 'Marca', 'Produto', 'Artesanato'];

const starterPrompts: PromptItem[] = [];

// Remove IDs de demonstração caso já tenham sido gravados no navegador
const removeDemoPrompts = (items: PromptItem[]) =>
  items.filter((item) => !['p1', 'p2', 'p3', 'p4', 'p5'].includes(item.id));

export interface MagicPromptsAppProps {
  onClose?: () => void;
}

export const MagicPromptsApp: React.FC<MagicPromptsAppProps> = ({ onClose }) => {
  // Navegação entre visões: 'home' (cliente) e 'image-prompt' (IA por imagem)
  const [currentView, setCurrentView] = useState<'home' | 'image-prompt'>('home');

  // Prompts e Categorias persistidos no localStorage (inicialmente limpo sem prompts)
  const [prompts, setPrompts] = useState<PromptItem[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('magic-prompts') || 'null');
      return Array.isArray(stored) ? removeDemoPrompts(stored) : [];
    } catch {
      return [];
    }
  });

  // Limpa do localStorage os prompts de teste caso ainda existam no navegador do usuário
  React.useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('magic-prompts') || 'null');
      if (
        Array.isArray(stored) &&
        stored.some((item) => ['p1', 'p2', 'p3', 'p4', 'p5'].includes(item.id))
      ) {
        const cleaned = removeDemoPrompts(stored);
        localStorage.setItem('magic-prompts', JSON.stringify(cleaned));
        setPrompts(cleaned);
      }
    } catch (e) {}
  }, []);

  const [customCategories, setCustomCategories] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('magic-prompts-categories') || 'null');
      return Array.isArray(saved) && saved.length ? saved : defaultCategories;
    } catch {
      return defaultCategories;
    }
  });

  const persistPrompts = (next: PromptItem[]) => {
    setPrompts(next);
    try {
      localStorage.setItem('magic-prompts', JSON.stringify(next));
    } catch (e) {}
  };

  const toggleFavorite = (id: string) => {
    const next = prompts.map((item) =>
      item.id === id ? { ...item, favorite: !item.favorite } : item
    );
    persistPrompts(next);
  };

  const copyPromptText = async (promptText: string) => {
    try {
      await navigator.clipboard.writeText(promptText);
      toast.success('Prompt copiado!', {
        description: 'Agora é só colar na sua ferramenta de criação de imagens.',
      });
    } catch (err) {
      toast.error('Erro ao copiar');
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-[#f7f4fb] font-sans selection:bg-[#b58cff]/30 flex flex-col">
      <style>{`
        .gradient-text-magic {
          background: linear-gradient(100deg, #b58cff 10%, #f45b9a 90%);
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
        }
        .field-magic {
          width: 100%;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: rgba(255, 255, 255, 0.035);
          border-radius: 0.75rem;
          padding: 0.75rem 0.9rem;
          color: white;
          outline: none;
          font-size: 0.875rem;
          transition: border-color 160ms ease, background 160ms ease;
        }
        .field-magic::placeholder {
          color: rgba(255, 255, 255, 0.3);
        }
        .field-magic:focus {
          border-color: rgba(181, 140, 255, 0.65);
          background: rgba(255, 255, 255, 0.06);
        }
        select.field-magic {
          color-scheme: dark;
        }
      `}</style>

      {/* Top Global Navigation Bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-white/[0.08] bg-[#09090b]/95 px-4 sm:px-8 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 text-white/80 hover:text-white hover:bg-white/10 hover:border-[#b58cff]/50 transition-all text-xs font-semibold uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-sm lg:text-sm"
              title="Voltar ao WiseMagic"
            >
              <span>←</span>
              <span className="hidden sm:inline">Voltar à WiseMagic</span>
              <span className="sm:hidden">Voltar</span>
            </button>
          )}

          <div className="flex items-center gap-2.5">
            <div className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#b58cff] to-[#f45b9a] shadow-[0_0_20px_rgba(181,140,255,0.3)]">
              <Sparkles size={16} className="text-black" />
            </div>
            <div>
              <span className="font-bold text-sm tracking-tight lg:text-base">
                Magic <span className="text-[#c19cff]">Prompts</span>
              </span>
              <span className="hidden md:inline-block ml-2 text-[9px] uppercase tracking-[0.2em] text-white/35 font-mono">
                workspace criativo
              </span>
            </div>
          </div>
        </div>

        {/* View Switchers: Biblioteca | Criar com Imagem */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => setCurrentView('home')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 cursor-pointer ${
              currentView === 'home'
                ? 'bg-white/15 text-white shadow-sm font-semibold'
                : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <LayoutGrid size={14} />
            <span className="hidden sm:inline">Biblioteca</span>
          </button>

          <button
            onClick={() => setCurrentView('image-prompt')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition flex items-center gap-1.5 cursor-pointer ${
              currentView === 'image-prompt'
                ? 'bg-gradient-to-r from-[#b58cff]/25 to-[#f45b9a]/25 text-[#d4bfff] border border-[#b58cff]/40 shadow-sm font-semibold'
                : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
            }`}
          >
            <WandSparkles size={14} className="text-[#c19cff]" />
            <span className="hidden sm:inline">Criar com Imagem</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1">
        {currentView === 'home' && (
          <HomeView
            prompts={prompts}
            categories={customCategories}
            onCopy={copyPromptText}
            onFavorite={toggleFavorite}
            onGoToImagePrompt={() => setCurrentView('image-prompt')}
          />
        )}

        {currentView === 'image-prompt' && (
          <ImagePromptView
            onBack={() => setCurrentView('home')}
            onCopy={copyPromptText}
          />
        )}
      </div>
    </div>
  );
};

// =============================================================================
// 1. HOME VIEW (Navegação pública de prompts para o cliente)
// =============================================================================
interface HomeViewProps {
  prompts: PromptItem[];
  categories: string[];
  onCopy: (prompt: string) => void;
  onFavorite: (id: string) => void;
  onGoToImagePrompt: () => void;
}

const HomeView: React.FC<HomeViewProps> = ({
  prompts,
  categories,
  onCopy,
  onFavorite,
  onGoToImagePrompt,
}) => {
  const [activeCategory, setActiveCategory] = useState('Todos os prompts');
  const [query, setQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [sortOrder, setSortOrder] = useState('recent');
  const [mobileSidebar, setMobileSidebar] = useState(false);

  const fullCategoryList = useMemo(
    () => ['Todos os prompts', 'Favoritos', ...categories],
    [categories]
  );

  const allTags = useMemo(
    () => Array.from(new Set(prompts.flatMap((item) => item.tags || []))).sort(),
    [prompts]
  );

  const visiblePrompts = useMemo(() => {
    const filtered = prompts.filter((item) => {
      const matchesCategory =
        activeCategory === 'Todos os prompts' ||
        (activeCategory === 'Favoritos' ? item.favorite : item.category === activeCategory);
      const matchesQuery = [
        item.title,
        item.description,
        item.category,
        item.prompt,
        ...(item.tags || []),
      ]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase());
      const matchesTags = selectedTags.every((tag) => (item.tags || []).includes(tag));
      return matchesCategory && matchesQuery && matchesTags;
    });

    return [...filtered].sort((a, b) => {
      if (sortOrder === 'az') return a.title.localeCompare(b.title);
      if (sortOrder === 'favorites') return Number(b.favorite) - Number(a.favorite);
      return 0;
    });
  }, [prompts, activeCategory, query, selectedTags, sortOrder]);

  return (
    <div className="flex min-h-[calc(100vh-64px)]">
      {/* Mobile Drawer Overlay */}
      {mobileSidebar && (
        <div
          className="fixed inset-0 z-30 bg-black/70 lg:hidden"
          onClick={() => setMobileSidebar(false)}
        />
      )}

      {/* Sidebar Categorias */}
      <aside
        className={`${
          mobileSidebar ? 'translate-x-0' : '-translate-x-full'
        } fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-white/[0.07] bg-[#0d0d10] px-5 py-6 transition-transform lg:static lg:translate-x-0`}
      >
        <div className="mb-6 flex items-center justify-between lg:hidden">
          <span className="font-bold text-sm lg:text-base">Categorias</span>
          <button
            onClick={() => setMobileSidebar(false)}
            className="p-1 text-white/50 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/35 font-mono">
          Sua Coleção
        </div>

        <nav className="space-y-1 overflow-y-auto max-h-[50vh] pr-1">
          {fullCategoryList.map((category, i) => {
            const count =
              i === 0
                ? prompts.length
                : i === 1
                ? prompts.filter((p) => p.favorite).length
                : prompts.filter((p) => p.category === category).length;

            const isSelected = activeCategory === category;

            return (
              <button
                key={category}
                onClick={() => {
                  setActiveCategory(category);
                  setMobileSidebar(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition ${
                  isSelected
                    ? 'bg-white/[0.08] text-white font-semibold'
                    : 'text-white/55 hover:bg-white/[0.04] hover:text-white'
                }`}
              >
                <span className={isSelected ? 'text-[#c19cff]' : 'text-white/35'}>
                  {i === 0 ? (
                    <LayoutGrid size={15} />
                  ) : i === 1 ? (
                    <Heart size={15} fill={isSelected ? 'currentColor' : 'none'} />
                  ) : (
                    <Tag size={15} />
                  )}
                </span>
                <span className="truncate">{category}</span>
                <span className="ml-auto text-xs text-white/30 font-mono lg:text-sm">{count}</span>
              </button>
            );
          })}
        </nav>

        {/* Atalhos Rápidos */}
        <div className="mt-auto pt-6 border-t border-white/[0.07] space-y-3">
          <button
            onClick={onGoToImagePrompt}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#b58cff]/30 bg-[#b58cff]/10 py-3 text-xs font-semibold text-[#d4bfff] hover:border-[#b58cff]/60 hover:bg-[#b58cff]/20 transition cursor-pointer lg:text-sm"
          >
            <WandSparkles size={15} />
            <span>Criar prompt com imagem</span>
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <main className="min-w-0 flex-1 px-4 sm:px-8 lg:px-10 py-6 sm:py-8">
        <div className="mx-auto max-w-6xl">
          {/* Header Banner */}
          <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.18em] text-[#b58cff] font-mono lg:text-sm">
                <span className="h-px w-6 bg-[#b58cff]" /> acervo de engenharia de prompts
              </div>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight">
                Prompts para <span className="gradient-text-magic">destravar</span> ideias.
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/50 lg:text-base">
                Uma coleção visual de prompts testados para criação de fotografias, modelos,
                artesanatos, marcas e cenários hiper-realistas.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setMobileSidebar(true)}
                className="lg:hidden flex items-center gap-2 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-white/70 lg:text-sm"
              >
                <Menu size={16} />
                <span>Categorias</span>
              </button>

              <button
                onClick={onGoToImagePrompt}
                className="flex items-center gap-2 rounded-full border border-[#b58cff]/40 bg-[#b58cff]/10 px-4 py-2 text-xs font-semibold text-[#d4bfff] hover:bg-[#b58cff]/20 transition shadow-sm lg:text-sm"
              >
                <WandSparkles size={14} />
                <span>Analisar Foto c/ IA</span>
              </button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="mb-6 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search
                size={18}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
              />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por título, categoria, estilo ou palavra-chave..."
                className="h-12 w-full rounded-xl border border-white/[0.09] bg-white/[0.035] pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-[#b58cff]/60 focus:bg-white/[0.06] lg:text-base"
              />
            </div>

            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className={`flex h-12 items-center justify-between gap-4 rounded-xl border px-4 text-xs font-medium transition cursor-pointer ${
                showAdvanced || selectedTags.length
                  ? 'border-[#b58cff]/50 bg-[#b58cff]/10 text-white'
                  : 'border-white/[0.09] bg-white/[0.035] text-white/65 hover:bg-white/[0.06]'
              }`}
            >
              <span>Filtros avançados</span>
              <ChevronDown
                size={15}
                className={`transition-transform duration-200 ${
                  showAdvanced ? 'rotate-180' : ''
                }`}
              />
            </button>
          </div>

          {/* Advanced Filters */}
          {showAdvanced && (
            <div className="mb-6 rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 sm:p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-white/40">
                  Filtrar por Tags
                </span>
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="rounded-lg border border-white/10 bg-[#15151a] px-3 py-1.5 text-xs text-white/70 outline-none lg:text-sm"
                >
                  <option value="recent">Mais recentes</option>
                  <option value="az">Ordem alfabética (A-Z)</option>
                  <option value="favorites">Favoritos primeiro</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() =>
                      setSelectedTags((current) =>
                        current.includes(tag)
                          ? current.filter((item) => item !== tag)
                          : [...current, tag]
                      )
                    }
                    className={`rounded-full px-3 py-1 font-mono text-[11px] transition ${
                      selectedTags.includes(tag)
                        ? 'bg-gradient-to-r from-[#b58cff] to-[#f45b9a] text-black font-bold'
                        : 'bg-white/[0.06] text-white/60 hover:bg-white/[0.1] hover:text-white'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
                {!allTags.length && (
                  <span className="text-xs text-white/35 lg:text-sm">
                    Nenhuma tag disponível no momento.
                  </span>
                )}
              </div>

              {selectedTags.length > 0 && (
                <button
                  onClick={() => setSelectedTags([])}
                  className="mt-3 text-xs text-[#d4bfff] hover:underline cursor-pointer lg:text-sm"
                >
                  Limpar filtros de tags
                </button>
              )}
            </div>
          )}

          {/* Status Bar */}
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <span>{activeCategory}</span>
            </h2>
            <span className="text-xs text-white/40 font-mono lg:text-sm">
              {visiblePrompts.length} {visiblePrompts.length === 1 ? 'prompt' : 'prompts'}
            </span>
          </div>

          {/* Prompt Grid */}
          {visiblePrompts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {visiblePrompts.map((item, index) => (
                <PromptCard
                  key={item.id}
                  item={item}
                  index={index}
                  onCopy={onCopy}
                  onFavorite={onFavorite}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-white/10 p-12 text-center bg-white/[0.01]">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 mx-auto mb-3 flex items-center justify-center text-[#c19cff]">
                <Sparkles size={22} />
              </div>
              <p className="text-base font-semibold text-white/80">
                Nenhum prompt disponível no momento
              </p>
              <p className="mt-2 text-xs text-white/40 max-w-md mx-auto leading-relaxed lg:text-sm">
                A biblioteca está limpa e pronta para receber novos prompts pelo administrador! Você também pode usar a ferramenta <strong>Criar com Imagem</strong> para extrair prompts de qualquer foto com IA.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={onGoToImagePrompt}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#b58cff] to-[#f45b9a] text-black text-xs font-bold uppercase tracking-wider hover:opacity-90 transition flex items-center gap-2 cursor-pointer shadow-sm lg:text-sm"
                >
                  <WandSparkles size={14} />
                  <span>Criar Prompt com Imagem</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

// =============================================================================
// PROMPT CARD
// =============================================================================
interface PromptCardProps {
  item: PromptItem;
  index: number;
  onCopy: (prompt: string) => void;
  onFavorite: (id: string) => void;
}

const PromptCard: React.FC<PromptCardProps> = ({ item, index, onCopy, onFavorite }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    onCopy(item.prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([item.prompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${item.title.toLowerCase().replace(/[^a-z0-9]/gi, '_')}_prompt.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Arquivo .TXT baixado!');
  };

  return (
    <article className="group relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#111114] flex flex-col transition-all duration-300 hover:-translate-y-1 hover:border-[#b58cff]/50 hover:shadow-[0_16px_40px_rgba(0,0,0,0.5)]">
      {/* Decorative vertical gradient bar */}
      <span className="absolute bottom-0 left-0 top-0 z-10 w-1 bg-gradient-to-b from-[#b58cff] via-[#e97fb7] to-[#f45b9a]" />

      {/* Cover Image Area */}
      <div className="relative aspect-[16/10] overflow-hidden bg-black/40">
        {item.image ? (
          <img
            src={item.image}
            alt={item.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 opacity-90 group-hover:opacity-100"
          />
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-gradient-to-br from-purple-950/20 to-black text-white/30 text-xs lg:text-sm">
            Sem capa
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#111114] via-transparent to-black/30" />

        {/* Category Pill */}
        <div className="absolute left-4 top-4 flex items-center gap-1.5 rounded-full bg-black/60 px-2.5 py-1 backdrop-blur-md border border-white/10 font-mono text-[9px] uppercase tracking-wider text-white/90">
          <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-br from-[#b58cff] to-[#f45b9a]" />
          <span>{item.category}</span>
        </div>

        {/* Favorite Heart Button */}
        <button
          type="button"
          aria-label={item.favorite ? 'Remover dos favoritos' : 'Favoritar'}
          onClick={(e) => {
            e.stopPropagation();
            onFavorite(item.id);
          }}
          className={`absolute right-4 top-4 rounded-full p-2 backdrop-blur-md transition-all duration-200 hover:scale-110 cursor-pointer ${
            item.favorite
              ? 'bg-[#f45b9a]/25 text-[#ff78ae] border border-[#f45b9a]/40'
              : 'bg-black/50 text-white/60 hover:text-[#ff78ae] border border-white/10'
          }`}
        >
          <Heart size={15} fill={item.favorite ? 'currentColor' : 'none'} />
        </button>

        {/* Card Title on bottom of image */}
        <div className="absolute bottom-3 left-4 right-4">
          <h3 className="font-bold text-lg text-white drop-shadow-md leading-tight line-clamp-1">
            {item.title}
          </h3>
          {item.description && (
            <p className="mt-0.5 text-xs text-white/70 line-clamp-1 drop-shadow-sm lg:text-sm">
              {item.description}
            </p>
          )}
        </div>
      </div>

      {/* Card Content & Action Area */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        {/* Tags */}
        <div className="mb-2.5 flex flex-wrap gap-1 min-h-[22px]">
          {(item.tags || []).slice(0, 4).map((tag) => (
            <span
              key={tag}
              className="rounded-md bg-[#b58cff]/10 border border-[#b58cff]/20 px-2 py-0.5 font-mono text-[10px] text-[#d4bfff]"
            >
              #{tag}
            </span>
          ))}
        </div>

        {/* Prompt Preview Snippet */}
        <div className="mb-4 rounded-xl bg-black/40 border border-white/[0.06] p-3 text-xs font-mono leading-relaxed text-white/60 line-clamp-3 select-all lg:text-sm">
          {item.prompt}
        </div>

        {/* Actions: Copiar & Baixar .txt */}
        <div className="grid grid-cols-5 gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className={`col-span-4 flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition active:scale-[0.98] cursor-pointer ${
              copied
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-gradient-to-r from-[#b58cff]/20 to-[#f45b9a]/20 text-white hover:from-[#b58cff]/30 hover:to-[#f45b9a]/30 border border-[#b58cff]/30 hover:border-[#b58cff]/60'
            }`}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copiado!' : 'Copiar Prompt'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            title="Baixar como arquivo .TXT"
            className="col-span-1 flex items-center justify-center rounded-xl bg-white/[0.05] border border-white/10 hover:bg-white/10 hover:text-white text-white/70 transition cursor-pointer"
          >
            <Download size={15} />
          </button>
        </div>
      </div>
    </article>
  );
};

// =============================================================================
// 2. CRIAR COM IMAGEM (Análise por IA com Gemini Flash + Edição + Download)
// =============================================================================
interface ImagePromptViewProps {
  onBack: () => void;
  onCopy: (prompt: string) => void;
}

const ImagePromptView: React.FC<ImagePromptViewProps> = ({ onBack, onCopy }) => {
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [instructions, setInstructions] = useState('');
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSelectImage = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Escolha um arquivo de imagem.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error('A imagem deve ter no máximo 8 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setImageDataUrl(String(reader.result));
      setFileName(file.name);
      setPrompt('');
    };
    reader.readAsDataURL(file);
  };

  const handleGeneratePrompt = async () => {
    if (!imageDataUrl) return;
    setIsGenerating(true);

    try {
      const match = imageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
      if (!match) throw new Error('Formato de imagem inválido.');
      const [, mimeType, encoded] = match;

      const systemPrompt = `Você é um diretor de arte e engenheiro de prompts especialista mundial em geração de imagens hiper-realistas (estilo Midjourney v6, Nano Banana 2 e DALL-E 3).
Sua missão: Realizar uma dissecação forense e artística da imagem fornecida para gerar um prompt completo, rico e imediatamente utilizável para recriar a mesma direção visual em outra IA.
Detalhe com precisão:
1. Sujeito, pose e expressão
2. Enquadramento e ângulo de câmera (ex: 85mm f/1.4 close-up portrait, overhead shot, etc.)
3. Iluminação (ex: golden hour, volumetric rays, soft studio rim lighting, cinematic shadows)
4. Paleta de cores e grading
5. Figurino, tecidos, texturas de pele e materiais
6. Cenário e atmosfera de fundo

Responda SOMENTE com o texto do prompt completo em português, pronto para copiar, sem introduções ou explicações.`;

      const userText = `Analise detalhadamente esta imagem de referência e gere o prompt perfeito para recriar o estilo.${
        instructions ? ` Instruções extras personalizadas: ${instructions}` : ''
      }`;

      const res = await fetch('/api/gemini/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [{ text: userText }, { inlineData: { mimeType, data: encoded } }],
            },
          ],
          systemInstruction: { parts: [{ text: systemPrompt }] },
        }),
      });

      if (!res.ok) throw new Error('Falha na resposta do servidor.');
      const data = await res.json();
      const generated = data.text || data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!generated) throw new Error('Não foi possível extrair o prompt da imagem.');
      setPrompt(generated.trim());
      toast.success('Prompt criado pela IA com sucesso!', {
        description: 'Você pode editar o texto abaixo antes de copiar ou baixar.',
      });
    } catch (err: any) {
      toast.error('Erro na análise da imagem', {
        description: err.message || 'Tente novamente em instantes.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyPrompt = async () => {
    if (!prompt) return;
    onCopy(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadTxt = () => {
    if (!prompt) return;
    const blob = new Blob([prompt], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName.replace(/\.[^.]+$/, '') || 'magic-prompt'}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Prompt baixado em arquivo .TXT!');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 py-8 md:max-w-6xl">
      {/* Top Breadcrumb */}
      <div className="mb-6 flex items-center justify-between">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-white/60 hover:text-white transition cursor-pointer lg:text-sm"
        >
          <ArrowLeft size={16} />
          <span>Voltar para Biblioteca</span>
        </button>

        <span className="rounded-full bg-[#b58cff]/10 border border-[#b58cff]/20 px-3 py-1 font-mono text-[10px] text-[#d4bfff] uppercase tracking-widest">
          AI Vision Lab
        </span>
      </div>

      {/* Hero Header */}
      <div className="mb-8 max-w-2xl">
        <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#b58cff] flex items-center gap-2">
          <Sparkles size={14} /> gerador de prompt por imagem
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          Transforme uma imagem em um <span className="gradient-text-magic">ponto de partida.</span>
        </h1>
        <p className="mt-3 text-sm text-white/50 leading-relaxed lg:text-base">
          Envie qualquer foto ou arte. A Inteligência Artificial observará cada detalhe da cena,
          iluminação, enquadramento e paleta para gerar um prompt preciso e editável.
        </p>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Step 1: Upload & Instructions */}
        <section className="rounded-2xl border border-white/[0.09] bg-[#111114] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-white/40">
                  01 · Imagem de Referência
                </span>
                <h2 className="text-lg font-bold text-white mt-1">O que deseja analisar?</h2>
              </div>

              {imageDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setImageDataUrl('');
                    setFileName('');
                    setPrompt('');
                  }}
                  className="rounded-lg p-2 text-white/40 hover:text-white hover:bg-white/10"
                  title="Remover imagem"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            <label
              className={`relative flex min-h-[280px] sm:min-h-[320px] cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition-all ${
                imageDataUrl
                  ? 'border-[#b58cff]/50 bg-black/40'
                  : 'border-white/15 bg-white/[0.02] hover:border-[#b58cff]/60 hover:bg-[#b58cff]/[0.05]'
              }`}
            >
              {imageDataUrl ? (
                <img
                  src={imageDataUrl}
                  alt="Referência"
                  className="h-full w-full max-h-[320px] object-contain"
                />
              ) : (
                <div className="text-center p-6">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#b58cff]/20 to-[#f45b9a]/20 text-[#d4bfff]">
                    <ImagePlus size={26} />
                  </div>
                  <p className="text-sm font-semibold text-white lg:text-base">Clique para enviar imagem</p>
                  <p className="mt-1.5 text-xs text-white/40 lg:text-sm">PNG, JPG ou WEBP (até 8 MB)</p>
                </div>
              )}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleSelectImage(e.target.files?.[0])}
              />
            </label>

            {fileName && (
              <p className="mt-2.5 truncate font-mono text-[10px] text-white/40">
                Arquivo: {fileName}
              </p>
            )}

            <div className="mt-5">
              <label className="block mb-2 font-mono text-[10px] uppercase tracking-wider text-white/40">
                Instruções adicionais <span className="text-white/20 normal-case">(opcional)</span>
              </label>
              <textarea
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="Ex.: deixe mais cinematográfico, foque nos detalhes da roupa, estilo editorial anos 90, iluminação neon..."
                rows={3}
                className="field-magic resize-none"
              />
            </div>
          </div>

          <button
            type="button"
            disabled={!imageDataUrl || isGenerating}
            onClick={handleGeneratePrompt}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#b58cff] to-[#f45b9a] py-3.5 text-sm font-bold text-black transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shadow-lg shadow-purple-950/30 lg:text-base"
          >
            {isGenerating ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                <span>Analisando cada detalhe da imagem...</span>
              </>
            ) : (
              <>
                <WandSparkles size={18} />
                <span>Gerar Prompt com IA</span>
              </>
            )}
          </button>
        </section>

        {/* Step 2: Prompt Result & Editing */}
        <section className="rounded-2xl border border-white/[0.09] bg-[#111114] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div>
                <span className="font-mono text-[10px] uppercase tracking-wider text-white/40">
                  02 · Resultado Editável
                </span>
                <h2 className="text-lg font-bold text-white mt-1">Prompt Extraído</h2>
              </div>

              {prompt && (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
                    title="Copiar prompt"
                  >
                    {copied ? <Check size={16} className="text-emerald-400" /> : <Clipboard size={16} />}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    className="p-2 rounded-lg bg-white/[0.06] hover:bg-white/10 text-white/70 hover:text-white transition cursor-pointer"
                    title="Baixar arquivo TXT"
                  >
                    <Download size={16} />
                  </button>
                </div>
              )}
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="O prompt detalhado gerado pela IA aparecerá aqui. Você poderá ler, alterar palavras ou adicionar seus próprios toques criativos antes de copiar ou baixar."
              className="w-full min-h-[340px] rounded-xl border border-white/[0.08] bg-black/30 p-4 font-mono text-xs leading-relaxed text-white/85 outline-none transition placeholder:text-white/25 focus:border-[#b58cff]/50 resize-y lg:text-sm"
            />
          </div>

          <div className="mt-6">
            {prompt ? (
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#b58cff]/20 to-[#f45b9a]/20 border border-[#b58cff]/40 py-3 text-xs font-bold text-white hover:from-[#b58cff]/35 hover:to-[#f45b9a]/35 transition cursor-pointer lg:text-sm"
                >
                  {copied ? <Check size={16} className="text-emerald-300" /> : <Clipboard size={16} />}
                  <span>{copied ? 'Copiado!' : 'Copiar Texto'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadTxt}
                  className="flex items-center justify-center gap-2 rounded-xl bg-white/[0.07] border border-white/10 py-3 text-xs font-bold text-white hover:bg-white/15 transition cursor-pointer lg:text-sm"
                >
                  <Download size={16} />
                  <span>Baixar .TXT</span>
                </button>
              </div>
            ) : (
              <p className="text-center font-mono text-[11px] text-white/30 py-2">
                Envie uma imagem ao lado e clique no botão para gerar o prompt.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

export default MagicPromptsApp;
