import React from 'react';
import { motion } from 'motion/react';
import { Palette, X, Heart } from 'lucide-react';
import { triggerMagicSparkles } from '../../utils/sparkles.ts';
import { useFavorites } from '../../context/FavoritesContext.tsx';

interface CriarEstampasScreenProps {
  onClose?: () => void;
  onOpenTool: (toolTitle: string) => void;
}

export const CriarEstampasScreen: React.FC<CriarEstampasScreenProps> = ({ onClose, onOpenTool }) => {
  const { isFavorite, toggleFavorite } = useFavorites();

  // Apenas o botão verde "Rapport Magic Pro" conforme solicitado
  const estampasTools = [
    {
      id: 'rapport-magic-pro',
      title: 'Rapport Magic Pro',
      gradient: 'bg-gradient-to-r from-[#059669] via-[#10b981] to-[#34d399]',
      shadow: 'shadow-[0_12px_32px_rgba(5,150,105,0.55)] hover:shadow-[0_16px_44px_rgba(5,150,105,0.8)]',
    },
  ];

  const handleFavoriteClick = (
    tool: { id: string; title: string; gradient: string; shadow: string },
    e: React.MouseEvent
  ) => {
    e.stopPropagation();
    triggerMagicSparkles(e);
    toggleFavorite({
      id: tool.id,
      title: tool.title,
      gradient: tool.gradient,
      shadow: tool.shadow,
      category: 'Criar Estampas',
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col justify-between select-none py-1 min-h-[calc(100dvh-110px)]">
      {/*
        HERO CONTAINER - FULL WIDTH & EXPANDED DOWNWARDS
        Matches Criar Moldes layout and user reference image.
        No celular o hero não estica (flex-none): ele fica do tamanho do
        cartão, para o banner não aparecer cortado em volta da janela.
        No computador (lg:) continua esticado como antes.
      */}
      <div className="relative w-full flex-none lg:flex-1 min-h-[340px] sm:min-h-[560px] lg:min-h-[620px] xl:min-h-[660px] rounded-[22px] sm:rounded-[32px] overflow-hidden border-2 border-purple-500/40 shadow-[0_12px_50px_rgba(168,85,247,0.35)] bg-[#0d021a] flex items-center justify-center p-3 sm:p-7 lg:p-10">
        {/* Background Banner with Magician Hat, WiseMagic Logo, and Mascot */}
        <img
          src="/images/banner_1.png"
          alt="WiseMagic Plataforma Mágica"
          className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none"
          referrerPolicy="no-referrer"
        />

        {/* Ambient Dark Gradient Overlays for contrast.
            No celular o fundo fica bem mais escuro, para as letras grandes
            do banner não aparecerem cortadas atrás da janela. No computador
            (lg:) continua como antes. */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#100322]/95 via-[#100322]/45 to-[#100322]/90 lg:from-[#100322]/85 lg:via-transparent lg:to-[#100322]/60 pointer-events-none" />
        <div className="absolute inset-0 bg-[#100322]/50 lg:bg-purple-950/20 backdrop-blur-[1px] pointer-events-none" />

        {/* Interactive 'Criar Estampas' Card Overlay */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="relative z-10 w-full max-w-[420px] sm:max-w-[620px] lg:max-w-[680px] rounded-[22px] sm:rounded-[32px] bg-[#140628]/92 backdrop-blur-xl border-2 border-purple-500/50 p-4 sm:p-8 lg:p-9 shadow-[0_0_50px_rgba(168,85,247,0.45)]"
        >
          {/* Card Header matching exact image */}
          <div className="flex items-center justify-between mb-5 sm:mb-7">
            <div className="flex items-center gap-3 sm:gap-4.5">
              <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-[#1b0838] border-2 border-pink-500 shadow-[0_0_18px_rgba(236,72,153,0.8)] flex items-center justify-center flex-shrink-0">
                <Palette className="w-6 h-6 sm:w-8 sm:h-8 text-pink-400" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-wide">
                  Criar Estampas
                </h2>
                <p className="text-sm sm:text-lg lg:text-xl text-purple-200/95 font-medium">
                  Crie padrões exclusivos e estampas mágicas para suas criações.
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

          {/* Único Botão Verde: Rapport Magic Pro conforme solicitado */}
          <div className="flex justify-center items-center w-full py-4 sm:py-6">
            {estampasTools.map((tool) => {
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
                  className={`relative w-full max-w-[340px] sm:max-w-[380px] min-h-[140px] sm:min-h-[160px] md:min-h-[180px] ${tool.gradient} ${tool.shadow} rounded-2xl sm:rounded-[24px] p-6 cursor-pointer select-none overflow-hidden transition-all duration-200 border border-emerald-500/40 flex flex-col justify-center items-center text-center group`}
                >
                  {/* Sheen overlay without harsh white border */}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-emerald-400/10 pointer-events-none rounded-2xl sm:rounded-[24px]" />

                  {/* Favorite Heart Button in top right */}
                  <button
                    onClick={(e) => handleFavoriteClick(tool, e)}
                    className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 p-1.5 rounded-full text-white/90 hover:text-white hover:bg-black/20 transition-all z-20 cursor-pointer"
                    title={fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                  >
                    <Heart
                      className={`w-6 h-6 sm:w-6.5 sm:h-6.5 transition-transform duration-200 ${
                        fav
                          ? 'fill-white text-white scale-110 drop-shadow-[0_0_12px_rgba(255,255,255,0.95)]'
                          : 'stroke-[2.2] stroke-white hover:scale-110'
                      }`}
                    />
                  </button>



                  {/* Button Title */}
                  <div className="relative z-10 px-2">
                    <span className="text-white font-black text-2xl sm:text-3xl md:text-4xl tracking-wide drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)] leading-tight">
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
