import React from 'react';
import { Trash2, AlertTriangle, X } from 'lucide-react';

export interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title?: string;
  message: string;
  itemName?: string;
  onConfirm: () => void;
  onClose: () => void;
  confirmLabel?: string;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  title = 'Confirmar Exclusão',
  message,
  itemName,
  onConfirm,
  onClose,
  confirmLabel = 'Sim, Excluir',
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="bg-[#FAF7F2] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-[#E8DEC8] animate-in zoom-in-95 text-stone-800 relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full text-stone-400 hover:text-stone-700 hover:bg-[#EFE8D8] transition cursor-pointer"
          aria-label="Fechar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3.5 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0 shadow-xs">
            <Trash2 className="w-6 h-6 text-rose-600" />
          </div>
          <div>
            <h3 className="font-serif font-black text-xl text-[#310B48]">{title}</h3>
            <span className="text-xs text-rose-600 font-bold flex items-center gap-1 mt-0.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              Esta ação removerá o item permanentemente
            </span>
          </div>
        </div>

        <p className="text-sm text-stone-600 leading-relaxed mb-4">
          {message}
          {itemName && (
            <span className="block mt-2 text-[#310B48] font-bold bg-[#FFFDF9] p-2.5 rounded-xl border border-[#E8DEC8] text-sm">
              &quot;{itemName}&quot;
            </span>
          )}
        </p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[#D5C7B0] hover:bg-[#FFFDF9] text-stone-700 font-bold text-sm transition cursor-pointer"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-md transition cursor-pointer flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>{confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
