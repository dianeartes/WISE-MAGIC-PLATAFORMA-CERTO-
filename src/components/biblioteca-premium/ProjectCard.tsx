import React from 'react';
import { ImageIcon, ExternalLink, Sparkles } from 'lucide-react';
import type { Projeto } from './supabaseClient';

export function ProjectCard({
  projeto,
  onSelect,
}: {
  projeto: Projeto;
  onSelect: (projeto: Projeto) => void;
}) {
  return (
    <article
      onClick={() => onSelect(projeto)}
      className="group flex flex-col overflow-hidden rounded-[24px] bg-[#170e28]/85 backdrop-blur-md border border-purple-500/20 shadow-[0_10px_30px_rgba(0,0,0,0.5)] transition-all duration-300 hover:-translate-y-1.5 hover:scale-[1.015] hover:border-pink-500/50 hover:shadow-[0_15px_40px_rgba(236,72,153,0.35)] cursor-pointer"
    >
      <div className="relative block aspect-[4/3] overflow-hidden bg-[#0e071a]">
        {projeto.imagem ? (
          <img
            src={projeto.imagem}
            alt={projeto.nome}
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-108"
          />
        ) : (
          <div className="grid size-full place-items-center bg-[#130922] text-zinc-500">
            <ImageIcon className="size-10 opacity-40" />
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full px-3.5 py-1 text-xs lg:text-sm font-bold text-white bg-gradient-to-r from-[#8B5CF6] to-[#EC4899] shadow-md">
          {projeto.categoria}
        </span>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5 gap-3">
        <div>
          <h3 className="text-base sm:text-lg lg:text-xl font-bold tracking-tight text-white group-hover:text-pink-300 transition-colors">
            {projeto.nome}
          </h3>
          <p className="line-clamp-2 text-xs sm:text-sm lg:text-base leading-relaxed text-zinc-400 mt-1.5 font-medium">
            {projeto.descricao || "Sem descrição disponível."}
          </p>
        </div>

        <div className="pt-2 border-t border-purple-500/15 flex items-center justify-between text-xs lg:text-sm font-bold text-pink-400 group-hover:text-pink-300">
          <span className="flex items-center gap-1.5">
            <Sparkles className="size-3.5" />
            Ver detalhes e materiais
          </span>
          <ExternalLink className="size-3.5 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
        </div>
      </div>
    </article>
  );
}
