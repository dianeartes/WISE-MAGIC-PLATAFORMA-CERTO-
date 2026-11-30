import React from 'react';
import { ChevronLeft, Download, Heart, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Categoria, Figurinha } from './types';
import { downloadMediaUrl, recordDownload } from './storage';

interface FigurinhaDetailViewProps {
  figurinha: Figurinha;
  categoria?: Categoria | null;
  isFavorite: boolean;
  onBack: () => void;
  onOpenCategoria: (categoria: Categoria) => void;
  onToggleFavorite: (id: string) => Promise<void>;
  onDownloaded?: () => void;
}

export const FigurinhaDetailView: React.FC<FigurinhaDetailViewProps> = ({
  figurinha,
  categoria,
  isFavorite,
  onBack,
  onOpenCategoria,
  onToggleFavorite,
  onDownloaded,
}) => {
  const handleDownload = async () => {
    try {
      const safeName = `${figurinha.nome.replace(/[^a-z0-9]+/gi, '_') || 'figurinha'}.png`;
      await downloadMediaUrl(figurinha.imagem_url, safeName);
      await recordDownload(figurinha);
      onDownloaded?.();
      toast.success('Baixada!');
    } catch {
      toast.error('Falha ao baixar figurinha');
    }
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        try {
          const res = await fetch(figurinha.imagem_url);
          const blob = await res.blob();
          const file = new File([blob], `${figurinha.nome}.png`, {
            type: blob.type || 'image/png',
          });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ title: figurinha.nome, files: [file] });
            return;
          }
        } catch {
          // fallback to sharing text/title
        }
        await navigator.share({ title: figurinha.nome, text: `Confira esta figurinha: ${figurinha.nome}` });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(figurinha.nome);
        toast.success('Nome da figurinha copiado!');
      }
    } catch {
      // user cancelled share
    }
  };

  return (
    <div className="w-full px-4 pt-6 sm:px-6 lg:px-10">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-h-[44px] items-center gap-1 text-sm sc-text-muted hover:text-white cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" /> Voltar
      </button>

      <div className="mt-3 overflow-hidden rounded-3xl border sc-border-subtle sc-bg-card sc-shadow-card lg:grid lg:grid-cols-[minmax(360px,520px)_1fr]">
        <div className="aspect-square max-h-[48dvh] lg:max-h-none w-full sc-bg-gradient-brand-soft flex items-center justify-center p-5 sm:p-10">
          <img
            src={figurinha.imagem_url}
            alt={figurinha.nome}
            className="h-full w-full object-contain"
          />
        </div>
        <div className="flex flex-col justify-center p-6 sm:p-8 lg:p-10">
          <h1 className="sc-font-display text-2xl sm:text-3xl font-semibold text-white">
            {figurinha.nome}
          </h1>
          {categoria && (
            <button
              type="button"
              onClick={() => onOpenCategoria(categoria)}
              className="mt-2 inline-block self-start text-sm text-[#ff4fd8] hover:underline cursor-pointer"
            >
              {categoria.nome}
            </button>
          )}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl">
            <button
              type="button"
              onClick={() => onToggleFavorite(figurinha.id)}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border sc-border-subtle sc-bg-main px-4 py-3 text-sm font-medium text-white hover:border-[#ff4fd8]/60 cursor-pointer"
            >
              <Heart
                className={`h-4 w-4 ${isFavorite ? 'text-[#ff4fd8]' : ''}`}
                fill={isFavorite ? 'currentColor' : 'none'}
              />
              {isFavorite ? 'Favorito' : 'Favoritar'}
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border sc-border-subtle sc-bg-main px-4 py-3 text-sm font-medium text-white hover:border-[#ff4fd8]/60 cursor-pointer"
            >
              <Share2 className="h-4 w-4" /> Compartilhar
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-full sc-bg-gradient-brand px-4 py-3 text-sm font-bold text-white sc-shadow-brand hover:opacity-95 cursor-pointer"
            >
              <Download className="h-4 w-4" /> Baixar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
