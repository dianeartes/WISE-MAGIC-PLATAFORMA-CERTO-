import React, { useState, useEffect } from 'react';
import {
  Menu,
  Bell,
  Plus,
  Sparkles,
  Volume2,
  Check,
} from 'lucide-react';
import { DeliveryAlert, ArtisanProfile } from '../types';
import { api } from '../api';

interface TopHeaderProps {
  onToggleMobileMenu: () => void;
  onNewOrder: () => void;
  alerts: DeliveryAlert[];
  onViewOrder: (id: string) => void;
  profile: ArtisanProfile | null;
  onArtisanChanged: () => void;
  fontSizeLevel?: 'normal' | 'large' | 'xlarge';
  onFontSizeChanged?: (level: 'normal' | 'large' | 'xlarge') => void;
  onBackToWiseMagic?: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  onToggleMobileMenu,
  onNewOrder,
  alerts,
  onViewOrder,
  profile,
  fontSizeLevel: externalFontSize,
  onFontSizeChanged,
  onBackToWiseMagic,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);

  const [browserNotificationStatus, setBrowserNotificationStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  // Active font size scale state
  const [internalFontSize, setInternalFontSize] = useState<'normal' | 'large' | 'xlarge'>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('meu_atelie_font_size') : null;
    if (saved === 'xlarge' || saved === 'large' || saved === 'normal') return saved;
    if (profile?.fontSizePreference) return profile.fontSizePreference;
    return 'large';
  });

  const activeFontSize = externalFontSize || internalFontSize;

  const [fontSizeToast, setFontSizeToast] = useState<string | null>(null);

  useEffect(() => {
    if (externalFontSize) {
      setInternalFontSize(externalFontSize);
    } else if (profile?.fontSizePreference) {
      setInternalFontSize(profile.fontSizePreference);
    }
  }, [externalFontSize, profile?.fontSizePreference]);

  const requestNotificationPermission = async () => {
    if (typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      setBrowserNotificationStatus(perm);
      if (perm === 'granted') {
        new Notification(profile?.name || 'MEU ATELIÊ', {
          body: 'Notificações ativadas para lembretes de encomendas!',
          icon: profile?.logo || undefined,
        });
      }
    }
  };

  const toggleFontSize = async () => {
    let next: 'normal' | 'large' | 'xlarge' = 'large';
    let feedback = '';

    if (activeFontSize === 'normal') {
      next = 'large';
      feedback = 'Letra Grande (A+) ativada!';
    } else if (activeFontSize === 'large') {
      next = 'xlarge';
      feedback = 'Letra Máxima (A++) ativada!';
    } else {
      next = 'normal';
      feedback = 'Letra Normal (A) restaurada!';
    }

    setInternalFontSize(next);
    if (onFontSizeChanged) {
      onFontSizeChanged(next);
    }
    document.documentElement.className = `text-scale-${next}`;
    localStorage.setItem('meu_atelie_font_size', next);

    setFontSizeToast(feedback);
    setTimeout(() => {
      setFontSizeToast(null);
    }, 2800);

    try {
      await api.updateProfile({ fontSizePreference: next });
    } catch (e) {
      // quiet fail, local state already active
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200/90 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-18 flex items-center justify-between gap-4">
        {/* Left: Mobile hamburger & breadcrumb */}
        <div className="flex items-center gap-3.5">
          <button
            onClick={onToggleMobileMenu}
            className="md:hidden flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-black text-xs shadow-md cursor-pointer border border-white/30 shrink-0"
            aria-label="Abrir menu lateral"
            title="Abrir menu de opções"
          >
            <Menu className="w-5 h-5 text-white" />
            <span className="font-extrabold uppercase tracking-wider text-[11px]">Menu</span>
          </button>

          <div className="flex items-center gap-2.5">
            <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F2E5FF] text-[#7219B6] font-bold text-xs border border-[#BA66F2]/30">
              <Sparkles className="w-3.5 h-3.5 text-[#E615A8]" />
              WISE MAGIC
            </span>
            <span className="hidden sm:inline text-stone-400 font-bold">›</span>
            <span className="font-extrabold text-base sm:text-lg text-[#310B48] tracking-tight">
              MEU ATELIÊ
            </span>
            <span className="text-xs sm:text-sm font-bold text-[#7219B6] bg-[#F2E5FF] px-2.5 py-1 rounded-xl border border-[#BA66F2]/30 hidden md:inline">
              {profile?.name || 'Diane Artes'}
            </span>
          </div>

          {onBackToWiseMagic && (
            <button
              onClick={onBackToWiseMagic}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F2E5FF] hover:bg-[#EBD6FF] text-[#7219B6] border border-[#BA66F2]/40 text-xs font-black transition cursor-pointer shadow-xs ml-1"
              title="Voltar ao WiseMagic"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E615A8]" />
              <span className="hidden sm:inline">‹ Voltar ao WiseMagic</span>
              <span className="sm:hidden">‹ WiseMagic</span>
            </button>
          )}
        </div>

        {/* Right Header Actions */}
        <div className="flex items-center gap-2.5">
          {/* Quick Font Size Toggle (A / A+ / A++ Accessibility for PC & Mobile) */}
          <div className="relative">
            <button
              type="button"
              onClick={toggleFontSize}
              className={`px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl border transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs font-sans ${
                activeFontSize === 'xlarge'
                  ? 'border-[#E615A8] bg-[#F2E5FF] text-[#310B48] ring-2 ring-[#E615A8]/50 shadow-xs'
                  : activeFontSize === 'large'
                  ? 'border-[#7219B6] bg-[#F2E5FF]/70 text-[#7219B6] ring-1.5 ring-[#7219B6]/40'
                  : 'border-stone-200 bg-stone-50 hover:bg-[#F2E5FF]/30 text-stone-700 hover:text-[#7219B6]'
              }`}
              title="Ajustar tamanho da letra do sistema para Computador e Celular: Normal (A) -> Grande (A+) -> Máximo (A++)"
            >
              <span
                className={`font-serif font-black ${
                  activeFontSize === 'xlarge'
                    ? 'text-sm sm:text-base text-[#E615A8]'
                    : activeFontSize === 'large'
                    ? 'text-xs sm:text-sm text-[#7219B6]'
                    : 'text-xs sm:text-sm text-stone-600'
                }`}
              >
                {activeFontSize === 'xlarge' ? 'A++' : activeFontSize === 'large' ? 'A+' : 'A'}
              </span>
              <span className="font-extrabold text-xs sm:text-sm tracking-tight">
                {activeFontSize === 'xlarge' ? (
                  <span className="text-[#310B48]">
                    <span className="hidden xs:inline">Letra: </span>Máxima
                  </span>
                ) : activeFontSize === 'large' ? (
                  <span className="text-[#7219B6]">
                    <span className="hidden xs:inline">Letra: </span>Grande
                  </span>
                ) : (
                  <span className="text-stone-600">
                    <span className="hidden xs:inline">Letra: </span>Normal
                  </span>
                )}
              </span>
            </button>

            {/* Floating Confirmation Badge */}
            {fontSizeToast && (
              <div className="absolute top-full mt-2 right-0 z-50 whitespace-nowrap bg-[#310B48] text-white text-xs font-bold px-3 py-1.5 rounded-xl shadow-2xl border border-white/20 flex items-center gap-1.5 animate-in fade-in slide-in-from-top-1">
                <Check className="w-3.5 h-3.5 text-emerald-400 stroke-[3]" />
                <span>{fontSizeToast}</span>
              </div>
            )}
          </div>

          {/* Active Artisan Identity Badge */}
          <div className="hidden lg:flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl bg-[#F2E5FF]/50 border border-[#BA66F2]/25">
            {profile?.logo ? (
              <img
                src={profile.logo}
                alt={profile.name}
                className="w-8 h-8 rounded-xl object-cover ring-1 ring-[#BA66F2]/50 bg-white"
              />
            ) : (
              <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] flex items-center justify-center text-white font-bold text-sm">
                {profile?.name?.slice(0, 1) || 'D'}
              </div>
            )}
            <div className="text-left">
              <span className="text-xs font-bold text-[#310B48] block leading-tight">
                {profile?.name || 'Diane Artes'}
              </span>
              <span className="text-[11px] text-stone-500 block leading-none">
                {profile?.artisanName || 'Diane Rocha'}
              </span>
            </div>
          </div>

          {/* + Nova Encomenda button (Wise Magic gradient, comfortable font size) */}
          <button
            onClick={onNewOrder}
            className="flex items-center gap-2 px-4.5 py-2.5 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#8219B8] to-[#E615A8] hover:opacity-95 text-white text-sm font-bold shadow-md hover:shadow-lg transition transform active:scale-95 cursor-pointer"
          >
            <Plus className="w-4.5 h-4.5 stroke-[2.5]" />
            <span className="hidden xs:inline">Nova Encomenda</span>
          </button>

          {/* Notification Bell */}
          <div className="relative">
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className={`p-2.5 rounded-2xl border transition relative cursor-pointer ${
                alerts.length > 0
                  ? 'border-[#E615A8] bg-[#F2E5FF] text-[#7219B6] hover:bg-[#F2E5FF]/80'
                  : 'border-stone-200 text-stone-600 hover:bg-stone-100'
              }`}
              title="Notificações e Alarmes de Entrega"
            >
              <Bell className="w-5 h-5" />
              {alerts.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-[#E615A8] text-white text-xs font-black w-5 h-5 rounded-full flex items-center justify-center ring-2 ring-white">
                  {alerts.length}
                </span>
              )}
            </button>

            {/* Notification Popover */}
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-3xl shadow-2xl border border-stone-200 py-3.5 z-50 animate-in fade-in zoom-in-95">
                <div className="px-4 pb-3 border-b border-stone-100 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-base text-[#310B48] flex items-center gap-2">
                      <Bell className="w-4.5 h-4.5 text-[#E615A8]" />
                      Lembretes & Alarmes
                    </h4>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {alerts.length === 0
                        ? 'Nenhuma entrega urgente pendente.'
                        : `${alerts.length} alerta${alerts.length > 1 ? 's' : ''} ativo${alerts.length > 1 ? 's' : ''}.`}
                    </p>
                  </div>

                  {browserNotificationStatus !== 'granted' && (
                    <button
                      onClick={requestNotificationPermission}
                      className="text-xs font-bold text-[#7219B6] bg-[#F2E5FF] px-2.5 py-1.5 rounded-xl border border-[#BA66F2]/30 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Ativar Push
                    </button>
                  )}
                </div>

                <div className="max-h-80 overflow-y-auto divide-y divide-stone-100 px-2 my-1">
                  {alerts.length === 0 ? (
                    <div className="py-8 text-center text-sm text-stone-500">
                      Tudo em dia! Sem encomendas atrasadas ou para entregar nos próximos dias.
                    </div>
                  ) : (
                    alerts.map((al) => (
                      <div
                        key={al.id}
                        className="p-3 hover:bg-[#F2E5FF]/40 rounded-2xl transition cursor-pointer"
                        onClick={() => {
                          onViewOrder(al.orderId);
                          setShowNotifications(false);
                        }}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                              al.type === 'overdue'
                                ? 'bg-rose-100 text-rose-700'
                                : al.type === 'today'
                                ? 'bg-[#E615A8] text-white'
                                : 'bg-[#F2E5FF] text-[#7219B6] border border-[#BA66F2]/30'
                            }`}
                          >
                            {al.title}
                          </span>
                          <span className="text-xs font-semibold text-stone-500">
                            {al.deliveryDate}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-stone-900 leading-tight">
                          {al.clientName}
                        </p>
                        <p className="text-xs text-stone-600 truncate mt-0.5">{al.productName}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="px-4 pt-2.5 border-t border-stone-100 flex items-center justify-between text-xs font-semibold">
                  <button
                    onClick={() => setShowNotifications(false)}
                    className="text-stone-400 hover:text-stone-600 cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
