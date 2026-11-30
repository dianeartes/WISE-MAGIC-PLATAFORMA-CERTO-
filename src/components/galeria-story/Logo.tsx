import React from 'react';

export const StoryLogo: React.FC<{ size?: number }> = ({ size = 36 }) => {
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-2.5 select-none">
      <div
        className="grid place-items-center rounded-2xl sc-bg-gradient-brand sc-shadow-brand shrink-0"
        style={{ width: size, height: size }}
        aria-hidden
      >
        <span
          className="sc-font-display text-white font-bold leading-none"
          style={{ fontSize: size * 0.55 }}
        >
          S
        </span>
      </div>
      <div className="min-w-0 leading-tight">
        <div className="sc-font-display truncate text-sm sm:text-base font-semibold tracking-tight text-white">
          Story Criativo
        </div>
        <div className="truncate text-[9px] sm:text-[10px] uppercase tracking-[0.15em] sm:tracking-[0.18em] sc-text-muted">
          premium stickers
        </div>
      </div>
    </div>
  );
};
