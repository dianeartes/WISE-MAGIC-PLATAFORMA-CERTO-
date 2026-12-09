import React from 'react';
import { motion } from 'motion/react';
import { Heart } from 'lucide-react';
import { triggerMagicSparkles } from '../../utils/sparkles.ts';
import { useFavorites } from '../../context/FavoritesContext.tsx';

interface ToolItem {
  id: string;
  title: string;
  lines?: string[];
  gradient: string;
  shadow: string;
}

interface CategoryGroup {
  id: string;
  titlePrefix: string;
  highlight: string;
  titleSuffix?: string;
  gridClass: string;
  tools: ToolItem[];
}

interface CriarIAScreenProps {
  onOpenTool: (toolTitle: string) => void;
}

export const CriarIAScreen: React.FC<CriarIAScreenProps> = ({ onOpenTool }) => {
  const { isFavorite, toggleFavorite } = useFavorites();

  const categories: CategoryGroup[] = [
    {
      id: 'ensaios-pessoas',
      titlePrefix: 'Ensaios com ',
      highlight: 'Pessoas',
      titleSuffix: '',
      gridClass: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4',
      tools: [
        {
          id: 'magic-studio',
          title: 'MAGIC STUDIO',
          gradient: 'bg-gradient-to-r from-[#ff2a85] via-[#ff3b94] to-[#f72585]',
          shadow: 'shadow-[0_6px_20px_rgba(255,42,133,0.45)] hover:shadow-[0_10px_28px_rgba(255,42,133,0.7)]',
        },
        {
          id: 'amor-em-foco',
          title: 'Amor em foco',
          gradient: 'bg-gradient-to-r from-[#e11d48] via-[#f43f5e] to-[#fb7185]',
          shadow: 'shadow-[0_6px_20px_rgba(225,29,72,0.45)] hover:shadow-[0_10px_28px_rgba(225,29,72,0.7)]',
        },
        {
          id: 'magic-art-maker',
          title: 'MagicArt Maker',
          gradient: 'bg-gradient-to-r from-[#0284c7] via-[#0284c7] to-[#38bdf8]',
          shadow: 'shadow-[0_6px_20px_rgba(2,132,199,0.45)] hover:shadow-[0_10px_28px_rgba(2,132,199,0.7)]',
        },
        {
          id: 'magic-flow-studio',
          title: 'Magic Flow Studio',
          gradient: 'bg-gradient-to-r from-[#7b2cbf] via-[#8338ec] to-[#9d4edd]',
          shadow: 'shadow-[0_6px_20px_rgba(131,56,236,0.45)] hover:shadow-[0_10px_28px_rgba(131,56,236,0.7)]',
        },
      ],
    },
    {
      id: 'imagens-pessoas-produtos',
      titlePrefix: 'Imagens com ',
      highlight: 'Pessoas',
      titleSuffix: ' e Produtos',
      gridClass: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4',
      tools: [
        {
          id: 'arte-magica',
          title: 'Arte Mágica',
          gradient: 'bg-gradient-to-r from-[#00b4d8] via-[#0096c7] to-[#0077b6]',
          shadow: 'shadow-[0_6px_20px_rgba(0,180,216,0.45)] hover:shadow-[0_10px_28px_rgba(0,180,216,0.7)]',
        },
        {
          id: 'lumina-studio',
          title: 'Lumina Studio',
          gradient: 'bg-gradient-to-r from-[#ff007f] via-[#f72585] to-[#e01e5a]',
          shadow: 'shadow-[0_6px_20px_rgba(255,0,127,0.45)] hover:shadow-[0_10px_28px_rgba(255,0,127,0.7)]',
        },
        {
          id: 'magicia-gerador-magico',
          title: 'MagicIA Gerador Mágico',
          lines: ['MagicIA', 'Gerador Mágico'],
          gradient: 'bg-gradient-to-r from-[#f77f00] via-[#fb8500] to-[#e85d04]',
          shadow: 'shadow-[0_6px_20px_rgba(247,127,0,0.45)] hover:shadow-[0_10px_28px_rgba(247,127,0,0.7)]',
        },
        {
          id: 'influencer-pro',
          title: 'influencer_pro',
          gradient: 'bg-gradient-to-r from-[#06d6a0] via-[#10b981] to-[#059669]',
          shadow: 'shadow-[0_6px_20px_rgba(6,214,160,0.45)] hover:shadow-[0_10px_28px_rgba(6,214,160,0.7)]',
        },
        {
          id: 'influencer-elite-premium',
          title: 'Influencer Elite Premium',
          lines: ['Influencer Elite', 'Premium'],
          gradient: 'bg-gradient-to-r from-[#d4af37] via-[#f2d06b] to-[#b8860b]',
          shadow: 'shadow-[0_6px_20px_rgba(212,175,55,0.45)] hover:shadow-[0_10px_28px_rgba(212,175,55,0.7)]',
        },
      ],
    },
    {
      id: 'mockups-estampas',
      titlePrefix: 'Gere ',
      highlight: 'Mockups',
      titleSuffix: ' com suas estampas',
      gridClass: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4',
      tools: [
        {
          id: 'mockupai-studio',
          title: 'MockupAI Studio',
          gradient: 'bg-gradient-to-r from-[#ff2a85] via-[#f72585] to-[#7209b7]',
          shadow: 'shadow-[0_6px_20px_rgba(255,42,133,0.45)] hover:shadow-[0_10px_28px_rgba(255,42,133,0.7)]',
        },
        {
          id: 'mockup-necessaire',
          title: 'Mockup Necessaire',
          gradient: 'bg-gradient-to-r from-[#7b2cbf] via-[#9d4edd] to-[#b5179e]',
          shadow: 'shadow-[0_6px_20px_rgba(123,44,191,0.45)] hover:shadow-[0_10px_28px_rgba(123,44,191,0.7)]',
        },
        {
          id: 'mockup-pro',
          title: 'Mockup Pro',
          gradient: 'bg-gradient-to-r from-[#ff8500] via-[#ff5d8f] to-[#d81159]',
          shadow: 'shadow-[0_6px_20px_rgba(255,133,0,0.45)] hover:shadow-[0_10px_28px_rgba(255,133,0,0.7)]',
        },
      ],
    },
    {
      id: 'utilitarios',
      titlePrefix: 'Utilitários',
      highlight: '',
      titleSuffix: '',
      gridClass: 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4',
      tools: [
        {
          id: 'magic-prompts',
          title: 'Magic Prompts',
          gradient: 'bg-gradient-to-r from-[#ff9e00] via-[#f77f00] to-[#e85d04]',
          shadow: 'shadow-[0_6px_20px_rgba(247,127,0,0.45)] hover:shadow-[0_10px_28px_rgba(247,127,0,0.7)]',
        },
        {
          id: 'remove-imagem',
          title: 'remove_imagem',
          gradient: 'bg-gradient-to-r from-[#059669] via-[#10b981] to-[#06d6a0]',
          shadow: 'shadow-[0_6px_20px_rgba(6,214,160,0.45)] hover:shadow-[0_10px_28px_rgba(6,214,160,0.7)]',
        },
      ],
    },
  ];

  const handleFavoriteClick = (tool: ToolItem, e: React.MouseEvent) => {
    e.stopPropagation();
    triggerMagicSparkles(e);
    toggleFavorite({
      id: tool.id,
      title: tool.title,
      lines: tool.lines,
      gradient: tool.gradient,
      shadow: tool.shadow,
      category: 'Criar com IA',
    });
  };

  return (
    <div className="w-full flex-1 flex flex-col justify-between select-none py-1 min-h-[calc(100vh-110px)]">
      {/* 
        HERO CONTAINER - FULL VIEWPORT WIDTH WITH MASCOT BANNER BACKGROUND
        Matches reference image image_2d15d0fa.png
      */}
      <div className="relative w-full flex-1 min-h-[560px] sm:min-h-[620px] lg:min-h-[700px] rounded-[26px] sm:rounded-[32px] overflow-hidden border-2 border-purple-500/40 shadow-[0_12px_50px_rgba(168,85,247,0.35)] bg-[#0d021a] flex flex-col items-center p-3 sm:p-5 lg:p-6">
        {/* Background Banner with Mascot and WiseMagic title */}
        <img
          src="/images/banner_1.png"
          alt="WiseMagic Plataforma Mágica"
          className="absolute inset-0 w-full h-full object-cover object-top pointer-events-none"
          referrerPolicy="no-referrer"
        />

        {/* Subtle Ambient Overlays to keep mascot visible while ensuring readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0e021c]/95 via-[#0e021c]/65 to-[#0e021c]/30 pointer-events-none" />
        <div className="absolute inset-0 bg-purple-950/20 backdrop-blur-[1px] pointer-events-none" />

        {/* Content Container with the 5 Categorized Sections matching image_2d15d0fa.png */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="relative z-10 w-full max-w-[960px] mx-auto flex-1 flex flex-col space-y-3 sm:space-y-4 pt-4 sm:pt-6 pb-2 overflow-y-auto max-h-[82vh] pr-1 scrollbar-thin scrollbar-thumb-purple-600/50 scrollbar-track-transparent"
        >
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="w-full rounded-2xl bg-[#0f051e]/85 backdrop-blur-md border border-purple-500/30 p-3 sm:p-4 shadow-lg shadow-purple-950/50"
            >
              {/* Category Header */}
              <h3 className="text-white font-extrabold text-sm sm:text-base lg:text-lg tracking-wide mb-2.5 sm:mb-3 flex items-center">
                <span>{cat.titlePrefix}</span>
                {cat.highlight && (
                  <span className="text-[#ff2a85] font-black mx-1 drop-shadow-[0_0_8px_rgba(255,42,133,0.6)]">
                    {cat.highlight}
                  </span>
                )}
                <span>{cat.titleSuffix}</span>
              </h3>

              {/* Category Tools */}
              <div className={cat.gridClass}>
                {cat.tools.map((tool) => {
                  const fav = isFavorite(tool.id);
                  return (
                    <motion.div
                      key={tool.id}
                      whileHover={{ scale: 1.02, y: -2 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={(e) => {
                        triggerMagicSparkles(e);
                        onOpenTool(tool.title);
                      }}
                      className={`relative w-full min-h-[105px] sm:min-h-[120px] ${tool.gradient} ${tool.shadow} rounded-xl sm:rounded-2xl p-3 sm:p-4 cursor-pointer select-none overflow-hidden transition-all duration-200 border border-white/30 flex items-center justify-center text-center group`}
                    >
                      {/* Glossy top-highlight sheen */}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/25 pointer-events-none" />

                      {/* Favorite Heart Button in top-right */}
                      <button
                        onClick={(e) => handleFavoriteClick(tool, e)}
                        className="absolute top-2.5 sm:top-3 right-2.5 sm:right-3 p-1 rounded-full text-white/90 hover:text-white hover:bg-black/20 transition-all z-20 cursor-pointer"
                        title={fav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}
                      >
                        <Heart
                          className={`w-4.5 h-4.5 sm:w-5.5 sm:h-5.5 ${
                            fav ? 'fill-white text-white' : 'stroke-[2.2] stroke-white text-transparent'
                          }`}
                        />
                      </button>



                      {/* Tool Title */}
                      <div className="relative z-10 flex flex-col items-center justify-center leading-snug px-6">
                        {tool.lines ? (
                          tool.lines.map((line, idx) => (
                            <span
                              key={idx}
                              className="text-white font-extrabold text-sm sm:text-base md:text-lg drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)] tracking-wide"
                            >
                              {line}
                            </span>
                          ))
                        ) : (
                          <span className="text-white font-extrabold text-sm sm:text-base md:text-lg drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)] tracking-wide">
                            {tool.title}
                          </span>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </div>
  );
};
