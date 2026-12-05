import React from 'react';
import { motion } from 'motion/react';
import { Ruler, X, Heart } from 'lucide-react';
import { triggerMagicSparkles } from '../../utils/sparkles.ts';

import { useFavorites } from '../../context/FavoritesContext.tsx';

interface CriarMoldesScreenProps {
  onClose?: () => void;
  onOpenTool: (toolTitle: string) => void;
}

export const CriarMoldesScreen: React.FC<CriarMoldesScreenProps> = ({ onClose, onOpenTool }) => {
  const { isFavorite, toggleFavorite } = useFavorites();

  // Exactly 2 tools (Crono Design removed per user request)
  const moldesTools = [
    {
      id: 'studio-moldes',
      title: 'Studio de Moldes',
      lines: ['Studio de Moldes'],
      gradient: 'bg-gradient-to-r from-[#ff307b] via-[#ff438b] to-[#ff5c98]',
      shadow: 'shadow-[0_12px_32px_rgba(255,48,123,0.55)] hover:shadow-[0_16px_44px_rgba(255,48,123,0.8)]',
    },
    {
      id: 'moldes-box',
      title: 'Moldes Box Sob Medida',
      lines: ['Moldes Box', 'Sob Medida'],
      gradient: 'bg-gradient-to-r from-[#6929df] via-[#7d3bf5] to-[#914df7]',
      shadow: 'shadow-[0_12px_32px_rgba(105,41,223,0.55)] hover:shadow-[0_16px_44px_rgba(105,41,223,0.8)]',
    },
  ];

  return (
    <div className="w-full flex-1 flex flex-col justify-between select-none py-1 min-h-[calc(100vh-110px)]">
      {/* 
        HERO CONTAINER - FULL WIDTH & EXPANDED DOWNWARDS
        Fills vertical space without leaving empty voids at the bottom
      */}
      <div className="relative w-full flex-1 min-h-[460px] sm:min-h-[560px] lg:min-h-[620px] xl:min-h-[660px] rounded-[22px] sm:rounded-[32px] overflow-hidden border-2 border-purple-500/40 shadow-[0_12px_50px_rgba(168,85,247,0.35)] bg-[#0d021a] flex items-center justify-center p-3 sm:p-7 lg:p-10">
        {/* Background Banner with Magician Hat, WiseMagic Logo, and Mascot */}
        <img
          src="/images/banner_1.png"
          alt="WiseMagic Plataforma Mágica"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          referrerPolicy="no-referrer"
        />

        {/* Ambient Dark Gradient Overlays for contrast */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#100322]/85 via-transparent to-[#100322]/60 pointer-events-none" />
        <div className="absolute inset-0 bg-purple-950/20 backdrop-blur-[1px] pointer-events-none" />

        {/* Interactive 'Criar Moldes' Card Overlay - Sized to comfortably fit 2 cards */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="relative z-10 w-full max-w-[420px] sm:max-w-[700px] lg:max-w-[760px] rounded-[22px] sm:rounded-[32px] bg-[#140628]/92 backdrop-blur-xl border-2 border-purple-500/50 p-4 sm:p-8 lg:p-9 shadow-[0_0_50px_rgba(168,85,247,0.45)]"
        >
          {/* Card Header matching exact image */}
          <div className="flex items-center justify-between mb-5 sm:mb-8">
            <div className="flex items-center gap-3 sm:gap-4.5">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-[#1b0838] border-2 border-cyan-400 shadow-[0_0_18px_rgba(6,182,212,0.8)] flex items-center justify-center flex-shrink-0">
                <Ruler className="w-6 h-6 sm:w-8 sm:h-8 text-cyan-300 transform -rotate-45" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-wide">
                  Criar Moldes
                </h2>
                <p className="text-sm sm:text-lg lg:text-xl text-purple-200/95 font-medium">
                  Crie moldes personalizados e prontos para usar.
                </p>
              </div>
            </div>

            {onClose && (
              <motion.button
                whileHover={{ scale: 1.1, rotate: 90 }}
                whileTap={{ scale: 0.9 }}
                onClick={(e) => {
                  triggerMagicSparkles(e);
                  onClose();
                }}
                className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X className="w-5 h-5 sm:w-6 sm:h-6" />
              </motion.button>
            )}
          </div>

          {/* Exactly 2 Buttons - Preserved at the exact same size and layout */}
          <div className="flex flex-col sm:flex-row justify-center items-center gap-4 sm:gap-6 lg:gap-7">
            {moldesTools.map((tool) => {              const isFav = isFavorite(tool.id);
              return (
                <motion.div
                  key={tool.id}
                  whileHover={{ scale: 1.035, y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={(e) => {
                    triggerMagicSparkles(e);
                    onOpenTool(tool.title);
                  }}
                  className={`relative w-full sm:w-[250px] md:w-[270px] lg:w-[280px] min-h-[125px] sm:min-h-[185px] md:min-h-[205px] lg:min-h-[220px] ${tool.gradient} ${tool.shadow} rounded-2xl sm:rounded-[24px] p-4 sm:p-6 lg:p-7 cursor-pointer select-none overflow-hidden transition-all duration-200 border border-white/30 flex flex-col justify-center items-center text-center group`}
                >
                  {/* Glossy sheen overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/25 pointer-events-none rounded-2xl sm:rounded-[24px]" />

                  {/* Favorite Heart Button in top right */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerMagicSparkles(e);
                      toggleFavorite({
                        id: tool.id,
                        title: tool.title,
                        lines: tool.lines,
                        gradient: tool.gradient,
                        shadow: tool.shadow,
                        category: 'Criar Moldes',
                      });
                    }}
                    className="absolute top-4 right-4 sm:top-5 sm:right-5 p-1.5 rounded-full text-white/90 hover:text-white hover:bg-black/20 transition-all z-20 cursor-pointer"
                    title={isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                  >
                    <Heart
                      className={`w-6 h-6 sm:w-7 sm:h-7 transition-transform duration-200 ${
                        isFav
                          ? 'fill-white text-white scale-110 drop-shadow-[0_0_12px_rgba(255,255,255,0.95)]'
                          : 'stroke-[2.3] stroke-white hover:scale-110'
                      }`}
                    />
                  </button>



                  {/* Button Title - Generously Sized as requested */}
                  <div className="relative z-10 flex flex-col items-center justify-center space-y-1.5 px-2">
                    {tool.lines.map((line, idx) => (
                      <span
                        key={idx}
                        className="text-white font-black text-xl sm:text-2xl md:text-3xl lg:text-[28px] tracking-wide drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)] leading-tight"
                      >
                        {line}
                      </span>
                    ))}
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Magic Costura — abaixo dos dois botões, dentro da tela Criar Moldes.
              Calcula o material da peça (quantidade, não preço) a partir da
              foto enviada pela artesã. */}
          <div className="mt-4 sm:mt-6 flex justify-center">
            <motion.div
              whileHover={{ scale: 1.035, y: -4 }}
              whileTap={{ scale: 0.97 }}
              onClick={(e) => {
                triggerMagicSparkles(e);
                onOpenTool('Magic Costura');
              }}
              className="relative w-full sm:w-[250px] md:w-[270px] lg:w-[280px] min-h-[64px] sm:min-h-[72px] bg-gradient-to-r from-[#0ea5e9] via-[#06b6d4] to-[#22d3ee] shadow-[0_12px_32px_rgba(6,182,212,0.55)] hover:shadow-[0_16px_44px_rgba(6,182,212,0.8)] rounded-2xl sm:rounded-[24px] p-4 cursor-pointer select-none overflow-hidden transition-all duration-200 border border-white/30 flex flex-col justify-center items-center text-center group"
            >
              <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/25 pointer-events-none rounded-2xl sm:rounded-[24px]" />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  triggerMagicSparkles(e);
                  toggleFavorite({
                    id: 'magic-costura',
                    title: 'Magic Costura',
                    lines: ['Magic Costura'],
                    gradient: 'bg-gradient-to-r from-[#0ea5e9] via-[#06b6d4] to-[#22d3ee]',
                    shadow: 'shadow-[0_12px_32px_rgba(6,182,212,0.55)] hover:shadow-[0_16px_44px_rgba(6,182,212,0.8)]',
                    category: 'Criar Moldes',
                  });
                }}
                className="absolute top-3 right-3 p-1.5 rounded-full text-white/90 hover:text-white hover:bg-black/20 transition-all z-20 cursor-pointer"
                title={isFavorite('magic-costura') ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
              >
                <Heart
                  className={`w-5 h-5 sm:w-6 sm:h-6 transition-transform duration-200 ${
                    isFavorite('magic-costura')
                      ? 'fill-white text-white scale-110 drop-shadow-[0_0_12px_rgba(255,255,255,0.95)]'
                      : 'stroke-[2.3] stroke-white hover:scale-110'
                  }`}
                />
              </button>
              <div className="relative z-10 flex flex-col items-center justify-center px-2">
                <span className="text-white font-black text-xl sm:text-2xl tracking-wide drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)] leading-tight">
                  Magic Costura
                </span>
                <span className="text-white/90 font-medium text-xs sm:text-sm mt-0.5">
                  Quanto de material cada peça gasta
                </span>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
