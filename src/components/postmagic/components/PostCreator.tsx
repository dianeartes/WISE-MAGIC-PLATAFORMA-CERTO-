import React, { useState } from 'react';
import { Type, Sparkles, RefreshCcw } from 'lucide-react';
import type { Product, PostType, AspectRatioOption } from '../types.ts';
import { POST_TYPES } from '../constants.ts';
import { generateImageViaServer, productReferenceParts, downloadBase64 } from '../services/generate.ts';
interface PostCreatorProps {
  product: Product | null;
  onGenerateSuccess: (newImages: any[]) => void;
}
export const PostCreator: React.FC<PostCreatorProps> = ({ product, onGenerateSuccess }) => {
  const [selectedPostType, setSelectedPostType] = useState<PostType>('sale');
  const [title, setTitle] = useState<string>(POST_TYPES[0].defaultTitle);
  const [subtitle, setSubtitle] = useState<string>(POST_TYPES[0].defaultSubtitle);
  const [price, setPrice] = useState<string>('R$ 149,90');
  const [cta, setCta] = useState<string>(POST_TYPES[0].defaultCta);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('4:5');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [lastGenerated, setLastGenerated] = useState<any>(null);
  const currentPostTypeObj = POST_TYPES.find((p) => p.id === selectedPostType) || POST_TYPES[0];
  const handlePostTypeChange = (pt: PostType) => {
    setSelectedPostType(pt);
    const found = POST_TYPES.find((p) => p.id === pt);
    if (found) {
      setTitle(found.defaultTitle);
      setSubtitle(found.defaultSubtitle);
      setCta(found.defaultCta);
    }
  };
  const handleGenerate = async () => {
    if (!product) {
      alert('Envie ou selecione um produto no painel de imagem.');
      return;
    }
    setIsGenerating(true);
    setProgressMsg('Criando post publicitário profissional com tipografia integrada...');
    try {
      const prompt = `Professional high-converting social media marketing post layout for product: ${product.name}. 
Type of publication: ${currentPostTypeObj.label}. 
Product focus: Perfectly placed product in center or optimal focal area. 
Background & Graphics: Premium commercial background with clear space for headline text '${title}' and call to action '${cta}'. 
Price tag display: '${price}'. 
Text placement: Legible typography, professional graphic design, agency-grade social media post composition. Preserve original product physical details.`;
      const { base64, mimeType } = await generateImageViaServer(prompt, productReferenceParts(product), aspectRatio);
      const imgId = 'img_' + Date.now();
      const newItem = {
        id: imgId,
        productId: product.id,
        productName: product.name,
        base64,
        mimeType,
        mediaId: imgId,
        prompt,
        section: 'create-posts',
        style: ['advertising', 'commercial'],
        aspectRatio,
        createdAt: Date.now(),
        postText: { title, subtitle, price, cta },
      };
      setLastGenerated(newItem);
      onGenerateSuccess([newItem]);
    } catch (err: any) {
      console.error('Erro na criação de post:', err);
      alert('Falha na criação do post: ' + (err?.message || 'Erro de conexão'));
    } finally {
      setIsGenerating(false);
    }
  };
  return (
    <div className="space-y-6 text-white text-left">
      <div className="bg-gradient-to-r from-[#7541A0]/40 via-[#24212B] to-[#17151B] p-6 rounded-2xl border border-[#7541A0]/30 shadow-lg">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Type className="text-[#B56BE8]" /> POST MAGIC CREATOR
        </h1>
        <p className="text-xs text-gray-300 mt-1">
          Crie posts publicitários de vendas, lançamentos e ofertas prontos para publicação no Instagram e Facebook.
        </p>
      </div>
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <h2 className="text-sm font-semibold text-gray-200">1. Tipo de Publicação Comercial</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
          {POST_TYPES.map((pt) => (
            <button
              key={pt.id}
              onClick={() => handlePostTypeChange(pt.id)}
              className={`p-3 rounded-xl border text-xs text-left font-medium transition-all ${
                selectedPostType === pt.id
                  ? 'bg-gradient-to-r from-[#7541A0] to-[#B56BE8] border-transparent text-white font-bold shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
              }`}
            >
              {pt.label}
            </button>
          ))}
        </div>
      </div>
      {/* Editor de Textos Comerciais */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <h2 className="text-sm font-semibold text-gray-200">2. Personalização de Textos do Post</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-400 block mb-1">Título de Impacto (Headline)</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#17151B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Subtítulo / Descrição Curta</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              className="w-full bg-[#17151B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Preço ou Valor Promocional</label>
            <input
              type="text"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full bg-[#17151B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Chamada para Ação (CTA)</label>
            <input
              type="text"
              value={cta}
              onChange={(e) => setCta(e.target.value)}
              className="w-full bg-[#17151B] border border-[#303038] focus:border-[#B56BE8] text-xs rounded-lg px-3 py-2 text-white outline-none"
            />
          </div>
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
              <Sparkles size={18} /> GERAR POST PUBLICITÁRIO
            </>
          )}
        </button>
      </div>
      {/* Exibição dos resultados no próprio módulo */}
      {lastGenerated && (
        <div className="bg-[#24212B] p-5 rounded-2xl border border-[#7541A0]/40 space-y-4">
          <div className="flex items-center justify-between border-b border-[#303038] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#D477D7] flex items-center gap-1.5">
                <Sparkles size={16} /> Post Publicitário Criado!
              </h3>
              <p className="text-xs text-gray-400">Salvo automaticamente em 'Minha Galeria'</p>
            </div>
            <button
              onClick={() => {
                const mime = (lastGenerated.mimeType === 'image/jpeg' ? 'image/jpeg' : 'image/png') as any;
                const ext = mime === 'image/jpeg' ? 'jpg' : 'png';
                const cleanName = (product?.name || 'post').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 20);
                downloadBase64(lastGenerated.base64, mime, `postmagic_${cleanName}_${Date.now()}.${ext}`);
              }}
              className="px-3 py-1.5 bg-gradient-to-r from-[#B56BE8] to-[#E78BCB] text-white text-xs font-semibold rounded-lg flex items-center gap-1 transition-all"
            >
              Baixar Imagem
            </button>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 items-center bg-[#17151B] p-4 rounded-xl border border-[#303038]">
            <div className="relative max-w-[280px] w-full rounded-xl overflow-hidden border border-[#7541A0]/40 bg-black">
              <img
                src={`data:${lastGenerated.mimeType};base64,${lastGenerated.base64}`}
                alt="Post Gerado"
                className="w-full h-auto object-contain"
              />
            </div>
            <div className="flex-1 space-y-2 text-left">
              <span className="text-xs font-bold text-gray-200 block">{lastGenerated.productName}</span>
              <div className="text-xs bg-[#24212B] p-3 rounded-lg border border-[#303038] space-y-1">
                <p className="font-bold text-[#E78BCB]">{title}</p>
                <p className="text-gray-300">{subtitle}</p>
                <p className="text-emerald-400 font-semibold">{price}</p>
                <span className="inline-block px-2 py-0.5 bg-[#7541A0]/30 text-[#D477D7] text-[10px] rounded font-bold mt-1">
                  CTA: {cta}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
