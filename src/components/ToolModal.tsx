import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, X, Heart, Wand2 } from 'lucide-react';
import { triggerMagicSparkles } from '../utils/sparkles.ts';

interface ToolModalProps {
  toolTitle: string | null;
  onClose: () => void;
}

export const ToolModal: React.FC<ToolModalProps> = ({ toolTitle, onClose }) => {
  if (!toolTitle) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="relative w-full max-w-md bg-gradient-to-b from-[#1f0838] via-[#140526] to-[#0c0317] rounded-3xl border-2 border-pink-500/50 p-6 shadow-[0_0_50px_rgba(236,72,153,0.4)] text-center"
        >
          {/* Close button */}
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="absolute top-4 right-4 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Sparkle Icon */}
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-pink-500 to-purple-600 flex items-center justify-center mx-auto mb-4 shadow-[0_0_20px_rgba(236,72,153,0.6)]">
            <Wand2 className="w-8 h-8 text-white" />
          </div>

          <span className="text-sm font-bold uppercase tracking-wider text-pink-400">
            Plataforma WiseMagic
          </span>

          <h3 className="text-2xl sm:text-3xl font-black text-white mt-1 mb-2 tracking-tight">
            {toolTitle}
          </h3>

          <p className="text-base text-purple-200/90 mb-6 leading-relaxed">
            Designer Interativo ativado! O layout visual e os movimentos de animação dos botões estão prontos.
          </p>

          <div className="flex items-center justify-center gap-3">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={(e) => {
                triggerMagicSparkles(e);
                onClose();
              }}
              className="px-7 py-3 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 text-white font-black text-base shadow-lg hover:shadow-pink-500/40 transition-shadow cursor-pointer"
            >
              Continuar Navegando
            </motion.button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
