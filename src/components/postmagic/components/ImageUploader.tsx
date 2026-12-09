import React, { useRef, useState } from 'react';
import { Upload, Camera, CheckCircle2, Sparkles, ImagePlus } from 'lucide-react';
import { Product } from '../types.ts';
import { compressImageBase64 } from '../services/generate.ts';
interface ImageUploaderProps {
  currentProduct: Product | null;
  onProductCreated: (product: Product) => void;
  onAnalyzeProduct: (product: Product) => void;
  isAnalyzing: boolean;
}
export const ImageUploader: React.FC<ImageUploaderProps> = ({
  currentProduct,
  onProductCreated,
  onAnalyzeProduct,
  isAnalyzing,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const extraFileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [isDragHover, setIsDragHover] = useState(false);
  // A foto do produto é sempre exibida direto do base64 (data URL).
  const resolvedProductUrl = currentProduct?.originalBase64
    ? `data:${currentProduct.originalMimeType};base64,${currentProduct.originalBase64}`
    : null;
  // Lê um arquivo, comprime (para caber no localStorage) e cria o produto.
  const createProductFromFile = async (file: File, nameOverride?: string) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const mimeType = file.type || 'image/png';
      const rawBase64 = dataUrl.split(',')[1];
      const base64 = await compressImageBase64(rawBase64, mimeType);
      // A compressão devolve JPEG quando comprime de fato; senão, mantém o tipo original.
      const finalMimeType = base64 !== rawBase64 ? 'image/jpeg' : mimeType;
      const prodName = nameOverride || file.name.replace(/\.[^/.]+$/, '') || 'Novo Produto';
      const newProduct: Product = {
        id: 'prod_' + Date.now(),
        name: prodName,
        description: '',
        originalMediaId: 'media_' + Date.now(),
        originalBase64: base64,
        originalMimeType: finalMimeType,
        createdAt: Date.now(),
      };
      onProductCreated(newProduct);
    };
    reader.readAsDataURL(file);
  };
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void createProductFromFile(file);
    e.target.value = '';
  };
  const handleExtraFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!currentProduct || !e.target.files?.length) return;
    const file = e.target.files[0];
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const mimeType = file.type || 'image/png';
      const rawBase64 = dataUrl.split(',')[1];
      const base64 = await compressImageBase64(rawBase64, mimeType);
      const finalMimeType = base64 !== rawBase64 ? 'image/jpeg' : mimeType;
      const updatedProduct: Product = {
        ...currentProduct,
        additionalReferences: [
          ...(currentProduct.additionalReferences || []),
          { mediaId: 'media_' + Date.now(), base64, mimeType: finalMimeType },
        ],
      };
      onProductCreated(updatedProduct);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };
  const handleSelectFromGallery = () => {
    fileInputRef.current?.click();
  };
  const handleCameraCapture = () => {
    cameraInputRef.current?.click();
  };
  const handleCameraChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void createProductFromFile(file, 'Produto Fotografado');
    e.target.value = '';
  };
  return (
    <div className="bg-[#24212B] border border-[#303038] rounded-2xl p-6 shadow-xl text-white">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-gradient-to-r from-[#B56BE8] via-[#D477D7] to-[#E78BCB]"></span>
            Fotografia do Produto Principal
          </h2>
          <p className="text-xs text-gray-400">
            A imagem enviada será a referência máxima preservando proporções, materiais, cores e logotipos.
          </p>
        </div>
        {currentProduct && (
          <span className="px-3 py-1 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs rounded-full font-medium flex items-center gap-1">
            <CheckCircle2 size={13} /> Produto Ativo
          </span>
        )}
      </div>
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
      />
      <input
        type="file"
        ref={extraFileInputRef}
        onChange={handleExtraFileChange}
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
      />
      <input
        type="file"
        ref={cameraInputRef}
        onChange={handleCameraChange}
        accept="image/*"
        capture="environment"
        className="hidden"
      />
      {!currentProduct ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragHover(true);
          }}
          onDragLeave={() => setIsDragHover(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragHover(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void createProductFromFile(file);
          }}
          className={`border-2 border-dashed transition-all rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer text-center group ${
            isDragHover
              ? 'border-[#B56BE8] bg-[#7541A0]/30 ring-4 ring-[#B56BE8]/30 scale-[1.01]'
              : 'border-[#7541A0]/60 hover:border-[#B56BE8] bg-[#17151B]/60 hover:bg-[#17151B]'
          }`}
        >
          <div className="w-16 h-16 rounded-full bg-[#7541A0]/20 flex items-center justify-center text-[#B56BE8] group-hover:scale-110 transition-transform mb-3">
            <Upload size={32} />
          </div>
          <p className="font-semibold text-sm text-gray-200">
            {isDragHover ? 'Solte a imagem do produto aqui!' : 'Arraste ou clique para enviar a fotografia do produto'}
          </p>
          <p className="text-xs text-gray-400 mt-1">Arraste um arquivo de imagem (JPG, PNG, WEBP)</p>
          <div className="flex gap-3 mt-4" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={handleSelectFromGallery}
              className="px-4 py-2 bg-[#303038] hover:bg-[#3d3d47] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors"
            >
              <ImagePlus size={14} className="text-[#B56BE8]" /> Escolher da Galeria
            </button>
            <button
              onClick={handleCameraCapture}
              className="px-4 py-2 bg-[#303038] hover:bg-[#3d3d47] text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors"
            >
              <Camera size={14} className="text-[#E78BCB]" /> Usar Câmera
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4 bg-[#17151B] p-4 rounded-xl border border-[#303038] items-center">
            <div className="relative w-32 h-32 rounded-lg overflow-hidden border border-[#7541A0] shrink-0 bg-black/40">
              {resolvedProductUrl ? (
                <img
                  src={resolvedProductUrl}
                  alt={currentProduct.name}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-gray-500 animate-pulse">
                  Carregando...
                </div>
              )}
              <span className="absolute bottom-1 right-1 bg-black/70 text-[9px] px-1.5 py-0.5 rounded text-gray-300">
                Original
              </span>
            </div>
            <div className="flex-1 space-y-2 w-full text-left">
              <div>
                <label className="text-xs text-gray-400 block mb-1">Nome do Produto</label>
                <input
                  type="text"
                  value={currentProduct.name}
                  onChange={(e) => onProductCreated({ ...currentProduct, name: e.target.value })}
                  className="w-full bg-[#24212B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
                  placeholder="Ex: Bolsa de Couro Italiana"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 block mb-1">Descrição / Detalhes Adicionais</label>
                <input
                  type="text"
                  value={currentProduct.description}
                  onChange={(e) => onProductCreated({ ...currentProduct, description: e.target.value })}
                  className="w-full bg-[#24212B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
                  placeholder="Ex: Couro legítimo caramelo com fivela dourada"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={() => extraFileInputRef.current?.click()}
                  className="px-3 py-1.5 bg-[#303038] hover:bg-[#3d3d47] text-xs rounded-lg text-gray-300 flex items-center gap-1 transition-colors"
                >
                  <ImagePlus size={13} className="text-[#B56BE8]" /> + Ângulo Extra
                </button>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 bg-[#303038] hover:bg-[#3d3d47] text-xs rounded-lg text-gray-300 flex items-center gap-1 transition-colors"
                >
                  Substituir Foto
                </button>
                <button
                  onClick={() => onAnalyzeProduct(currentProduct)}
                  disabled={isAnalyzing}
                  className="px-3 py-1.5 bg-gradient-to-r from-[#B56BE8] via-[#D477D7] to-[#E78BCB] text-white font-semibold text-xs rounded-lg shadow-md hover:opacity-95 transition-opacity flex items-center gap-1 ml-auto"
                >
                  <Sparkles size={13} /> {isAnalyzing ? 'Analisando...' : 'ANALISAR MEU PRODUTO'}
                </button>
              </div>
            </div>
          </div>
          {/* Ângulos e Referências Extras */}
          {currentProduct.additionalReferences && currentProduct.additionalReferences.length > 0 && (
            <div>
              <p className="text-xs text-gray-400 mb-2 font-medium">Referências e Ângulos Adicionais:</p>
              <div className="flex gap-2 overflow-x-auto pb-1">
                {currentProduct.additionalReferences.map((ref, idx) => (
                  <div key={idx} className="relative w-14 h-14 rounded-lg overflow-hidden border border-[#303038] shrink-0 bg-black/40">
                    <img
                      src={`data:${ref.mimeType};base64,${ref.base64}`}
                      alt={`Ref ${idx}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
          {/* Ficha de Análise Inteligente da IA */}
          {currentProduct.analysis && (
            <div className="bg-[#17151B] border border-[#7541A0]/40 rounded-xl p-4 text-xs space-y-3">
              <div className="flex items-center justify-between border-b border-[#303038] pb-2">
                <span className="font-bold text-[#D477D7] flex items-center gap-1.5">
                  <Sparkles size={14} /> FICHA VISUAL DO PRODUTO (IA ANALYZED)
                </span>
                <span className="text-[10px] text-gray-400">Preservação Ativa</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 text-left">
                <div>
                  <span className="text-gray-400 block text-[10px]">Tipo</span>
                  <span className="font-semibold text-gray-200">{currentProduct.analysis.productType}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Formato</span>
                  <span className="font-semibold text-gray-200">{currentProduct.analysis.format}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Cores Identificadas</span>
                  <span className="font-semibold text-gray-200">{currentProduct.analysis.colors.join(', ')}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Materiais</span>
                  <span className="font-semibold text-gray-200">{currentProduct.analysis.materials.join(', ')}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Texturas</span>
                  <span className="font-semibold text-gray-200">{currentProduct.analysis.textures.join(', ')}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[10px]">Acabamentos</span>
                  <span className="font-semibold text-gray-200">{currentProduct.analysis.finishings.join(', ')}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-gray-400 block text-[10px]">Detalhes Físicos Fiéis</span>
                  <span className="font-semibold text-[#E78BCB]">{currentProduct.analysis.details.join(' • ')}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
