import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Heart,
  Home,
  LayoutGrid,
  Lightbulb,
  Search,
  Video,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import './story-criativo.css';
import type { Categoria, Figurinha, Ideia, StoryTab, VideoItem } from './types';
import {
  listCategorias,
  listFavoriteIds,
  listFigurinhas,
  listIdeias,
  listVideos,
  toggleFavorite,
} from './storage';
import { StoryLogo } from './Logo';
import { FigurinhaCard } from './FigurinhaCard';
import { FigurinhaDetailView } from './FigurinhaDetailView';
import { CategoriasView } from './CategoriasView';
import { IdeiasView } from './IdeiasView';
import { VideosView } from './VideosView';
import { FavoritasView } from './FavoritasView';

interface GaleriaStoryAppProps {
  onClose?: () => void;
}

const FILTROS = [
  { id: 'todas', label: 'Todas' },
  { id: 'alta', label: 'Em alta' },
  { id: 'novidades', label: 'Novidades' },
  { id: 'favoritas', label: 'Favoritas' },
] as const;

type Filtro = (typeof FILTROS)[number]['id'];

const NAV_ITEMS: Array<{ id: Exclude<StoryTab, 'admin'>; label: string; icon: React.FC<{ className?: string; strokeWidth?: number }> }> = [
  { id: 'inicio', label: 'Início', icon: Home },
  { id: 'categorias', label: 'Categorias', icon: LayoutGrid },
  { id: 'ideias', label: 'Ideias', icon: Lightbulb },
  { id: 'videos', label: 'Vídeos', icon: Video },
  { id: 'favoritas', label: 'Favoritas', icon: Heart },
];

export const GaleriaStoryApp: React.FC<GaleriaStoryAppProps> = ({ onClose }) => {
  const [tab, setTab] = useState<Exclude<StoryTab, 'admin'>>('inicio');
  const [loading, setLoading] = useState(true);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [figurinhas, setFigurinhas] = useState<Figurinha[]>([]);
  const [ideias, setIdeias] = useState<Ideia[]>([]);
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [favIds, setFavIds] = useState<Set<string>>(new Set());

  const [searchQuery, setSearchQuery] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [selectedCategoria, setSelectedCategoria] = useState<Categoria | null>(null);
  const [selectedFigurinha, setSelectedFigurinha] = useState<Figurinha | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [cats, figs, ids, vids, favs] = await Promise.all([
        listCategorias(),
        listFigurinhas(),
        listIdeias(),
        listVideos(),
        listFavoriteIds(),
      ]);
      setCategorias(cats);
      setFigurinhas(figs);
      setIdeias(ids);
      setVideos(vids);
      setFavIds(favs);
    } catch (err) {
      console.error('Erro ao carregar Story Criativo:', err);
      toast.error('Erro ao carregar dados locais');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleFavorite = async (id: string) => {
    const nextIsFav = await toggleFavorite(id);
    setFavIds((prev) => {
      const copy = new Set(prev);
      if (nextIsFav) copy.add(id);
      else copy.delete(id);
      return copy;
    });
  };

  const visibleFigurinhas = useMemo(() => {
    let list = figurinhas;
    if (filtro === 'alta') list = list.filter((f) => f.em_alta);
    if (filtro === 'novidades') list = list.filter((f) => f.novidade);
    if (filtro === 'favoritas') list = list.filter((f) => favIds.has(f.id));
    if (searchQuery.trim()) {
      const t = searchQuery.toLowerCase();
      list = list.filter((f) => f.nome.toLowerCase().includes(t));
    }
    return list;
  }, [figurinhas, filtro, favIds, searchQuery]);

  const catMap = useMemo(() => new Map(categorias.map((c) => [c.id, c])), [categorias]);

  const handleNavigateTab = (nextTab: Exclude<StoryTab, 'admin'>) => {
    setSelectedFigurinha(null);
    if (nextTab !== 'categorias') setSelectedCategoria(null);
    setTab(nextTab);
  };

  return (
    <div className="galeria-story-app story-criativo-root min-h-[100dvh] w-full overflow-x-hidden pb-[calc(5.75rem+env(safe-area-inset-bottom))] md:pb-28">
      <Toaster theme="dark" position="top-center" richColors />

      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b sc-border-subtle sc-glass px-3 py-2.5 sm:px-6 sm:py-3 lg:px-10">
        <div className="flex w-full items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Voltar ao Wise Magic"
                className="inline-flex min-h-[44px] sm:min-h-[40px] shrink-0 items-center gap-1.5 rounded-full border sc-border-subtle sc-bg-card px-3 sm:px-3.5 py-1.5 text-xs font-semibold text-white hover:border-[#ff4fd8]/60 transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Voltar</span>
              </button>
            )}
            <StoryLogo size={34} />
          </div>
        </div>
      </header>

      {/* Main Views */}
      {loading ? (
        <div className="grid min-h-[60vh] place-items-center">
          <div className="h-10 w-10 animate-spin rounded-full border-2 border-[#ff4fd8] border-t-transparent" />
        </div>
      ) : selectedFigurinha ? (
        <FigurinhaDetailView
          figurinha={selectedFigurinha}
          categoria={
            selectedFigurinha.categoria_id
              ? catMap.get(selectedFigurinha.categoria_id) ?? null
              : null
          }
          isFavorite={favIds.has(selectedFigurinha.id)}
          onBack={() => setSelectedFigurinha(null)}
          onOpenCategoria={(cat) => {
            setSelectedFigurinha(null);
            setSelectedCategoria(cat);
            setTab('categorias');
          }}
          onToggleFavorite={handleToggleFavorite}
          onDownloaded={loadAll}
        />
      ) : tab === 'inicio' ? (
        <div className="w-full px-4 pt-4 sm:px-6 lg:px-10">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 sc-text-muted" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar figurinhas..."
              className="w-full min-h-[46px] rounded-full border sc-border-subtle sc-bg-card py-2.5 pl-11 pr-4 text-base sm:text-sm text-white placeholder:text-[#bdbdbd] outline-none focus:border-[#ff4fd8]"
            />
          </div>

          <div className="mt-4 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-2 overflow-x-auto sc-no-scrollbar pb-1">
            {FILTROS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltro(f.id)}
                className={`whitespace-nowrap shrink-0 min-h-[40px] rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  filtro === f.id
                    ? 'sc-bg-gradient-brand text-white sc-shadow-brand'
                    : 'border sc-border-subtle sc-bg-card sc-text-muted hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <section className="mt-5">
            {visibleFigurinhas.length === 0 ? (
              <div className="grid min-h-[48vh] place-items-center rounded-3xl border border-dashed sc-border-subtle sc-bg-card/50 px-6 py-16 text-center">
                <div className="flex flex-col items-center">
                  <p className="sc-font-display text-2xl text-white">Nenhuma figurinha por aqui ainda</p>
                  <p className="mt-2 max-w-md text-sm sc-text-muted">
                    {searchQuery.trim() || filtro !== 'todas'
                      ? 'Nenhuma figurinha encontrada para esse filtro ou busca.'
                      : 'Em breve novas figurinhas exclusivas estarão disponíveis por aqui.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6">
                {visibleFigurinhas.map((f) => (
                  <FigurinhaCard
                    key={f.id}
                    figurinha={f}
                    isFavorite={favIds.has(f.id)}
                    onOpenDetail={setSelectedFigurinha}
                    onToggleFavorite={handleToggleFavorite}
                    onDownloaded={loadAll}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      ) : tab === 'categorias' ? (
        <CategoriasView
          categorias={categorias}
          figurinhas={figurinhas}
          selectedCategoria={selectedCategoria}
          favIds={favIds}
          onSelectCategoria={setSelectedCategoria}
          onOpenDetail={setSelectedFigurinha}
          onToggleFavorite={handleToggleFavorite}
          onDownloaded={loadAll}
        />
      ) : tab === 'ideias' ? (
        <IdeiasView ideias={ideias} />
      ) : tab === 'videos' ? (
        <VideosView videos={videos} />
      ) : (
        <FavoritasView
          figurinhas={figurinhas}
          favIds={favIds}
          onOpenDetail={setSelectedFigurinha}
          onToggleFavorite={handleToggleFavorite}
          onDownloaded={loadAll}
        />
      )}

      {/* Floating Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 sc-glass border-t sc-border-subtle md:left-1/2 md:-translate-x-1/2 md:bottom-4 md:rounded-full md:border md:w-fit md:px-2">
        <ul className="grid w-full grid-cols-5 items-center px-1 py-1.5 pb-[max(0.4rem,env(safe-area-inset-bottom))] md:flex md:w-auto md:gap-1 md:px-1.5 md:py-2">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <li key={id} className="min-w-0">
                <button
                  type="button"
                  onClick={() => handleNavigateTab(id)}
                  className={`flex w-full min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-2xl md:rounded-full px-0.5 py-1 text-[10px] leading-tight transition-all md:w-auto md:flex-row md:gap-2 md:text-xs md:px-4 md:py-2 cursor-pointer ${
                    active
                      ? 'sc-bg-gradient-brand text-white sc-shadow-brand'
                      : 'sc-text-muted hover:text-white'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" strokeWidth={active ? 2.4 : 1.8} />
                  <span className={`max-w-full truncate ${active ? 'font-semibold' : ''}`}>{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
};

export default GaleriaStoryApp;
