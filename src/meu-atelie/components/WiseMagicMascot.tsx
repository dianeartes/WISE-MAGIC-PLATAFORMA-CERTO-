import React from 'react';
import { Sparkles } from 'lucide-react';

interface WiseMagicMascotProps {
  atelierName?: string;
  artisanName?: string;
}

export const WiseMagicMascot: React.FC<WiseMagicMascotProps> = ({
  atelierName,
  artisanName,
}) => {
  return (
    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#180426] via-[#26063b] to-[#12021e] text-white shadow-2xl border border-[#BA66F2]/35 group transition-all duration-300">
      {/* Background ambient lighting */}
      <div className="absolute -top-24 -left-24 w-80 h-80 bg-[#E615A8]/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-[#00D2FF]/15 rounded-full blur-3xl pointer-events-none" />

      {/* Main Official WiseMagic Hero Banner */}
      <div className="relative w-full overflow-hidden">
        <img
          src="/assets/wisemagic-banner-hero.png"
          alt="WiseMagic Plataforma Mágica - Bem-vinda à sua Loja Online"
          className="w-full h-auto object-cover block select-none transition-transform duration-700 ease-out group-hover:scale-[1.01]"
          loading="eager"
        />

        {/* Subtle personalized tag at the bottom or top without obstructing the art */}
        <div className="absolute bottom-2.5 left-3 sm:bottom-4 sm:left-5 z-10 flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#180528]/85 backdrop-blur-md border border-[#BA66F2]/50 text-white text-xs font-bold shadow-lg">
            <span className="w-2 h-2 rounded-full bg-[#E615A8] animate-pulse"></span>
            <span className="text-[#BA66F2] uppercase text-[10px] tracking-wider">Ateliê Ativo:</span>
            <span className="text-white font-extrabold">{atelierName || 'Diane Artes'}</span>
            {artisanName && (
              <span className="hidden sm:inline text-[#F2E5FF]/80 text-[11px] font-normal">
                ({artisanName})
              </span>
            )}
          </div>
        </div>

        {/* Quick status pill at top right */}
        <div className="absolute top-2.5 right-3 sm:top-4 sm:right-5 z-10 hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 text-[#F2E5FF] text-[11px] font-semibold">
          <Sparkles className="w-3.5 h-3.5 text-[#E615A8]" />
          <span>Plataforma Mágica 100% Conectada</span>
        </div>
      </div>
    </div>
  );
};
