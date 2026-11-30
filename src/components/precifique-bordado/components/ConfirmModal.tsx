import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Button } from '@/components/precifique-bordado/components/ui/button';
import { Trash2, AlertTriangle, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'default';
  loading?: boolean;
}

export default function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'Sim, Excluir',
  cancelText = 'Cancelar',
  variant = 'danger',
  loading = false,
}: ConfirmModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => !loading && onClose()}
          className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs transition-opacity"
        />

        {/* Modal Dialog */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          transition={{ duration: 0.15 }}
          className="relative bg-white rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl border-2 border-brand-sand space-y-6 z-10"
        >
          {/* Close button */}
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="absolute top-5 right-5 text-stone-400 hover:text-stone-700 p-1.5 rounded-full hover:bg-stone-100 transition-colors"
          >
            <X size={18} />
          </button>

          {/* Icon */}
          <div
            className={`w-14 h-14 rounded-2xl flex items-center justify-center mx-auto shadow-sm ${
              variant === 'danger'
                ? 'bg-red-100 text-red-600'
                : 'bg-amber-100 text-amber-700'
            }`}
          >
            {variant === 'danger' ? <Trash2 size={28} /> : <AlertTriangle size={28} />}
          </div>

          {/* Content */}
          <div className="text-center space-y-2">
            <h3 className="text-xl font-serif font-bold text-brand-olive">
              {title}
            </h3>
            <div className="text-sm text-brand-muted leading-relaxed font-sans">
              {description}
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={onClose}
              className="flex-1 rounded-2xl h-12 font-black text-xs uppercase tracking-wider border-2 border-brand-sand text-brand-dark hover:bg-brand-sand/20 cursor-pointer"
            >
              {cancelText}
            </Button>
            <Button
              type="button"
              disabled={loading}
              onClick={onConfirm}
              className={`flex-1 rounded-2xl h-12 font-black text-xs uppercase tracking-wider text-white shadow-md flex items-center justify-center gap-2 cursor-pointer ${
                variant === 'danger'
                  ? 'bg-red-600 hover:bg-red-700'
                  : 'bg-brand-olive hover:bg-brand-olive/90'
              }`}
            >
              {loading ? 'Processando...' : confirmText}
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
