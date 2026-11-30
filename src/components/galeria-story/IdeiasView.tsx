import React from 'react';
import { Lightbulb, Download } from 'lucide-react';
import { toast } from 'sonner';
import type { Ideia } from './types';
import { downloadMediaUrl } from './storage';

interface IdeiasViewProps {
  ideias: Ideia[];
}

export const IdeiasView: React.FC<IdeiasViewProps> = ({ ideias }) => {
  const baixar = async (i: Ideia) => {
    try {
      const safeName = `${(i.titulo || 'ideia').replace(/[^\w-]+/g, '_')}.jpg`;
      await downloadMediaUrl(i.imagem_url, safeName);
      toast.success('Imagem baixada!');
    } catch {
      toast.error('Erro ao baixar imagem');
    }
  };

  return (
    <div className="w-full px-4 pt-6 sm:px-6 lg:px-10">
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl sc-bg-gradient-brand-soft text-[#ff4fd8]">
          <Lightbulb className="h-5 w-5" />
        </div>
        <h1 className="sc-font-display text-3xl font-bold text-white">Ideias de Story</h1>
      </div>
      <p className="mt-1 text-sm sc-text-muted">Inspirações prontas para você adaptar e postar.</p>

      {ideias.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed sc-border-subtle sc-bg-card/50 p-10 text-center text-sm sc-text-muted">
          Nenhuma inspiração publicada ainda. Em breve novas ideias estarão disponíveis por aqui!
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {ideias.map((i) => (
            <div
              key={i.id}
              className="group relative overflow-hidden rounded-2xl border sc-border-subtle sc-bg-card sc-shadow-card"
            >
              <div className="relative aspect-[9/14]">
                <img
                  src={i.imagem_url}
                  alt={i.titulo}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  loading="lazy"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
                <button
                  type="button"
                  onClick={() => baixar(i)}
                  title="Baixar imagem"
                  className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-full text-white transition cursor-pointer"
                >
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-black/60 backdrop-blur hover:sc-bg-gradient-brand">
                    <Download className="h-4 w-4" />
                  </span>
                </button>
                <div className="absolute inset-x-0 bottom-0 p-3">
                  <div className="text-[10px] font-medium uppercase tracking-wider text-white/70">
                    Ideias de stories
                  </div>
                  <div className="mt-1 sc-font-display text-base font-bold leading-tight text-white drop-shadow-lg">
                    {i.titulo}
                  </div>
                  {i.descricao && (
                    <div className="mt-1 text-[11px] text-white/80">{i.descricao}</div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => baixar(i)}
                className="w-full min-h-[44px] sc-bg-gradient-brand py-2.5 text-xs font-semibold text-white transition hover:opacity-90 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Download className="h-3.5 w-3.5" /> Baixar inspiração
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
