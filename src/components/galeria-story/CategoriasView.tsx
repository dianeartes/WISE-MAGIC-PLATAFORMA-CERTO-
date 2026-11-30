import React from 'react';
import { ChevronLeft } from 'lucide-react';
import type { Categoria, Figurinha } from './types';
import { FigurinhaCard } from './FigurinhaCard';

interface CategoriasViewProps {
  categorias: Categoria[];
  figurinhas: Figurinha[];
  selectedCategoria: Categoria | null;
  favIds: Set<string>;
  onSelectCategoria: (cat: Categoria | null) => void;
  onOpenDetail: (fig: Figurinha) => void;
  onToggleFavorite: (id: string) => Promise<void>;
  onDownloaded: () => void;
}

export const CategoriasView: React.FC<CategoriasViewProps> = ({
  categorias,
  figurinhas,
  selectedCategoria,
  favIds,
  onSelectCategoria,
  onOpenDetail,
  onToggleFavorite,
  onDownloaded,
}) => {
  if (selectedCategoria) {
    const figsInCat = figurinhas.filter((f) => f.categoria_id === selectedCategoria.id);

    return (
      <div className="w-full px-4 pt-6 sm:px-6 lg:px-10">
        <button
          type="button"
          onClick={() => onSelectCategoria(null)}
          className="inline-flex min-h-[44px] items-center gap-1 text-sm sc-text-muted hover:text-white cursor-pointer"
        >
          <ChevronLeft className="h-4 w-4" /> Categorias
        </button>
        <h1 className="mt-2 sc-font-display text-3xl font-bold text-white">
          {selectedCategoria.nome}
        </h1>
        <p className="mt-1 text-sm sc-text-muted">
          {figsInCat.length} {figsInCat.length === 1 ? 'figurinha' : 'figurinhas'}
        </p>

        <div className="mt-6 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6">
          {figsInCat.map((f) => (
            <FigurinhaCard
              key={f.id}
              figurinha={f}
              isFavorite={favIds.has(f.id)}
              onOpenDetail={onOpenDetail}
              onToggleFavorite={onToggleFavorite}
              onDownloaded={onDownloaded}
            />
          ))}
        </div>

        {figsInCat.length === 0 && (
          <div className="mt-6 rounded-2xl border border-dashed sc-border-subtle sc-bg-card/60 p-10 text-center sc-text-muted">
            Nenhuma figurinha nesta categoria ainda.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="w-full px-4 pt-6 sm:px-6 lg:px-10">
      <h1 className="sc-font-display text-3xl font-bold text-white">Categorias</h1>
      <p className="mt-1 text-sm sc-text-muted">Explore figurinhas por tema.</p>

      <div className="mt-6 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {categorias.map((c) => {
          const count = figurinhas.filter((f) => f.categoria_id === c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onSelectCategoria(c)}
              className="group block w-full text-left overflow-hidden rounded-2xl ring-1 ring-[#ff4fd8]/40 sc-shadow-card transition-all hover:ring-[#ff4fd8]/80 hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="relative aspect-[4/5] overflow-hidden sc-bg-card">
                {c.capa_url ? (
                  <img
                    src={c.capa_url}
                    alt={c.nome}
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  />
                ) : (
                  <div className="absolute inset-0 sc-bg-gradient-brand-soft" />
                )}
                <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/55 to-black/80" />
                <div className="absolute inset-0 flex items-center justify-center px-3">
                  <span className="sc-font-display text-xl md:text-2xl font-normal italic lowercase text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] text-center">
                    {c.nome}
                  </span>
                </div>
                {count > 0 && (
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
                    {count}
                  </span>
                )}
              </div>
              <div className="sc-bg-gradient-brand px-3 py-2.5 text-center">
                <h3 className="text-sm font-bold text-white drop-shadow-sm truncate">{c.nome}</h3>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
