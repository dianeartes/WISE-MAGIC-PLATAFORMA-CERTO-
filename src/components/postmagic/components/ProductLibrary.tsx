import React from 'react';
import { Package, ArrowRight, ImagePlus } from 'lucide-react';
import { Product, GeneratedImageItem, NavSection } from '../types.ts';
interface ProductLibraryProps {
  products: Product[];
  currentProduct: Product | null;
  onSelectProduct: (product: Product) => void;
  onNavigate: (section: NavSection) => void;
  generatedImages: GeneratedImageItem[];
}
export const ProductLibrary: React.FC<ProductLibraryProps> = ({
  products,
  currentProduct,
  onSelectProduct,
  onNavigate,
  generatedImages,
}) => {
  return (
    <div className="space-y-6 text-white text-left">
      <div className="flex justify-between items-center bg-[#24212B] p-5 rounded-2xl border border-[#303038]">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Package className="text-[#B56BE8]" /> MEUS PRODUTOS SALVOS
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            Biblioteca permanente de produtos cadastrados. Alterne entre produtos para criar novos visuais rapidamente.
          </p>
        </div>
        <button
          onClick={() => onNavigate('create-images')}
          className="px-4 py-2 bg-gradient-to-r from-[#B56BE8] to-[#E78BCB] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-md"
        >
          <ImagePlus size={14} /> + Cadastrar Novo Produto
        </button>
      </div>
      {products.length === 0 ? (
        <div className="bg-[#24212B] p-12 rounded-2xl border border-[#303038] text-center text-gray-400 space-y-2">
          <p className="text-sm font-semibold">Nenhum produto cadastrado na biblioteca.</p>
          <p className="text-xs text-gray-500">Envie uma foto em qualquer módulo para que seu produto apareça aqui automaticamente.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {products.map((prod) => {
            const isSelected = currentProduct?.id === prod.id;
            const prodImagesCount = generatedImages.filter((img) => img.productId === prod.id).length;
            return (
              <div
                key={prod.id}
                className={`bg-[#24212B] rounded-2xl border p-4 space-y-3 transition-all ${
                  isSelected ? 'border-[#B56BE8] ring-2 ring-[#B56BE8]/40' : 'border-[#303038] hover:border-[#7541A0]/60'
                }`}
              >
                <div className="flex gap-3 items-center">
                  <div className="w-16 h-16 rounded-xl overflow-hidden border border-[#7541A0]/40 shrink-0 bg-black/40">
                    <img
                      src={`data:${prod.originalMimeType};base64,${prod.originalBase64}`}
                      alt={prod.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 overflow-hidden">
                    <h3 className="font-bold text-sm text-gray-100 truncate">{prod.name}</h3>
                    <p className="text-[11px] text-gray-400 truncate">{prod.description || 'Sem descrição'}</p>
                    <span className="text-[10px] text-[#D477D7] font-semibold mt-1 block">
                      {prodImagesCount} Fotografias Geradas
                    </span>
                  </div>
                </div>
                <div className="flex gap-2 pt-2 border-t border-[#303038]">
                  <button
                    onClick={() => {
                      onSelectProduct(prod);
                      onNavigate('product-photos');
                    }}
                    className="flex-1 py-1.5 bg-[#7541A0] hover:bg-[#B56BE8] text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1 transition-colors"
                  >
                    Usar no Estúdio <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
