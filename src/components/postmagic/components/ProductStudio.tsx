import React, { useState } from 'react';
import { Camera, Sparkles, Check, RefreshCcw } from 'lucide-react';
import type { Product, StudioCategory, AspectRatioOption, VisualStyle } from '../types.ts';
import { STUDIO_CATEGORIES, VISUAL_STYLES } from '../constants.ts';
import { generateImageViaServer, productReferenceParts, downloadBase64 } from '../services/generate.ts';
interface ProductStudioProps {
  product: Product | null;
  onGenerateSuccess: (newImages: any[]) => void;
}
export const ProductStudio: React.FC<ProductStudioProps> = ({ product, onGenerateSuccess }) => {
  const [selectedCategory, setSelectedCategory] = useState<StudioCategory>('studio');
  const [selectedOption, setSelectedOption] = useState<string>(STUDIO_CATEGORIES[0].options[0]);
  const [selectedStyles, setSelectedStyles] = useState<VisualStyle[]>(['hyperrealistic', 'commercial']);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('1:1');
  const [count, setCount] = useState<number>(2);
  const [customPrompt, setCustomPrompt] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [recentGenerated, setRecentGenerated] = useState<any[]>([]);
  const currentCatObj = STUDIO_CATEGORIES.find((c) => c.id === selectedCategory) || STUDIO_CATEGORIES[0];
  const toggleStyle = (styleId: VisualStyle) => {
    if (selectedStyles.includes(styleId)) {
      if (selectedStyles.length > 1) {
        setSelectedStyles(selectedStyles.filter((s) => s !== styleId));
      }
    } else {
      setSelectedStyles([...selectedStyles, styleId]);
    }
  };
  const handleGenerate = async () => {
    if (!product) {
      alert('Por favor, envie ou selecione uma fotografia de produto primeiro.');
      return;
    }
    setIsGenerating(true);
    setProgressMsg('Iniciando geração inteligente preservando produto original...');
    try {
      const generatedList = [];
      const stylePrompts = selectedStyles
        .map((st) => VISUAL_STYLES.find((v) => v.id === st)?.prompt || '')
        .filter(Boolean)
        .join(', ');
      for (let i = 0; i < count; i++) {
        setProgressMsg(`Criando imagem ${i + 1} de ${count} no estúdio...`);
        // Instruções rigorosas de preservação do produto original enviadas ao modelo Nano Banana 2.1
        const prompt = `Professional commercial studio advertisement featuring the exact original product: ${product.name}. 
Scenario & Setup: ${selectedOption}. 
Style instructions: ${stylePrompts}. 
Additional user notes: ${customPrompt}. 
CRITICAL REQUIREMENT: Strictly preserve all physical details, colors, textures, zippers, stitching, shapes, proportions and logos of the reference product image without modification or hallucination. High resolution 8k product photography.`;
        // Geração pelo servidor com as imagens de referência do produto
        const { base64, mimeType } = await generateImageViaServer(prompt, productReferenceParts(product), aspectRatio);
        const imgId = 'img_' + Date.now() + '_' + i;
        generatedList.push({
          id: imgId,
          productId: product.id,
          productName: product.name,
          base64,
          mimeType,
          mediaId: imgId,
          prompt,
          section: 'product-photos',
          style: selectedStyles,
          aspectRatio,
          createdAt: Date.now(),
        });
      }
      setRecentGenerated(generatedList);
      onGenerateSuccess(generatedList);
      setProgressMsg('Geração finalizada com sucesso!');
    } catch (err: any) {
      console.error('Erro na geração:', err);
      alert('Ocorreu um erro na geração de imagens: ' + (err?.message || 'Falha na requisição'));
    } finally {
      setIsGenerating(false);
    }
  };
  return (
    <div className="space-y-6 text-white text-left">
      {/* Banner de cabeçalho do módulo */}
      <div className="bg-gradient-to-r from-[#7541A0]/40 via-[#24212B] to-[#17151B] p-6 rounded-2xl border border-[#7541A0]/30 shadow-lg">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Camera className="text-[#B56BE8]" /> PRODUCT PHOTO STUDIO
        </h1>
        <p className="text-xs text-gray-300 mt-1">
          Transforme fotografias simples em ensaios comerciais profissionais para e-commerce, estúdio e lifestyle.
        </p>
      </div>
      {/* Seleção de Categoria */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <h2 className="text-sm font-semibold text-gray-200">1. Selecione a Categoria de Fotografia</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
          {STUDIO_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => {
                setSelectedCategory(cat.id);
                setSelectedOption(cat.options[0]);
              }}
              className={`p-3 rounded-xl border text-left transition-all ${
                selectedCategory === cat.id
                  ? 'bg-gradient-to-r from-[#7541A0] to-[#B56BE8] border-transparent text-white font-semibold shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-300 hover:border-[#7541A0]/50'
              }`}
            >
              <div className="text-xs font-bold">{cat.title}</div>
              <div className="text-[10px] opacity-80 mt-1 line-clamp-1">{cat.desc}</div>
            </button>
          ))}
        </div>
        {/* Opções da Categoria */}
        <div className="pt-2">
          <label className="text-xs text-gray-400 block mb-2 font-medium">Ambiente & Cenário Específico:</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
            {currentCatObj.options.map((opt) => (
              <button
                key={opt}
                onClick={() => setSelectedOption(opt)}
                className={`px-2.5 py-1.5 rounded-lg text-xs text-left border transition-all flex items-center justify-between ${
                  selectedOption === opt
                    ? 'bg-[#7541A0]/30 border-[#B56BE8] text-white font-medium'
                    : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
                }`}
              >
                <span>{opt}</span>
                {selectedOption === opt && <Check size={14} className="text-[#B56BE8]" />}
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* Estilos Visuais */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="text-sm font-semibold text-gray-200">2. Estilos Visuais Combinados</h2>
          <span className="text-[11px] text-gray-400">Selecione 1 ou mais estilos</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {VISUAL_STYLES.map((st) => {
            const isSel = selectedStyles.includes(st.id);
            return (
              <button
                key={st.id}
                onClick={() => toggleStyle(st.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                  isSel
                    ? 'bg-[#B56BE8]/20 border-[#B56BE8] text-[#D477D7]'
                    : 'bg-[#17151B] border-[#303038] text-gray-400 hover:border-gray-500'
                }`}
              >
                {st.name}
              </button>
            );
          })}
        </div>
      </div>
      {/* Formato, Proporção e Quantidade */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="text-xs font-semibold text-gray-200 block mb-2">Formato da Imagem</label>
          <div className="flex gap-2">
            {(['1:1', '4:5', '9:16', '16:9', '3:4'] as AspectRatioOption[]).map((ar) => (
              <button
                key={ar}
                onClick={() => setAspectRatio(ar)}
                className={`flex-1 py-2 text-xs rounded-lg border font-medium transition-all ${
                  aspectRatio === ar
                    ? 'bg-[#7541A0] border-[#B56BE8] text-white'
                    : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="text-xs font-semibold text-gray-200 block mb-2">Quantidade de Imagens</label>
          <div className="flex gap-2">
            {[1, 2, 4, 6].map((num) => (
              <button
                key={num}
                onClick={() => setCount(num)}
                className={`flex-1 py-2 text-xs rounded-lg border font-medium transition-all ${
                  count === num
                    ? 'bg-[#7541A0] border-[#B56BE8] text-white'
                    : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
                }`}
              >
                {num} {num === 1 ? 'Foto' : 'Fotos'}
              </button>
            ))}
          </div>
        </div>
      </div>
      {/* Botão de Ação Principal */}
      <div className="pt-2">
        <button
          onClick={handleGenerate}
          disabled={isGenerating || !product}
          className={`w-full py-4 rounded-xl font-bold text-sm tracking-wide shadow-xl flex items-center justify-center gap-2 transition-all ${
            isGenerating || !product
              ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
              : 'bg-gradient-to-r from-[#B56BE8] via-[#D477D7] to-[#E78BCB] text-white hover:opacity-95 active:scale-[0.99]'
          }`}
        >
          {isGenerating ? (
            <>
              <RefreshCcw className="animate-spin" size={18} /> {progressMsg}
            </>
          ) : (
            <>
              <Sparkles size={18} /> GERAR COM POSTMAGIC AI
            </>
          )}
        </button>
        {!product && (
          <p className="text-center text-xs text-rose-400 mt-2 font-medium">
            ⚠️ Envie ou selecione um produto no topo da tela para habilitar a geração.
          </p>
        )}
      </div>
      {/* Exibição dos Resultados Recentes do Estúdio */}
      {recentGenerated.length > 0 && (
        <div className="bg-[#24212B] p-5 rounded-2xl border border-[#7541A0]/40 space-y-4">
          <div className="flex items-center justify-between border-b border-[#303038] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#D477D7] flex items-center gap-1.5">
                <Sparkles size={16} /> Fotografias de Estúdio Criadas ({recentGenerated.length})
              </h3>
              <p className="text-xs text-gray-400">Salvas em 'Minha Galeria'</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {recentGenerated.map((img: any, idx: number) => {
              const imgSrc = `data:${img.mimeType};base64,${img.base64}`;
              return (
                <div key={img.id} className="bg-[#17151B] p-2 rounded-xl border border-[#303038] space-y-2">
                  <div className="relative aspect-square rounded-lg overflow-hidden bg-black border border-[#7541A0]/30">
                    <img
                      src={imgSrc}
                      alt={`Foto ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <button
                    onClick={() => {
                      downloadBase64(img.base64, img.mimeType || 'image/png', `estudio_${img.productName}_${idx + 1}.png`);
                    }}
                    className="w-full py-1.5 bg-[#303038] hover:bg-[#3d3d47] text-xs font-semibold rounded-lg text-gray-200 flex items-center justify-center gap-1"
                  >
                    Baixar Imagem #{idx + 1}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
