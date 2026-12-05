import React from 'react';
import { motion } from 'motion/react';
import { LayoutGrid, Heart } from 'lucide-react';
import { triggerMagicSparkles } from '../../utils/sparkles.ts';
import { useFavorites } from '../../context/FavoritesContext.tsx';

interface DesignDivulgacaoScreenProps {
  onOpenTool: (toolTitle: string) => void;
}

export const DesignDivulgacaoScreen: React.FC<DesignDivulgacaoScreenProps> = ({ onOpenTool }) => {
  const { isFavorite, toggleFavorite } = useFavorites();

  const allTools = [
    { id: 'galeria-story', title: 'Galeria Story', gradient: 'bg-gradient-to-r from-[#009de8] to-[#38bdf8]' },
    { id: 'figurinhas', title: 'Separador de Figurinhas', gradient: 'bg-gradient-to-r from-[#059669] to-[#10b981]' },
    { id: 'gerador-thumbnail', title: 'Gerador Thumbnail', gradient: 'bg-gradient-to-r from-[#0284c7] to-[#38bdf8]' },
    { id: 'ads-studio-pro', title: 'ADS Studio Pro', gradient: 'bg-gradient-to-r from-[#ea580c] to-[#f97316]' },
    { id: 'ads-campanha', title: 'ADS Campanha Studio', gradient: 'bg-gradient-to-r from-[#059669] to-[#10b981]' },
    { id: 'impulso-criativo', title: 'Impulso Criativo', gradient: 'bg-gradient-to-r from-[#ec4899] to-[#f43f5e]' },
    { id: 'fabrica-criativo', title: 'Fábrica de Criativo', gradient: 'bg-gradient-to-r from-[#2563eb] to-[#38bdf8]' },
    { id: 'viral-motion', title: 'Viral Motion IA', gradient: 'bg-gradient-to-r from-[#8b3df5] to-[#a855f7]' },
    { id: 'magic-split', title: 'Magic Split', gradient: 'bg-gradient-to-r from-[#ea580c] to-[#f97316]' },
    { id: 'criar-etiquetas', title: 'Criar Etiquetas', gradient: 'bg-gradient-to-r from-[#e11d48] to-[#f43f5e]' },
    { id: 'qr-magic', title: 'QR Magic Studio', gradient: 'bg-gradient-to-r from-[#6366f1] to-[#8b5cf6]' },
  ];

  return (
    <div className="w-full flex-1 flex flex-col justify-between select-none py-1 min-h-[calc(100vh-110px)]">
      <div className="relative w-full flex-1 min-h-[500px] sm:min-h-[560px] lg:min-h-[620px] rounded-[26px] sm:rounded-[32px] overflow-hidden border-2 border-purple-500/40 shadow-[0_12px_50px_rgba(168,85,247,0.35)] bg-[#0d021a] flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <img
          src="/images/banner_1.png"
          alt="WiseMagic Plataforma Mágica"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          referrerPolicy="no-referrer"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-[#100322]/85 via-transparent to-[#100322]/60 pointer-events-none" />
        <div className="absolute inset-0 bg-purple-950/20 backdrop-blur-[1px] pointer-events-none" />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="relative z-10 w-full max-w-[960px] rounded-[26px] sm:rounded-[32px] bg-[#140628]/92 backdrop-blur-xl border-2 border-orange-500/50 p-5 sm:p-7 shadow-[0_0_50px_rgba(249,115,22,0.4)] max-h-[85vh] overflow-y-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-5 pb-3 border-b border-purple-900/50">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#1b0838] border-2 border-orange-400 shadow-[0_0_18px_rgba(249,115,22,0.8)] flex items-center justify-center flex-shrink-0">
                <LayoutGrid className="w-6 h-6 sm:w-7 sm:h-7 text-orange-400" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white tracking-wide">
                  Design e Divulgação
                </h2>
                <p className="text-sm sm:text-base lg:text-lg text-purple-200/95 font-medium">
                  Crie posts, artes, campanhas e materiais de divulgação que vendem.
                </p>
              </div>
            </div>
          </div>

          {/* Tools Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-4.5">
            {allTools.map((tool) => {
              const fav = isFavorite(tool.id);
              return (
                <motion.div
                  key={tool.id}
                  whileHover={{ scale: 1.03, y: -3 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={(e) => {
                    triggerMagicSparkles(e);
                    onOpenTool(tool.title);
                  }}
                  className={`relative min-h-[105px] sm:min-h-[120px] ${tool.gradient} rounded-xl sm:rounded-2xl p-3 sm:p-4 cursor-pointer select-none overflow-hidden transition-all duration-200 border border-white/30 flex flex-col justify-center items-center text-center shadow-lg group`}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/20 pointer-events-none" />

                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerMagicSparkles(e);
                      toggleFavorite({
                        id: tool.id,
                        title: tool.title,
                        gradient: tool.gradient,
                        category: 'Design e Divulgação',
                      });
                    }}
                    className="absolute top-2 right-2 p-1 rounded-full text-white/90 hover:text-white hover:bg-black/20 transition-all z-20 cursor-pointer"
                    title={fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                  >
                    <Heart
                      className={`w-4.5 h-4.5 sm:w-5.5 sm:h-5.5 ${
                        fav ? 'fill-white text-white' : 'stroke-[2] stroke-white'
                      }`}
                    />
                  </button>



                  <span className="relative z-10 text-white font-extrabold text-sm sm:text-base md:text-lg drop-shadow-sm px-1 leading-snug">
                    {tool.title}
                  </span>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
