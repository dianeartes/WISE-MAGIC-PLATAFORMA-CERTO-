import React, { useState } from 'react';
import { Palette, Sparkles, RefreshCcw, Download, LayoutGrid, Check } from 'lucide-react';
import { Product, AspectRatioOption } from '../types.ts';
import { DESIGN_STYLES, DesignStyleId, PRESET_PALETTES, ColorPalettePreset } from '../constants/designCollection.ts';
import { generateImageViaServer, productReferenceParts, downloadBase64 } from '../services/generate.ts';
interface MagicDesignCollectionProps {
  product: Product | null;
  onGenerateSuccess?: (images: any[]) => void;
}
export const MagicDesignCollection: React.FC<MagicDesignCollectionProps> = ({ product, onGenerateSuccess }) => {
  const [selectedStyleId, setSelectedStyleId] = useState<DesignStyleId>('pink_magic');
  const [headline, setHeadline] = useState<string>('QUALIDADE E ELEGÂNCIA EXCLUSIVA');
  const [subheadline, setSubheadline] = useState<string>('Feito para transformar o seu dia a dia com sofisticação.');
  const [priceText, setPriceText] = useState<string>('R$ 189,90');
  const [ctaText, setCtaText] = useState<string>('Peça Agora com Frete Grátis');
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('4:5');
  const [fontFamily, setFontFamily] = useState<'sans-serif' | 'serif' | 'cursive'>('sans-serif');
  // Paleta de Cores Personalizada
  const currentStyleObj = DESIGN_STYLES.find((s) => s.id === selectedStyleId) || DESIGN_STYLES[0];
  const [customBg, setCustomBg] = useState<string>(currentStyleObj.defaultBg);
  const [customTitleColor, setCustomTitleColor] = useState<string>(currentStyleObj.defaultTitleColor);
  const [customSubtitleColor, setCustomSubtitleColor] = useState<string>(currentStyleObj.defaultSubtitleColor);
  const [customAccentColor, setCustomAccentColor] = useState<string>(currentStyleObj.defaultAccentColor);
  // Estados de Geração
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [generatedResults, setGeneratedResults] = useState<any[]>([]);
  // Função para alternar o estilo e carregar seus padrões
  const handleSelectStyle = (styleId: DesignStyleId) => {
    setSelectedStyleId(styleId);
    const styleObj = DESIGN_STYLES.find((s) => s.id === styleId);
    if (styleObj) {
      setCustomBg(styleObj.defaultBg);
      setCustomTitleColor(styleObj.defaultTitleColor);
      setCustomSubtitleColor(styleObj.defaultSubtitleColor);
      setCustomAccentColor(styleObj.defaultAccentColor);
      if (styleId === 'torn_paper' || styleId === 'luxury_magazine') {
        setFontFamily('serif');
      } else {
        setFontFamily('sans-serif');
      }
    }
  };
  // Função para aplicar paleta pronta
  const handleApplyPalette = (palette: ColorPalettePreset) => {
    setCustomBg(palette.bg);
    setCustomTitleColor(palette.title);
    setCustomSubtitleColor(palette.subtitle);
    setCustomAccentColor(palette.accent);
  };
  // GERAÇÃO PRINCIPAL
  const handleGenerate = async () => {
    if (!product) {
      alert('Envie ou selecione um produto no topo da tela primeiro.');
      return;
    }
    setIsGenerating(true);
    setProgressMsg(`Criando peça no estilo ${currentStyleObj.name}...`);
    try {
      const prompt = `Professional ad campaign design for product: ${product.name}.
Design Language Style: ${currentStyleObj.name}.
Style Guidelines: ${currentStyleObj.promptStyleInstructions}.
Color Palette: Background ${customBg}, Titles ${customTitleColor}, Subtitles ${customSubtitleColor}, Accents ${customAccentColor}.
Commercial Copy Space: Include clear focal area for headline '${headline}', price '${priceText}', and CTA '${ctaText}'.
IMPORTANT RULE: Do NOT print numbers like '01.', '02.', '#1' on the image. Preserve original product physical details, shapes, colors and textures faithfully. High quality commercial design piece.`;
      const { base64, mimeType } = await generateImageViaServer(prompt, productReferenceParts(product), aspectRatio);
      const itemId = 'design_' + Date.now();
      const newItem = {
        id: itemId,
        productId: product.id,
        productName: product.name,
        base64,
        mimeType,
        mediaId: itemId,
        prompt,
        section: 'design-collection',
        style: [selectedStyleId],
        aspectRatio,
        createdAt: Date.now(),
        designMeta: {
          styleName: currentStyleObj.name,
          headline,
          subheadline,
          priceText,
          ctaText,
          bgColor: customBg,
          titleColor: customTitleColor,
        },
      };
      setGeneratedResults([newItem, ...generatedResults]);
      if (onGenerateSuccess) onGenerateSuccess([newItem]);
    } catch (err: any) {
      console.error('Erro no Magic Design Collection:', err);
      alert('Falha ao gerar peça visual: ' + (err?.message || 'Erro de conexão'));
    } finally {
      setIsGenerating(false);
    }
  };
  // RECURSO 9: MAGIC STYLE VARIATIONS (Gera 3 propostas visuais independentes para o mesmo produto)
  const handleGenerateVariations = async () => {
    if (!product) {
      alert('Envie ou selecione um produto primeiro.');
      return;
    }
    setIsGenerating(true);
    const variationStyles: DesignStyleId[] = ['pink_magic', 'torn_paper', 'luxury_magazine'];
    const newItems: any[] = [];
    try {
      for (let i = 0; i < variationStyles.length; i++) {
        const styleId = variationStyles[i];
        const styleObj = DESIGN_STYLES.find((s) => s.id === styleId)!;
        setProgressMsg(`Gerando Variação ${i + 1} de 3: ${styleObj.name}...`);
        const prompt = `Professional ad campaign design for product: ${product.name}.
Design Language Style: ${styleObj.name}.
Style Guidelines: ${styleObj.promptStyleInstructions}.
Commercial Text Space: Clear focal layout for headline '${headline}', price '${priceText}', and CTA '${ctaText}'.
IMPORTANT RULE: Do NOT print any numbers like '01', '02', '1/3' inside the artwork. Keep product 100% faithful.`;
        const { base64, mimeType } = await generateImageViaServer(prompt, productReferenceParts(product), aspectRatio);
        const varId = 'var_' + Date.now() + '_' + i;
        newItems.push({
          id: varId,
          productId: product.id,
          productName: product.name,
          base64,
          mimeType,
          mediaId: varId,
          prompt,
          section: 'design-collection',
          style: [styleId],
          aspectRatio,
          createdAt: Date.now(),
          designMeta: {
            styleName: styleObj.name,
            headline,
            subheadline,
            priceText,
            ctaText,
          },
        });
      }
      setGeneratedResults([...newItems, ...generatedResults]);
      if (onGenerateSuccess) onGenerateSuccess(newItems);
      setProgressMsg('3 Variações de estilo criadas com sucesso!');
    } catch (err: any) {
      console.error('Erro nas variações:', err);
      alert('Falha ao gerar variações: ' + (err?.message || 'Erro inesperado'));
    } finally {
      setIsGenerating(false);
    }
  };
  return (
    <div className="space-y-6 text-white text-left">
      {/* Banner de Apresentação do Módulo */}
      <div className="bg-gradient-to-r from-[#7541A0]/40 via-[#24212B] to-[#17151B] p-6 rounded-2xl border border-[#7541A0]/30 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="px-3 py-1 bg-[#B56BE8]/20 border border-[#B56BE8]/40 text-[#D477D7] rounded-full text-[10px] font-extrabold uppercase tracking-widest">
              BIBLIOTECA PROFISSIONAL
            </span>
            <h1 className="text-xl font-bold flex items-center gap-2 mt-2">
              <Palette className="text-[#B56BE8]" /> MAGIC DESIGN COLLECTION
            </h1>
            <p className="text-xs text-gray-300 mt-1">
              Coleção de estilos gráficos publicitários com composições, papéis rasgados, editorial de luxo e tipografia profissional.
            </p>
          </div>
          <button
            onClick={handleGenerateVariations}
            disabled={isGenerating || !product}
            className="px-4 py-2.5 bg-gradient-to-r from-[#B56BE8] to-[#E78BCB] text-white font-bold text-xs rounded-xl shadow-md flex items-center gap-2 hover:opacity-95 shrink-0"
          >
            <LayoutGrid size={15} /> MAGIC STYLE VARIATIONS (3 ESTILOS)
          </button>
        </div>
      </div>
      {/* 1. SELEÇÃO DE ESTILO GRÁFICO */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <div className="flex justify-between items-center border-b border-[#303038] pb-3">
          <h2 className="text-sm font-semibold text-gray-200">1. Selecione o Estilo Gráfico Publicitário</h2>
          <span className="text-[11px] text-[#D477D7] font-semibold">{DESIGN_STYLES.length} Estilos Disponíveis</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {DESIGN_STYLES.map((style) => {
            const isSelected = selectedStyleId === style.id;
            return (
              <button
                key={style.id}
                onClick={() => handleSelectStyle(style.id)}
                className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between relative overflow-hidden group ${
                  isSelected
                    ? 'bg-[#7541A0]/40 border-[#B56BE8] ring-2 ring-[#B56BE8]/40 shadow-lg'
                    : 'bg-[#17151B] border-[#303038] hover:border-[#7541A0]/60'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-black/40 text-[#E78BCB] border border-[#7541A0]/30">
                      {style.badge}
                    </span>
                    {isSelected && <Check size={14} className="text-[#B56BE8]" />}
                  </div>
                  <h3 className="text-xs font-bold text-gray-100 mt-2">{style.name}</h3>
                  <p className="text-[10px] text-gray-400 mt-1 line-clamp-2">{style.description}</p>
                </div>
                <div
                  className="h-1.5 w-full rounded-full mt-3 opacity-80"
                  style={{ background: style.samplePreviewBg }}
                ></div>
              </button>
            );
          })}
        </div>
      </div>
      {/* 2. PERSONALIZAÇÃO DE CORES & PALETAS */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <h2 className="text-sm font-semibold text-gray-200">2. Personalização de Cores & Paletas</h2>
        {/* Paletas Prontas */}
        <div>
          <label className="text-xs text-gray-400 block mb-2 font-medium">Paletas Prontas Recomendadas:</label>
          <div className="flex flex-wrap gap-2">
            {PRESET_PALETTES.map((pal) => (
              <button
                key={pal.id}
                onClick={() => handleApplyPalette(pal)}
                className="px-3 py-1.5 bg-[#17151B] hover:bg-[#303038] border border-[#303038] text-xs text-gray-200 rounded-lg flex items-center gap-2 transition-colors"
              >
                <div className="flex -space-x-1">
                  <span className="w-3 h-3 rounded-full border border-black/40" style={{ backgroundColor: pal.bg }}></span>
                  <span className="w-3 h-3 rounded-full border border-black/40" style={{ backgroundColor: pal.title }}></span>
                  <span className="w-3 h-3 rounded-full border border-black/40" style={{ backgroundColor: pal.accent }}></span>
                </div>
                <span>{pal.name}</span>
              </button>
            ))}
          </div>
        </div>
        {/* Seletores Individuais de Cor */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
          <div className="bg-[#17151B] p-2.5 rounded-xl border border-[#303038]">
            <label className="text-[10px] text-gray-400 block mb-1">Cor do Fundo</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={customBg}
                onChange={(e) => setCustomBg(e.target.value)}
                className="w-7 h-7 rounded border-none cursor-pointer bg-transparent"
              />
              <span className="text-xs font-mono text-gray-300 uppercase">{customBg}</span>
            </div>
          </div>
          <div className="bg-[#17151B] p-2.5 rounded-xl border border-[#303038]">
            <label className="text-[10px] text-gray-400 block mb-1">Cor do Título</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={customTitleColor}
                onChange={(e) => setCustomTitleColor(e.target.value)}
                className="w-7 h-7 rounded border-none cursor-pointer bg-transparent"
              />
              <span className="text-xs font-mono text-gray-300 uppercase">{customTitleColor}</span>
            </div>
          </div>
          <div className="bg-[#17151B] p-2.5 rounded-xl border border-[#303038]">
            <label className="text-[10px] text-gray-400 block mb-1">Cor do Subtítulo</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={customSubtitleColor}
                onChange={(e) => setCustomSubtitleColor(e.target.value)}
                className="w-7 h-7 rounded border-none cursor-pointer bg-transparent"
              />
              <span className="text-xs font-mono text-gray-300 uppercase">{customSubtitleColor}</span>
            </div>
          </div>
          <div className="bg-[#17151B] p-2.5 rounded-xl border border-[#303038]">
            <label className="text-[10px] text-gray-400 block mb-1">Cor dos Elementos/Bordas</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={customAccentColor}
                onChange={(e) => setCustomAccentColor(e.target.value)}
                className="w-7 h-7 rounded border-none cursor-pointer bg-transparent"
              />
              <span className="text-xs font-mono text-gray-300 uppercase">{customAccentColor}</span>
            </div>
          </div>
        </div>
      </div>
      {/* 3. TIPOGRAFIA & TEXTOS COMERCIAIS */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <h2 className="text-sm font-semibold text-gray-200">3. Textos Publicitários & Tipografia</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-400 block mb-1">Título de Impacto Comercial</label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              className="w-full bg-[#17151B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Subtítulo Informativo</label>
            <input
              type="text"
              value={subheadline}
              onChange={(e) => setSubheadline(e.target.value)}
              className="w-full bg-[#17151B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Valor / Preço Promocional</label>
            <input
              type="text"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              className="w-full bg-[#17151B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Chamada para Ação (CTA)</label>
            <input
              type="text"
              value={ctaText}
              onChange={(e) => setCtaText(e.target.value)}
              className="w-full bg-[#17151B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
            />
          </div>
        </div>
        {/* Seleção de Família Tipográfica e Formato */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="text-xs text-gray-400 block mb-2 font-medium">Estilo Tipográfico:</label>
            <div className="flex gap-2">
              {[
                { id: 'sans-serif', label: 'Moderna / Negrito' },
                { id: 'serif', label: 'Serifada Editorial' },
                { id: 'cursive', label: 'Manuscrita / Craft' },
              ].map((font) => (
                <button
                  key={font.id}
                  onClick={() => setFontFamily(font.id as any)}
                  className={`flex-1 py-2 text-xs rounded-lg border font-medium transition-all ${
                    fontFamily === font.id
                      ? 'bg-[#7541A0] border-[#B56BE8] text-white'
                      : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
                  }`}
                >
                  {font.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-2 font-medium">Formato / Proporção:</label>
            <div className="flex gap-2">
              {(['9:16', '4:5', '1:1', '16:9'] as AspectRatioOption[]).map((ar) => (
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
        </div>
      </div>
      {/* BOTÃO PRINCIPAL DE GERAÇÃO */}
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
              <Sparkles size={18} /> GERAR PEÇA NO ESTILO {currentStyleObj.name.toUpperCase()}
            </>
          )}
        </button>
      </div>
      {/* EXIBIÇÃO DAS PEÇAS GERADAS */}
      {generatedResults.length > 0 && (
        <div className="bg-[#24212B] p-5 rounded-2xl border border-[#7541A0]/40 space-y-4 mt-6">
          <div className="flex items-center justify-between border-b border-[#303038] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#D477D7] flex items-center gap-1.5">
                <Sparkles size={16} /> Peças Criadas em Magic Design Collection ({generatedResults.length})
              </h3>
              <p className="text-xs text-gray-400">Imagens sem numeração prontas para publicação individual</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {generatedResults.map((item, idx) => (
              <div key={item.id} className="bg-[#17151B] p-3 rounded-xl border border-[#303038] space-y-2 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#7541A0]/30 text-[#D477D7] border border-[#7541A0]/40">
                    {item.designMeta?.styleName || 'Estilo Personalizado'}
                  </span>
                  <span className="text-[9px] text-gray-400">{item.aspectRatio}</span>
                </div>
                <div className="relative aspect-[4/5] rounded-lg overflow-hidden bg-black border border-[#7541A0]/30">
                  {item.base64 ? (
                    <img
                      src={`data:${item.mimeType};base64,${item.base64}`}
                      alt="Design Criado"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <div className="w-full h-48 flex items-center justify-center text-xs text-gray-500 animate-pulse">
                      Carregando imagem...
                    </div>
                  )}
                </div>
                <button
                  onClick={() => {
                    if (item.base64) {
                      const mime = (item.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png') as string;
                      const ext = mime === 'image/jpeg' ? 'jpg' : 'png';
                      const cleanProd = (item.productName || 'design').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 20);
                      downloadBase64(
                        item.base64,
                        mime,
                        `magic_design_${cleanProd}_${idx + 1}_${Date.now()}.${ext}`,
                      );
                    }
                  }}
                  className="w-full py-1.5 bg-[#303038] hover:bg-[#3d3d47] text-xs font-semibold rounded-lg text-gray-200 flex items-center justify-center gap-1 transition-colors"
                >
                  <Download size={13} /> Baixar Arte
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
