import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, FolderArchive, Search, Sparkles, Check } from 'lucide-react';
import { getDriveItems, getDriveCategories, canonicalCategory, DriveItem } from '@/lib/drive/driveStorage';

interface DrivePickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  filterKind?: 'fundo' | 'elemento' | 'all';
  onPick: (item: DriveItem) => void;
}

export function DrivePickerModal({
  open,
  onOpenChange,
  title = "Pegar do Drive de Arquivos",
  filterKind = 'all',
  onPick,
}: DrivePickerModalProps) {
  const [search, setSearch] = useState('');
  const [activeCat, setActiveCat] = useState<string>('Tudo');

  const items = useMemo(() => getDriveItems(), [open]);
  const categories = useMemo(() => getDriveCategories(), [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchCat = activeCat === 'Tudo' || canonicalCategory(item.category) === canonicalCategory(activeCat);
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [items, activeCat, search]);

  if (!open) return null;
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in"
      onClick={() => onOpenChange(false)}
    >
      <div 
        className="relative w-full max-w-4xl max-h-[90vh] rounded-3xl bg-[#140628] border-2 border-purple-500/40 p-5 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.85)] text-white flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-purple-500/20 mb-4">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-xl bg-gradient-to-r from-[#818cf8] to-[#ec4899] flex items-center justify-center text-white shadow-md">
              <FolderArchive className="size-5" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-black text-white">{title}</h3>
              <p className="text-xs text-zinc-400">
                Selecione um arquivo do seu Drive para aplicar no projeto
              </p>
            </div>
          </div>
          <button
            onClick={() => onOpenChange(false)}
            className="size-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-all cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Search & Categories Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 mb-4">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-purple-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar no Drive..."
              className="h-10 w-full rounded-xl bg-[#0e0419] border border-purple-500/40 pl-10 pr-4 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-pink-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full sm:max-w-md">
            {categories.map((c) => (
              <button
                key={c.name}
                onClick={() => setActiveCat(c.name)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  activeCat === c.name
                    ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white shadow-md'
                    : 'bg-[#220d3d] hover:bg-[#2e1252] text-zinc-300 border border-purple-500/25'
                }`}
              >
                {c.name} ({c.count})
              </button>
            ))}
          </div>
        </div>

        {/* Grid of Choices */}
        <div className="flex-1 overflow-y-auto pr-1 min-h-[300px]">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-zinc-400">
              <FolderArchive className="size-10 mb-2 opacity-40 text-purple-400" />
              <p className="text-sm font-semibold">Nenhum arquivo encontrado nesta categoria</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  onClick={() => {
                    onPick(item);
                    onOpenChange(false);
                  }}
                  className="group relative flex flex-col rounded-2xl overflow-hidden bg-[#1d0b33] border border-purple-500/20 hover:border-pink-500 transition-all hover:scale-[1.02] cursor-pointer shadow-md"
                >
                  <div className="aspect-square w-full bg-[#0d0417] overflow-hidden relative">
                    <img
                      src={item.url}
                      alt={item.title}
                      className="size-full object-cover transition-transform group-hover:scale-108"
                    />
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-black/70 text-purple-200">
                      {item.format}
                    </span>
                    <div className="absolute inset-0 bg-pink-600/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <span className="size-9 rounded-full bg-pink-500 text-white flex items-center justify-center shadow-lg">
                        <Check className="size-5" />
                      </span>
                    </div>
                  </div>
                  <div className="p-2.5">
                    <h4 className="text-xs font-bold text-white truncate group-hover:text-pink-300">
                      {item.title}
                    </h4>
                    <p className="text-[10px] text-zinc-400 truncate mt-0.5">{item.category}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
