// Vídeo publicitário de produto (Cinematic) — geração ligada de verdade
// pelo servidor com o Gemini Omni Flash da API do Google (POST
// /api/gemini/video/start + GET /api/gemini/video/status), com a chave só
// no servidor. Limite de 10 vídeos por usuário por mês (regra da dona,
// para segurar o custo do vídeo). Se falhar, mostra o erro em português —
// nunca devolve a foto do produto como se fosse vídeo.
import React, { useState, useEffect, useRef } from 'react';
import { Film, Download, RefreshCcw, AlertTriangle } from 'lucide-react';
import type { Product } from '../types.ts';
import { downloadBase64, readServerError } from '../services/generate.ts';
import { sessionTokenHeaders } from '../../../lib/space-client.ts';

interface ProductVideoProps {
  product: Product | null;
  onVideoGenerated?: (videoItem: any) => void;
}

const MOTION_PROMPTS: Record<string, string> = {
  slow_pan: 'slow horizontal panning camera movement, highlighting light and shadow',
  macro_zoom: 'slow macro zoom-in focusing on textures and finishing details',
  cinematic_tilt: 'cinematic vertical tilt from bottom to top revealing the structure',
  soft_focus: 'shallow depth of field with soft background bokeh and the product in sharp focus',
};

export const ProductVideo: React.FC<ProductVideoProps> = ({ product, onVideoGenerated }) => {
  const [cameraMotion, setCameraMotion] = useState<string>('slow_pan');
  const [durationSeconds, setDurationSeconds] = useState<number>(8);
  const [aspectRatio, setAspectRatio] = useState<string>('9:16');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [generatedVideo, setGeneratedVideo] = useState<{ base64: string; mimeType: string } | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [usage, setUsage] = useState<{ used: number; limit: number; remaining: number } | null>(null);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    return () => {
      clearTimeout(pollTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!generatedVideo) {
      setVideoUrl(null);
      return;
    }
    setVideoUrl(`data:${generatedVideo.mimeType};base64,${generatedVideo.base64}`);
  }, [generatedVideo]);

  // Quantos vídeos a conta já usou neste mês (limite de 10).
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/gemini/video/usage', { headers: { ...sessionTokenHeaders() } });
        if (!res.ok) return;
        const data = await res.json();
        if (typeof data?.used === 'number' && typeof data?.limit === 'number') {
          setUsage({ used: data.used, limit: data.limit, remaining: data.remaining ?? data.limit - data.used });
        }
      } catch {
        // Sem a contagem, a geração continua — o servidor barra no limite.
      }
    })();
  }, []);

  const motions = [
    { id: 'slow_pan', title: 'Panning Suave de Câmera', desc: 'Movimento horizontal lento destacando luz e sombra' },
    { id: 'macro_zoom', title: 'Macro Zoom de Detalhes', desc: 'Aproximação suave focando nas texturas e acabamento' },
    { id: 'cinematic_tilt', title: 'Tilt Cinematográfico Vertical', desc: 'Movimento de baixo para cima revelando a estrutura' },
    { id: 'soft_focus', title: 'Jogo de Foco e Profundidade', desc: 'Desfoque de fundo (Bokeh) com nitidez no produto' },
  ];

  const handleGenerateVideo = async () => {
    if (!product) {
      setErrorMsg('Envie ou selecione um produto primeiro.');
      return;
    }
    setIsGenerating(true);
    setErrorMsg('');
    setGeneratedVideo(null);
    setProgressMsg('Enviando o produto para a IA...');
    try {
      const selectedMotionObj = motions.find((m) => m.id === cameraMotion);
      // Instrução estrita para o modelo de vídeo mantendo integridade física 100%
      const prompt = `Professional 4k commercial showcase video of the exact product: ${product.name}. Camera Effect: ${selectedMotionObj?.title} - ${MOTION_PROMPTS[cameraMotion] ?? ''}. STRICT REQUIREMENTS: Keep the product completely static and intact. DO NOT open zippers, DO NOT modify prints or patterns, DO NOT rotate or morph the product geometry. ONLY move the virtual camera with subtle lighting reflections. Luxury studio commercial atmosphere.`;
      const startRes = await fetch('/api/gemini/video/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify({
          prompt,
          imageBase64: product.originalBase64,
          imageMimeType: product.originalMimeType,
          aspectRatio,
          durationSeconds,
        }),
      });
      if (!startRes.ok) {
        throw new Error(await readServerError(startRes));
      }
      const startData = await startRes.json();
      if (!startData?.operation) {
        throw new Error('O Google não iniciou a geração do vídeo. Tente de novo.');
      }
      if (typeof startData.used === 'number' && typeof startData.limit === 'number') {
        setUsage({ used: startData.used, limit: startData.limit, remaining: startData.remaining ?? startData.limit - startData.used });
      }
      const operation = startData.operation as string;

      // A geração pode levar alguns minutos: pergunta de 5 em 5 segundos, até 10 minutos.
      setProgressMsg('O vídeo está sendo gerado, isso pode levar alguns minutos...');
      const deadline = Date.now() + 10 * 60 * 1000;
      let videoDataUrl = '';
      for (;;) {
        await new Promise((r) => {
          pollTimer.current = setTimeout(r, 5000);
        });
        const statusRes = await fetch(
          `/api/gemini/video/status?operation=${encodeURIComponent(operation)}`,
          { headers: { ...sessionTokenHeaders() } },
        );
        if (!statusRes.ok) {
          throw new Error(await readServerError(statusRes));
        }
        const statusData = await statusRes.json();
        if (statusData?.done && statusData.videoDataUrl) {
          videoDataUrl = statusData.videoDataUrl as string;
          break;
        }
        if (Date.now() > deadline) {
          throw new Error('O vídeo está demorando mais que o esperado. Tente gerar de novo em instantes.');
        }
        setProgressMsg('O vídeo ainda está sendo gerado, aguarde mais um pouco...');
      }

      const match = videoDataUrl.match(/^data:([^;]+);base64,(.*)$/);
      if (!match) {
        throw new Error('O vídeo veio num formato inválido. Tente gerar de novo.');
      }
      const video = { base64: match[2], mimeType: match[1] };
      setGeneratedVideo(video);
      setProgressMsg('Vídeo comercial criado com sucesso!');
      if (onVideoGenerated) {
        onVideoGenerated({ base64: video.base64, mimeType: video.mimeType, productId: product.id, productName: product.name });
      }
    } catch (err: any) {
      console.error('Erro na geração de vídeo:', err);
      setErrorMsg(err?.message || 'Falha na geração do vídeo comercial. Tente de novo.');
      setProgressMsg('');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-6 text-white text-left">
      <div className="bg-gradient-to-r from-[#7541A0]/40 via-[#24212B] to-[#17151B] p-6 rounded-2xl border border-[#7541A0]/30 shadow-lg">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Film className="text-[#B56BE8]" /> VÍDEO PUBLICITÁRIO DE PRODUTO (CINEMATIC)
        </h1>
        <p className="text-xs text-gray-300 mt-1">
          Gere vídeos comerciais curtos focados exclusivamente em movimentos de câmera e iluminação de estúdio (sem abrir zíperes, sem alterar estampas ou deformar o produto).
        </p>
        {usage && (
          <p className="text-xs text-[#D477D7] font-semibold mt-2">
            Você já usou {usage.used} de {usage.limit} vídeos este mês
            {usage.remaining <= 0 ? ' — o limite renova no próximo mês.' : ` — faltam ${usage.remaining}.`}
          </p>
        )}
      </div>
      {errorMsg && (
        <div className="bg-rose-500/10 border border-rose-500/40 p-4 rounded-2xl flex gap-3 items-start">
          <AlertTriangle size={18} className="text-rose-400 shrink-0 mt-0.5" />
          <p className="text-xs text-rose-200">{errorMsg}</p>
        </div>
      )}
      {/* Seleção do Movimento de Câmera */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-4">
        <h2 className="text-sm font-semibold text-gray-200">1. Selecione o Efeito de Câmera Comercial</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {motions.map((m) => (
            <button
              key={m.id}
              onClick={() => setCameraMotion(m.id)}
              className={`p-4 rounded-xl border text-left transition-all ${
                cameraMotion === m.id
                  ? 'bg-[#7541A0]/40 border-[#B56BE8] text-white shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
              }`}
            >
              <div className="text-xs font-bold text-gray-100">{m.title}</div>
              <div className="text-[10px] text-gray-400 mt-1">{m.desc}</div>
            </button>
          ))}
        </div>
      </div>
      {/* Duração do Vídeo */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-3">
        <div className="flex justify-between items-center">
          <h2 className="text-sm font-semibold text-gray-200">2. Duração do Vídeo</h2>
          <span className="text-[11px] text-[#D477D7] font-semibold">Vídeos de 4 a 15 segundos, com som</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { sec: 4, label: '4 Segundos (Rápido)' },
            { sec: 6, label: '6 Segundos (Padrão)' },
            { sec: 8, label: '8 Segundos (Completo)' },
            { sec: 15, label: '15 Segundos (Longo)' },
          ].map((item) => (
            <button
              key={item.sec}
              onClick={() => setDurationSeconds(item.sec)}
              className={`p-3 text-xs rounded-xl border font-bold transition-all text-left flex flex-col justify-between ${
                durationSeconds === item.sec
                  ? 'bg-[#7541A0] border-[#B56BE8] text-white shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
              }`}
            >
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>
      {/* Formato do Vídeo */}
      <div className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] space-y-3">
        <h2 className="text-sm font-semibold text-gray-200">3. Formato do Vídeo</h2>
        <div className="grid grid-cols-2 gap-3">
          {[
            { ratio: '9:16', label: 'Vertical 9:16', desc: 'Story, Reels e TikTok' },
            { ratio: '16:9', label: 'Horizontal 16:9', desc: 'Feed, site e YouTube' },
          ].map((item) => (
            <button
              key={item.ratio}
              onClick={() => setAspectRatio(item.ratio)}
              className={`p-3 text-xs rounded-xl border font-bold transition-all text-left flex flex-col justify-between ${
                aspectRatio === item.ratio
                  ? 'bg-[#7541A0] border-[#B56BE8] text-white shadow-md'
                  : 'bg-[#17151B] border-[#303038] text-gray-400 hover:text-gray-200'
              }`}
            >
              <span>{item.label}</span>
              <span className="text-[10px] opacity-80 mt-1 font-normal">{item.desc}</span>
            </button>
          ))}
        </div>
      </div>
      {/* Botão de Ação */}
      <div className="pt-2">
        <button
          onClick={handleGenerateVideo}
          disabled={isGenerating || !product || (usage !== null && usage.remaining <= 0)}
          className={`w-full py-4 rounded-xl font-bold text-sm tracking-wide shadow-xl flex items-center justify-center gap-2 transition-all ${
            isGenerating || !product || (usage !== null && usage.remaining <= 0)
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
              <Film size={18} /> GERAR VÍDEO PUBLICITÁRIO
            </>
          )}
        </button>
        {!product && (
          <p className="text-center text-xs text-rose-400 mt-2 font-medium">
            ⚠️ Envie ou selecione um produto no topo da tela para habilitar a geração.
          </p>
        )}
        {usage !== null && usage.remaining <= 0 && product && (
          <p className="text-center text-xs text-rose-400 mt-2 font-medium">
            ⚠️ Você já usou os {usage.limit} vídeos deste mês. O limite renova no próximo mês.
          </p>
        )}
      </div>
      {/* Player do Vídeo Gerado */}
      {generatedVideo && (
        <div className="bg-[#24212B] p-5 rounded-2xl border border-[#7541A0]/40 space-y-4">
          <div className="flex items-center justify-between border-b border-[#303038] pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#D477D7] flex items-center gap-1.5">
                <Film size={16} /> Vídeo Comercial Prontinho!
              </h3>
              <p className="text-xs text-gray-400">Gerado com IA • Movimentos de câmera preservados</p>
            </div>
            <button
              onClick={() => {
                downloadBase64(
                  generatedVideo.base64,
                  'video/mp4',
                  `video_${(product?.name || 'produto').replace(/[^a-z0-9_-]/gi, '_')}_${Date.now()}.mp4`,
                );
              }}
              className="px-4 py-2 bg-gradient-to-r from-[#B56BE8] to-[#E78BCB] text-white text-xs font-bold rounded-xl flex items-center gap-1.5"
            >
              <Download size={14} /> Baixar Vídeo MP4
            </button>
          </div>
          <div className="flex justify-center bg-[#17151B] p-4 rounded-xl border border-[#303038]">
            {videoUrl ? (
              <video
                controls
                autoPlay
                loop
                src={videoUrl}
                className="max-w-md w-full rounded-xl border border-[#7541A0]/40 shadow-xl"
              />
            ) : (
              <div className="max-w-md w-full h-48 bg-black/40 rounded-xl flex items-center justify-center text-xs text-gray-400 animate-pulse">
                Carregando vídeo...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
