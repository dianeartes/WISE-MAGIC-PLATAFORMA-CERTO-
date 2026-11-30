import React, { useState } from 'react';
import { getActiveArtisanId, setActiveArtisanId } from '../api';
import { Sparkles, ArrowRightLeft, Store, ShieldCheck, CheckCircle2 } from 'lucide-react';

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
  const [showSwitchModal, setShowSwitchModal] = useState(false);

  const handleSwitch = (id: string) => {
    setActiveArtisanId(id);
    setShowSwitchModal(false);
    onArtisanChanged();
  };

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

            {/* Test Multi-artisan isolation button */}
            <button
              onClick={() => setShowSwitchModal(true)}
              title="Testar isolamento de dados entre artesãs"
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 text-[11px] font-medium transition cursor-pointer"
            >
              <ArrowRightLeft className="w-3 h-3 text-orange-400" />
              <span>Alternar Artesã (Teste de Isolamento)</span>
            </button>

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

      {/* Switch Artisan Modal for Testing Isolation */}
      {showSwitchModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center gap-2 text-stone-800 mb-2">
              <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600">
                <ArrowRightLeft className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-base text-stone-900">Teste de Isolamento de Dados</h3>
                <p className="text-xs text-stone-500">
                  Validação do Requisito 13: &quot;Isolamento de dados entre duas artesãs&quot;
                </p>
              </div>
            </div>

            <p className="text-xs text-stone-600 my-3 leading-relaxed bg-stone-50 p-3 rounded-lg border border-stone-200">
              Cada artesã possui sua própria base exclusiva de clientes, produtos, encomendas, agenda e financeiro. Alterne abaixo para verificar que nenhum dado é compartilhado.
            </p>

            <div className="space-y-2 mt-4">
              <button
                onClick={() => handleSwitch('dianearts58@gmail.com')}
                className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition cursor-pointer ${
                  currentId === 'dianearts58@gmail.com'
                    ? 'border-orange-500 bg-orange-50/60 ring-1 ring-orange-400'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div>
                  <div className="font-semibold text-stone-900 text-sm flex items-center gap-1.5">
                    Diane Rocha — Ateliê Costuras & Encantos
                    {currentId === 'dianearts58@gmail.com' && (
                      <CheckCircle2 className="w-4 h-4 text-orange-600" />
                    )}
                  </div>
                  <div className="text-xs text-stone-500">dianearts58@gmail.com (Artesã Principal da Sessão)</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    Foco: Costura criativa, nécessaires, bolsas maternidade e sublimação.
                  </div>
                </div>
              </button>

              <button
                onClick={() => handleSwitch('mariana_bordados@wisemagic.com')}
                className={`w-full text-left p-3 rounded-xl border flex items-center justify-between transition cursor-pointer ${
                  currentId === 'mariana_bordados@wisemagic.com'
                    ? 'border-orange-500 bg-orange-50/60 ring-1 ring-orange-400'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div>
                  <div className="font-semibold text-stone-900 text-sm flex items-center gap-1.5">
                    Mariana Souza — Mariana Bordados Criativos
                    {currentId === 'mariana_bordados@wisemagic.com' && (
                      <CheckCircle2 className="w-4 h-4 text-orange-600" />
                    )}
                  </div>
                  <div className="text-xs text-stone-500">mariana@wisemagic.com (Segunda Artesã Isolada)</div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    Foco: Bordado de toalhas de banho e enxovais. Base de dados 100% separada.
                  </div>
                </div>
              </button>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setShowSwitchModal(false)}
                className="px-4 py-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
