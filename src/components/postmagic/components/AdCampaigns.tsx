import React, { useState } from 'react';
import { Megaphone, Sparkles, RefreshCcw, Check } from 'lucide-react';
import { Product, CampaignTheme, AspectRatioOption } from '../types.ts';
import { CAMPAIGN_THEMES } from '../constants.ts';
import { generateImageViaServer, productReferenceParts, downloadBase64 } from '../services/generate.ts';
interface AdCampaignsProps {
  product: Product | null;
  onGenerateSuccess: (newImages: any[]) => void;
}
export const AdCampaigns: React.FC<AdCampaignsProps> = ({ product, onGenerateSuccess }) => {
  const [selectedTheme, setSelectedTheme] = useState<CampaignTheme>('launch');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('16:9');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [lastGenerated, setLastGenerated] = useState<any>(null);
  const currentThemeObj = CAMPAIGN_THEMES.find((t) => t.id === selectedTheme) || CAMPAIGN_THEMES[0];
  const handleGenerate = async () => {
    if (!product) {
      alert('Envie ou selecione um produto primeiro.');
      return;
    }
    setIsGenerating(true);
    setProgressMsg('Criando imagem de campanha publicitária nível agência...');
    try {
      const prompt = `Award-winning commercial ad campaign key visual featuring the exact reference product: ${product.name}. 
Campaign theme: ${currentThemeObj.name}. 
Atmosphere & Style: ${currentThemeObj.promptSuffix}. 
REQUIREMENTS: Hero placement of product, agency-level lighting, depth of field, premium aesthetic. Preserve original product physical details faithfully without modifications.`;
      const { base64, mimeType } = await generateImageViaServer(prompt, productReferenceParts(product), aspectRatio);
      const itemId = 'img_' + Date.now();
      const newItem = {
        id: itemId,
        productId: product.id,
        productName: product.name,
        base64,
        mimeType,
        mediaId: itemId,
        prompt,
        section: 'ad-campaigns',
        style: ['advertising', 'sophisticated'],
        aspectRatio,
        createdAt: Date.now(),
      };
      setLastGenerated(newItem);
      onGenerateSuccess([newItem]);
    } catch (err: any) {
      console.error('Erro na campanha:', err);
      alert('Falha na geração de campanha: ' + (err?.message || 'Erro inesperado'));
    } finally {
      setIsGenerating(false);
    }
  };
  return (
    <div className="space-y-6 text-white text-left">
      <div className="bg-gradient-to-r from-[#7541A0]/40 via-[#24212B] to-[#17151B] p-6 rounded-2xl border border-[#7541A0]/30 shadow-lg">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Megaphone className="text-[#E78BCB]" /> MAGIC ADS STUDIO
        </h1>
        <p className="text-xs text-gray-300 mt-1">
          Crie visuais de campanhas publicitárias de alto impacto para datas comemorativas, lançamentos e Black Friday.
        </p>
      </div>
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <h2 className="text-sm font-semibold text-gray-200">Selecione o Tema da Campanha</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {CAMPAIGN_THEMES.map((theme) => (
            <button
              key={theme.id}
              onClick={() => setSelectedTheme(theme.id)}
              className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between ${
                selectedTheme === theme.id
                  ? 'bg-[#7541A0]/40 border-[#B56BE8] text-white shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-gray-100">{theme.name}</div>
                <div className="text-[10px] text-gray-400 mt-1">{theme.desc}</div>
              </div>
              {selectedTheme === theme.id && (
                <div className="mt-2 text-[#E78BCB] text-xs flex items-center gap-1 font-semibold">
                  <Check size={14} /> Tema Ativo
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038]">
        <label className="text-xs font-semibold text-gray-200 block mb-2">Formato Comercial da Campanha</label>
        <div className="flex gap-2">
          {(['16:9', '9:16', '1:1', '4:5'] as AspectRatioOption[]).map((ar) => (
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
      <div className="pt-2">
        <button
          onClick={handleGenerate}
          disabled={isGenerating || !product}
          className={`w-full py-4 rounded-xl font-bold text-sm tracking-wide shadow-xl flex items-center justify-center gap-2 transition-all ${
            isGenerating || !product
              ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
              : 'bg-gradient-to-r from-[#B56BE8] via-[#D477D7] to-[#E78BCB] text-white hover:opacity-95'
          }`}
        >
          {isGenerating ? (
            <>
              <RefreshCcw className="animate-spin" size={18} /> {progressMsg}
            </>
          ) : (
            <>
              <Sparkles size={18} /> GERAR CAMPANHA PUBLICITÁRIA
            </>
          )}
        </button>
      </div>
      {/* Exibição do Resultado da Campanha no próprio módulo */}
      {lastGenerated && (
        <div className="bg-[#24212B] p-5 rounded-2xl border border-[#7541A0]/40 space-y-4">
          <div className="flex items-center justify-between border-b border-[#303038] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#D477D7] flex items-center gap-1.5">
                <Sparkles size={16} /> Visual de Campanha Gerado!
              </h3>
              <p className="text-xs text-gray-400">Salvo em 'Minha Galeria'</p>
            </div>
            <button
              onClick={() => {
                if (lastGenerated.base64) {
                  downloadBase64(
                    lastGenerated.base64,
                    (lastGenerated.mimeType || 'image/png') as string,
                    `campanha_${product?.name || 'produto'}.png`,
                  );
                }
              }}
              className="px-3 py-1.5 bg-gradient-to-r from-[#B56BE8] to-[#E78BCB] text-white text-xs font-semibold rounded-lg flex items-center gap-1 transition-all"
            >
              Baixar Imagem
            </button>
          </div>
          <div className="flex justify-center bg-[#17151B] p-4 rounded-xl border border-[#303038]">
            <div className="relative max-w-lg w-full rounded-xl overflow-hidden border border-[#7541A0]/40 bg-black">
              {lastGenerated.base64 ? (
                <img
                  src={`data:${lastGenerated.mimeType};base64,${lastGenerated.base64}`}
                  alt="Campanha Gerada"
                  className="w-full h-auto object-contain"
                />
              ) : (
                <div className="w-full h-48 flex items-center justify-center text-xs text-gray-500 animate-pulse">
                  Carregando imagem...
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
