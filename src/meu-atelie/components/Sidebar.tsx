import React from 'react';
import {
  Home,
  Package,
  ShoppingBag,
  Calendar,
  FileText,
  CircleDollarSign,
  Users,
  ClipboardList,
  Settings,
  Store,
  QrCode,
  X,
  BookOpen,
  ChevronRight,
} from 'lucide-react';
import { WiseMagicLogo } from './WiseMagicLogo';
import { ArtisanProfile } from '../types';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  pendingConfirmCount: number;
  profile: ArtisanProfile | null;
  onOpenStorefront: () => void;
  onOpenStoreModal: () => void;
  onOpenTutorial: () => void;
  onBackToWiseMagic?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpenMobile,
  onCloseMobile,
  pendingConfirmCount,
  profile,
  onOpenStorefront,
  onOpenStoreModal,
  onOpenTutorial,
  onBackToWiseMagic,
}) => {
  // Ordered as requested by user: Início, Clientes, Encomendas, then the rest with Configurações last
  const navItems = [
    {
      id: 'dashboard',
      label: 'Início',
      icon: Home,
      neonColor: '#FF2D92', // Vibrant Hot Pink / Magenta
      glowClass: 'text-[#FF2D92] drop-shadow-[0_0_8px_rgba(255,45,146,0.8)]',
    },
    {
      id: 'clients',
      label: 'Clientes',
      icon: Users,
      neonColor: '#818CF8', // Neon Indigo / Periwinkle
      glowClass: 'text-[#818CF8] drop-shadow-[0_0_8px_rgba(129,140,248,0.8)]',
    },
    {
      id: 'tech-sheets',
      label: 'Ficha Técnica',
      icon: ClipboardList,
      neonColor: '#00D2FF', // Electric Cyan
      glowClass: 'text-[#00D2FF] drop-shadow-[0_0_8px_rgba(0,210,255,0.85)]',
    },
    {
      id: 'orders',
      label: 'Encomendas',
      icon: Package,
      neonColor: '#A855F7', // Bright Violet / Purple
      glowClass: 'text-[#A855F7] drop-shadow-[0_0_8px_rgba(168,85,247,0.8)]',
      badge: pendingConfirmCount > 0 ? `${pendingConfirmCount}` : undefined,
    },
    {
      id: 'catalog',
      label: 'Loja e Catálogo',
      icon: ShoppingBag,
      neonColor: '#F43F5E', // Hot Rose / Magenta
      glowClass: 'text-[#F43F5E] drop-shadow-[0_0_8px_rgba(244,63,94,0.8)]',
    },
    {
      id: 'agenda',
      label: 'Minha Agenda',
      icon: Calendar,
      neonColor: '#00D2FF', // Electric Cyan
      glowClass: 'text-[#00D2FF] drop-shadow-[0_0_8px_rgba(0,210,255,0.85)]',
    },
    {
      id: 'quotes',
      label: 'Orçamentos e Recibos',
      icon: FileText,
      neonColor: '#C084FC', // Light Violet / Neon Lavender
      glowClass: 'text-[#C084FC] drop-shadow-[0_0_8px_rgba(192,132,252,0.8)]',
    },
    {
      id: 'finance',
      label: 'Financeiro',
      icon: CircleDollarSign,
      neonColor: '#E879F9', // Neon Pink
      glowClass: 'text-[#E879F9] drop-shadow-[0_0_8px_rgba(232,121,249,0.8)]',
    },
    {
      id: 'settings',
      label: 'Configurações',
      icon: Settings,
      neonColor: '#FF2D92', // Hot Pink
      glowClass: 'text-[#FF2D92] drop-shadow-[0_0_8px_rgba(255,45,146,0.8)]',
    },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-xs md:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Vertical Lateral Menu matching Menu_Neon_da_WiseMagic */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 sm:w-80 bg-gradient-to-b from-[#13031F] via-[#1A052A] to-[#0F0219] text-white flex flex-col justify-between border-r border-[#7219B6]/30 shadow-2xl transition-transform duration-200 md:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        } overflow-y-auto scrollbar-thin scrollbar-thumb-[#7219B6]/40`}
      >
        <div className="flex flex-col">
          {/* Top Logo Area (Official Wise Magic logo spanning full width edge-to-edge without side gaps) */}
          <div className="relative w-full overflow-hidden border-b border-[#7219B6]/30 bg-[#13031F]">
            <WiseMagicLogo size="full" />

            <button
              onClick={onCloseMobile}
              className="absolute top-2.5 right-2.5 z-20 p-1.5 rounded-full bg-black/50 hover:bg-black/80 text-white/80 hover:text-white md:hidden cursor-pointer shadow-md backdrop-blur-xs"
              aria-label="Fechar menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {onBackToWiseMagic && (
            <div className="px-3.5 pt-3 pb-0">
              <button
                type="button"
                onClick={onBackToWiseMagic}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs sm:text-sm font-extrabold bg-gradient-to-r from-purple-700 via-pink-600 to-fuchsia-600 hover:from-purple-600 hover:to-pink-500 text-white shadow-md shadow-pink-500/20 border border-white/20 transition cursor-pointer"
              >
                <span>‹ Voltar ao WiseMagic</span>
              </button>
            </div>
          )}

          {/* Client Ateliê Card with CIRCLE containing the CLIENT's logo (No arrow) */}
          <div className="p-3.5">
            <div className="bg-[#180528]/85 border border-[#BA66F2]/30 rounded-2xl p-3 flex items-center shadow-md">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {/* Circle: ALWAYS the client's logo (profile.logo) */}
                <div className="w-12 h-12 rounded-full overflow-hidden bg-white ring-2 ring-[#BA66F2] shadow-[0_0_12px_rgba(186,102,242,0.4)] flex items-center justify-center shrink-0">
                  {profile?.logo ? (
                    <img
                      src={profile.logo}
                      alt={profile.name || 'Cliente'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-tr from-[#7219B6] via-[#BA137A] to-[#E615A8] flex items-center justify-center text-white font-extrabold text-base">
                      {profile?.name?.slice(0, 1) || 'A'}
                    </div>
                  )}
                </div>

                {/* Client Atelier Name */}
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] uppercase font-extrabold tracking-widest text-[#BA66F2] block">
                    MEU ATELIÊ
                  </span>
                  <span className="text-sm sm:text-base font-extrabold text-white truncate block">
                    {profile?.name || 'Diane Artes'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Exact Vertical Menu Items (1 to 8) with neon icons and right chevron */}
          <nav className="px-3.5 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-sm sm:text-base font-bold transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-gradient-to-r from-[#BA137A] via-[#E615A8] to-[#FF2D92] text-white shadow-[0_0_20px_rgba(230,21,168,0.55)] border border-white/30 ring-1 ring-white/20'
                      : 'bg-[#160526]/75 hover:bg-[#25083D] text-[#F2E5FF] border border-[#7219B6]/40 hover:border-[#BA66F2]/60 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <Icon
                      className={`w-5 h-5 shrink-0 transition-transform ${
                        isActive
                          ? 'text-white'
                          : item.glowClass
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.badge && (
                      <span className="text-xs font-black px-2 py-0.5 rounded-full bg-[#E615A8] text-white animate-pulse">
                        {item.badge}
                      </span>
                    )}
                    <ChevronRight
                      className={`w-4.5 h-4.5 ${
                        isActive ? 'text-white' : 'text-white/40'
                      }`}
                    />
                  </div>
                </button>
              );
            })}

            {/* Manual & PDF with Passo a Passo pink badge */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  onOpenTutorial();
                  onCloseMobile();
                }}
                className="w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold bg-[#160526]/75 hover:bg-[#25083D] text-[#F2E5FF] border border-[#7219B6]/40 hover:border-[#BA66F2]/60 transition cursor-pointer group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <BookOpen className="w-5 h-5 text-[#C084FC] drop-shadow-[0_0_8px_rgba(192,132,252,0.8)] shrink-0" />
                  <span className="truncate">Manual & PDF</span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] bg-gradient-to-r from-[#E615A8] to-[#FF2D92] text-white px-2.5 py-0.5 rounded-full font-black shadow-xs">
                    Passo a Passo
                  </span>
                  <ChevronRight className="w-4.5 h-4.5 text-white/40 group-hover:text-white transition" />
                </div>
              </button>
            </div>
          </nav>
        </div>

        {/* Bottom Quick Actions (Ver Minha Loja + QR Button) */}
        <div className="p-3.5 pt-4 border-t border-[#7219B6]/25 space-y-2.5 bg-[#0F0219]/90">
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenStorefront}
              className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#BA137A] to-[#E615A8] hover:opacity-95 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-[#BA137A]/30 transition flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4" />
                <span>Ver Minha Loja</span>
              </div>
              <ChevronRight className="w-4 h-4" />
            </button>

            <button
              onClick={onOpenStoreModal}
              title="Link & QR Code da Loja"
              className="p-3 rounded-2xl bg-[#240839] hover:bg-[#340B52] text-[#BA66F2] border border-[#BA66F2]/40 cursor-pointer transition shadow-md flex items-center justify-center shrink-0"
            >
              <QrCode className="w-5 h-5" />
            </button>
          </div>

          <p className="text-[11px] text-center text-[#BA66F2]/70 font-medium tracking-wide">
            Wise Magic &bull; Todos os direitos reservados
          </p>
        </div>
      </aside>
    </>
  );
};
