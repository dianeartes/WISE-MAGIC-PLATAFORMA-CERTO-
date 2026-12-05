import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Heart, Sparkles } from 'lucide-react';
import { triggerMagicSparkles } from '../utils/sparkles.ts';

interface ToolCardProps {
  title: string;
  gradient: string;
  category?: string;
  size?: 'sm' | 'md' | 'lg' | 'full';
  onClick?: () => void;
}

export const ToolCard: React.FC<ToolCardProps> = ({
  title,
  gradient,
  category,
  size = 'md',
  onClick,
}) => {
  const [isFavorite, setIsFavorite] = useState(false);
  const [isClicked, setIsClicked] = useState(false);

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsFavorite(!isFavorite);
    triggerMagicSparkles(e);
  };

  const handleCardClick = (e: React.MouseEvent) => {
    setIsClicked(true);
    triggerMagicSparkles(e);
    setTimeout(() => setIsClicked(false), 500);
    if (onClick) onClick();
  };

  const heightClass =
    size === 'sm'
      ? 'h-14 sm:h-16'
      : size === 'full'
      ? 'h-14 sm:h-16'
      : 'h-24 sm:h-28 md:h-32';

  return (
    <motion.div
      whileHover={{
        scale: 1.03,
        y: -3,
        boxShadow: '0 12px 30px -5px rgba(236, 72, 153, 0.45)',
      }}
      whileTap={{ scale: 0.94 }}
      onClick={handleCardClick}
      className={`relative w-full ${heightClass} ${gradient} rounded-2xl p-3 sm:p-4 cursor-pointer select-none overflow-hidden transition-all duration-200 border border-white/20 shadow-lg flex flex-col justify-center items-center text-center group`}
    >
      {/* Glossy Sheen overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-white/25 pointer-events-none rounded-2xl" />

      {/* Click ripple glow pulse */}
      {isClicked && (
        <motion.div
          initial={{ scale: 0.5, opacity: 1 }}
          animate={{ scale: 2.2, opacity: 0 }}
          transition={{ duration: 0.5 }}
          className="absolute inset-0 bg-white/40 rounded-full pointer-events-none"
        />
      )}

      {/* Top Right Favorite Heart Button */}
      <button
        onClick={handleFavoriteClick}
        aria-label={`Favoritar ${title}`}
        className="absolute top-2 sm:top-2.5 right-2 sm:right-2.5 z-10 p-1.5 rounded-full bg-black/15 hover:bg-black/35 backdrop-blur-sm transition-transform active:scale-125"
      >
        <motion.div
          animate={isFavorite ? { scale: [1, 1.4, 1] } : { scale: 1 }}
          transition={{ duration: 0.3 }}
        >
          <Heart
            className={`w-4 h-4 sm:w-4.5 sm:h-4.5 transition-colors ${
              isFavorite
                ? 'fill-white text-white drop-shadow-[0_0_8px_#ffffff]'
                : 'text-white/85 hover:text-white'
            }`}
          />
        </motion.div>
      </button>



      {/* Category Tag if small */}
      {category && (
        <span className="absolute top-2 left-3 text-[10px] uppercase font-bold tracking-wider text-white/70">
          {category}
        </span>
      )}

      {/* Tool Title */}
      <span className="text-sm sm:text-base md:text-lg font-bold text-white tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.5)] z-10 px-2 line-clamp-2">
        {title}
      </span>

      {/* Subtle bottom hover sparkle indicator */}
      <div className="absolute bottom-1.5 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center gap-1 text-[10px] text-white/90 font-medium">
        <Sparkles className="w-3 h-3 text-yellow-200" />
        <span>Abrir</span>
      </div>
    </motion.div>
  );
};
