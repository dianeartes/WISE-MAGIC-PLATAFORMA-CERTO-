import React from 'react';

interface WiseMagicLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'full';
  showSubtitle?: boolean;
}

export const WiseMagicLogo: React.FC<WiseMagicLogoProps> = ({
  className = '',
  size = 'full',
}) => {
  if (size === 'full') {
    return (
      <div className={`w-full relative select-none overflow-hidden ${className}`}>
        <img
          src="/assets/wisemagic-header-full.png"
          alt="WiseMagic - Plataforma Mágica"
          className="w-full h-auto block object-cover select-none"
        />
      </div>
    );
  }

  const heightClass = size === 'sm' ? 'h-9' : size === 'lg' ? 'h-14 sm:h-16' : 'h-11 sm:h-12';

  return (
    <div className={`flex items-center justify-center select-none ${className}`}>
      <img
        src="/assets/wisemagic-header-full.png"
        alt="WiseMagic - Plataforma Mágica"
        className={`${heightClass} w-auto max-w-full object-contain filter drop-shadow-[0_4px_16px_rgba(230,21,168,0.4)]`}
      />
    </div>
  );
};
