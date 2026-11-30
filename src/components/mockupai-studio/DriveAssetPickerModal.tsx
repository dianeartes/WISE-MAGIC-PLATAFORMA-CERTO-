import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  FolderArchive,
  Search,
  X,
  Check,
} from 'lucide-react';
import {
  getDriveItems,
  getDriveCategories,
  canonicalCategory,
  DriveItem,
} from '@/lib/drive/driveStorage';

interface DriveAssetPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAsset: (item: DriveItem, asBackground: boolean) => void;
}

export const DriveAssetPickerModal: React.FC<DriveAssetPickerModalProps> = ({
  isOpen,
  onClose,
  onSelectAsset,
}) => {
  const [activeCategory, setActiveCategory] = useState<string>('Tudo');
  const [searchQuery, setSearchQuery] = useState('');

  const items = useMemo(() => {
    if (!isOpen) return [];
    return getDriveItems();
  }, [isOpen]);

  const categories = useMemo(() => {
    return getDriveCategories();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchCat =
        activeCategory === 'Tudo' ||
        canonicalCategory(item.category) === canonicalCategory(activeCategory);
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [items, activeCategory, searchQuery]);

  if (!isOpen) return null;
  if (typeof document === 'undefined') return null;

  const isBackgroundItem = (item: DriveItem) => {
    const norm = canonicalCategory(item.category);
    return (
      norm.includes('CANECA') ||
      norm.includes('PAPEL') ||
      norm.includes('PAPEIS') ||
      norm.includes('FLORAL') ||
      norm.includes('POA') ||
      norm.includes('XADREZ') ||
      norm.includes('LISTRA') ||
      norm.includes('TEXTURA')
    );
  };

  const handleCardClick = (item: DriveItem) => {
    const asBg = isBackgroundItem(item);
    onSelectAsset(item, asBg);
    onClose();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-3xl border-2 border-purple-500/40 bg-[#140628] shadow-[0_20px_60px_rgba(0,0,0,0.85)] text-white overflow-hidden p-5 sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-purple-500/20 mb-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-gradient-to-r from-[#818cf8] to-[#ec4899] flex items-center justify-center text-white shadow-md">
              <FolderArchive className="size-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-white">Pegar do Drive de Arquivos</h3>
              <p className="text-xs text-zinc-400">
                Selecione o kit, elemento ou arte pronta para aplicar diretamente na caneca
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="size-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-all cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Search & Categories Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-purple-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar no Drive (artes de caneca, corujinhas, florais, ursinhos)..."
              className="h-10 w-full rounded-xl bg-[#0e0419] border border-purple-500/40 pl-10 pr-4 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
            />
          </div>

          {/* Categories Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full sm:max-w-md">
            {categories.map((c) => {
              const active = activeCategory === c.name;
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setActiveCategory(c.name)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-md'
                      : 'bg-[#220d3d] hover:bg-[#2e1252] text-zinc-300 border border-purple-500/25'
                  }`}
                >
                  {c.name} <span className="text-[10px] opacity-75">({c.count})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grid of Choices */}
        <div className="flex-1 overflow-y-auto pr-1 min-h-[300px]">
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-zinc-400">
              <FolderArchive className="size-10 mb-2 opacity-40 text-purple-400" />
              <p className="text-sm font-semibold">Nenhum arquivo encontrado nesta categoria</p>
              <p className="text-xs text-zinc-500 mt-1">
                Tente buscar com outro termo ou selecione a categoria "Tudo".
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filteredItems.map((item) => {
                const asBg = isBackgroundItem(item);
                const isMugWrap = canonicalCategory(item.category).includes('CANECA');

                return (
                  <div
                    key={item.id}
                    onClick={() => handleCardClick(item)}
                    className="group relative flex flex-col rounded-2xl overflow-hidden bg-[#1d0b33] border border-purple-500/20 hover:border-pink-500 transition-all hover:scale-[1.02] cursor-pointer shadow-md"
                  >
                    {/* Thumbnail */}
                    <div className="aspect-square w-full bg-[#0d0417] overflow-hidden relative flex items-center justify-center p-2">
                      <img
                        src={item.url}
                        alt={item.title}
                        loading="lazy"
                        className={`size-full transition-transform duration-300 group-hover:scale-105 ${
                          asBg ? 'object-cover' : 'object-contain'
                        }`}
                      />

                      {/* Format Badge */}
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-black/75 text-purple-200">
                        {item.format}
                      </span>

                      {/* Type Badge */}
                      <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-purple-950/80 text-pink-300 border border-purple-500/30">
                        {isMugWrap ? 'ARTE' : asBg ? 'KIT' : 'PNG'}
                      </span>

                      {/* Hover checkmark overlay (identical to Studio de Moldes) */}
                      <div className="absolute inset-0 bg-pink-600/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <span className="size-10 rounded-full bg-pink-500 text-white flex items-center justify-center shadow-lg transform scale-90 group-hover:scale-100 transition-transform">
                          <Check className="size-6 stroke-[2.5]" />
                        </span>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div className="p-2.5">
                      <h4 className="text-xs font-bold text-white truncate group-hover:text-pink-300 transition-colors">
                        {item.title}
                      </h4>
                      <p className="text-[10px] text-zinc-400 truncate mt-0.5">
                        {item.category}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="pt-3 mt-3 border-t border-purple-500/20 flex items-center justify-between text-xs text-zinc-400">
          <span>{filteredItems.length} arquivos disponíveis</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl border border-purple-500/30 hover:bg-white/10 text-white font-bold text-xs cursor-pointer transition-colors"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
