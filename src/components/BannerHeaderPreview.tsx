import React from 'react';

export const BannerHeaderPreview: React.FC = () => {
  return (
    <div className="relative w-full rounded-2xl sm:rounded-3xl overflow-hidden border border-pink-500/30 shadow-[0_4px_25px_rgba(236,72,153,0.25)] select-none mb-5 bg-black">
      <div className="relative w-full aspect-[2172/550] max-h-[220px] min-h-[120px]">
        <img
          src="/images/banner_1.png"
          alt="WiseMagic Plataforma Mágica"
          className="w-full h-full object-cover object-center"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />
      </div>
    </div>
  );
};
