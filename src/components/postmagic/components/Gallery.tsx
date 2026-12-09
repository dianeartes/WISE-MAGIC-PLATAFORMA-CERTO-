import React, { useState } from 'react';
import { Download, Heart, Trash2, Edit3, ZoomIn, Check } from 'lucide-react';
import { GeneratedImageItem } from '../types.ts';
import { downloadBase64 } from '../services/generate.ts';
interface GalleryProps {
  images: GeneratedImageItem[];
  onToggleFavorite: (imageId: string) => void;
  onDeleteImage: (imageId: string) => void;
  onOpenEditor: (image: GeneratedImageItem) => void;
}
export const Gallery: React.FC<GalleryProps> = ({
  images,
  onToggleFavorite,
  onDeleteImage,
  onOpenEditor,
}) => {
  const [filterSection, setFilterSection] = useState<string>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewImage, setPreviewImage] = useState<GeneratedImageItem | null>(null);
  const filteredImages = images.filter((img) => {
    if (!filterSection || filterSection === 'all') return true;
    if (filterSection === 'favorites') return !!img.isFavorite;
    return img.section === filterSection;
  });
  const toggleSelect = (id: string) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };
  const sanitizeName = (str: string) => str.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 20);
  const handleDownloadSingle = (img: GeneratedImageItem) => {
    try {
      const b64 = img.base64;
      if (!b64) return;
      const mime = img.mimeType === 'image/jpeg' || img.mimeType === 'image/jpg' ? 'image/jpeg' : 'image/png';
      const ext = mime === 'image/jpeg' ? 'jpg' : 'png';
      const cleanProd = sanitizeName(img.productName || 'produto');
      downloadBase64(b64, mime, `postmagic_${cleanProd}_${Date.now()}.${ext}`);
    } catch (err) {
      console.error('Erro no download:', err);
    }
  };
  const handleDownloadSelectedBatch = () => {
    const toDownload = images.filter((img) => selectedIds.includes(img.id));
    for (let i = 0; i < toDownload.length; i++) {
      handleDownloadSingle(toDownload[i]);
    }
  };
  return (
    <div className="space-y-6 text-white text-left">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#24212B] p-5 rounded-2xl border border-[#303038]">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">MINHA GALERIA DE RESULTADOS</h1>
          <p className="text-xs text-gray-400 mt-1">
            Gerencie, filtre, edite e baixe todas as fotografias geradas pela POSTMAGIC AI.
          </p>
        </div>
        {selectedIds.length > 0 && (
          <button
            onClick={handleDownloadSelectedBatch}
            className="px-4 py-2 bg-gradient-to-r from-[#B56BE8] to-[#E78BCB] text-white text-xs font-bold rounded-xl shadow-lg flex items-center gap-1.5"
          >
            <Download size={14} /> Baixar {selectedIds.length} Selecionados
          </button>
        )}
      </div>
      {/* Filtros da Galeria */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'all', label: 'Todas as Imagens' },
          { id: 'favorites', label: 'Favoritas ❤️' },
          { id: 'product-photos', label: 'Fotografia de Produto' },
          { id: 'pov-photos', label: 'POV / Uso' },
          { id: 'create-posts', label: 'Posts Publicitários' },
          { id: 'carousels', label: 'Carrosséis' },
          { id: 'ad-campaigns', label: 'Campanhas' },
        ].map((f) => (
          <button
            key={f.id}
            onClick={() => setFilterSection(f.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
              filterSection === f.id
                ? 'bg-[#7541A0] border-[#B56BE8] text-white'
                : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {/* Grid de Imagens */}
      {filteredImages.length === 0 ? (
        <div className="bg-[#24212B] p-12 rounded-2xl border border-[#303038] text-center text-gray-400 space-y-2">
          <p className="text-sm font-semibold">Nenhuma imagem gerada nesta categoria ainda.</p>
          <p className="text-xs text-gray-500">Escolha um dos módulos para gerar novas fotografias.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredImages.map((img) => {
            const isSelected = selectedIds.includes(img.id);
            const imgSrc = img.base64 ? `data:${img.mimeType};base64,${img.base64}` : undefined;
            return (
              <div
                key={img.id}
                className={`bg-[#24212B] rounded-2xl border overflow-hidden transition-all group flex flex-col justify-between ${
                  isSelected ? 'border-[#B56BE8] ring-2 ring-[#B56BE8]/40' : 'border-[#303038] hover:border-[#7541A0]/60'
                }`}
              >
                <div className="relative aspect-square bg-black/40 overflow-hidden">
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={img.productName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-gray-500 animate-pulse">
                      Carregando...
                    </div>
                  )}
                  {/* Badges e Ações sobre a imagem */}
                  <div className="absolute top-2 left-2 right-2 flex justify-between items-center">
                    <button
                      onClick={() => toggleSelect(img.id)}
                      className={`w-6 h-6 rounded-md border flex items-center justify-center transition-colors ${
                        isSelected ? 'bg-[#B56BE8] border-[#B56BE8] text-white' : 'bg-black/60 border-white/40 text-transparent'
                      }`}
                    >
                      <Check size={14} />
                    </button>
                    <button
                      onClick={() => onToggleFavorite(img.id)}
                      className={`w-7 h-7 rounded-full bg-black/60 backdrop-blur-md flex items-center justify-center transition-colors ${
                        img.isFavorite ? 'text-rose-500' : 'text-gray-300 hover:text-white'
                      }`}
                    >
                      <Heart size={14} fill={img.isFavorite ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                  <button
                    onClick={() => setPreviewImage(img)}
                    className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white gap-1 font-medium text-xs backdrop-blur-xs"
                  >
                    <ZoomIn size={16} /> Ampliar
                  </button>
                </div>
                <div className="p-3 space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-bold text-gray-200 truncate">{img.productName}</span>
                    <span className="text-[9px] px-2 py-0.5 rounded bg-[#17151B] text-gray-400 border border-[#303038]">
                      {img.aspectRatio}
                    </span>
                  </div>
                  <div className="flex gap-1 pt-1">
                    <button
                      onClick={() => handleDownloadSingle(img)}
                      className="flex-1 py-1.5 bg-[#17151B] hover:bg-[#303038] text-xs text-gray-200 font-medium rounded-lg flex items-center justify-center gap-1 border border-[#303038] transition-colors"
                    >
                      <Download size={13} /> Baixar
                    </button>
                    <button
                      onClick={() => onOpenEditor(img)}
                      className="p-1.5 bg-[#17151B] hover:bg-[#303038] text-gray-300 rounded-lg border border-[#303038]"
                      title="Editar"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      onClick={() => onDeleteImage(img.id)}
                      className="p-1.5 bg-[#17151B] hover:bg-rose-950/40 text-rose-400 rounded-lg border border-[#303038]"
                      title="Excluir"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {/* Modal de Ampliação */}
      {previewImage && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#24212B] border border-[#7541A0] rounded-2xl p-4 max-w-2xl w-full max-h-[90vh] overflow-y-auto space-y-4 text-left">
            <div className="flex justify-between items-center border-b border-[#303038] pb-3">
              <h3 className="font-bold text-sm text-gray-100">{previewImage.productName}</h3>
              <button
                onClick={() => setPreviewImage(null)}
                className="text-gray-400 hover:text-white font-bold text-lg"
              >
                ✕
              </button>
            </div>
            <div className="max-h-[60vh] overflow-hidden rounded-xl bg-black flex items-center justify-center">
              {previewImage.base64 ? (
                <img
                  src={`data:${previewImage.mimeType};base64,${previewImage.base64}`}
                  alt="Preview"
                  className="max-h-[60vh] w-auto object-contain"
                />
              ) : (
                <div className="w-full h-48 flex items-center justify-center text-xs text-gray-500 animate-pulse">
                  Carregando...
                </div>
              )}
            </div>
            <div className="flex justify-between items-center pt-2">
              <span className="text-xs text-gray-400">Geração POSTMAGIC AI</span>
              <button
                onClick={() => handleDownloadSingle(previewImage)}
                className="px-4 py-2 bg-gradient-to-r from-[#B56BE8] to-[#E78BCB] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <Download size={14} /> Baixar Fotografia
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
