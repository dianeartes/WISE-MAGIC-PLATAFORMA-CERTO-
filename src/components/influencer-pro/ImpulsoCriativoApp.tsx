// @ts-nocheck
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, ArrowLeft, Image as ImageIcon, Upload, Download, Check, Layers, User, Box, Palette, Volume2, Copy, RefreshCw, X } from 'lucide-react';
import { sessionTokenHeaders } from '../../lib/space-client';

// --- IMPULSO CRIATIVO AI: GERAÇÃO VIA SERVIDOR ---
// A chave da IA fica só no servidor (Admin API / .env) e nunca vai para
// o navegador. O app chama POST /api/gemini/generate-image com o token da
// sessão (login + Premium), como o Arte Mágica e o Mockup Pro fazem.
// A foto da pessoa/produto e o estilo de referência vão junto em JPEG
// (máx. 1024 px — o Google só aceita JPEG nesse campo), para a campanha
// gerada manter a pessoa/produto da foto enviada. Se a geração falhar,
// o erro aparece em português na tela — nunca foto fixa fingindo acerto.

interface ImpulsoCriativoAppProps {
  onClose: () => void;
}

interface GeneratedCard {
  id: number;
  title: string;
  ratio: string;
  aspectRatio: string;
  image: string | null;
  caption: string;
  error: string | null;
}

const CAMPAIGN_FORMATS = [
  { id: 1, title: 'Feed (1:1)', ratio: '1:1', aspectRatio: '1:1', variation: 'Square 1:1 composition, main subject centred, looking at the camera.' },
  { id: 2, title: 'Stories (9:16)', ratio: '9:16', aspectRatio: '9:16', variation: 'Tall vertical 9:16 composition for Instagram Stories, full body framing.' },
  { id: 3, title: 'Banner / YouTube (16:9)', ratio: '16:9', aspectRatio: '16:9', variation: 'Wide 16:9 banner composition, subject on one side with copy space on the other.' },
  { id: 4, title: 'Loja (900x900)', ratio: '1:1', aspectRatio: '1:1', variation: 'Square 1:1 clean e-commerce product shot, bright studio light.' },
  { id: 5, title: 'Story Ads (com CTA)', ratio: '9:16 com CTA', aspectRatio: '9:16', variation: 'Tall vertical 9:16 ad composition with clear space at the bottom for a call-to-action button.' },
  { id: 6, title: 'Story Criativo (9:16)', ratio: '9:16', aspectRatio: '9:16', variation: 'Tall vertical 9:16 creative lifestyle shot, candid pose, looking slightly away.' },
];

// Reduz a foto para no máximo 1024 px e converte para JPEG, que é o formato
// que o Google aceita nesse campo (PNG dá erro de mime_type).
const imageToJpegBase64 = (dataUrl: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const max = 1024;
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) { reject(new Error('Não foi possível preparar a foto enviada.')); return; }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const jpeg = canvas.toDataURL('image/jpeg', 0.9);
      resolve(jpeg.split(',')[1]);
    };
    img.onerror = () => reject(new Error('Não foi possível ler a foto enviada.'));
    img.src = dataUrl;
  });
};

// Extrai a mensagem de erro do servidor em pt-BR (o erro vem como string).
const readServerError = async (response: Response): Promise<string> => {
  let message = response.statusText || `Erro ${response.status}`;
  try {
    const data = await response.json();
    if (typeof data.error === 'string' && data.error) message = data.error;
    else if (data.error && data.error.message) message = data.error.message;
    else if (data.message) message = data.message;
  } catch { /* mantém a mensagem padrão */ }
  return message;
};

// Geração de 1 imagem via servidor (login + Premium, chave só no servidor).
const generateImageViaServer = async (prompt: string, imageParts: any[], aspectRatio: string, retries = 1): Promise<string> => {
  const payload = { prompt, imageParts, aspectRatio };
  let lastError = '';
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch('/api/gemini/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const message = await readServerError(response);
        if (response.status === 429 || response.status >= 500) {
          lastError = message;
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        throw new Error(message);
      }
      const result = await response.json();
      if (result.imageUrl) return result.imageUrl;
      if (result.predictions && result.predictions[0]?.bytesBase64Encoded) {
        return `data:image/jpeg;base64,${result.predictions[0].bytesBase64Encoded}`;
      }
      const imagePart = result?.candidates?.[0]?.content?.parts?.find((part: any) => part.inlineData);
      if (imagePart) return `data:${imagePart.inlineData.mimeType || 'image/jpeg'};base64,${imagePart.inlineData.data}`;
      throw new Error('A IA não retornou a imagem. Tente gerar novamente.');
    } catch (err: any) {
      lastError = err?.message || 'Falha na geração.';
      if (attempt === retries) throw new Error(lastError);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(lastError || 'Falha na geração.');
};

export const ImpulsoCriativoApp: React.FC<ImpulsoCriativoAppProps> = ({ onClose }) => {
  const [modelType, setModelType] = useState('Mulher');
  const [isMascotMode, setIsMascotMode] = useState(false);
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [productImage, setProductImage] = useState<string | null>(null);
  const [styleImage, setStyleImage] = useState<string | null>(null);
  const [paletteImage, setPaletteImage] = useState<string | null>(null);
  const [logoImage, setLogoImage] = useState<string | null>(null);
  
  const [paletteColors, setPaletteColors] = useState<string[]>([
    '#ff2a85', '#ff7a00', '#ffb703', '#3a86ff', '#06d6a0'
  ]);
  
  const [niche, setNiche] = useState('Artesanato');
  const [copyText, setCopyText] = useState('Ex: Chegou a nova coleção de verão. Conforto e estilo para o seu dia a dia. Compre agora com 20% OFF.');
  const [voice, setVoice] = useState('Mulher 1 (Padrão)');
  const [sceneDetails, setSceneDetails] = useState('');
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [hasGenerated, setHasGenerated] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [generatedCards, setGeneratedCards] = useState<GeneratedCard[] | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [regeneratingIds, setRegeneratingIds] = useState<number[]>([]);
  const [voiceNoticeId, setVoiceNoticeId] = useState<number | null>(null);
  const [zipNotice, setZipNotice] = useState(false);

  const niches = [
    'Shopee / Dropshipping', 'Agência', 'Gestor de Tráfego', 'E-commerce',
    'Infoprodutor', 'Social Media', 'Negócio Local', 'Artesanato',
    'Cosméticos', 'Moda', 'Alimentação', 'Saúde', 'Imóveis',
    'Fitness', 'Tecnologia', 'Turismo', 'Pets', 'Advocacia',
    'Finanças', 'Arquitetura', 'Automotivo', 'Beleza (Serviços)',
    'Educação', 'Outro'
  ];

  const voices = [
    'Mulher 1 (Padrão)', 'Mulher 2 (Suave)', 'Homem 1 (Profundo)', 'Homem 2 (Narrador)', 'Mascote'
  ];

  const extractPaletteFromImage = (src: string) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      canvas.width = 60;
      canvas.height = 60;
      ctx.drawImage(img, 0, 0, 60, 60);
      
      const points = [
        [15, 15], [45, 15], [30, 30], [15, 45], [45, 45]
      ];
      const colors: string[] = [];
      for (const [x, y] of points) {
        try {
          const p = ctx.getImageData(x, y, 1, 1).data;
          const hex = '#' + [p[0], p[1], p[2]].map(c => c.toString(16).padStart(2, '0')).join('');
          colors.push(hex);
        } catch {
          colors.push('#ff2a85');
        }
      }
      setPaletteColors(colors);
    };
    img.src = src;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'person' | 'product' | 'style' | 'palette' | 'logo') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const res = uploadEvent.target?.result as string;
      if (type === 'person') setPersonImage(res);
      if (type === 'product') setProductImage(res);
      if (type === 'style') setStyleImage(res);
      if (type === 'palette') {
        setPaletteImage(res);
        extractPaletteFromImage(res);
      }
      if (type === 'logo') setLogoImage(res);
    };
    reader.readAsDataURL(file);
  };

  // Converte as fotos de referência para JPEG e monta o imageParts que vai
  // junto para o servidor: pessoa, produto e estilo de referência.
  const buildImageParts = async () => {
    const parts: any[] = [];
    const refs = [personImage, productImage, styleImage];
    for (const ref of refs) {
      if (!ref) continue;
      const jpegB64 = await imageToJpegBase64(ref);
      parts.push({ inlineData: { mimeType: 'image/jpeg', data: jpegB64 } });
    }
    return parts;
  };

  // Prompt da campanha: nicho, copy, paleta e cena, com a ordem de manter a
  // pessoa/produto da foto enviada — sem inventar outra pessoa ou produto.
  const buildPrompt = (format: typeof CAMPAIGN_FORMATS[number], type: 'campanha' | 'carrossel') => {
    const hasReference = personImage || productImage || styleImage;
    const keepReference = hasReference
      ? 'CRITICAL: reference photos were provided. The person and the product in the generated image MUST be the same person and the same product as in the reference photos — keep the same face, same body, same product, same colours and details. Do not invent a different person or a different product.'
      : '';
    const mascot = isMascotMode ? 'Featuring the brand mascot / service character.' : `Model: ${modelType}.`;
    const story = type === 'carrossel'
      ? 'This image is part of a sequential carousel: it must tell the story in order, as one step of the campaign.'
      : '';
    return `Professional advertising image for a ${niche} campaign. ${mascot} ${keepReference} ${story} Ad message to convey (in Portuguese): "${copyText}" Colour palette to use: ${paletteColors.join(', ')}. Scene details: ${sceneDetails || 'clean professional advertising scene'}. Format: ${format.title} (${format.ratio}). ${format.variation} High quality, photorealistic advertising photography, sharp, well lit.`;
  };

  const handleGenerate = async (type: 'campanha' | 'carrossel') => {
    setIsGenerating(true);
    setErrorMessage(null);
    setGeneratedCards(null);
    setHasGenerated(false);
    setVoiceNoticeId(null);
    setZipNotice(false);
    try {
      const imageParts = await buildImageParts();
      // Cada variação é gerada de forma independente: se uma falhar, as
      // outras continuam e aparecem normalmente.
      const settled = await Promise.allSettled(
        CAMPAIGN_FORMATS.map((format) =>
          generateImageViaServer(buildPrompt(format, type), imageParts, format.aspectRatio)
        )
      );
      const failures = settled.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];
      if (failures.length === settled.length) {
        setErrorMessage(failures[0]?.reason?.message || 'A IA não conseguiu gerar a campanha. Tente novamente.');
        setIsGenerating(false);
        return;
      }
      if (failures.length > 0) {
        setErrorMessage(`Algumas imagens não geraram (${failures.length} de ${settled.length}). Toque em GERAR NOVAMENTE no cartão que ficou sem imagem.`);
      }
      const cards: GeneratedCard[] = settled.map((result, index) => ({
        id: CAMPAIGN_FORMATS[index].id,
        title: CAMPAIGN_FORMATS[index].title,
        ratio: CAMPAIGN_FORMATS[index].ratio,
        aspectRatio: CAMPAIGN_FORMATS[index].aspectRatio,
        image: result.status === 'fulfilled' ? result.value : null,
        caption: copyText,
        error: result.status === 'rejected' ? (result.reason?.message || 'Não gerou.') : null,
      }));
      setGeneratedCards(cards);
      setHasGenerated(true);
    } catch (error: any) {
      setErrorMessage(error?.message || 'A IA não conseguiu gerar a campanha. Tente novamente.');
    }
    setIsGenerating(false);
  };

  // Gera outra variação de verdade para um cartão só (botão GERAR NOVAMENTE).
  // Com aspectRatio '9:16' ele vira Story; sem ele, gera de novo no formato dele.
  const handleRegenerateCard = async (card: GeneratedCard, aspectRatio?: string) => {
    if (regeneratingIds.includes(card.id)) return;
    setRegeneratingIds((ids) => [...ids, card.id]);
    try {
      const imageParts = await buildImageParts();
      const format = aspectRatio === '9:16'
        ? { ...CAMPAIGN_FORMATS[1], title: 'Story (9:16)', ratio: '9:16', aspectRatio: '9:16' }
        : CAMPAIGN_FORMATS.find((f) => f.id === card.id) || CAMPAIGN_FORMATS[0];
      const image = await generateImageViaServer(buildPrompt(format, 'campanha'), imageParts, format.aspectRatio);
      setGeneratedCards((cards) =>
        (cards || []).map((c) =>
          c.id === card.id ? { ...c, image, title: format.title, ratio: format.ratio, aspectRatio: format.aspectRatio, error: null } : c
        )
      );
    } catch (error: any) {
      const message = error?.message || 'Não foi possível gerar novamente.';
      setGeneratedCards((cards) =>
        (cards || []).map((c) => (c.id === card.id ? { ...c, error: message } : c))
      );
      setErrorMessage(message);
    }
    setRegeneratingIds((ids) => ids.filter((id) => id !== card.id));
  };

  // A narração com Voz Pro e o ZIP da campanha completa ainda não estão
  // ligados: o botão só avisa, sem fingir que tocou ou baixou nada.
  const handleVoiceNotReady = (id: number) => {
    setVoiceNoticeId(id);
  };

  const handleCopyCaption = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };


  return (
    <div className="fixed inset-0 z-50 bg-[#1c0a0a] text-white flex flex-col font-sans overflow-y-auto selection:bg-pink-500 selection:text-white relative">
      {/* Background Gradient */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 -left-40 w-[600px] h-[600px] bg-red-900/30 rounded-full blur-[160px]" />
        <div className="absolute top-1/3 -right-40 w-[600px] h-[600px] bg-pink-900/25 rounded-full blur-[160px]" />
        <div className="absolute bottom-[-10%] left-1/4 w-[700px] h-[700px] bg-orange-900/20 rounded-full blur-[180px]" />
      </div>

      {/* Top Header */}
      <div className="px-6 py-4 bg-[#2a0e0e]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between sticky top-0 z-40 shadow-xl">
        <div className="flex items-center gap-3">
          {onClose && (
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-orange-600/30 hover:bg-orange-600/50 text-white font-bold text-sm transition flex items-center gap-2 cursor-pointer lg:text-base"
            >
              <ArrowLeft className="w-5 h-5" /> Voltar ao Painel
            </button>
          )}
          <div className="flex items-center gap-2.5">
            <div className="w-4 h-4 rounded-full bg-orange-500 animate-pulse" />
            <h1 className="text-base sm:text-lg font-black uppercase tracking-wider text-white">
              Impulso Criativo &bull; Diretor de Arte Automático
            </h1>
          </div>
        </div>

        {hasGenerated && (
          <button
            onClick={() => { setHasGenerated(false); setGeneratedCards(null); setErrorMessage(null); setVoiceNoticeId(null); setZipNotice(false); }}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-pink-600 text-white font-bold text-sm hover:opacity-95 transition cursor-pointer flex items-center gap-2 lg:text-base"
          >
            ← Nova Campanha
          </button>
        )}
      </div>

      {/* Main Studio Body - Spreader across screen */}
      <div className="flex-1 max-w-4xl w-full mx-auto p-6 sm:p-10 space-y-8 pb-24 relative z-10 md:max-w-5xl lg:max-w-6xl">
        
        {/* Title Banner Header */}
        <div className="text-center space-y-2.5 py-4">
          <p className="text-xs sm:text-sm tracking-[0.22em] text-stone-300 font-bold uppercase">DIRETOR DE ARTE AUTOMÁTICO</p>
          <h2 className="text-3xl sm:text-6xl font-black uppercase tracking-tight flex items-center justify-center flex-wrap gap-2">
            <span className="bg-gradient-to-r from-[#ff7a00] via-[#ff2d92] to-[#ff007f] bg-clip-text text-transparent drop-shadow-[0_0_15px_rgba(249,115,22,0.4)]">IMPULSO</span>
            <span className="bg-gradient-to-r from-[#ff7a00] via-[#ff2d92] to-[#ff007f] bg-clip-text text-transparent">CRIATIVO AI</span>
            <span className="text-xs sm:text-base px-3 py-1 rounded-lg bg-gradient-to-r from-[#ff7a00] to-[#ff007f] text-white font-black tracking-widest shadow-md shadow-pink-500/40">PRO</span>
          </h2>
          <p className="text-sm sm:text-base text-stone-300 font-medium">Ambiente de Produção Profissional</p>
        </div>

        {!hasGenerated ? (
          <>
            {/* 1. ATIVOS VISUAIS */}
            <div className="bg-[#2a0e0e]/90 backdrop-blur-md rounded-[28px] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <h3 className="text-[#FF7F00] font-black text-sm sm:text-base uppercase tracking-wider">1. ATIVOS VISUAIS</h3>
                
                {/* Toggle Mascot */}
                <div className="flex items-center gap-3">
                  <span className="text-xs sm:text-sm font-bold text-stone-300 tracking-wide">MODO MASCOTE / SERVIÇO</span>
                  <button
                    onClick={() => setIsMascotMode(!isMascotMode)}
                    className={`w-12 h-6 rounded-full transition relative p-0.5 cursor-pointer ${isMascotMode ? 'bg-orange-500 shadow-[0_0_12px_rgba(249,115,22,0.6)]' : 'bg-stone-800'}`}
                  >
                    <div className={`w-5 h-5 rounded-full bg-white transition transform ${isMascotMode ? 'translate-x-6' : 'translate-x-0'}`} />
                  </button>
                </div>
              </div>

              {/* Model Gender selector */}
              <div className="flex flex-wrap gap-3">
                {['Mulher', 'Homem', 'Menina', 'Menino'].map((m) => (
                  <button
                    key={m}
                    onClick={() => setModelType(m)}
                    className={`px-6 py-2.5 rounded-full font-extrabold text-xs sm:text-sm uppercase tracking-wider transition cursor-pointer border ${
                      modelType === m
                        ? 'bg-orange-500/20 border-orange-500 text-orange-400 shadow-sm shadow-orange-500/30'
                        : 'bg-black/40 border-stone-600 text-stone-300 hover:text-white'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>

              {/* 3 Upload Boxes */}
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Person photo */}
                  <label className="border border-dashed border-stone-600 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-orange-500 transition bg-black/30 min-h-[160px] relative overflow-hidden group">
                    {personImage ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-black">
                        <img src={personImage} alt="Pessoa" className="w-full h-full object-cover" />
                        <button
                          onClick={(e) => { e.preventDefault(); setPersonImage(null); }}
                          className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-rose-600 transition"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <User className="w-8 h-8 text-orange-400 mb-2.5 group-hover:scale-110 transition" />
                        <span className="text-xs sm:text-sm font-bold text-white uppercase tracking-wide">Foto do(a) {modelType}</span>
                        <span className="text-xs text-stone-400 mt-1 lg:text-sm">(Opcional)</span>
                      </>
                    )}
                    <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'person')} className="hidden" />
                  </label>

                  {/* Product photo */}
                  <label className="border border-dashed border-stone-600 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-emerald-500 transition bg-black/30 min-h-[160px] relative overflow-hidden group">
                    {productImage ? (
                      <div className="absolute inset-0 flex items-center justify-center bg-black">
                        <img src={productImage} alt="Produto" className="w-full h-full object-cover" />
                        <button
                          onClick={(e) => { e.preventDefault(); setProductImage(null); }}
                          className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-rose-600 transition"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <>
                        <Box className="w-8 h-8 text-emerald-400 mb-2.5 group-hover:scale-110 transition" />
                        <span className="text-xs sm:text-sm font-bold text-white uppercase tracking-wide">Produto / Elemento</span>
                        <span className="text-xs text-stone-400 mt-1 lg:text-sm">(Opcional)</span>
                      </>
                    )}
                    <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'product')} className="hidden" />
                  </label>
                </div>

                {/* Style reference */}
                <label className="border border-dashed border-stone-600 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-orange-500 transition bg-black/30 min-h-[140px] relative overflow-hidden group">
                  {styleImage ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-black">
                      <img src={styleImage} alt="Estilo" className="w-full h-full object-cover" />
                      <button
                        onClick={(e) => { e.preventDefault(); setStyleImage(null); }}
                        className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-rose-600 transition"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <ImageIcon className="w-8 h-8 text-pink-400 mb-2 group-hover:scale-110 transition" />
                      <span className="text-xs sm:text-sm font-bold text-pink-400 uppercase tracking-wide">Estilo de Referência</span>
                      <span className="text-xs text-stone-400 mt-1 lg:text-sm">(Opcional: Clonar Estilo/Vibe)</span>
                    </>
                  )}
                  <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'style')} className="hidden" />
                </label>
              </div>
            </div>

            {/* 2. PALETA DE CORES (BOLINHAS) */}
            <div className="bg-[#2a0e0e]/90 backdrop-blur-md rounded-[28px] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-6">
              <h3 className="text-[#FF7F00] font-black text-sm sm:text-base uppercase tracking-wider border-b border-white/10 pb-4">
                2. PALETA DE CORES (BOLINHAS)
              </h3>

              <label className="border border-dashed border-stone-600 rounded-2xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-orange-500 transition bg-black/30 relative overflow-hidden">
                {paletteImage ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-black">
                    <img src={paletteImage} alt="Paleta" className="w-full h-full object-cover" />
                    <button
                      onClick={(e) => {
                        e.preventDefault();
                        setPaletteImage(null);
                        setPaletteColors(['#ff2a85', '#ff7a00', '#ffb703', '#3a86ff', '#06d6a0']);
                      }}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-rose-600 transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <Palette className="w-8 h-8 text-orange-400 mb-2" />
                    <span className="text-xs sm:text-sm font-bold text-stone-300">Clique para carregar paleta</span>
                  </>
                )}
                <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'palette')} className="hidden" />
              </label>

              <div className="flex justify-center gap-4 pt-2">
                {paletteColors.map((color, idx) => (
                  <div key={idx} className="w-12 h-12 rounded-full border-2 border-white/70 shadow-lg cursor-pointer hover:scale-110 transition" style={{ backgroundColor: color }} />
                ))}
              </div>
            </div>

            {/* QUAL SEU NICHO? */}
            <div className="bg-[#2a0e0e]/90 backdrop-blur-md rounded-[28px] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-4">
              <h3 className="text-[#FF7F00] font-black text-sm sm:text-base uppercase tracking-wider border-b border-white/10 pb-4">
                QUAL SEU NICHO?
              </h3>

              <div className="flex flex-wrap gap-2.5 pt-2">
                {niches.map((n) => (
                  <button
                    key={n}
                    onClick={() => setNiche(n)}
                    className={`px-4 py-2.5 rounded-full font-bold text-xs sm:text-sm tracking-wide transition cursor-pointer border ${
                      niche === n
                        ? 'bg-gradient-to-r from-[#ff7a00] via-[#ff2d92] to-[#ff007f] border-transparent text-white shadow-md shadow-pink-500/30'
                        : 'bg-black/50 border-stone-600 text-stone-300 hover:border-orange-400'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {/* LOGO DA MARCA */}
            <div className="bg-[#2a0e0e]/90 backdrop-blur-md rounded-[28px] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-4">
              <h3 className="text-[#FF7F00] font-black text-sm sm:text-base uppercase tracking-wider border-b border-white/10 pb-4">
                LOGO DA MARCA
              </h3>

              <label className="border border-dashed border-stone-600 rounded-2xl p-5 flex items-center gap-3.5 cursor-pointer hover:border-orange-500 transition bg-black/30 max-w-[260px] relative overflow-hidden">
                {logoImage ? (
                  <div className="absolute inset-0 flex items-center justify-center bg-black">
                    <img src={logoImage} alt="Logo" className="w-full h-full object-contain p-1" />
                    <button
                      onClick={(e) => { e.preventDefault(); setLogoImage(null); }}
                      className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white hover:bg-rose-600 transition"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="w-10 h-10 rounded-xl bg-orange-900/50 flex items-center justify-center font-bold text-orange-400 text-sm lg:text-base">©</div>
                    <span className="text-xs sm:text-sm font-bold text-white uppercase tracking-wide">Upload do Logo</span>
                  </>
                )}
                <input type="file" accept="image/*" onChange={(e) => handleFileUpload(e, 'logo')} className="hidden" />
              </label>
            </div>

            {/* 3. COPY DO ANÚNCIO */}
            <div className="bg-[#2a0e0e]/90 backdrop-blur-md rounded-[28px] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-6">
              <h3 className="text-[#FF7F00] font-black text-sm sm:text-base uppercase tracking-wider border-b border-white/10 pb-4">
                3. COPY DO ANÚNCIO
              </h3>

              <textarea
                rows={4}
                value={copyText}
                onChange={(e) => setCopyText(e.target.value)}
                className="w-full bg-black/60 border border-stone-600 rounded-2xl p-4 text-white text-sm sm:text-base outline-none focus:border-orange-500 resize-none font-medium leading-relaxed"
              />

              <div className="space-y-3">
                <label className="font-bold text-xs sm:text-sm text-[#FF7F00] uppercase tracking-wider block">
                  ESCOLHA A VOZ DA NARRAÇÃO:
                </label>
                <div className="flex flex-wrap gap-3">
                  {voices.map((v) => (
                    <button
                      key={v}
                      onClick={() => setVoice(v)}
                      className={`px-5 py-2.5 rounded-full font-bold text-xs sm:text-sm transition cursor-pointer border flex items-center gap-2 ${
                        voice === v
                          ? 'bg-gradient-to-r from-[#ff7a00] to-[#ff007f] border-transparent text-white shadow-sm shadow-orange-500/30'
                          : 'bg-black/40 border-stone-600 text-stone-300 hover:text-white'
                      }`}
                    >
                      <Volume2 className="w-4 h-4 text-orange-300" />
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 4. DETALHES DA CENA (PROMPT VISUAL) */}
            <div className="bg-[#2a0e0e]/90 backdrop-blur-md rounded-[28px] border border-white/10 p-6 sm:p-8 shadow-2xl space-y-4">
              <h3 className="text-[#FF7F00] font-black text-sm sm:text-base uppercase tracking-wider border-b border-white/10 pb-4">
                4. DETALHES DA CENA (PROMPT VISUAL)
              </h3>

              <textarea
                rows={3}
                value={sceneDetails}
                onChange={(e) => setSceneDetails(e.target.value)}
                placeholder="Opcional: Descreva o cenário. Ex: 'Fundo minimalista com sombras', 'Escritório moderno'..."
                className="w-full bg-black/60 border border-stone-600 rounded-2xl p-4 text-white text-sm sm:text-base outline-none focus:border-orange-500 resize-none leading-relaxed"
              />
            </div>

            {errorMessage && (
              <div className="p-4 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs sm:text-sm font-semibold">
                {errorMessage}
              </div>
            )}

            {/* Action Buttons */}
            <div className="space-y-4 pt-4">
              <button
                onClick={() => handleGenerate('campanha')}
                disabled={isGenerating}
                className="w-full py-5 rounded-full bg-gradient-to-r from-[#ff7a00] via-[#ff2d92] to-[#ff007f] text-white font-black uppercase tracking-widest text-sm sm:text-base shadow-[0_0_30px_rgba(255,122,0,0.4)] hover:opacity-95 transition cursor-pointer flex items-center justify-center gap-3"
              >
                <Sparkles className="w-5 h-5" />
                <span>{isGenerating ? 'GERANDO CAMPANHA...' : '✨ GERAR CAMPANHA PRO'}</span>
              </button>

              <button
                onClick={() => handleGenerate('carrossel')}
                disabled={isGenerating}
                className="w-full py-5 rounded-full bg-gradient-to-r from-[#ff7a00] via-[#ff2d92] to-[#ff007f] text-white font-black uppercase tracking-widest text-sm sm:text-base shadow-[0_0_30px_rgba(255,122,0,0.4)] hover:opacity-95 transition cursor-pointer flex items-center justify-center gap-3"
              >
                <Layers className="w-5 h-5" />
                <span>{isGenerating ? 'GERANDO CARROSSEL...' : '📖 GERAR CARROSSEL ESTRATÉGICO (SPIN)'}</span>
              </button>
            </div>
          </>
        ) : (
          /* Results View */
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#2a0e0e]/90 backdrop-blur-md p-6 rounded-2xl border border-white/10 shadow-xl">
              <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-wider text-[#FF7F00]">CAMPANHA GERADA</h2>
              <button
                onClick={() => setZipNotice(true)}
                className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#ff7a00] via-[#ff2d92] to-[#ff007f] text-white font-black text-xs sm:text-sm uppercase tracking-wider shadow-md shadow-orange-500/30 hover:opacity-95 transition cursor-pointer flex items-center gap-2"
              >
                <Download className="w-5 h-5" /> BAIXAR CAMPANHA COMPLETA (ZIP)
              </button>
            </div>

            {zipNotice && (
              <div className="p-4 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-300 text-xs sm:text-sm font-semibold">
                O download da campanha completa em ZIP ainda não está pronto — por enquanto, baixe cada imagem em HD no botão de cada cartão.
              </div>
            )}

            {errorMessage && (
              <div className="p-4 rounded-xl bg-red-950/60 border border-red-500/40 text-red-300 text-xs sm:text-sm font-semibold">
                {errorMessage}
              </div>
            )}

            {/* Warning banner */}
            <div className="p-4 rounded-xl bg-amber-950/60 border border-amber-500/40 text-amber-300 text-xs sm:text-sm font-semibold flex items-center gap-3">
              <span>⚠️</span>
              <span>AVISO • A recriação individual de imagens consome seus créditos. Use com consciência para manter a qualidade do serviço.</span>
            </div>

            {/* Campaign Cards Grid */}
            <div className="space-y-8">
              {(generatedCards || []).map((card) => (
                <div key={card.id} className="bg-[#2a0e0e]/90 backdrop-blur-md rounded-[28px] border border-white/10 overflow-hidden shadow-2xl flex flex-col p-6 space-y-4">
                  
                  {/* Image Preview Box */}
                  <div className="aspect-square bg-black rounded-2xl relative flex items-center justify-center overflow-hidden border border-white/10">
                    {card.image ? (
                      <img src={card.image} alt={card.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="text-center p-6">
                        <p className="text-sm sm:text-base text-stone-300 font-semibold">
                          {regeneratingIds.includes(card.id) ? 'Gerando novamente...' : 'Essa imagem não gerou.'}
                        </p>
                        {card.error && !regeneratingIds.includes(card.id) && (
                          <p className="text-xs sm:text-sm text-red-300 mt-2">{card.error}</p>
                        )}
                        {!regeneratingIds.includes(card.id) && (
                          <p className="text-xs sm:text-sm text-stone-400 mt-2">Toque em GERAR NOVAMENTE abaixo.</p>
                        )}
                      </div>
                    )}
                    <div className="absolute top-4 left-4 px-3.5 py-1.5 rounded-full bg-black/60 backdrop-blur-md text-xs font-bold text-orange-300 border border-orange-500/30 lg:text-sm">
                      {card.title}
                    </div>
                  </div>

                  {/* Suggestion of Caption Box */}
                  <div className="bg-[#1c0a0a] rounded-2xl p-5 border border-white/10 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-xs font-black uppercase text-[#FF7F00] tracking-wider block mb-2 lg:text-sm">SUGESTÃO DE LEGENDA:</span>
                      <p className="text-sm sm:text-base text-stone-200 leading-relaxed whitespace-pre-wrap">{card.caption}</p>
                    </div>

                    <div className="space-y-3 pt-3">
                      <button
                        onClick={() => handleCopyCaption(card.id, card.caption)}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-[#ff7a00] via-[#ff2d92] to-[#ff007f] text-white font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm cursor-pointer hover:opacity-95 transition"
                      >
                        <Copy className="w-4 h-4" />
                        {copiedId === card.id ? 'LEGENDA COPIADA!' : 'COPIAR LEGENDA'}
                      </button>

                      <button
                        onClick={() => handleVoiceNotReady(card.id)}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-[#ff7a00] via-[#ff2d92] to-[#ff007f] text-white font-bold text-xs sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-sm cursor-pointer hover:opacity-95 transition"
                      >
                        <Volume2 className="w-4 h-4 text-emerald-400" />
                        OUVIR (VOZ PRO)
                      </button>
                      {voiceNoticeId === card.id && (
                        <p className="text-xs sm:text-sm text-amber-300 font-semibold text-center">
                          A narração com Voz Pro ainda não está pronta — chega numa próxima etapa. A legenda acima já está pronta para copiar.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action buttons footer */}
                  <div className="grid grid-cols-3 gap-3">
                    <button
                      onClick={() => handleRegenerateCard(card, '9:16')}
                      disabled={regeneratingIds.includes(card.id)}
                      className="py-2.5 px-2 rounded-xl bg-black/60 border border-white/10 text-xs font-bold text-orange-300 hover:bg-orange-500/20 transition cursor-pointer text-center lg:text-sm disabled:opacity-50"
                    >
                      MUDAR PARA STORY
                    </button>
                    <button
                      onClick={() => handleRegenerateCard(card)}
                      disabled={regeneratingIds.includes(card.id)}
                      className="py-2.5 px-2 rounded-xl bg-black/60 border border-white/10 text-xs font-bold text-orange-300 hover:bg-orange-500/20 transition cursor-pointer text-center lg:text-sm disabled:opacity-50"
                    >
                      {regeneratingIds.includes(card.id) ? 'GERANDO...' : 'GERAR NOVAMENTE'}
                    </button>
                    <button
                      onClick={() => {
                        if (!card.image) return;
                        const link = document.createElement('a');
                        link.href = card.image;
                        link.download = `ImpulsoCriativo-${card.title.replace(/\s+/g, '')}.jpg`;
                        document.body.appendChild(link);
                        link.click();
                        document.body.removeChild(link);
                      }}
                      disabled={!card.image}
                      className="py-2.5 px-2 rounded-xl bg-black/60 border border-white/10 text-xs font-bold text-orange-300 hover:bg-orange-500/20 transition cursor-pointer text-center lg:text-sm disabled:opacity-50"
                    >
                      BAIXAR EM HD
                    </button>
                  </div>

                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
