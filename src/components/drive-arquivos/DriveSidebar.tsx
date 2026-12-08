import React from 'react';
import { LayoutGrid, Folder } from 'lucide-react';

interface DriveSidebarProps {
  categories: { name: string; count: number }[];
  activeCategory: string;
  onSelectCategory: (name: string) => void;
}

// Nome da categoria em formato de título ("Papéis Florais") em vez de
// CAIXA ALTA: os nomes vêm salvos em maiúsculas e, com fonte preta em caixa
// alta, ficavam apertados e cortados. Só muda o que aparece na tela.
export function toTitleCase(value: string): string {
  return value
    .toLowerCase()
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : word))
    .join(' ');
}

export const DriveSidebar: React.FC<DriveSidebarProps> = ({
  categories,
  activeCategory,
  onSelectCategory,
}) => {
  return (
    <aside className="w-full md:w-80 lg:w-[320px] shrink-0 flex flex-col rounded-3xl bg-[#140628]/95 border-2 border-purple-500/30 p-4 sm:p-5 shadow-[0_10px_35px_rgba(0,0,0,0.6)]">
      {/* Header matching Attachment 2 */}
      <div className="flex items-center justify-between gap-3 pb-4 mb-3 border-b border-purple-500/20">
        <h2 className="text-xl sm:text-2xl lg:text-2xl font-black text-white tracking-tight">
          Categorias
        </h2>
        <span className="text-xs lg:text-sm font-semibold text-purple-300/80 shrink-0 whitespace-nowrap">
          {categories.length} opcoes
        </span>
      </div>

      {/* Category List Cards */}
      <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[70vh] pr-1 select-none">
        {categories.map((cat) => {
          const isActive = activeCategory === cat.name;
          const isTudo = cat.name === 'Tudo';

          return (
            <button
              key={cat.name}
              onClick={() => onSelectCategory(cat.name)}
              className={`group flex items-center gap-3.5 p-3 sm:p-3.5 rounded-2xl transition-all duration-200 text-left cursor-pointer border ${
                isActive
                  ? 'bg-gradient-to-r from-[#49166e] to-[#61167d] border-pink-500 text-white shadow-[0_0_20px_rgba(236,72,153,0.45)] ring-1 ring-pink-400'
                  : 'bg-[#220d3d]/90 hover:bg-[#2e1252] border-purple-500/20 text-zinc-300 hover:text-white hover:border-purple-400/50'
              }`}
            >
              {/* Icon Container */}
              <div
                className={`size-12 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                  isActive
                    ? 'bg-gradient-to-br from-[#8B5CF6] to-[#EC4899] text-white shadow-md'
                    : 'bg-[#3b1763] text-purple-300 group-hover:text-pink-300'
                }`}
              >
                {isTudo ? (
                  <LayoutGrid className="size-6" />
                ) : (
                  <Folder className="size-6" />
                )}
              </div>

              {/* Title & File Count */}
              <div className="min-w-0 flex-1">
                <h3
                  className={`text-xs sm:text-sm lg:text-base font-black lg:font-bold tracking-wide lg:tracking-normal uppercase lg:normal-case leading-snug line-clamp-2 lg:line-clamp-none break-words transition-colors ${
                    isActive ? 'text-white' : 'text-zinc-200 group-hover:text-white'
                  }`}
                >
                  {toTitleCase(cat.name)}
                </h3>
                <p className="text-[11px] lg:text-sm font-medium text-purple-300/70 mt-0.5">
                  {cat.count} {cat.count === 1 ? 'arquivo' : 'arquivos'}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
