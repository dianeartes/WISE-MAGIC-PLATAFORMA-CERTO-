import React from 'react';
import { X, ImageIcon, Sparkles, ArrowLeft } from 'lucide-react';
import { AccessButtons } from './AccessButtons';
import type { Projeto } from './supabaseClient';

export function ProjectDetailModal({
  projeto,
  onClose,
}: {
  projeto: Projeto | null;
  onClose: () => void;
}) {
  if (!projeto) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-fade-in">
      <div 
        className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-3xl bg-[#140b24] border-2 border-purple-500/40 shadow-[0_20px_60px_rgba(0,0,0,0.8)] text-white p-5 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 sm:top-6 sm:right-6 size-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/20 transition-all cursor-pointer z-10"
          title="Fechar"
        >
          <X className="size-5" />
        </button>

        {/* Back Link */}
        <button
          onClick={onClose}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-pink-400 hover:text-pink-300 transition-colors mb-6 cursor-pointer"
        >
          <ArrowLeft className="size-4" /> Voltar para a vitrine
        </button>

        <div className="grid gap-6 sm:gap-8 lg:grid-cols-[1.15fr_1fr] items-start">
          {/* Project Image */}
          <div className="overflow-hidden rounded-2xl bg-[#0d0617] border border-purple-500/30 shadow-lg">
            {projeto.imagem ? (
              <img
                src={projeto.imagem}
                alt={projeto.nome}
                className="w-full h-auto aspect-[4/3] object-cover"
              />
            ) : (
              <div className="grid aspect-[4/3] w-full place-items-center bg-[#10071f] text-zinc-500">
                <ImageIcon className="size-14 opacity-40" />
              </div>
            )}
          </div>

          {/* Details & Actions */}
          <div className="flex flex-col gap-6">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-block rounded-full px-3.5 py-1 text-xs font-bold text-white bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] shadow-md">
                  {projeto.categoria}
                </span>
                <span className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1">
                  <Sparkles className="size-3 text-pink-400" /> Projeto Premium
                </span>
              </div>

              <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
                {projeto.nome}
              </h1>

              <div className="mt-4 p-4 rounded-2xl bg-[#1c1230]/70 border border-purple-500/20 max-h-52 overflow-y-auto">
                <p className="whitespace-pre-line text-xs sm:text-sm leading-relaxed text-zinc-300 font-medium">
                  {projeto.descricao || "Sem descrição disponível."}
                </p>
              </div>
            </div>

            {/* Direct Links / Action Buttons */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-pink-400 mb-3">
                Acesse os Arquivos Oficiais:
              </h3>
              <AccessButtons projeto={projeto} tamanho="lg" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
