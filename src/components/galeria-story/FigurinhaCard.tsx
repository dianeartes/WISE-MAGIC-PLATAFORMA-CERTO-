import React, { useState } from 'react';
import { Heart, Download, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Figurinha } from './types';
import { downloadMediaUrl, recordDownload } from './storage';

interface FigurinhaCardProps {
  figurinha: Figurinha;
  isFavorite?: boolean;
  onOpenDetail: (figurinha: Figurinha) => void;
  onToggleFavorite: (id: string) => Promise<void> | void;
  onDownloaded?: () => void;
  onEdit?: (figurinha: Figurinha) => void;
  onDelete?: (figurinha: Figurinha) => void;
}

export const FigurinhaCard: React.FC<FigurinhaCardProps> = ({
  figurinha,
  isFavorite = false,
  onOpenDetail,
  onToggleFavorite,
  onDownloaded,
  onEdit,
  onDelete,
}) => {
  const [busy, setBusy] = useState(false);

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const safeName = `${figurinha.nome.replace(/[^a-z0-9]+/gi, '_') || 'figurinha'}.png`;
      await downloadMediaUrl(figurinha.imagem_url, safeName);
      await recordDownload(figurinha);
      onDownloaded?.();
      toast.success('Figurinha baixada!');
    } catch {
      toast.error('Falha ao baixar figurinha');
    }
  };

  const handleFav = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      await onToggleFavorite(figurinha.id);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="group relative overflow-hidden rounded-2xl sc-bg-card sc-shadow-card ring-1 ring-white/10 transition-all hover:ring-[#ff4fd8]/50 hover:-translate-y-0.5">
      <div className="relative">
        <button
          type="button"
          onClick={() => onOpenDetail(figurinha)}
          className="flex w-full aspect-square items-center justify-center sc-bg-stage p-1.5 sm:p-2 cursor-pointer focus:outline-none"
        >
          <img
            src={figurinha.imagem_url}
            alt={figurinha.nome}
            loading="lazy"
            className="max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-105"
          />
        </button>

        {/* Download icon — top-left (44px touch target) */}
        <button
          type="button"
          onClick={handleDownload}
          aria-label="Baixar"
          className="absolute left-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full text-white transition-transform hover:scale-110 cursor-pointer"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-black/60 backdrop-blur-md">
            <Download className="h-4 w-4" />
          </span>
        </button>

        {/* Favorite icon — top-right (44px touch target) */}
        <button
          type="button"
          onClick={handleFav}
          aria-label="Favoritar"
          disabled={busy}
          className="absolute right-1.5 top-1.5 grid h-11 w-11 place-items-center rounded-full text-white transition-transform hover:scale-110 disabled:opacity-50 cursor-pointer"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-black/60 backdrop-blur-md">
            <Heart
              className={`h-4 w-4 ${isFavorite ? 'text-[#ff4fd8]' : 'text-white'}`}
              fill={isFavorite ? 'currentColor' : 'none'}
            />
          </span>
        </button>

        <div className="pointer-events-none absolute left-2 bottom-2 flex flex-wrap gap-1">
          {figurinha.novidade && (
            <span className="rounded-full sc-bg-gradient-brand px-2 py-0.5 text-[10px] font-bold uppercase text-white sc-shadow-brand">
              Novo
            </span>
          )}
          {figurinha.em_alta && (
            <span className="rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
              Em alta
            </span>
          )}
        </div>
      </div>

      <div className="px-3 pb-3 pt-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-semibold text-white" title={figurinha.nome}>
            {figurinha.nome}
          </p>
          {(onEdit || onDelete) && (
            <div className="flex items-center gap-1 shrink-0">
              {onEdit && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(figurinha);
                  }}
                  aria-label="Editar"
                  className="grid h-7 w-7 place-items-center rounded-full sc-text-muted hover:text-white cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(figurinha);
                  }}
                  aria-label="Excluir"
                  className="grid h-7 w-7 place-items-center rounded-full text-red-400 hover:bg-red-500/15 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={handleDownload}
          className="mt-2 inline-flex min-h-[44px] sm:min-h-[40px] w-full items-center justify-center gap-1.5 rounded-full sc-bg-gradient-brand px-3 py-2 text-xs font-bold text-white sc-shadow-brand transition-transform hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Salvar
        </button>
      </div>
    </div>
  );
};
