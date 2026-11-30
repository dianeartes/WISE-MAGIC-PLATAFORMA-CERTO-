import React from 'react';
import { Ruler, Palette, Images, Play, LucideIcon } from 'lucide-react';
import type { Projeto } from './supabaseClient';

type Acao = { rotulo: string; href: string | null; Icone: LucideIcon };

export function AccessButtons({
  projeto,
  tamanho = "md",
}: {
  projeto: Projeto;
  tamanho?: "md" | "lg";
}) {
  const acoes: Acao[] = [
    { rotulo: "Molde", href: projeto.link_molde, Icone: Ruler },
    { rotulo: "Artes", href: projeto.link_artes, Icone: Palette },
    { rotulo: "Fotos para Divulgação", href: projeto.link_divulgacao, Icone: Images },
    { rotulo: "Vídeo Passo a Passo", href: projeto.link_video, Icone: Play },
  ];

  const altura = tamanho === "lg" ? "h-14 text-base" : "h-12 text-sm";

  return (
    <div className="flex flex-col gap-2.5 w-full">
      {acoes.map(({ rotulo, href, Icone }) =>
        href ? (
          <a
            key={rotulo}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`flex ${altura} w-full items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#1f172e] px-4 font-bold text-white transition-all duration-200 hover:border-pink-500/60 hover:bg-gradient-to-r hover:from-[#8B5CF6] hover:to-[#EC4899] hover:shadow-[0_8px_25px_rgba(236,72,153,0.45)] cursor-pointer`}
          >
            <Icone className="size-4.5 shrink-0 text-pink-400 group-hover:text-white" />
            <span className="truncate">{rotulo}</span>
          </a>
        ) : (
          <span
            key={rotulo}
            className={`flex ${altura} w-full cursor-not-allowed items-center justify-center gap-3 rounded-2xl border border-white/5 bg-[#140c22]/50 px-4 font-semibold text-zinc-500`}
            title="Link não informado"
          >
            <Icone className="size-4.5 shrink-0 opacity-40" />
            <span className="truncate">{rotulo}</span>
          </span>
        ),
      )}
    </div>
  );
}
