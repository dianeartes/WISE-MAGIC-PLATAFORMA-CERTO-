import React from 'react';
import { motion } from 'motion/react';
import { Gift, Wand2, Heart, ChevronRight, Sparkles } from 'lucide-react';
import { CarouselBanner } from '../CarouselBanner.tsx';
import { triggerMagicSparkles, triggerBigCelebration } from '../../utils/sparkles.ts';
import { ScreenId } from '../../types.ts';

interface InicioScreenProps {
  onNavigate: (screen: ScreenId) => void;
  onOpenTool: (toolTitle: string) => void;
}

export const InicioScreen: React.FC<InicioScreenProps> = ({ onNavigate, onOpenTool }) => {
  const handleCtaClick = (e: React.MouseEvent) => {
    triggerBigCelebration();
    onNavigate('criar-moldes');
  };

  return (
    <div className="w-full flex flex-col space-y-5 sm:space-y-8 select-none py-1 items-center">
      {/* 
        1. CAROUSEL BANNER HERO - FULL WIDTH SCREEN ON DESKTOP & CENTERED/ORGANIZED ON MOBILE
      */}
      <div className="relative w-full max-w-[440px] md:max-w-none mx-auto aspect-[16/10] sm:aspect-[2.85/1] min-h-[200px] sm:min-h-[340px] md:min-h-[400px] lg:min-h-[440px] xl:min-h-[480px] rounded-[22px] sm:rounded-[32px] overflow-hidden border-2 border-purple-500/40 shadow-[0_12px_50px_rgba(236,72,153,0.35)] bg-black/50">
        <CarouselBanner onActionClick={() => onNavigate('criar-moldes')} />
      </div>

      {/* 
        2. THREE ACTION CARDS - CENTERED & COMPACT ON MOBILE, FULL WIDTH GRID ON DESKTOP
      */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 lg:gap-7 w-full max-w-[400px] md:max-w-none mx-auto">
        {/* Card 1: Boas-vindas (Soft Pastel Pink) */}
        <motion.div
          whileHover={{ y: -5, scale: 1.015 }}
          whileTap={{ scale: 0.98 }}
          onClick={(e) => {
            triggerMagicSparkles(e);
            onOpenTool('Boas-vindas');
          }}
          className="relative bg-gradient-to-b from-[#fcd6e7] to-[#fac9de] rounded-[26px] sm:rounded-[30px] p-6 sm:p-7 lg:p-8 flex flex-col items-center justify-center text-center shadow-lg hover:shadow-[0_0_30px_rgba(244,114,182,0.6)] border border-pink-200/70 transition-all cursor-pointer group overflow-hidden min-h-[175px] sm:min-h-[195px] lg:min-h-[210px]"
        >
          {/* Decorative Corner Sparkles */}
          <span className="absolute top-3.5 left-4 text-pink-400/80 text-sm">✦</span>
          <span className="absolute top-3.5 right-4 text-pink-400/80 text-sm">✦</span>
          <span className="absolute bottom-3.5 left-4 text-pink-400/80 text-sm">✦</span>
          <span className="absolute bottom-3.5 right-4 text-pink-400/80 text-sm">✦</span>

          {/* Icon Badge */}
          <div className="w-15 h-15 sm:w-17 sm:h-17 rounded-full bg-[#eb5b9f] flex items-center justify-center mb-3 sm:mb-4 shadow-[0_4px_14px_rgba(235,91,159,0.4)] group-hover:scale-110 transition-transform">
            <Gift className="w-8 h-8 sm:w-9 sm:h-9 text-white" />
          </div>

          <h3 className="text-2xl sm:text-3xl font-black text-[#5c133a] tracking-tight mb-1 sm:mb-1.5">
            Boas-vindas
          </h3>
          <p className="text-sm sm:text-base lg:text-[17px] font-bold text-[#831843]/90 leading-snug max-w-[280px]">
            Bem-vinda ao seu mundo de criatividade!
          </p>
        </motion.div>

        {/* Card 2: Comece a criar (Soft Pastel Sky Blue) */}
        <motion.div
          whileHover={{ y: -5, scale: 1.015 }}
          whileTap={{ scale: 0.98 }}
          onClick={(e) => {
            triggerMagicSparkles(e);
            onNavigate('criar-moldes');
          }}
          className="relative bg-gradient-to-b from-[#cfe5fe] to-[#badbfd] rounded-[26px] sm:rounded-[30px] p-6 sm:p-7 lg:p-8 flex flex-col items-center justify-center text-center shadow-lg hover:shadow-[0_0_30px_rgba(96,165,250,0.6)] border border-blue-200/70 transition-all cursor-pointer group overflow-hidden min-h-[175px] sm:min-h-[195px] lg:min-h-[210px]"
        >
          {/* Decorative Corner Sparkles */}
          <span className="absolute top-3.5 left-4 text-blue-400/80 text-sm">✦</span>
          <span className="absolute top-3.5 right-4 text-blue-400/80 text-sm">✦</span>
          <span className="absolute bottom-3.5 left-4 text-blue-400/80 text-sm">✦</span>
          <span className="absolute bottom-3.5 right-4 text-blue-400/80 text-sm">✦</span>

          {/* Icon Badge */}
          <div className="w-15 h-15 sm:w-17 sm:h-17 rounded-full bg-[#4a9bf0] flex items-center justify-center mb-3 sm:mb-4 shadow-[0_4px_14px_rgba(74,155,240,0.4)] group-hover:scale-110 transition-transform">
            <Wand2 className="w-8 h-8 sm:w-9 sm:h-9 text-white" />
          </div>

          <h3 className="text-2xl sm:text-3xl font-black text-[#0f3460] tracking-tight mb-1 sm:mb-1.5">
            Comece a criar
          </h3>
          <p className="text-sm sm:text-base lg:text-[17px] font-bold text-[#1e40af]/90 leading-snug max-w-[280px]">
            Dê vida às suas ideias com nossas ferramentas!
          </p>
        </motion.div>

        {/* Card 3: Meus Favoritos (Soft Pastel Lavender/Lilac) */}
        <motion.div
          whileHover={{ y: -5, scale: 1.015 }}
          whileTap={{ scale: 0.98 }}
          onClick={(e) => {
            triggerMagicSparkles(e);
            onNavigate('meus-favoritos');
          }}
          className="relative bg-gradient-to-b from-[#ebd7fd] to-[#dfc6fa] rounded-[26px] sm:rounded-[30px] p-6 sm:p-7 lg:p-8 flex flex-col items-center justify-center text-center shadow-lg hover:shadow-[0_0_30px_rgba(192,132,252,0.6)] border border-purple-200/70 transition-all cursor-pointer group overflow-hidden min-h-[175px] sm:min-h-[195px] lg:min-h-[210px]"
        >
          {/* Decorative Corner Sparkles */}
          <span className="absolute top-3.5 left-4 text-purple-400/80 text-sm">✦</span>
          <span className="absolute top-3.5 right-4 text-purple-400/80 text-sm">✦</span>
          <span className="absolute bottom-3.5 left-4 text-purple-400/80 text-sm">✦</span>
          <span className="absolute bottom-3.5 right-4 text-purple-400/80 text-sm">✦</span>

          {/* Icon Badge */}
          <div className="w-15 h-15 sm:w-17 sm:h-17 rounded-full bg-[#b566ee] flex items-center justify-center mb-3 sm:mb-4 shadow-[0_4px_14px_rgba(181,102,238,0.4)] group-hover:scale-110 transition-transform">
            <Heart className="w-8 h-8 sm:w-9 sm:h-9 text-white fill-white" />
          </div>

          <h3 className="text-2xl sm:text-3xl font-black text-[#451268] tracking-tight mb-1 sm:mb-1.5">
            Meus Favoritos
          </h3>
          <p className="text-sm sm:text-base lg:text-[17px] font-bold text-[#6b21a8]/90 leading-snug max-w-[280px]">
            Acesse rápido as suas criações preferidas.
          </p>
        </motion.div>
      </div>

      {/* 
        3. CTA BUTTON WITH MAGICAL GLOWING WAVE AND CALLIGRAPHY MOTTO
      */}
      <div className="relative w-full max-w-4xl mx-auto flex flex-col items-center justify-center pt-3 pb-6">
        {/* Magical Glowing Wave SVG behind the button */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none -translate-y-4">
          <svg
            className="w-full h-28 overflow-visible"
            viewBox="0 0 700 60"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <linearGradient id="waveGlow" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#ff2a85" stopOpacity="0" />
                <stop offset="25%" stopColor="#ff2a85" stopOpacity="0.85" />
                <stop offset="50%" stopColor="#f43f5e" stopOpacity="1" />
                <stop offset="75%" stopColor="#ec4899" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
              </linearGradient>
              <filter id="glowFilter" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="glow" />
                <feComposite in="SourceGraphic" in2="glow" operator="over" />
              </filter>
            </defs>

            {/* Glowing neon wave line */}
            <path
              d="M 20 30 Q 175 5 350 30 T 680 30"
              stroke="url(#waveGlow)"
              strokeWidth="2.8"
              strokeLinecap="round"
              filter="url(#glowFilter)"
            />

            {/* Floating sparkle stars */}
            <circle cx="180" cy="18" r="2.2" fill="#ffffff" filter="drop-shadow(0 0 5px #ff2a85)" />
            <circle cx="520" cy="42" r="2.5" fill="#ffffff" filter="drop-shadow(0 0 6px #ec4899)" />
            <circle cx="250" cy="38" r="1.8" fill="#ffb4e1" />
            <circle cx="460" cy="20" r="1.8" fill="#ffb4e1" />
          </svg>
        </div>

        {/* The Pill Button: 🪄 COMEÇAR A CRIAR > */}
        <motion.button
          whileHover={{
            scale: 1.05,
            boxShadow: '0 0 50px rgba(255, 42, 133, 1)',
          }}
          whileTap={{ scale: 0.95 }}
          onClick={handleCtaClick}
          className="relative z-10 px-10 sm:px-14 py-4.5 sm:py-5 rounded-full bg-gradient-to-r from-[#ea1b75] via-[#f43f5e] to-[#ff2a85] text-white font-black text-lg sm:text-xl tracking-wider uppercase shadow-[0_0_35px_rgba(244,63,94,0.9)] border border-pink-300/40 flex items-center gap-3 transition-all cursor-pointer select-none"
        >
          <Wand2 className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
          <span className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]">COMEÇAR A CRIAR</span>
          <ChevronRight className="w-6 h-6 sm:w-7 sm:h-7 text-white" />
        </motion.button>

        {/* Handwriting cursive slogan */}
        <p className="font-handwriting text-2xl sm:text-3xl lg:text-4xl text-purple-100 tracking-wide mt-5 text-center select-none">
          Aqui suas ideias viram{' '}
          <span className="text-[#ff3b9a] drop-shadow-[0_0_12px_rgba(255,59,154,0.9)] italic font-bold">
            peças incríveis!
          </span>{' '}
          <span className="text-[#ff3b9a]">♡</span>
        </p>
      </div>
    </div>
  );
};
