import React, { useState, useEffect, useMemo } from 'react';
import { Search, UploadCloud, FolderArchive, ArrowLeft, RefreshCw, Sparkles } from 'lucide-react';
import {
  getDriveItems,
  getDriveCategories,
  removeDriveItem,
  DriveItem,
} from '@/lib/drive/driveStorage';
import { DriveCard } from './DriveCard';
import { DriveSidebar } from './DriveSidebar';
import { DriveUploadModal } from './DriveUploadModal';
import { DrivePreviewModal } from './DrivePreviewModal';

interface DriveArquivosAppProps {
  onBack?: () => void;
  onOpenStudioWithItem?: (item: DriveItem) => void;
  onOpenRapportWithItem?: (item: DriveItem) => void;
}

export function DriveArquivosApp({
  onBack,
  onOpenStudioWithItem,
  onOpenRapportWithItem,
}: DriveArquivosAppProps) {
  const [items, setItems] = useState<DriveItem[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('Tudo');
  const [searchQuery, setSearchQuery] = useState('');
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [previewItem, setPreviewItem] = useState<DriveItem | null>(null);

  const loadData = () => {
    setItems(getDriveItems());
  };

  useEffect(() => {
    loadData();
    const handleUpdate = () => loadData();
    window.addEventListener('wisemagic_drive_updated', handleUpdate);
    return () => window.removeEventListener('wisemagic_drive_updated', handleUpdate);
  }, []);

  const categories = useMemo(() => {
    return getDriveCategories();
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      const matchCat =
        activeCategory === 'Tudo' ||
        item.category.toUpperCase().trim() === activeCategory.toUpperCase().trim();
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [items, activeCategory, searchQuery]);

  const handleDeleteItem = (id: string) => {
    removeDriveItem(id);
    loadData();
  };

  return (
    <div className="min-h-screen bg-[#100420] text-white flex flex-col font-sans selection:bg-pink-500 selection:text-white">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-[#140628]/95 backdrop-blur-xl border-b border-purple-500/25 px-4 sm:px-8 py-3.5">
        <div className="mx-auto flex max-w-[1600px] flex-col md:flex-row items-center justify-between gap-4">
          {/* Logo & Voltar */}
          <div className="flex items-center gap-3 w-full md:w-auto justify-between">
            <div className="flex items-center gap-3">
              {onBack && (
                <button
                  onClick={onBack}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider border border-white/15 transition-all cursor-pointer mr-1"
                >
                  <ArrowLeft className="size-4" />
                  <span className="hidden sm:inline">Voltar</span>
                </button>
              )}
              <div className="size-11 rounded-2xl bg-gradient-to-r from-[#818cf8] via-[#a855f7] to-[#ec4899] flex items-center justify-center shadow-[0_0_20px_rgba(129,140,248,0.5)] shrink-0">
                <FolderArchive className="size-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black tracking-tight leading-tight">
                  Drive de <span className="bg-gradient-to-r from-[#818cf8] via-[#c084fc] to-[#ec4899] bg-clip-text text-transparent">Arquivos</span>
                </h1>
                <p className="text-[11px] text-zinc-400 font-medium">
                  Fundos, Elementos, Corujinhas e Ilustrações Integradas
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsUploadOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold text-xs uppercase tracking-wider md:hidden cursor-pointer"
            >
              <UploadCloud className="size-4" />
              <span>Enviar</span>
            </button>
          </div>

          {/* Search bar */}
          <div className="relative w-full md:max-w-md">
            <div className="rounded-full p-[1.5px] bg-gradient-to-r from-[#818cf8] via-purple-500 to-pink-500 shadow-[0_0_15px_rgba(129,140,248,0.25)]">
              <div className="relative rounded-full bg-[#120726]">
                <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-purple-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar arquivos, corujinhas, fundos, papéis..."
                  className="h-11 w-full rounded-full bg-transparent pl-11 pr-5 text-xs sm:text-sm text-white placeholder:text-zinc-500 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Desktop Action: Enviar Arquivo */}
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => setIsUploadOpen(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] hover:opacity-95 active:scale-95 text-white font-bold text-xs uppercase tracking-wider shadow-[0_0_20px_rgba(236,72,153,0.4)] transition-all cursor-pointer"
            >
              <UploadCloud className="size-4" />
              <span>Enviar Novo Arquivo</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Two-Column Layout (Categories on side like Attachment 2, Grid like Attachment 1) */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col md:flex-row gap-6 items-start">
        {/* Left Side: Categories Panel */}
        <DriveSidebar
          categories={categories}
          activeCategory={activeCategory}
          onSelectCategory={(cat) => setActiveCategory(cat)}
        />

        {/* Right Side: Grid of Files matching Attachment 1 */}
        <div className="flex-1 w-full flex flex-col">
          {/* Active category banner / info */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#140628]/80 border border-purple-500/20">
            <div className="flex items-center gap-2.5">
              <span className="size-2 rounded-full bg-pink-500 shadow-[0_0_8px_rgba(236,72,153,0.8)]" />
              <h2 className="text-base sm:text-lg font-black text-white uppercase tracking-wide">
                {activeCategory}
              </h2>
              <span className="text-xs text-purple-300 font-semibold bg-purple-950/80 px-2.5 py-0.5 rounded-full border border-purple-500/30">
                {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'itens'}
              </span>
            </div>

            <p className="text-xs text-zinc-400 hidden sm:block">
              Disponível para uso imediato no Studio de Moldes e no Rapport Magic Pro.
            </p>
          </div>

          {/* Cards Grid */}
          {filteredItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 px-4 text-center rounded-3xl bg-[#160a2c]/60 border border-purple-500/20 w-full">
              <FolderArchive className="size-14 text-purple-400 mb-3 opacity-60" />
              <h3 className="text-lg font-bold text-white mb-1">Nenhum arquivo nesta categoria</h3>
              <p className="text-xs text-zinc-400 max-w-sm mb-5">
                Você pode enviar novos arquivos para esta categoria usando o botão abaixo.
              </p>
              <button
                onClick={() => setIsUploadOpen(true)}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold text-xs uppercase tracking-wider"
              >
                Enviar Arquivo Agora
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredItems.map((item) => (
                <DriveCard
                  key={item.id}
                  item={item}
                  onPreview={(it) => setPreviewItem(it)}
                  onDelete={item.id.startsWith('item-') ? handleDeleteItem : undefined}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Upload Modal */}
      <DriveUploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onItemAdded={() => loadData()}
      />

      {/* Full Preview Modal */}
      <DrivePreviewModal
        item={previewItem}
        onClose={() => setPreviewItem(null)}
      />
    </div>
  );
}

export default DriveArquivosApp;
