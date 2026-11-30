import React from 'react';
import { motion } from 'motion/react';
import { Scissors, Image as ImageIcon, Palette, ShoppingBag, Video, Wand2, Sparkles } from 'lucide-react';

// Magician Character illustration with dark curly hair, black glasses, purple vest, pink bow tie and magic wand
export const MagicianCharacter: React.FC<{ size?: 'sm' | 'md' | 'lg'; className?: string }> = ({
  size = 'md',
  className = '',
}) => {
  const scale = size === 'sm' ? 0.75 : size === 'lg' ? 1.2 : 1;

  return (
    <div
      className={`relative select-none pointer-events-none flex items-center justify-center ${className}`}
      style={{ transform: `scale(${scale})` }}
    >
      {/* Background Magic Glow Aura */}
      <div className="absolute inset-0 bg-radial from-pink-500/30 via-purple-600/20 to-transparent blur-2xl rounded-full scale-125 pointer-events-none" />

      <svg width="280" height="260" viewBox="0 0 280 260" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="magicGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ff77e9" stopOpacity="0.8" />
            <stop offset="60%" stopColor="#a855f7" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#3b0764" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="suitGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#6b21a8" />
            <stop offset="50%" stopColor="#4c1d95" />
            <stop offset="100%" stopColor="#2e1065" />
          </linearGradient>
          <linearGradient id="lapelGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ec4899" />
            <stop offset="100%" stopColor="#be185d" />
          </linearGradient>
          <linearGradient id="skinGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fcd34d" />
            <stop offset="50%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#d97706" />
          </linearGradient>
          <linearGradient id="hairGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="50%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#172554" />
          </linearGradient>
          <linearGradient id="wandGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="25%" stopColor="#ffffff" />
            <stop offset="70%" stopColor="#312e81" />
            <stop offset="100%" stopColor="#1e1b4b" />
          </linearGradient>
          <radialGradient id="starGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="40%" stopColor="#fde047" />
            <stop offset="80%" stopColor="#f43f5e" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ambient Magic Sparkles */}
        <circle cx="50" cy="50" r="3" fill="#ffffff" opacity="0.8" />
        <circle cx="230" cy="40" r="2.5" fill="#f472b6" opacity="0.9" />
        <circle cx="40" cy="180" r="3.5" fill="#c084fc" opacity="0.7" />
        <circle cx="250" cy="190" r="2" fill="#38bdf8" opacity="0.8" />

        {/* Curly Voluminous Hair Backing */}
        <g fill="url(#hairGrad)">
          <circle cx="105" cy="100" r="46" />
          <circle cx="175" cy="100" r="46" />
          <circle cx="85" cy="130" r="38" />
          <circle cx="195" cy="130" r="38" />
          <circle cx="90" cy="170" r="34" />
          <circle cx="190" cy="170" r="34" />
          <circle cx="140" cy="85" r="48" />
          {/* Hair Curls highlights */}
          <path d="M 75 120 Q 85 105 100 115 Q 110 95 125 105" stroke="#4338ca" strokeWidth="2.5" fill="none" opacity="0.6" />
          <path d="M 160 100 Q 180 90 195 110 Q 210 120 200 145" stroke="#4338ca" strokeWidth="2.5" fill="none" opacity="0.6" />
          <path d="M 80 150 Q 70 170 90 185" stroke="#6366f1" strokeWidth="2" fill="none" opacity="0.5" />
          <path d="M 200 150 Q 215 170 195 190" stroke="#6366f1" strokeWidth="2" fill="none" opacity="0.5" />
        </g>

        {/* Neck */}
        <rect x="128" y="145" width="24" height="32" rx="10" fill="#f59e0b" />
        {/* White Collar / Shirt */}
        <polygon points="120,165 140,188 160,165 152,156 128,156" fill="#ffffff" />

        {/* Face */}
        <ellipse cx="140" cy="122" rx="38" ry="40" fill="#fcd34d" />
        {/* Soft Cheeks */}
        <ellipse cx="118" cy="135" rx="9" ry="6" fill="#f43f5e" opacity="0.35" />
        <ellipse cx="162" cy="135" rx="9" ry="6" fill="#f43f5e" opacity="0.35" />

        {/* Eyebrows */}
        <path d="M 112 108 Q 123 103 129 107" stroke="#1e1b4b" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M 168 108 Q 157 103 151 107" stroke="#1e1b4b" strokeWidth="3" strokeLinecap="round" fill="none" />

        {/* Eyes with glasses */}
        {/* Left Eye */}
        <ellipse cx="123" cy="120" rx="6" ry="6" fill="#1e1b4b" />
        <circle cx="121" cy="118" r="2" fill="#ffffff" />
        <path d="M 114 114 Q 123 110 131 114" stroke="#1e1b4b" strokeWidth="1.5" fill="none" />

        {/* Right Eye */}
        <ellipse cx="157" cy="120" rx="6" ry="6" fill="#1e1b4b" />
        <circle cx="155" cy="118" r="2" fill="#ffffff" />
        <path d="M 149 114 Q 157 110 166 114" stroke="#1e1b4b" strokeWidth="1.5" fill="none" />

        {/* Stylish Black Glasses */}
        <rect x="110" y="108" width="26" height="23" rx="7" stroke="#09090b" strokeWidth="3.5" fill="none" />
        <rect x="144" y="108" width="26" height="23" rx="7" stroke="#09090b" strokeWidth="3.5" fill="none" />
        <path d="M 136 117 L 144 117" stroke="#09090b" strokeWidth="3" />
        {/* Glasses reflection */}
        <line x1="114" y1="113" x2="128" y2="125" stroke="#ffffff" strokeWidth="1.5" opacity="0.7" strokeLinecap="round" />
        <line x1="148" y1="113" x2="162" y2="125" stroke="#ffffff" strokeWidth="1.5" opacity="0.7" strokeLinecap="round" />

        {/* Cute Nose */}
        <path d="M 139 126 Q 141 130 137 132" stroke="#d97706" strokeWidth="2" strokeLinecap="round" fill="none" />

        {/* Radiant Smile */}
        <path d="M 125 137 Q 140 152 155 137" fill="#be123c" />
        <path d="M 127 137 Q 140 144 153 137" fill="#ffffff" />

        {/* Front Hair Curls Fringe */}
        <path d="M 110 88 Q 125 96 140 90 Q 155 96 170 88" stroke="#1e1b4b" strokeWidth="14" strokeLinecap="round" fill="none" />
        <path d="M 118 96 Q 128 102 135 97" stroke="#312e81" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M 148 97 Q 155 102 165 96" stroke="#312e81" strokeWidth="3" strokeLinecap="round" fill="none" />

        {/* Hot Pink Bow Tie */}
        <g>
          {/* Bow wings */}
          <polygon points="124,166 140,172 124,180" fill="url(#lapelGrad)" />
          <polygon points="156,166 140,172 156,180" fill="url(#lapelGrad)" />
          {/* Bow knot */}
          <circle cx="140" cy="172" r="5" fill="#f43f5e" />
          <circle cx="140" cy="172" r="3" fill="#fda4af" />
        </g>

        {/* Magician Suit & Vest */}
        <g>
          {/* Main Tuxedo Body */}
          <path d="M 95 190 Q 140 182 185 190 L 195 260 L 85 260 Z" fill="url(#suitGrad)" />
          {/* Magenta Lapels */}
          <polygon points="105,188 126,188 136,230 115,225" fill="url(#lapelGrad)" />
          <polygon points="175,188 154,188 144,230 165,225" fill="url(#lapelGrad)" />
          {/* Vest Buttons */}
          <circle cx="140" cy="205" r="3" fill="#f43f5e" />
          <circle cx="140" cy="220" r="3" fill="#f43f5e" />
          <circle cx="140" cy="235" r="3" fill="#f43f5e" />
          {/* Golden Star Brooch on Lapel */}
          <polygon points="112,196 114,202 120,202 115,206 117,212 112,208 107,212 109,206 104,202 110,202" fill="#facc15" />
        </g>

        {/* Hand & Magic Wand */}
        <g>
          {/* Raised Arm Sleeve */}
          <path d="M 95 200 Q 75 160 55 130" stroke="url(#suitGrad)" strokeWidth="18" strokeLinecap="round" fill="none" />
          {/* Hand cuff */}
          <ellipse cx="55" cy="130" rx="9" ry="6" fill="#ec4899" transform="rotate(-35 55 130)" />
          {/* Hand */}
          <ellipse cx="50" cy="120" rx="8" ry="7" fill="#fcd34d" />
          {/* Magic Wand */}
          <line x1="50" y1="135" x2="35" y2="40" stroke="url(#wandGrad)" strokeWidth="5" strokeLinecap="round" />
          {/* Glowing Wand Star Tip */}
          <circle cx="35" cy="38" r="14" fill="url(#starGlow)" />
          <polygon
            points="35,26 38,34 46,36 39,41 42,49 35,44 28,49 31,41 24,36 32,34"
            fill="#ffffff"
            filter="drop-shadow(0 0 8px #f43f5e)"
          />
          {/* Sparkles around tip */}
          <circle cx="20" cy="32" r="2" fill="#fde047" />
          <circle cx="48" cy="26" r="2.5" fill="#f472b6" />
          <circle cx="38" cy="18" r="2" fill="#ffffff" />
        </g>
      </svg>
    </div>
  );
};

// Glowing Magician Hat with light vortex and floating tools
export const GlowingMagicHat: React.FC<{
  showFloatingIcons?: boolean;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ showFloatingIcons = true, className = '', size = 'md' }) => {
  const scale = size === 'sm' ? 0.75 : size === 'lg' ? 1.25 : 1;

  return (
    <div
      className={`relative select-none flex items-center justify-center ${className}`}
      style={{ transform: `scale(${scale})` }}
    >
      {/* Background Magic Swirl Glow */}
      <div className="absolute inset-0 bg-radial from-fuchsia-500/40 via-purple-600/25 to-transparent blur-3xl rounded-full scale-150 pointer-events-none" />

      {/* Floating Magic Tools emerging from the hat */}
      {showFloatingIcons && (
        <div className="absolute -top-12 inset-x-0 flex items-center justify-center gap-3 pointer-events-none">
          <motion.div
            animate={{ y: [-4, 6, -4], rotate: [-6, 6, -6] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
            className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-purple-700/80 to-pink-500/80 backdrop-blur-md p-2.5 shadow-[0_0_15px_rgba(236,72,153,0.6)] border border-pink-400/40 flex items-center justify-center text-white"
          >
            <ImageIcon className="w-5 h-5 text-white" />
          </motion.div>

          <motion.div
            animate={{ y: [6, -8, 6], rotate: [8, -8, 8] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
            className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-fuchsia-600/90 to-purple-500/90 backdrop-blur-md p-2.5 shadow-[0_0_20px_rgba(217,70,239,0.7)] border border-fuchsia-300/50 flex items-center justify-center text-white -mt-6"
          >
            <Scissors className="w-6 h-6 text-white" />
          </motion.div>

          <motion.div
            animate={{ y: [-6, 8, -6], rotate: [-8, 8, -8] }}
            transition={{ duration: 3.8, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
            className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-indigo-600/80 to-purple-500/80 backdrop-blur-md p-2.5 shadow-[0_0_15px_rgba(168,85,247,0.6)] border border-purple-400/40 flex items-center justify-center text-white -mt-10"
          >
            <Video className="w-5 h-5 text-white" />
          </motion.div>

          <motion.div
            animate={{ y: [5, -5, 5], rotate: [5, -5, 5] }}
            transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
            className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-pink-600/80 to-rose-500/80 backdrop-blur-md p-2.5 shadow-[0_0_15px_rgba(244,63,94,0.6)] border border-pink-400/40 flex items-center justify-center text-white -mt-4"
          >
            <Palette className="w-5 h-5 text-white" />
          </motion.div>

          <motion.div
            animate={{ y: [-5, 7, -5], rotate: [-4, 6, -4] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
            className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-800/80 to-pink-600/80 backdrop-blur-md p-2 shadow-[0_0_15px_rgba(192,132,252,0.6)] border border-purple-300/40 flex items-center justify-center text-white"
          >
            <ShoppingBag className="w-5 h-5 text-white" />
          </motion.div>
        </div>
      )}

      {/* SVG Magician Top Hat */}
      <svg width="240" height="200" viewBox="0 0 240 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="hatBodyGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#4c1d95" />
            <stop offset="35%" stopColor="#2e1065" />
            <stop offset="70%" stopColor="#1e1b4b" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <linearGradient id="hatHighlight" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.8" />
            <stop offset="20%" stopColor="#ec4899" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#3b0764" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="hatRibbonGrad" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="50%" stopColor="#ec4899" />
            <stop offset="100%" stopColor="#d946ef" />
          </linearGradient>
          <radialGradient id="vortexGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="30%" stopColor="#f472b6" />
            <stop offset="70%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#3b0764" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Swirling Neon Light Rays out of hat */}
        <path
          d="M 120 75 Q 80 40 100 10"
          stroke="url(#hatRibbonGrad)"
          strokeWidth="3.5"
          strokeLinecap="round"
          className="animate-pulse"
        />
        <path
          d="M 130 75 Q 180 35 150 15"
          stroke="#06b6d4"
          strokeWidth="3"
          strokeLinecap="round"
          className="animate-pulse"
        />
        <path
          d="M 120 70 Q 140 30 110 5"
          stroke="#ffffff"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {/* Hat Light Beam Vortex */}
        <ellipse cx="120" cy="72" rx="65" ry="24" fill="url(#vortexGlow)" opacity="0.8" />

        {/* Hat Cylinder Body */}
        <path
          d="M 68 75 L 82 155 Q 120 172 158 155 L 172 75 Q 120 92 68 75 Z"
          fill="url(#hatBodyGrad)"
          stroke="#7e22ce"
          strokeWidth="1.5"
        />
        {/* Hat 3D specular shine */}
        <path
          d="M 75 78 L 86 154 Q 100 162 110 160 L 100 82 Z"
          fill="url(#hatHighlight)"
        />

        {/* Hat Neon Ribbon / Band */}
        <path
          d="M 79 140 L 82 155 Q 120 172 158 155 L 161 140 Q 120 156 79 140 Z"
          fill="url(#hatRibbonGrad)"
          filter="drop-shadow(0 0 10px rgba(244,63,94,0.7))"
        />

        {/* Hat Rim / Brim */}
        <ellipse
          cx="120"
          cy="158"
          rx="98"
          ry="28"
          fill="url(#hatBodyGrad)"
          stroke="#9333ea"
          strokeWidth="2"
        />
        <ellipse
          cx="120"
          cy="156"
          rx="92"
          ry="22"
          stroke="#f472b6"
          strokeWidth="1.5"
          fill="none"
          opacity="0.6"
        />

        {/* Star Sparkles inside hat */}
        <polygon points="120,62 122,68 128,68 123,72 125,78 120,74 115,78 117,72 112,68 118,68" fill="#ffffff" />
        <circle cx="100" cy="68" r="2.5" fill="#fde047" />
        <circle cx="140" cy="68" r="2.5" fill="#38bdf8" />
      </svg>
    </div>
  );
};

// Craft Atelier Banner Illustration (Sewing Threads, Measuring tape, Craft scissors, flowers)
export const CraftAtelierArtwork: React.FC = () => {
  return (
    <div className="relative w-full h-full flex items-center justify-end select-none pr-4 md:pr-12 pointer-events-none">
      <div className="relative w-64 md:w-80 h-52 flex items-end justify-center">
        {/* Soft Pink Desk Surface */}
        <div className="absolute bottom-0 inset-x-0 h-10 bg-gradient-to-r from-amber-100 to-rose-200 rounded-t-xl border-t-2 border-rose-300/50 shadow-md" />

        {/* Flower Vase with Daisies */}
        <div className="absolute right-4 bottom-8 flex flex-col items-center">
          {/* Flower heads */}
          <div className="flex gap-1 -mb-2">
            <span className="text-xl">🌸</span>
            <span className="text-2xl -mt-2">🌼</span>
            <span className="text-xl">🌺</span>
          </div>
          {/* Ceramic Vase */}
          <div className="w-12 h-20 bg-gradient-to-b from-rose-100 via-pink-200 to-rose-300 rounded-b-2xl rounded-t-lg border border-pink-300/80 shadow-md flex items-center justify-center">
            <div className="w-6 h-8 rounded-full bg-pink-400/20 blur-[1px]" />
          </div>
        </div>

        {/* Sewing Threads in Vibrant Fuchsia Pink, Gold, and Cyan */}
        <div className="absolute right-28 bottom-6 flex items-end gap-2">
          {/* Thread Spool 1: Fuchsia */}
          <motion.div
            animate={{ y: [0, -3, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            className="w-10 h-14 bg-gradient-to-b from-pink-700 via-pink-500 to-pink-700 rounded-lg shadow-lg border-y-4 border-amber-200 relative flex flex-col justify-center items-center"
          >
            <div className="w-full h-8 bg-pink-500 rounded flex flex-col justify-evenly">
              <div className="w-full h-[1px] bg-pink-300/50" />
              <div className="w-full h-[1px] bg-pink-300/50" />
              <div className="w-full h-[1px] bg-pink-300/50" />
            </div>
          </motion.div>

          {/* Thread Spool 2: Gold */}
          <div className="w-9 h-12 bg-gradient-to-b from-amber-600 via-amber-400 to-amber-600 rounded-lg shadow-lg border-y-4 border-amber-100 relative flex flex-col justify-center items-center">
            <div className="w-full h-6 bg-amber-400 rounded flex flex-col justify-evenly">
              <div className="w-full h-[1px] bg-amber-200/50" />
              <div className="w-full h-[1px] bg-amber-200/50" />
            </div>
          </div>

          {/* Bobbin roll */}
          <div className="w-8 h-8 rounded-full border-4 border-pink-400 bg-pink-200 shadow flex items-center justify-center -ml-2 mb-1">
            <div className="w-3 h-3 rounded-full bg-pink-600" />
          </div>
        </div>

        {/* Craft Scissors & Tape */}
        <div className="absolute left-10 bottom-6 flex items-center gap-2">
          {/* Cute green potted succulent */}
          <div className="flex flex-col items-center">
            <span className="text-2xl -mb-1">🪴</span>
            <div className="w-8 h-7 bg-amber-800/80 rounded-b-lg border border-amber-900" />
          </div>

          {/* Green Craft Scissors */}
          <div className="w-16 h-8 rotate-[-15deg] flex items-center">
            <Scissors className="w-10 h-10 text-emerald-600 drop-shadow-md stroke-[2.2]" />
          </div>
        </div>

        {/* Floral Craft Fabric Ribbon */}
        <div className="absolute bottom-0 inset-x-6 h-5 bg-gradient-to-r from-pink-300 via-rose-300 to-pink-200 border-t border-pink-400/60 flex items-center justify-around px-2 text-[10px] text-pink-700 font-bold opacity-80">
          <span>✿</span>
          <span>✿</span>
          <span>✿</span>
          <span>✿</span>
          <span>✿</span>
          <span>✿</span>
        </div>
      </div>
    </div>
  );
};
