import React from 'react';
import { motion } from 'motion/react';
import {
  Home,
  PlayCircle,
  Store,
  Ruler,
  Palette,
  Calculator,
  Wand2,
  LayoutGrid,
  Scissors,
  FolderArchive,
  ShoppingBag,
  Heart,
  Headphones,
  ChevronRight,
  X,
} from 'lucide-react';
import { ScreenId } from '../types.ts';
import { triggerMagicSparkles } from '../utils/sparkles.ts';

interface SidebarProps {
  activeScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  isOpenMobile: boolean;
  onToggleMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeScreen,
  onSelectScreen,
  isOpenMobile,
  onToggleMobile,
}) => {
  const menuItems: {
    id: ScreenId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
    glowColor: string;
  }[] = [
    {
      id: 'inicio',
      label: 'Início',
      icon: Home,
      iconColor: 'text-[#ff3b8d]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(255,59,141,0.7)]',
    },
    {
      id: 'tutoriais',
      label: 'Tutoriais',
      icon: PlayCircle,
      iconColor: 'text-[#d946ef]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(217,70,239,0.7)]',
    },
    {
      id: 'meu-atelie',
      label: 'Meu Ateliê',
      icon: Store,
      iconColor: 'text-[#f43f5e]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(244,63,94,0.7)]',
    },
    {
      id: 'criar-moldes',
      label: 'Criar Moldes',
      icon: Ruler,
      iconColor: 'text-[#00f0ff]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(0,240,255,0.75)]',
    },
    {
      id: 'criar-estampas',
      label: 'Criar Estampas',
      icon: Palette,
      iconColor: 'text-[#fb7185]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(251,113,133,0.7)]',
    },
    {
      id: 'calcular-preco',
      label: 'Calcular Meu Preço',
      icon: Calculator,
      iconColor: 'text-[#facc15]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(250,204,21,0.75)]',
    },
    {
      id: 'criar-com-ia',
      label: 'Criar com IA',
      icon: Wand2,
      iconColor: 'text-[#c084fc]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(192,132,252,0.75)]',
    },
    {
      id: 'design-divulgacao',
      label: 'Design e Divulgação',
      icon: LayoutGrid,
      iconColor: 'text-[#fb923c]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(251,146,60,0.75)]',
    },
    {
      id: 'papelaria',
      label: 'Papelaria',
      icon: Scissors,
      iconColor: 'text-[#f43f5e]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(244,63,94,0.7)]',
    },
    {
      id: 'drive-arquivos',
      label: 'Drive de Arquivos',
      icon: FolderArchive,
      iconColor: 'text-[#818cf8]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(129,140,248,0.75)]',
    },
    {
      id: 'biblioteca-premium',
      label: 'Biblioteca Premium',
      icon: ShoppingBag,
      iconColor: 'text-[#ec4899]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(236,72,153,0.7)]',
    },
    {
      id: 'meus-favoritos',
      label: 'Meus Favoritos',
      icon: Heart,
      iconColor: 'text-[#ec4899]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(236,72,153,0.7)]',
    },
    {
      id: 'ajuda-suporte',
      label: 'Ajuda e Suporte',
      icon: Headphones,
      iconColor: 'text-[#22d3ee]',
      glowColor: 'drop-shadow-[0_0_8px_rgba(34,211,238,0.75)]',
    },
  ];

  const handleItemClick = (id: ScreenId, e: React.MouseEvent) => {
    triggerMagicSparkles(e);
    onSelectScreen(id);
    if (isOpenMobile) onToggleMobile();
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpenMobile && (
        <div
          onClick={onToggleMobile}
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* Sidebar Container with increased width and vertical extension */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 sm:w-80 lg:w-[320px] xl:w-[350px] 2xl:w-[380px] bg-[#100322] border-r border-[#2d0e52]/60 p-3 sm:p-4 lg:p-4.5 pb-4 sm:pb-5 lg:pb-6 flex flex-col transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top WiseMagic Logo Header - larger and perfectly centered */}
        <div className="flex items-center justify-between px-2 pt-1 pb-3.5 mb-1.5 select-none border-b border-purple-900/30">
          <div
            onClick={(e) => handleItemClick('inicio', e)}
            className="flex items-center cursor-pointer group"
          >
            <img
              src="/images/wisemagic_logo.png"
              alt="WiseMagic"
              className="h-12 sm:h-13 lg:h-[52px] w-auto max-w-[260px] xl:max-w-[290px] object-contain drop-shadow-[0_2px_16px_rgba(247,37,133,0.55)] group-hover:scale-[1.02] transition-transform"
            />
          </div>

          {/* Close button for mobile */}
          <button
            onClick={onToggleMobile}
            className="lg:hidden p-2 rounded-xl bg-white/5 text-purple-200 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Navigation Menu - stretched vertically to reach all the way to the bottom */}
        <nav className="flex-1 overflow-y-auto pr-1 flex flex-col justify-between gap-1.5 sm:gap-2 xl:gap-2.5 py-1 select-none">
          {menuItems.map((item) => {
            const isActive = activeScreen === item.id;
            const Icon = item.icon;

            return (
              <motion.button
                key={item.id}
                whileTap={{ scale: 0.98 }}
                whileHover={{ x: isActive ? 0 : 3 }}
                onClick={(e) => handleItemClick(item.id, e)}
                className={`group relative w-full flex-1 min-h-[50px] sm:min-h-[54px] xl:min-h-[58px] 2xl:min-h-[62px] max-h-[68px] flex items-center justify-between px-4 sm:px-5 py-2.5 sm:py-3 xl:py-3.5 rounded-2xl text-left text-[15.5px] sm:text-[17px] xl:text-[18.5px] 2xl:text-[20px] transition-all duration-200 cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#ea1b75] via-[#f72585] to-[#ff2a85] text-white font-extrabold shadow-[0_0_24px_rgba(247,37,133,0.65)] border border-pink-300/60'
                    : 'bg-[#1d0933]/90 hover:bg-[#280f45] text-[#eae4f5] hover:text-white font-bold border border-[#3e1a66]/40 hover:border-pink-500/30 shadow-[0_2px_8px_rgba(0,0,0,0.25)]'
                }`}
              >
                <div className="flex items-center gap-3.5 sm:gap-4 z-10">
                  <div
                    className={`transition-colors flex items-center justify-center ${
                      isActive ? 'text-white' : `${item.iconColor} ${item.glowColor}`
                    }`}
                  >
                    <Icon className="w-5.5 h-5.5 sm:w-6 sm:h-6 xl:w-[26px] xl:h-[26px]" />
                  </div>
                  <span className="tracking-wide leading-tight">{item.label}</span>
                </div>

                <ChevronRight
                  className={`w-4.5 h-4.5 sm:w-5 sm:h-5 z-10 transition-all ${
                    isActive
                      ? 'text-white translate-x-0.5'
                      : 'text-purple-400/40 group-hover:text-pink-400 group-hover:translate-x-0.5'
                  }`}
                />
              </motion.button>
            );
          })}
        </nav>
      </aside>
    </>
  );
};
