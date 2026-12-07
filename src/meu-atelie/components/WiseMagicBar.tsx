import React from 'react';
import { getActiveArtisanId } from '../api';
import { Sparkles, Store, ShieldCheck } from 'lucide-react';

interface WiseMagicBarProps {
  onArtisanChanged: () => void;
  onOpenStorefront: () => void;
  artisanName: string;
}

export const WiseMagicBar: React.FC<WiseMagicBarProps> = ({
  onArtisanChanged,
  onOpenStorefront,
  artisanName,
}) => {
  const currentId = getActiveArtisanId();

  return (
    <>
      <div className="bg-stone-900 text-stone-200 text-xs px-4 py-2 border-b border-stone-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Wise Magic Platform Breadcrumb */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 font-semibold tracking-wide">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>WISE MAGIC</span>
            </div>
            <span className="text-stone-500">›</span>
            <span className="font-semibold text-white tracking-wide flex items-center gap-1">
              MEU ATELIÊ
              <span className="bg-orange-500/20 text-orange-400 border border-orange-500/30 text-[10px] px-1.5 py-0.2 rounded-full font-bold uppercase">
                4 em 1 Unificado
              </span>
            </span>
            <span className="hidden lg:inline text-stone-400 text-[11px] ml-1">
              (Substitui com sucesso: Encomendas, Agenda, Catálogo e Orçamentos)
            </span>
          </div>

          {/* Session / Multi-artisan test & Store shortcut */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-1.5 bg-stone-800/80 px-2.5 py-1 rounded border border-stone-700/60 text-stone-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[11px]">
                Autenticado: <strong className="text-white">{artisanName || 'Diane Rocha'}</strong> ({currentId})
              </span>
            </div>

            {/* Open Client Store */}
            <button
              onClick={onOpenStorefront}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-orange-600 hover:bg-orange-500 text-white font-medium text-[11px] shadow-sm transition cursor-pointer"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Ver Minha Loja (Cliente)</span>
            </button>
          </div>
        </div>
      </div>

    </>
  );
};
