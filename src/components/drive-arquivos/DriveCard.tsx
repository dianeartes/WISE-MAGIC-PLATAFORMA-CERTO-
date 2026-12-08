import React from 'react';
import { Download, Eye, Trash2 } from 'lucide-react';
import type { DriveItem } from '@/lib/drive/driveStorage';

interface DriveCardProps {
  item: DriveItem;
  onPreview: (item: DriveItem) => void;
  onDelete?: (id: string) => void;
}

export const DriveCard: React.FC<DriveCardProps> = ({
  item,
  onPreview,
  onDelete,
}) => {
  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    const link = document.createElement('a');
    link.href = item.url;
    link.download = `${item.title.replace(/[\s\W]+/g, '_')}.${item.format.toLowerCase()}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <article
      onClick={() => onPreview(item)}
      className="group relative flex flex-col overflow-hidden rounded-[26px] bg-[#1a0c2c] border border-purple-500/25 shadow-[0_8px_30px_rgba(0,0,0,0.5)] transition-all duration-300 hover:-translate-y-1 hover:border-pink-500/60 hover:shadow-[0_12px_40px_rgba(236,72,153,0.3)] cursor-pointer"
    >
      {/* Image Preview Container */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0e0618] rounded-t-[25px]">
        <img
          src={item.url}
          alt={item.title}
          loading="lazy"
          onError={(e) => {
            const target = e.currentTarget;
            if (target.src !== '/assets/drive/corujinha-sabedoria.png') {
              target.src = '/assets/drive/corujinha-sabedoria.png';
            }
          }}
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1a0c2c] via-transparent to-black/20 pointer-events-none" />

        {/* Delete button (if user created) */}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete(item.id);
            }}
            title="Excluir arquivo do Drive"
            className="absolute top-3 right-3 size-8 rounded-full bg-black/60 hover:bg-red-600 text-white/80 hover:text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer z-10"
          >
            <Trash2 className="size-4" />
          </button>
        )}
      </div>

      {/* Card Body */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between gap-3 bg-[#1a0c2c]">
        <div>
          {/* Pills row: Category & Format (Matching screenshot) */}
          <div className="flex flex-wrap items-center gap-2 mb-2.5">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-[11px] lg:text-sm font-bold uppercase tracking-wider text-purple-200 bg-[#35154d] border border-purple-400/30">
              {item.category}
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] lg:text-sm font-black uppercase text-zinc-300 bg-[#120820] border border-white/10">
              {item.format}
            </span>
          </div>

          {/* Title */}
          <h3 className="text-base sm:text-lg lg:text-xl font-black text-white tracking-tight leading-snug group-hover:text-pink-300 transition-colors line-clamp-1">
            {item.title}
          </h3>

          {/* Subtitle / Description - Only shows genuine descriptions, removing boilerplate repeated texts */}
          {item.description && item.description !== 'Arquivo disponivel no Drive do cliente.' && (
            <p className="text-xs sm:text-[13px] lg:text-sm text-zinc-400 mt-1 font-medium leading-relaxed line-clamp-2">
              {item.description}
            </p>
          )}
        </div>

        {/* Buttons Row */}
        <div className="pt-2 flex items-center gap-2">
          {/* Orange Download Button */}
          <button
            onClick={handleDownload}
            className="flex-1 h-10 px-3 rounded-xl bg-[#f26522] hover:bg-[#d95314] active:scale-95 text-white font-bold text-xs lg:text-sm uppercase tracking-wide flex items-center justify-center gap-1.5 shadow-[0_4px_14px_rgba(242,101,34,0.4)] transition-all cursor-pointer"
          >
            <Download className="size-4 shrink-0" />
            <span className="truncate">Baixar</span>
          </button>

          {/* Dark Outline Visualizar Button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onPreview(item);
            }}
            className="h-10 px-4 rounded-xl bg-[#2b1646] hover:bg-[#381c5c] text-white font-bold text-xs lg:text-sm uppercase tracking-wide flex items-center justify-center gap-1.5 border border-purple-500/30 transition-all cursor-pointer"
          >
            <Eye className="size-4 shrink-0" />
            <span>Ver</span>
          </button>
        </div>
      </div>
    </article>
  );
};
