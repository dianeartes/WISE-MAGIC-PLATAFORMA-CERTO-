import React from 'react';
import { motion } from 'motion/react';
import { Calculator, X, Heart } from 'lucide-react';
import { triggerMagicSparkles } from '../../utils/sparkles.ts';
import { useFavorites } from '../../context/FavoritesContext.tsx';

interface CalcularPrecoScreenProps {
  onClose?: () => void;
  onOpenTool: (toolTitle: string) => void;
}

export const CalcularPrecoScreen: React.FC<CalcularPrecoScreenProps> = ({ onClose, onOpenTool }) => {
  const { isFavorite, toggleFavorite } = useFavorites();

  const precoTools = [
    {
      id: 'precifique-artes',
      title: 'Precifique Artes',
      gradient: 'bg-gradient-to-r from-[#ff307b] via-[#ff438b] to-[#ff5c98]',
      shadow: 'shadow-[0_12px_32px_rgba(255,48,123,0.55)] hover:shadow-[0_16px_44px_rgba(255,48,123,0.8)]',
    },
    {
      id: 'precifique-bordado',
      title: 'Precifique Bordado',
      gradient: 'bg-gradient-to-r from-[#009de8] via-[#0ea5e9] to-[#38bdf8]',
      shadow: 'shadow-[0_12px_32px_rgba(2,132,199,0.55)] hover:shadow-[0_16px_44px_rgba(2,132,199,0.8)]',
    },
  ];

  return (
    <div className="w-full flex-1 flex flex-col justify-between select-none py-1 min-h-[calc(100vh-110px)]">
      {/* 
        HERO CONTAINER - FULL WIDTH & EXPANDED DOWNWARDS
      */}
      <div className="relative w-full flex-1 min-h-[500px] sm:min-h-[560px] lg:min-h-[620px] xl:min-h-[660px] rounded-[26px] sm:rounded-[32px] overflow-hidden border-2 border-purple-500/40 shadow-[0_12px_50px_rgba(168,85,247,0.35)] bg-[#0d021a] flex items-center justify-center p-4 sm:p-7 lg:p-10">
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
          className="relative z-10 w-full max-w-[420px] sm:max-w-[880px] lg:max-w-[940px] rounded-[22px] sm:rounded-[32px] bg-[#140628]/92 backdrop-blur-xl border-2 border-purple-500/50 p-4 sm:p-8 lg:p-9 shadow-[0_0_50px_rgba(168,85,247,0.45)]"
        >
          {/* Card Header */}
          <div className="flex items-center justify-between mb-5 sm:mb-8">
            <div className="flex items-center gap-3 sm:gap-4.5">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-[#1b0838] border-2 border-amber-400 shadow-[0_0_18px_rgba(245,158,11,0.8)] flex items-center justify-center flex-shrink-0">
                <Calculator className="w-6 h-6 sm:w-8 sm:h-8 text-amber-400" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-wide">
                  Calcular Meu Preço
                </h2>
                <p className="text-sm sm:text-lg lg:text-xl text-purple-200/95 font-medium">
                  Calcule o preço ideal dos seus produtos de forma rápida e precisa.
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
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-colors cursor-pointer"
                title="Fechar"
              >
                <X className="w-5 h-5 sm:w-6 sm:h-6" />
              </motion.button>
            )}
          </div>

          {/* 2 Enlarged Buttons Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-7 max-w-2xl mx-auto py-2 lg:max-w-4xl">
            {precoTools.map((tool) => {
              const fav = isFavorite(tool.id);
              return (
                <motion.div
                  key={tool.id}
                  whileHover={{ scale: 1.035, y: -4 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={(e) => {
                    triggerMagicSparkles(e);
                    onOpenTool(tool.title);
                  }}
                  className={`relative w-full min-h-[150px] sm:min-h-[175px] md:min-h-[190px] ${tool.gradient} ${tool.shadow} rounded-2xl sm:rounded-[24px] p-6 cursor-pointer select-none overflow-hidden transition-all duration-200 border border-white/30 flex flex-col justify-center items-center text-center group`}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/25 pointer-events-none rounded-2xl sm:rounded-[24px]" />

                  {/* Favorite Heart Button */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerMagicSparkles(e);
                      toggleFavorite({
                        id: tool.id,
                        title: tool.title,
                        gradient: tool.gradient,
                        shadow: tool.shadow,
                        category: 'Calcular Meu Preço',
                      });
                    }}
                    className="absolute top-4 right-4 p-1.5 rounded-full text-white/90 hover:text-white hover:bg-black/20 transition-all z-20 cursor-pointer"
                    title={fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                  >
                    <Heart
                      className={`w-6 h-6 sm:w-7 sm:h-7 transition-transform duration-200 ${
                        fav
                          ? 'fill-white text-white scale-110 drop-shadow-[0_0_12px_rgba(255,255,255,0.95)]'
                          : 'stroke-[2.3] stroke-white hover:scale-110'
                      }`}
                    />
                  </button>



                  <div className="relative z-10 px-2">
                    <span className="text-white font-black text-2xl sm:text-3xl lg:text-[30px] tracking-wide drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)] leading-tight">
                      {tool.title}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </div>
  );
};
