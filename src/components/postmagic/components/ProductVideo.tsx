// Vídeo publicitário de produto (Cinematic) — portado do Flow, MAS a
// geração de vídeo ainda NÃO está ligada na WiseMagic: no Flow ela usava
// o modelo próprio do Flow ("Omni 1.2 Flash") e o servidor da WiseMagic
// não tem nenhum endpoint de vídeo (o Viral Motion IA só gera roteiros
// em texto). O módulo fica visível com as opções, mas gerar mostra um
// erro claro em pt-BR — nunca finge que gerou um vídeo.
import React, { useState } from 'react';
import { Film, AlertTriangle } from 'lucide-react';
import type { Product } from '../types.ts';

interface ProductVideoProps {
  product: Product | null;
  onVideoGenerated?: (videoItem: any) => void;
}

export const ProductVideo: React.FC<ProductVideoProps> = ({ product }) => {
  const [cameraMotion, setCameraMotion] = useState<string>('slow_pan');
  const [durationSeconds, setDurationSeconds] = useState<number>(4);
  const [showUnavailable, setShowUnavailable] = useState<boolean>(false);
  const motions = [
    { id: 'slow_pan', title: 'Panning Suave de Câmera', desc: 'Movimento horizontal lento destacando luz e sombra' },
    { id: 'macro_zoom', title: 'Macro Zoom de Detalhes', desc: 'Aproximação suave focando nas texturas e acabamento' },
    { id: 'cinematic_tilt', title: 'Tilt Cinematográfico Vertical', desc: 'Movimento de baixo para cima revelando a estrutura' },
    { id: 'soft_focus', title: 'Jogo de Foco e Profundidade', desc: 'Desfoque de fundo (Bokeh) com nitidez no produto' },
  ];
  const handleGenerateVideo = () => {
    if (!product) {
      alert('Envie ou selecione um produto primeiro.');
      return;
    }
    // Sem endpoint de vídeo no servidor: mostra o aviso, sem fingir geração.
    setShowUnavailable(true);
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
      </div>
      {/* Aviso honesto: vídeo ainda não ligado */}
      <div className="bg-amber-500/10 border border-amber-500/40 p-4 rounded-2xl flex gap-3 items-start">
        <AlertTriangle size={18} className="text-amber-400 shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <p className="font-bold text-amber-300">A geração de vídeo ainda não está disponível na WiseMagic.</p>
          <p className="text-gray-300">
            No aplicativo original ela usava o modelo de vídeo do Google Flow, que não existe aqui. Para ligar o vídeo
            é preciso criar um endpoint próprio no servidor com o modelo de vídeo do Gemini — um trabalho separado.
            Enquanto isso, os roteiros de vídeo continuam no Viral Motion IA, em Design e Divulgação.
          </p>
        </div>
      </div>
      {showUnavailable && (
        <div className="bg-rose-500/10 border border-rose-500/40 p-4 rounded-2xl text-xs text-rose-200">
          Não foi possível gerar o vídeo: a geração de vídeo ainda não está ligada na WiseMagic. As fotos, posts,
          carrosséis e campanhas deste estúdio já funcionam normalmente.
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
          <h2 className="text-sm font-semibold text-gray-200">2. Duração & Qualidade do Vídeo Commercial</h2>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { sec: 3, label: '3 Segundos (Rápido)' },
            { sec: 5, label: '5 Segundos (Padrão)' },
            { sec: 10, label: '10 Segundos (Completo)' },
            { sec: 12, label: '12 Segundos (Estendido VIP)' },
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
      {/* Botão de Ação */}
      <div className="pt-2">
        <button
          onClick={handleGenerateVideo}
          disabled={!product}
          className={`w-full py-4 rounded-xl font-bold text-sm tracking-wide shadow-xl flex items-center justify-center gap-2 transition-all ${
            !product
              ? 'bg-gray-700 text-gray-400 cursor-not-allowed'
              : 'bg-gradient-to-r from-[#B56BE8] via-[#D477D7] to-[#E78BCB] text-white hover:opacity-95'
          }`}
        >
          <Film size={18} /> GERAR VÍDEO PUBLICITÁRIO
        </button>
        {!product && (
          <p className="text-center text-xs text-rose-400 mt-2 font-medium">
            ⚠️ Envie ou selecione um produto no topo da tela para habilitar a geração.
          </p>
        )}
      </div>
    </div>
  );
};
