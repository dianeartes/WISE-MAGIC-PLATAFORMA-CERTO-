import React from 'react';
import { motion } from 'motion/react';
import { triggerMagicSparkles } from '../utils/sparkles.ts';

// Radiant glowing lightbulb icon with beam rays matching reference image 1
const RadiantLightbulbIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    {/* Radiant beam rays */}
    <line x1="12" y1="1.5" x2="12" y2="4" />
    <line x1="4.22" y1="4.22" x2="6" y2="6" />
    <line x1="1" y1="12" x2="3.5" y2="12" />
    <line x1="23" y1="12" x2="20.5" y2="12" />
    <line x1="19.78" y1="4.22" x2="18" y2="6" />
    {/* Bulb body with subtle glow fill */}
    <path
      d="M15.5 13.5c.3-.8.8-1.5 1.5-2.2A6 6 0 1 0 7 11.3c.7.7 1.2 1.4 1.5 2.2"
      fill="currentColor"
      fillOpacity="0.22"
    />
    <path d="M9 17h6" />
    <path d="M10 20.5h4" />
  </svg>
);

// Chunky Gear / Settings icon matching reference image 1
const GearIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path
      d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
      fill="currentColor"
      fillOpacity="0.18"
    />
    <circle cx="12" cy="12" r="3.2" fill="currentColor" fillOpacity="0.3" />
  </svg>
);

// Rocket icon matching reference image 1
const RocketIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path
      d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"
      fill="currentColor"
      fillOpacity="0.3"
    />
    <path
      d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"
      fill="currentColor"
      fillOpacity="0.18"
    />
    <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0" />
    <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" />
  </svg>
);

// Faceted Gem / Diamond icon matching reference image 1
const GemIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <path
      d="M6 3h12l4 6-10 13L2 9l4-6z"
      fill="currentColor"
      fillOpacity="0.2"
    />
    <path d="M11 3 8 9l4 13 4-13-3-6" />
    <path d="M2 9h20" />
  </svg>
);

export const ValueBadges: React.FC = () => {
  const badges = [
    {
      id: 'ideias',
      icon: RadiantLightbulbIcon,
      iconColor: 'text-[#ff1e83]',
      glowColor: 'drop-shadow-[0_0_18px_rgba(255,30,131,0.95)]',
      title: 'Ideias',
      subtitle: 'que viram realidade',
    },
    {
      id: 'ferramentas',
      icon: GearIcon,
      iconColor: 'text-[#9b4ef8]',
      glowColor: 'drop-shadow-[0_0_18px_rgba(155,78,248,0.95)]',
      title: 'Ferramentas',
      subtitle: 'para facilitar o seu dia',
    },
    {
      id: 'produtividade',
      icon: RocketIcon,
      iconColor: 'text-[#ff3b75]',
      glowColor: 'drop-shadow-[0_0_18px_rgba(255,59,117,0.95)]',
      title: 'Mais',
      subtitle: 'produtividade no seu ateliê',
    },
    {
      id: 'resultados',
      icon: GemIcon,
      iconColor: 'text-[#00f0ff]',
      glowColor: 'drop-shadow-[0_0_18px_rgba(0,240,255,0.95)]',
      title: 'Resultados',
      subtitle: 'que fazem a diferença',
    },
  ];

  return (
    <div className="w-full bg-[#110323]/95 backdrop-blur-md rounded-2xl sm:rounded-3xl border border-purple-600/50 shadow-[0_0_35px_rgba(147,51,234,0.25)] select-none max-w-[420px] sm:max-w-none mx-auto">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-purple-700/40">
        {badges.map((badge) => {
          const Icon = badge.icon;
          return (
            <motion.div
              key={badge.id}
              whileHover={{ scale: 1.025 }}
              whileTap={{ scale: 0.98 }}
              onClick={(e) => triggerMagicSparkles(e)}
              className="flex items-center justify-center sm:justify-start gap-4 sm:gap-5 px-5 sm:px-7 py-4 sm:py-5 lg:py-6 cursor-pointer transition-colors hover:bg-purple-900/20 group text-center sm:text-left"
            >
              <div className="flex-shrink-0">
                <Icon
                  className={`w-12 h-12 sm:w-15 sm:h-15 lg:w-[68px] lg:h-[68px] ${badge.iconColor} ${badge.glowColor} group-hover:scale-110 transition-transform`}
                />
              </div>
              <div className="flex flex-col items-center sm:items-start">
                <span className="text-lg sm:text-xl lg:text-2xl font-black text-white tracking-wide leading-snug">
                  {badge.title}
                </span>
                <span className="text-sm sm:text-base text-purple-200/95 leading-snug font-semibold">
                  {badge.subtitle}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};
