import React from 'react';
import { X, Download } from 'lucide-react';
import type { DriveItem } from '@/lib/drive/driveStorage';

interface DrivePreviewModalProps {
  item: DriveItem | null;
  onClose: () => void;
}

export const DrivePreviewModal: React.FC<DrivePreviewModalProps> = ({
  item,
  onClose,
}) => {
  if (!item) return null;

  const handleDownload = () => {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div 
        className="relative w-full max-w-3xl rounded-3xl bg-[#160a2c] border-2 border-purple-500/40 p-5 sm:p-7 shadow-[0_20px_70px_rgba(0,0,0,0.85)] text-white flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 size-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-all cursor-pointer z-10"
        >
          <X className="size-4" />
        </button>

        <div className="flex items-center gap-2 mb-4">
          <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider text-purple-200 bg-[#35154d] border border-purple-400/30">
            {item.category}
          </span>
          <span className="px-2.5 py-1 rounded-full text-[11px] font-black uppercase text-zinc-300 bg-[#120820] border border-white/10">
            {item.format}
          </span>
        </div>

        {/* Large Image View */}
        <div className="flex-1 min-h-[250px] max-h-[55vh] rounded-2xl overflow-hidden bg-[#0a0314] flex items-center justify-center p-2 border border-purple-500/25">
          <img
            src={item.url}
            alt={item.title}
            className="max-h-full max-w-full object-contain rounded-xl"
          />
        </div>

        {/* Footer info & buttons */}
        <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-3 border-t border-purple-500/20">
          <div>
            <h3 className="text-lg font-black text-white">{item.title}</h3>
            <p className="text-xs text-zinc-400">{item.description}</p>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleDownload}
              className="flex-1 sm:flex-none h-11 px-6 rounded-xl bg-[#f26522] hover:bg-[#d95314] text-white font-bold text-xs uppercase tracking-wide flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(242,101,34,0.4)] transition-all cursor-pointer"
            >
              <Download className="size-4" />
              <span>Baixar Arquivo Agora</span>
            </button>
            <button
              onClick={onClose}
              className="px-4 h-11 rounded-xl bg-[#220e3d] hover:bg-[#2d1350] border border-purple-500/30 text-zinc-300 hover:text-white font-bold text-xs uppercase cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
