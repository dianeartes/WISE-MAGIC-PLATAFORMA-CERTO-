import React, { useState } from 'react';
import { Layers, Sparkles, RefreshCcw, Download, CheckCircle2 } from 'lucide-react';
import type { Product, CarouselTemplate, CarouselProject, CarouselSlide } from '../types.ts';
import { CAROUSEL_TEMPLATES } from '../constants.ts';
import { DESIGN_STYLES, DesignStyleId } from '../constants/designCollection.ts';
import { generateImageViaServer, productReferenceParts, downloadBase64 } from '../services/generate.ts';
interface CarouselModuleProps {
  product: Product | null;
  onGenerateSuccess: (newImages: any[]) => void;
}
export const CarouselModule: React.FC<CarouselModuleProps> = ({ product, onGenerateSuccess }) => {
  const [selectedTemplate, setSelectedTemplate] = useState<CarouselTemplate>('presentation');
  const [selectedDesignStyle, setSelectedDesignStyle] = useState<DesignStyleId>('pink_magic');
  const [activeProject, setActiveProject] = useState<CarouselProject | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const currentTemplateObj = CAROUSEL_TEMPLATES.find((t) => t.id === selectedTemplate) || CAROUSEL_TEMPLATES[0];
  const currentDesignStyleObj = DESIGN_STYLES.find((s) => s.id === selectedDesignStyle) || DESIGN_STYLES[0];
  const handleGenerateCarousel = async () => {
    if (!product) {
      alert('Envie ou selecione um produto no painel.');
      return;
    }
    setIsGenerating(true);
    setProgressMsg('Iniciando geração da sequência visual do carrossel...');
    try {
      const generatedSlides: CarouselSlide[] = [];
      const generatedImagesList: any[] = [];
      for (let i = 0; i < currentTemplateObj.slides.length; i++) {
        const slideInfo = currentTemplateObj.slides[i];
        setProgressMsg(`Gerando Slide ${i + 1} de ${currentTemplateObj.slides.length}: ${slideInfo.title}...`);
        const prompt = `Instagram Carousel Slide for product: ${product.name}. 
Slide Purpose: ${slideInfo.title} - ${slideInfo.desc}. 
Design Language Style: ${currentDesignStyleObj.name}. 
Style Guidelines: ${currentDesignStyleObj.promptStyleInstructions}. 
STRICT RULE: Do NOT print numbers like '01', '02', '1/5' on the artwork image. Keep visual consistency and matching ambient lighting across slides. Preserve original product physical details.`;
        const { base64, mimeType } = await generateImageViaServer(prompt, productReferenceParts(product), '4:5');
        const slideId = 'slide_' + Date.now() + '_' + i;
        const slideObj: CarouselSlide = {
          id: slideId,
          slideIndex: i + 1,
          title: slideInfo.title,
          description: slideInfo.desc,
          mediaId: slideId,
          base64,
          mimeType,
        };
        generatedSlides.push(slideObj);
        const imgId = 'img_' + Date.now() + '_' + i;
        generatedImagesList.push({
          id: imgId,
          productId: product.id,
          productName: product.name,
          base64,
          mimeType,
          mediaId: imgId,
          prompt,
          section: 'carousels',
          style: ['advertising'],
          aspectRatio: '4:5',
          createdAt: Date.now(),
        });
      }
      const proj: CarouselProject = {
        id: 'proj_' + Date.now(),
        productId: product.id,
        productName: product.name,
        template: selectedTemplate,
        slides: generatedSlides,
        createdAt: Date.now(),
      };
      setActiveProject(proj);
      onGenerateSuccess(generatedImagesList);
      setProgressMsg('Carrossel completo gerado com sucesso!');
    } catch (err: any) {
      console.error('Erro na geração de carrossel:', err);
      alert('Falha ao gerar carrossel: ' + (err?.message || 'Erro de servidor'));
    } finally {
      setIsGenerating(false);
    }
  };
  const handleDownloadSingleSlide = (slide: CarouselSlide) => {
    const b64 = slide.base64;
    if (!b64) return;
    const mime = (slide.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png') as any;
    const ext = mime === 'image/jpeg' ? 'jpg' : 'png';
    const cleanProd = (product?.name || 'carrossel').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 20);
    downloadBase64(b64, mime, `carrossel_${cleanProd}_slide_${slide.slideIndex}_${Date.now()}.${ext}`);
  };
  const handleDownloadAllSlides = () => {
    if (!activeProject) return;
    for (let i = 0; i < activeProject.slides.length; i++) {
      const slide = activeProject.slides[i];
      handleDownloadSingleSlide(slide);
    }
  };
  return (
    <div className="space-y-6 text-white text-left">
      <div className="bg-gradient-to-r from-[#7541A0]/40 via-[#24212B] to-[#17151B] p-6 rounded-2xl border border-[#7541A0]/30 shadow-lg">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Layers className="text-[#B56BE8]" /> MAGIC CAROUSEL
        </h1>
        <p className="text-xs text-gray-300 mt-1">
          Crie sequências narrativas contínuas e harmoniosas de 5 slides para aumentar o engajamento no Instagram.
        </p>
      </div>
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <h2 className="text-sm font-semibold text-gray-200">1. Escolha a Estrutura Narrativa do Carrossel</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {CAROUSEL_TEMPLATES.map((tmpl) => (
            <button
              key={tmpl.id}
              onClick={() => setSelectedTemplate(tmpl.id)}
              className={`p-4 rounded-xl border text-left transition-all flex flex-col justify-between ${
                selectedTemplate === tmpl.id
                  ? 'bg-[#7541A0]/40 border-[#B56BE8] text-white shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
              }`}
            >
              <div>
                <div className="text-xs font-bold text-gray-100">{tmpl.title}</div>
                <div className="text-[10px] text-gray-400 mt-1">{tmpl.desc}</div>
              </div>
              <div className="mt-3 text-[10px] text-[#D477D7] font-semibold">{tmpl.slides.length} Slides visuais</div>
            </button>
          ))}
        </div>
        {/* Pré-visualização da Estrutura dos Slides */}
        <div className="bg-[#17151B] p-4 rounded-xl border border-[#303038] mt-3">
          <p className="text-xs font-semibold text-gray-300 mb-2">Estrutura Visual da Sequência:</p>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 text-left">
            {currentTemplateObj.slides.map((s) => (
              <div key={s.step} className="bg-[#24212B] p-2.5 rounded-lg border border-[#303038]">
                <span className="text-[10px] font-bold text-[#E78BCB] block">SLIDE {s.step}</span>
                <span className="text-xs font-semibold text-gray-200 block truncate">{s.title}</span>
                <span className="text-[9px] text-gray-400 block mt-0.5 line-clamp-2">{s.desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* 2. Seleção de Estilo do Magic Design para o Carrossel */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-3">
        <h2 className="text-sm font-semibold text-gray-200">2. Escolha o Estilo Gráfico do Carrossel (Magic Design)</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { id: 'pink_magic', name: 'Pink Magic Premium' },
            { id: 'torn_paper', name: 'Torn Paper (Papel Rasgado)' },
            { id: 'luxury_magazine', name: 'Luxury Magazine' },
            { id: 'creative_scrapbook', name: 'Scrapbook Criativo' },
            { id: 'minimalist_premium', name: 'Minimalista Premium' },
            { id: 'glamour_3d', name: '3D Glamour' },
            { id: 'fashion_collage', name: 'Fashion Collage' },
            { id: 'vibrant_commercial', name: 'Comercial Vibrante' },
          ].map((st) => (
            <button
              key={st.id}
              onClick={() => setSelectedDesignStyle(st.id as any)}
              className={`p-3 rounded-xl border text-xs font-bold transition-all text-left ${
                selectedDesignStyle === st.id
                  ? 'bg-[#7541A0] border-[#B56BE8] text-white shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
              }`}
            >
              {st.name}
            </button>
          ))}
        </div>
      </div>
      <div className="pt-2">
        <button
          onClick={handleGenerateCarousel}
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
              <Sparkles size={18} /> GERAR CARROSSEL COMPLETO (5 SLIDES)
            </>
          )}
        </button>
      </div>
      {/* Resultado do Carrossel Ativo */}
      {activeProject && (
        <div className="bg-[#24212B] p-5 rounded-2xl border border-[#7541A0]/40 space-y-4 mt-6">
          <div className="flex items-center justify-between border-b border-[#303038] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#D477D7] flex items-center gap-1.5">
                <CheckCircle2 size={16} /> Carrossel Gerado: {activeProject.productName}
              </h3>
              <p className="text-xs text-gray-400">Sequência pronta para publicação</p>
            </div>
            <button
              onClick={handleDownloadAllSlides}
              className="px-3 py-1.5 bg-[#7541A0] hover:bg-[#B56BE8] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
            >
              <Download size={14} /> Baixar Todos em Sequência
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {activeProject.slides.map((slide, idx) => {
              const imgSrc = slide.base64 ? `data:${slide.mimeType};base64,${slide.base64}` : undefined;
              return (
                <div key={slide.id} className="bg-[#17151B] p-2 rounded-xl border border-[#303038] space-y-2">
                  <div className="relative aspect-[4/5] rounded-lg overflow-hidden bg-black/40 border border-[#7541A0]/30">
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={slide.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-gray-500 animate-pulse">
                        Carregando...
                      </div>
                    )}
                    <span className="absolute top-1 left-1 bg-black/70 text-[9px] px-1.5 py-0.5 rounded text-white">
                      #{idx + 1}
                    </span>
                  </div>
                  <div className="text-left">
                    <span className="text-[10px] font-bold text-gray-200 block truncate">{slide.title}</span>
                    <button
                      onClick={() => handleDownloadSingleSlide(slide)}
                      className="w-full mt-1.5 py-1 bg-[#303038] hover:bg-[#3d3d47] text-[10px] text-gray-200 font-semibold rounded flex items-center justify-center gap-1 transition-colors"
                    >
                      <Download size={11} /> Baixar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
