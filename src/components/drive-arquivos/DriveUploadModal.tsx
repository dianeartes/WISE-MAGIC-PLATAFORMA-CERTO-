import React, { useState } from 'react';
import { X, UploadCloud, Plus, Image as ImageIcon } from 'lucide-react';
import { addDriveItem, FIXED_CATEGORIES, DriveItem } from '@/lib/drive/driveStorage';

interface DriveUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onItemAdded: (item: DriveItem) => void;
}

export const DriveUploadModal: React.FC<DriveUploadModalProps> = ({
  isOpen,
  onClose,
  onItemAdded,
}) => {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('PAPÉIS FLORAIS');
  const [customCategory, setCustomCategory] = useState('');
  const [description, setDescription] = useState('Arquivo disponivel no Drive do cliente.');
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [format, setFormat] = useState<'PNG' | 'JPG' | 'WEBP'>('PNG');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toUpperCase() || 'PNG';
    setFormat(ext === 'JPG' || ext === 'JPEG' ? 'JPG' : ext === 'WEBP' ? 'WEBP' : 'PNG');
    if (!title) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setFileUrl(event.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileUrl || !title.trim()) return;

    setLoading(true);
    const finalCat = category === 'OUTRA' && customCategory.trim() ? customCategory.trim().toUpperCase() : category;

    const newItem = addDriveItem({
      title: title.trim(),
      category: finalCat,
      format,
      url: fileUrl,
      description: description.trim() || 'Arquivo disponivel no Drive do cliente.',
    });

    onItemAdded(newItem);
    setLoading(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        className="relative w-full max-w-lg rounded-3xl bg-[#160a2c] border-2 border-purple-500/40 p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.8)] text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 size-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-all cursor-pointer"
        >
          <X className="size-4" />
        </button>

        <h3 className="text-xl font-black text-white tracking-tight flex items-center gap-2 mb-1">
          <UploadCloud className="size-5 text-pink-400" />
          Adicionar Arquivo ao Drive
        </h3>
        <p className="text-xs text-zinc-400 mb-5">
          Envie estampas, moldes, artes ou elementos para usar no Studio de Moldes e no Rapport Pro.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* File Upload Box */}
          <div className="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-purple-400/40 bg-[#0d0417] p-5 text-center hover:border-pink-500 transition-colors">
            {fileUrl ? (
              <div className="relative w-full aspect-video max-h-40 overflow-hidden rounded-xl bg-black/40 flex items-center justify-center">
                <img src={fileUrl} alt="Preview" className="h-full object-contain rounded-lg" />
                <button
                  type="button"
                  onClick={() => setFileUrl(null)}
                  className="absolute top-2 right-2 size-7 rounded-full bg-black/70 hover:bg-red-600 text-white flex items-center justify-center text-xs"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center cursor-pointer w-full py-4">
                <ImageIcon className="size-10 text-purple-400 mb-2" />
                <span className="text-xs font-bold text-white">Clique para selecionar imagem</span>
                <span className="text-[11px] text-zinc-400 mt-0.5">PNG, JPG ou WEBP de alta resolução</span>
                <input
                  type="file"
                  accept="image/png, image/jpeg, image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                  required
                />
              </label>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1">Título do Arquivo</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Corujinha com Flores PNG ou Estampa Poá Rosa"
              className="w-full h-10 px-3.5 rounded-xl bg-[#0e0419] border border-purple-500/40 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:border-pink-500"
              required
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-bold text-zinc-300 mb-1">Categoria</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-[#0e0419] border border-purple-500/40 text-xs text-white focus:outline-none focus:border-pink-500"
            >
              {FIXED_CATEGORIES.filter((c) => c !== 'Tudo').map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value="OUTRA">+ Criar Nova Categoria</option>
            </select>
          </div>

          {category === 'OUTRA' && (
            <div>
              <label className="block text-xs font-bold text-pink-300 mb-1">Nome da Nova Categoria</label>
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="Ex: NATAL 2026, ANIMAIS DA FLORESTA..."
                className="w-full h-10 px-3.5 rounded-xl bg-[#0e0419] border border-pink-500 text-xs text-white placeholder:text-zinc-600 focus:outline-none"
                required
              />
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-purple-500/20">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-zinc-300 transition-all cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading || !fileUrl || !title}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] hover:opacity-90 active:scale-95 text-xs font-bold text-white shadow-md transition-all cursor-pointer disabled:opacity-50"
            >
              Salvar no Drive
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
