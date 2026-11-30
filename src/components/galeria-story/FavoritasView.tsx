import React from 'react';
import type { Figurinha } from './types';
import { FigurinhaCard } from './FigurinhaCard';

interface FavoritasViewProps {
  figurinhas: Figurinha[];
  favIds: Set<string>;
  onOpenDetail: (fig: Figurinha) => void;
  onToggleFavorite: (id: string) => Promise<void>;
  onDownloaded: () => void;
}

export const FavoritasView: React.FC<FavoritasViewProps> = ({
  figurinhas,
  favIds,
  onOpenDetail,
  onToggleFavorite,
  onDownloaded,
}) => {
  const favFigs = figurinhas.filter((f) => favIds.has(f.id));

  return (
    <div className="w-full px-4 pt-6 sm:px-6 lg:px-10">
      <h1 className="sc-font-display text-3xl font-bold text-white">Suas favoritas</h1>
      <p className="mt-1 text-sm sc-text-muted">
        {favFigs.length} {favFigs.length === 1 ? 'figurinha salva' : 'figurinhas salvas'}
      </p>

      {favFigs.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-dashed sc-border-subtle sc-bg-card/50 p-10 text-center sc-text-muted">
          Você ainda não favoritou nenhuma figurinha.
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3.5 md:grid-cols-3 lg:grid-cols-5 2xl:grid-cols-6">
          {favFigs.map((f) => (
            <FigurinhaCard
              key={f.id}
              figurinha={f}
              isFavorite={true}
              onOpenDetail={onOpenDetail}
              onToggleFavorite={onToggleFavorite}
              onDownloaded={onDownloaded}
            />
          ))}
        </div>
      )}
    </div>
  );
};
