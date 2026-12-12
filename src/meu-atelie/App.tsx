import React, { useState, useEffect, useCallback, useRef } from 'react';
import { api, getActiveArtisanId } from './api';
import {
  ArtisanProfile,
  Product,
  Client,
  Order,
  AgendaTask,
  Quote,
  FinanceSummary,
  DeliveryAlert,
  TechSheetItem,
} from './types';

// Components
import { Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { DeliveryAlarmBanner } from './components/DeliveryAlarmBanner';
import { StoreQrModal } from './components/StoreQrModal';
import { ReceiptModal } from './components/ReceiptModal';
import { TutorialPdfModal } from './components/TutorialPdfModal';

// Views
import { DashboardView } from './views/DashboardView';
import { OrdersView } from './views/OrdersView';
import { CatalogView } from './views/CatalogView';
import { AgendaView } from './views/AgendaView';
import { QuotesView } from './views/QuotesView';
import { FinanceView } from './views/FinanceView';
import { ClientsView } from './views/ClientsView';
import { TechSheetsView } from './views/TechSheetsView';
import { SettingsView } from './views/SettingsView';
import { StorefrontView } from './views/StorefrontView';

export interface MeuAtelieAppProps {
  onBackToWiseMagic?: () => void;
  /**
   * Vitrine pública sem login/assinatura: mostra SÓ a loja, sem botão nem
   * caminho para o painel do ateliê. O App da plataforma liga isso quando
   * abre ?loja sem sessão ou sem assinatura ativa.
   */
  storefrontOnly?: boolean;
}

export default function App({ onBackToWiseMagic, storefrontOnly = false }: MeuAtelieAppProps = {}) {
  // Check if initial URL is customer storefront (supports ?loja=slug, ?atelie=slug, or /loja/slug)
  const urlParams = new URLSearchParams(window.location.search);
  const pathParts = window.location.pathname.split('/').filter(Boolean);
  const pathSlug =
    pathParts[0] === 'loja' && pathParts[1]
      ? pathParts[1]
      : pathParts.length === 1 && !pathParts[0].includes('.') && pathParts[0] !== 'api'
      ? pathParts[0]
      : null;
  const lojaSlugParam = urlParams.get('loja') || urlParams.get('atelie') || pathSlug;
  const initialMode = storefrontOnly || urlParams.get('mode') === 'loja' || Boolean(lojaSlugParam);
  const urlArtisanParam = lojaSlugParam || urlParams.get('artisan') || urlParams.get('artisanId') || undefined;

  const [isStorefrontMode, setIsStorefrontMode] = useState(initialMode);
  const [currentTab, setCurrentTab] = useState<string>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Core artisan state
  const [profile, setProfile] = useState<ArtisanProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tasks, setTasks] = useState<AgendaTask[]>([]);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [finance, setFinance] = useState<FinanceSummary | null>(null);
  const [alerts, setAlerts] = useState<DeliveryAlert[]>([]);
  const [techSheets, setTechSheets] = useState<TechSheetItem[]>([]);

  // Navigation & Modal triggers
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [showStoreModal, setShowStoreModal] = useState(false);
  const [showTutorialModal, setShowTutorialModal] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);

  // Global font scale preference state
  const [fontSizeLevel, setFontSizeLevel] = useState<'normal' | 'large' | 'xlarge'>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('meu_atelie_font_size') : null;
    if (saved === 'xlarge' || saved === 'large' || saved === 'normal') return saved;
    return 'large';
  });

  useEffect(() => {
    document.documentElement.className = `text-scale-${fontSizeLevel}`;
    localStorage.setItem('meu_atelie_font_size', fontSizeLevel);
  }, [fontSizeLevel]);

  // A tela de "Sincronizando" só aparece na primeira entrada. Nas
  // recargas seguintes (salvar perfil, produto, imagem gerada etc.) os
  // dados atualizam por baixo, sem trocar a tela: se mostrasse o
  // carregando de novo, a tela aberta desmontava e qualquer ferramenta
  // aberta nela (ex.: Criar Banner e Fotos) fechava sozinha no meio do
  // uso, piscando e voltando para o início da loja.
  const loadedOnceRef = useRef(false);

  // Fetch all artisan data from backend
  const loadAllData = useCallback(async () => {
    try {
      if (!loadedOnceRef.current) setLoading(true);
      const [
        profileRes,
        productsRes,
        clientsRes,
        ordersRes,
        tasksRes,
        quotesRes,
        financeRes,
        notificationsRes,
        techSheetsRes,
      ] = await Promise.all([
        api.getProfile(),
        api.getProducts(),
        api.getClients(),
        api.getOrders(),
        api.getTasks(),
        api.getQuotes(),
        api.getFinance(),
        api.getNotifications(),
        api.getTechSheets(),
      ]);

      setProfile(profileRes);
      const savedLocal = localStorage.getItem('meu_atelie_font_size');
      const fontPref = (savedLocal === 'xlarge' || savedLocal === 'large' || savedLocal === 'normal')
        ? (savedLocal as 'normal' | 'large' | 'xlarge')
        : (profileRes?.fontSizePreference || 'large');
      setFontSizeLevel(fontPref);
      document.documentElement.className = `text-scale-${fontPref}`;
      setProducts(productsRes);
      setClients(clientsRes);
      setOrders(ordersRes);
      setTasks(tasksRes);
      setQuotes(quotesRes);
      setFinance(financeRes);
      setAlerts(notificationsRes.alerts || []);
      setTechSheets(techSheetsRes || []);
      loadedOnceRef.current = true;
    } catch (err) {
      console.error('Error loading MEU ATELIÊ data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  // Delivery Alarm action handlers (Requirement 7)
  const handleViewOrder = (orderId: string) => {
    setActiveOrderId(orderId);
    setCurrentTab('orders');
  };

  const handleDismissAlarm = async (orderId: string) => {
    await api.dismissReminder(orderId);
    // Reload alerts
    const notifications = await api.getNotifications();
    setAlerts(notifications.alerts);
  };

  const handleSnoozeAlarm = async (orderId: string) => {
    await api.snoozeReminder(orderId);
    const notifications = await api.getNotifications();
    setAlerts(notifications.alerts);
  };

  const handleMarkOrderDelivered = async (orderId: string) => {
    await api.updateOrder(orderId, { productionStatus: 'Entregue' });
    await loadAllData();
  };

  // Orders handlers
  const handleCreateOrder = async (orderData: any) => {
    await api.createOrder(orderData);
    await loadAllData();
  };

  const handleUpdateOrder = async (id: string, orderData: any) => {
    await api.updateOrder(id, orderData);
    await loadAllData();
  };

  const handleConfirmOrder = async (id: string, deliveryDate?: string) => {
    await api.confirmOrder(id, deliveryDate);
    await loadAllData();
  };

  const handleAddPayment = async (id: string, paymentData: any) => {
    await api.addPayment(id, paymentData);
    await loadAllData();
  };

  const handleDeleteOrder = async (id: string) => {
    await api.deleteOrder(id);
    await loadAllData();
  };

  // Products handlers
  const handleCreateProduct = async (productData: Partial<Product>) => {
    await api.createProduct(productData);
    await loadAllData();
  };

  const handleUpdateProduct = async (id: string, productData: Partial<Product>) => {
    await api.updateProduct(id, productData);
    await loadAllData();
  };

  const handleDuplicateProduct = async (id: string) => {
    await api.duplicateProduct(id);
    await loadAllData();
  };

  const handleDeleteProduct = async (id: string) => {
    await api.deleteProduct(id);
    await loadAllData();
  };

  // Agenda handlers
  const handleCreateTask = async (taskData: Partial<AgendaTask>) => {
    await api.createTask(taskData);
    await loadAllData();
  };

  const handleToggleTask = async (id: string) => {
    await api.toggleTask(id);
    await loadAllData();
  };

  const handleDeleteTask = async (id: string) => {
    await api.deleteTask(id);
    await loadAllData();
  };

  // Quotes handlers
  const handleCreateQuote = async (quoteData: Partial<Quote>) => {
    await api.createQuote(quoteData);
    await loadAllData();
  };

  const handleUpdateQuote = async (id: string, quoteData: Partial<Quote>) => {
    await api.updateQuote(id, quoteData);
    await loadAllData();
  };

  const handleConvertToOrder = async (id: string) => {
    const res = await api.convertQuoteToOrder(id);
    await loadAllData();
    if (res.order) {
      setActiveOrderId(res.order.id);
      setCurrentTab('orders');
    }
  };

  const handleDeleteQuote = async (id: string) => {
    await api.deleteQuote(id);
    await loadAllData();
  };

  // Clients handlers
  const handleCreateClient = async (clientData: Partial<Client>) => {
    await api.createClient(clientData);
    await loadAllData();
  };

  const handleUpdateClient = async (id: string, clientData: Partial<Client>) => {
    await api.updateClient(id, clientData);
    await loadAllData();
  };

  const handleDeleteClient = async (id: string) => {
    await api.deleteClient(id);
    await loadAllData();
  };

  // Tech Sheets (Ficha Técnica) handlers
  const handleAddMaterial = async (materialData: Partial<TechSheetItem>) => {
    await api.createTechSheet(materialData);
    const updated = await api.getTechSheets();
    setTechSheets(updated);
  };

  const handleUpdateMaterial = async (id: string, materialData: Partial<TechSheetItem>) => {
    await api.updateTechSheet(id, materialData);
    const updated = await api.getTechSheets();
    setTechSheets(updated);
  };

  const handleAdjustStock = async (id: string, delta?: number, newStock?: number) => {
    await api.adjustTechSheetStock(id, delta, newStock);
    const updated = await api.getTechSheets();
    setTechSheets(updated);
  };

  const handleDeleteMaterial = async (id: string) => {
    await api.deleteTechSheet(id);
    const updated = await api.getTechSheets();
    setTechSheets(updated);
  };

  // Finance handlers
  const handleAddFinanceEntry = async (entry: Partial<any>) => {
    await api.addFinanceEntry(entry);
    await loadAllData();
  };

  const handleDeleteFinanceEntry = async (id: string) => {
    await api.deleteFinanceEntry(id);
    await loadAllData();
  };

  const handleUpdateProfile = async (profileData: Partial<ArtisanProfile>) => {
    if (profileData.fontSizePreference) {
      setFontSizeLevel(profileData.fontSizePreference);
      document.documentElement.className = `text-scale-${profileData.fontSizePreference}`;
      localStorage.setItem('meu_atelie_font_size', profileData.fontSizePreference);
    }
    const updated = await api.updateProfile(profileData);
    setProfile(updated);
    await loadAllData();
  };

  // Pending confirmation orders count for sidebar badge
  const pendingConfirmCount = orders.filter(
    (o) => o.productionStatus === 'Aguardando confirmação' || o.productionStatus === 'Novo pedido'
  ).length;

  // Render Public Customer Storefront if toggled or URL requested
  if (isStorefrontMode) {
    return (
      <StorefrontView
        // Sem acesso ao painel, não há botão "Voltar ao Painel".
        onBackToAdmin={storefrontOnly ? undefined : () => setIsStorefrontMode(false)}
        artisanIdOverride={urlArtisanParam}
        initialProfile={profile}
      />
    );
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 font-sans antialiased">
      {/* 1. Left Vertical Fixed Sidebar (Wise Magic Official Palette & Exact 8 items) */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={(tab) => {
          setCurrentTab(tab);
          setActiveOrderId(null);
        }}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        pendingConfirmCount={pendingConfirmCount}
        profile={profile}
        onOpenStorefront={() => setIsStorefrontMode(true)}
        onOpenStoreModal={() => setShowStoreModal(true)}
        onOpenTutorial={() => setShowTutorialModal(true)}
        onBackToWiseMagic={onBackToWiseMagic}
      />

      {/* 2. Main Right Area */}
      <div className="md:pl-72 flex flex-col min-h-screen">
        {/* Top Header with breadcrumb, switcher, + Nova Encomenda and notification bell */}
        <TopHeader
          onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
          onNewOrder={() => {
            setCurrentTab('orders');
            setTimeout(() => {
              const btn = document.querySelector('[data-action="new-order"]');
              if (btn) (btn as HTMLButtonElement).click();
            }, 80);
          }}
          alerts={alerts}
          onViewOrder={handleViewOrder}
          profile={profile}
          onArtisanChanged={loadAllData}
          fontSizeLevel={fontSizeLevel}
          onFontSizeChanged={(lvl) => setFontSizeLevel(lvl)}
          onBackToWiseMagic={onBackToWiseMagic}
        />

        {/* Automatic Delivery Alarm Banner (Section 7) */}
        <DeliveryAlarmBanner
          alerts={alerts}
          onViewOrder={handleViewOrder}
          onDismiss={handleDismissAlarm}
          onSnooze={handleSnoozeAlarm}
          onMarkDelivered={handleMarkOrderDelivered}
        />

        {/* Main Body Content */}
        <main className="flex-1 max-w-[96%] xl:max-w-[1720px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          {loading ? (
            <div className="py-24 text-center">
              <div className="w-10 h-10 border-3 border-[#E615A8] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs font-semibold text-stone-500">
                Sincronizando dados do Meu Ateliê...
              </p>
            </div>
          ) : (
            <>
              {currentTab === 'dashboard' && (
                <DashboardView
                  orders={orders}
                  finance={finance}
                  products={products}
                  alerts={alerts}
                  profile={profile}
                  onSelectTab={setCurrentTab}
                  onNewOrder={() => {
                    setCurrentTab('orders');
                    setTimeout(() => {
                      const btn = document.querySelector('[data-action="new-order"]');
                      if (btn) (btn as HTMLButtonElement).click();
                    }, 80);
                  }}
                  onViewOrder={handleViewOrder}
                />
              )}

              {currentTab === 'orders' && (
                <OrdersView
                  orders={orders}
                  products={products}
                  clients={clients}
                  profile={profile}
                  activeOrderId={activeOrderId}
                  onClearActiveOrder={() => setActiveOrderId(null)}
                  onCreateOrder={handleCreateOrder}
                  onUpdateOrder={handleUpdateOrder}
                  onConfirmOrder={handleConfirmOrder}
                  onAddPayment={handleAddPayment}
                  onDeleteOrder={handleDeleteOrder}
                  onOpenReceipt={(order) => setReceiptOrder(order)}
                />
              )}

              {currentTab === 'catalog' && (
                <CatalogView
                  products={products}
                  profile={profile}
                  onCreateProduct={handleCreateProduct}
                  onUpdateProduct={handleUpdateProduct}
                  onDuplicateProduct={handleDuplicateProduct}
                  onDeleteProduct={handleDeleteProduct}
                  onUpdateProfile={handleUpdateProfile}
                  onOpenStoreModal={() => setShowStoreModal(true)}
                  onOpenStorefront={() => setIsStorefrontMode(true)}
                />
              )}

              {currentTab === 'agenda' && (
                <AgendaView
                  tasks={tasks}
                  orders={orders}
                  profile={profile}
                  onCreateTask={handleCreateTask}
                  onToggleTask={handleToggleTask}
                  onDeleteTask={handleDeleteTask}
                  onViewOrder={handleViewOrder}
                  onUpdateProfile={handleUpdateProfile}
                />
              )}

              {currentTab === 'quotes' && (
                <QuotesView
                  quotes={quotes}
                  orders={orders}
                  profile={profile}
                  products={products}
                  onCreateQuote={handleCreateQuote}
                  onUpdateQuote={handleUpdateQuote}
                  onConvertToOrder={handleConvertToOrder}
                  onDeleteQuote={handleDeleteQuote}
                  onViewOrder={handleViewOrder}
                />
              )}

              {currentTab === 'finance' && (
                <FinanceView
                  finance={finance}
                  orders={orders}
                  profile={profile}
                  onAddFinanceEntry={handleAddFinanceEntry}
                  onDeleteFinanceEntry={handleDeleteFinanceEntry}
                />
              )}

              {currentTab === 'clients' && (
                <ClientsView
                  clients={clients}
                  orders={orders}
                  onCreateClient={handleCreateClient}
                  onUpdateClient={handleUpdateClient}
                  onDeleteClient={handleDeleteClient}
                  onViewOrder={handleViewOrder}
                />
              )}

              {currentTab === 'tech-sheets' && (
                <TechSheetsView
                  techSheets={techSheets}
                  products={products}
                  profile={profile}
                  onAddMaterial={handleAddMaterial}
                  onUpdateMaterial={handleUpdateMaterial}
                  onAdjustStock={handleAdjustStock}
                  onDeleteMaterial={handleDeleteMaterial}
                  onUpdateProduct={handleUpdateProduct}
                  onAddProduct={handleCreateProduct}
                />
              )}

              {currentTab === 'settings' && (
                <SettingsView
                  profile={profile}
                  onUpdateProfile={handleUpdateProfile}
                  onArtisanChanged={loadAllData}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* 3. Global Modals */}
      <StoreQrModal
        profile={profile}
        isOpen={showStoreModal}
        onClose={() => setShowStoreModal(false)}
        onOpenStorefront={() => {
          setShowStoreModal(false);
          setIsStorefrontMode(true);
        }}
        onUpdateProfile={handleUpdateProfile}
      />

      <ReceiptModal
        order={receiptOrder}
        profile={profile}
        onClose={() => setReceiptOrder(null)}
      />

      <TutorialPdfModal
        isOpen={showTutorialModal}
        onClose={() => setShowTutorialModal(false)}
        profile={profile}
      />
    </div>
  );
}
