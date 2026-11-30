import React, { useState } from 'react';
import {
  LayoutDashboard,
  PackageCheck,
  ShoppingBag,
  CalendarDays,
  FileSpreadsheet,
  BadgeDollarSign,
  Users,
  Settings,
  Bell,
  Plus,
  Store,
  ExternalLink,
  QrCode,
  Menu,
  X,
  Volume2,
} from 'lucide-react';
import { DeliveryAlert, ArtisanProfile } from '../types';

interface NavbarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
  onNewOrder: () => void;
  onOpenStoreModal: () => void;
  alerts: DeliveryAlert[];
  onViewOrder: (id: string) => void;
  profile: ArtisanProfile | null;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  onSelectTab,
  onNewOrder,
  onOpenStoreModal,
  alerts,
  onViewOrder,
  profile,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [browserNotificationStatus, setBrowserNotificationStatus] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  const requestNotificationPermission = async () => {
    if (typeof Notification !== 'undefined') {
      const perm = await Notification.requestPermission();
      setBrowserNotificationStatus(perm);
      if (perm === 'granted') {
        new Notification('MEU ATELIÊ', {
          body: 'Notificações no navegador ativadas para lembretes de encomendas!',
          icon: profile?.logo || undefined,
        });
      }
    }
  };

  const navItems = [
    { id: 'dashboard', label: 'Início', icon: LayoutDashboard },
    { id: 'orders', label: 'Encomendas', icon: PackageCheck, badge: alerts.length > 0 ? alerts.length : undefined },
    { id: 'catalog', label: 'Loja & Catálogo', icon: ShoppingBag },
    { id: 'agenda', label: 'Minha Agenda', icon: CalendarDays },
    { id: 'quotes', label: 'Orçamentos & Recibos', icon: FileSpreadsheet },
    { id: 'finance', label: 'Financeiro', icon: BadgeDollarSign },
    { id: 'clients', label: 'Clientes', icon: Users },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-stone-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 -ml-2 rounded-lg text-stone-600 hover:bg-stone-100"
              aria-label="Abrir menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              onClick={() => onSelectTab('dashboard')}
              className="flex items-center gap-2.5 text-left group cursor-pointer"
            >
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center text-white shadow-sm ring-2 ring-orange-200 group-hover:scale-105 transition">
                <span className="font-serif font-black text-xl leading-none">A</span>
              </div>
              <div>
                <span className="font-serif font-bold text-lg text-stone-900 tracking-tight block leading-tight">
                  MEU ATELIÊ
                </span>
                <span className="text-[11px] font-medium text-emerald-700 block truncate max-w-[180px] sm:max-w-[220px]">
                  {profile?.name || 'Gestão Profissional'}
                </span>
              </div>
            </button>
          </div>

          {/* Desktop Navigation Tabs */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-orange-50 text-orange-600 shadow-2xs font-bold'
                      : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-orange-600' : 'text-stone-500'}`} />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-orange-600 text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2">
            {/* Quick action: Nova Encomenda */}
            <button
              onClick={onNewOrder}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold shadow-xs hover:shadow transition transform active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span className="hidden sm:inline">Nova Encomenda</span>
            </button>

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                className={`p-2 rounded-xl border transition relative cursor-pointer ${
                  alerts.length > 0
                    ? 'border-orange-300 bg-orange-50/80 text-orange-700 hover:bg-orange-100'
                    : 'border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
                title="Notificações e Lembretes de Entregas"
              >
                <Bell className="w-4 h-4" />
                {alerts.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center ring-2 ring-white">
                    {alerts.length}
                  </span>
                )}
              </button>

              {/* Notification Popover */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-stone-200 py-3 z-50 animate-in fade-in zoom-in-95">
                  <div className="px-4 pb-2 border-b border-stone-100 flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
                        <Bell className="w-4 h-4 text-orange-600" />
                        Lembretes de Entrega
                      </h4>
                      <p className="text-[11px] text-stone-500">
                        {alerts.length === 0
                          ? 'Nenhuma entrega urgente pendente.'
                          : `${alerts.length} alerta${alerts.length > 1 ? 's' : ''} ativo${alerts.length > 1 ? 's' : ''} agora.`}
                      </p>
                    </div>

                    {browserNotificationStatus !== 'granted' && (
                      <button
                        onClick={requestNotificationPermission}
                        className="text-[10px] font-semibold text-emerald-700 hover:text-emerald-800 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200 flex items-center gap-1 cursor-pointer"
                        title="Ativar notificações push no computador/celular"
                      >
                        <Volume2 className="w-3 h-3" />
                        Ativar Push
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-stone-100 px-2 my-1">
                    {alerts.length === 0 ? (
                      <div className="py-6 text-center text-xs text-stone-500">
                        Tudo em dia! Sem encomendas atrasadas ou para entregar nos próximos dias.
                      </div>
                    ) : (
                      alerts.map((al) => (
                        <div
                          key={al.id}
                          className="p-2.5 hover:bg-stone-50 rounded-xl transition cursor-pointer"
                          onClick={() => {
                            onViewOrder(al.orderId);
                            setShowNotifications(false);
                          }}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                al.type === 'overdue'
                                  ? 'bg-rose-100 text-rose-700'
                                  : al.type === 'today'
                                  ? 'bg-orange-100 text-orange-700'
                                  : 'bg-amber-100 text-amber-700'
                              }`}
                            >
                              {al.title}
                            </span>
                            <span className="text-[11px] font-medium text-stone-500">
                              {al.deliveryDate}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-stone-900 leading-tight">
                            {al.clientName}
                          </p>
                          <p className="text-[11px] text-stone-600 truncate">{al.productName}</p>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="px-4 pt-2 border-t border-stone-100 flex items-center justify-between text-xs">
                    <button
                      onClick={() => {
                        onSelectTab('orders');
                        setShowNotifications(false);
                      }}
                      className="text-orange-600 hover:text-orange-700 font-bold"
                    >
                      Ver todas as encomendas &rarr;
                    </button>
                    <button
                      onClick={() => setShowNotifications(false)}
                      className="text-stone-400 hover:text-stone-600"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Store QR / Public Link Button */}
            <button
              onClick={onOpenStoreModal}
              title="Ver link público e QR Code da loja para clientes"
              className="p-2 rounded-xl border border-stone-200 text-stone-700 hover:bg-stone-100 hover:text-orange-600 transition cursor-pointer hidden sm:flex items-center gap-1 text-xs font-semibold"
            >
              <QrCode className="w-4 h-4 text-orange-600" />
              <span>QR Loja</span>
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden py-3 border-t border-stone-100 grid grid-cols-2 gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-2 p-2.5 rounded-xl text-xs font-semibold text-left transition ${
                    isActive
                      ? 'bg-orange-50 text-orange-600 font-bold'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-orange-600' : 'text-stone-500'}`} />
                  <span className="truncate">{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="ml-auto px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-orange-600 text-white">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
};
