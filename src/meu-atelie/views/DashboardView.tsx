import React from 'react';
import {
  Order,
  FinanceSummary,
  Product,
  DeliveryAlert,
  ArtisanProfile,
} from '../types';
import {
  Package,
  Clock,
  Calendar,
  AlertTriangle,
  BadgeDollarSign,
  TrendingUp,
  CreditCard,
  ShoppingBag,
  Plus,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  FileSpreadsheet,
  Users,
  Eye,
  Check,
} from 'lucide-react';
import { WiseMagicMascot } from '../components/WiseMagicMascot';

interface DashboardViewProps {
  orders: Order[];
  finance: FinanceSummary | null;
  products: Product[];
  alerts: DeliveryAlert[];
  profile: ArtisanProfile | null;
  onSelectTab: (tab: string) => void;
  onNewOrder: () => void;
  onViewOrder: (id: string) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  orders,
  finance,
  products,
  alerts,
  profile,
  onSelectTab,
  onNewOrder,
  onViewOrder,
}) => {
  // Real calculations
  const inProgressOrders = orders.filter((o) => o.productionStatus === 'Em produção');
  const awaitingConfirmationOrders = orders.filter(
    (o) => o.productionStatus === 'Aguardando confirmação' || o.productionStatus === 'Novo pedido'
  );
  const overdueOrders = alerts.filter((a) => a.type === 'overdue');
  const upcomingDeliveries = alerts.filter(
    (a) => a.type === 'critical_2_days' || a.type === 'today'
  );

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  // Identifica a foto correta da peça do pedido:
  // 1. Foto direta do item/pedido (upload ou foto gravada)
  // 2. Reconhecimento automático do produto no catálogo (por ID ou nome, ex: "pano de prato")
  // 3. Fallback apenas se não houver foto cadastrada
  const getOrderPhoto = (order: Order): string => {
    const firstItem = order.items?.[0];
    const candidate = order.photo || firstItem?.photo;

    // Se já tem foto e não é a sacola marrom padrão de placeholder do Unsplash
    if (candidate && !candidate.includes('photo-1544816155-12df9643f363')) {
      return candidate;
    }

    // Busca no catálogo por ID
    if (firstItem?.productId) {
      const matchById = products.find((p) => p.id === firstItem.productId);
      const pPhoto = matchById?.photo || (matchById?.photos && matchById.photos[0]);
      if (pPhoto) return pPhoto;
    }

    // Busca no catálogo por Nome do Produto (ex: "pano de prato", "Pano de Prato")
    if (firstItem?.name) {
      const cleanItemName = firstItem.name.trim().toLowerCase();
      const matchByName = products.find((p) => {
        const cleanProdName = p.name.trim().toLowerCase();
        return (
          cleanProdName === cleanItemName ||
          cleanProdName.includes(cleanItemName) ||
          cleanItemName.includes(cleanProdName)
        );
      });
      const pPhoto = matchByName?.photo || (matchByName?.photos && matchByName.photos[0]);
      if (pPhoto) return pPhoto;
    }

    return (
      candidate ||
      'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=120&q=80'
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* 1. Official Mascot Welcome Banner with Atelier Name */}
      <WiseMagicMascot
        atelierName={profile?.name || 'MEU ATELIÊ'}
        artisanName={profile?.artisanName || 'Artesã'}
      />

      {/* 2. Top Quick Actions Bar with + NOVA ENCOMENDA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-stone-200 shadow-2xs">
        <div>
          <h2 className="font-serif font-bold text-lg sm:text-xl text-[#310B48]">
            Painel de Controle
          </h2>
          <p className="text-xs text-stone-500">
            Resumo em tempo real da produção, financeiro e pedidos da loja.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onNewOrder}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#8219B8] to-[#E615A8] hover:opacity-95 text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition transform active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>+ NOVA ENCOMENDA</span>
          </button>
        </div>
      </div>

      {/* 3. Section: Status de Encomendas & Produção (4 Cards) */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#310B48] flex items-center gap-1.5">
            <Package className="w-4 h-4 text-[#E615A8]" />
            Status das Encomendas
          </h3>
          {awaitingConfirmationOrders.length > 0 && (
            <span className="text-xs font-bold text-[#E615A8] bg-[#F2E5FF] px-2.5 py-1 rounded-full border border-[#BA66F2]/40 animate-pulse">
              ⚡ {awaitingConfirmationOrders.length} pedido{awaitingConfirmationOrders.length > 1 ? 's' : ''} aguardando confirmação manual
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Encomendas em andamento */}
          <div
            onClick={() => onSelectTab('orders')}
            className="bg-white p-5 rounded-3xl border border-stone-200/90 shadow-2xs hover:border-[#BA66F2] hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-stone-700">Em Andamento</span>
              <div className="w-9 h-9 rounded-xl bg-[#F2E5FF] text-[#7219B6] flex items-center justify-center group-hover:scale-110 transition">
                <Package className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-black text-[#310B48] font-serif">
                {inProgressOrders.length}
              </span>
              <span className="text-sm text-stone-500 font-semibold">em produção</span>
            </div>
            <p className="text-xs text-stone-500 mt-1">Peças cortadas ou na confecção</p>
          </div>

          {/* Pedidos aguardando confirmação */}
          <div
            onClick={() => onSelectTab('orders')}
            className={`p-5 rounded-3xl border transition cursor-pointer group ${
              awaitingConfirmationOrders.length > 0
                ? 'bg-gradient-to-br from-[#F2E5FF]/80 to-white border-[#E615A8] ring-2 ring-[#E615A8]/30 shadow-md'
                : 'bg-white border-stone-200/90 hover:border-[#BA66F2] shadow-2xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-stone-800">Aguardando Confirmação</span>
              <div className="w-9 h-9 rounded-xl bg-[#E615A8]/15 text-[#E615A8] flex items-center justify-center group-hover:scale-110 transition font-bold">
                <Clock className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-black text-[#E615A8] font-serif">
                {awaitingConfirmationOrders.length}
              </span>
              <span className="text-sm text-stone-500 font-semibold">novos</span>
            </div>
            <p className="text-xs text-[#7219B6] font-bold mt-1">
              {awaitingConfirmationOrders.length > 0 ? 'Exige confirmação manual!' : 'Nenhum pedido pendente'}
            </p>
          </div>

          {/* Entregas Próximas */}
          <div
            onClick={() => onSelectTab('orders')}
            className="bg-white p-5 rounded-3xl border border-stone-200/90 shadow-2xs hover:border-[#BA66F2] hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-stone-700">Entregas Próximas</span>
              <div className="w-9 h-9 rounded-xl bg-purple-100 text-[#7219B6] flex items-center justify-center group-hover:scale-110 transition">
                <Calendar className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-black text-[#310B48] font-serif">
                {upcomingDeliveries.length}
              </span>
              <span className="text-sm text-stone-500 font-semibold">próximas</span>
            </div>
            <p className="text-xs text-stone-500 mt-1">Prazo nesta semana</p>
          </div>

          {/* Encomendas atrasadas */}
          <div
            onClick={() => onSelectTab('orders')}
            className={`p-5 rounded-3xl border shadow-2xs transition cursor-pointer group ${
              overdueOrders.length > 0
                ? 'bg-rose-50/80 border-rose-400 hover:shadow-md ring-2 ring-rose-200'
                : 'bg-white border-stone-200/90 hover:border-stone-300'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-stone-700">Encomendas Atrasadas</span>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center group-hover:scale-110 transition ${
                  overdueOrders.length > 0 ? 'bg-rose-200 text-rose-800' : 'bg-stone-100 text-stone-400'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
            </div>
            <div className="mt-2.5 flex items-baseline gap-2">
              <span
                className={`text-3xl sm:text-4xl font-black font-serif ${
                  overdueOrders.length > 0 ? 'text-rose-700' : 'text-[#310B48]'
                }`}
              >
                {overdueOrders.length}
              </span>
              <span className="text-sm text-stone-500 font-semibold">atrasadas</span>
            </div>
            <p className="text-xs text-stone-500 mt-1">
              {overdueOrders.length > 0 ? 'Prazo expirado' : 'Nenhum atraso'}
            </p>
          </div>
        </div>
      </div>

      {/* 4. Section: Indicadores Financeiros Reais */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#310B48] flex items-center gap-1.5">
            <BadgeDollarSign className="w-4 h-4 text-[#7219B6]" />
            Movimentação Financeira do Mês
          </h3>
          <button
            onClick={() => onSelectTab('finance')}
            className="text-xs font-bold text-[#E615A8] hover:underline cursor-pointer"
          >
            Ver Detalhes Financeiros &rarr;
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Vendas do mês */}
          <div className="bg-white p-4.5 rounded-3xl border border-stone-200/90 shadow-2xs">
            <span className="text-xs font-semibold text-stone-500 block mb-1">
              Vendas do Mês (Total)
            </span>
            <div className="text-xl sm:text-2xl font-bold text-[#310B48] font-serif">
              {formatCurrency(finance?.totalSalesBilled || 0)}
            </div>
            <p className="text-[10px] text-stone-400 mt-1">Valor nominal das encomendas</p>
          </div>

          {/* Valores efetivamente recebidos */}
          <div className="bg-gradient-to-br from-emerald-50 to-white p-4.5 rounded-3xl border border-emerald-300 shadow-2xs">
            <span className="text-xs font-bold text-emerald-900 block mb-1 flex items-center gap-1">
              <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
              Valores Recebidos (Caixa)
            </span>
            <div className="text-xl sm:text-2xl font-extrabold text-emerald-800 font-serif">
              {formatCurrency(finance?.totalPaymentsReceived || 0)}
            </div>
            <p className="text-[10px] text-emerald-700 font-medium mt-1">Sinais e quitações em mãos</p>
          </div>

          {/* Valores pendentes */}
          <div className="bg-gradient-to-br from-amber-50 to-white p-4.5 rounded-3xl border border-amber-300 shadow-2xs">
            <span className="text-xs font-bold text-amber-900 block mb-1 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              Valores Pendentes
            </span>
            <div className="text-xl sm:text-2xl font-extrabold text-amber-800 font-serif">
              {formatCurrency(finance?.totalPendingReceivable || 0)}
            </div>
            <p className="text-[10px] text-amber-700 font-medium mt-1">Saldos a receber na entrega</p>
          </div>

          {/* Despesas do mês */}
          <div className="bg-gradient-to-br from-rose-50 to-white p-4.5 rounded-3xl border border-rose-300 shadow-2xs">
            <span className="text-xs font-bold text-rose-900 block mb-1 flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-rose-600 rotate-180" />
              Despesas do Mês
            </span>
            <div className="text-xl sm:text-2xl font-extrabold text-rose-800 font-serif">
              {formatCurrency(finance?.totalExpenses || 0)}
            </div>
            <p className="text-[10px] text-rose-700 font-medium mt-1">Custos com tecidos e ateliê</p>
          </div>
        </div>
      </div>

      {/* 5. Recent Orders List & Delivery Notices (Clean, organized) */}
      <div className="bg-white rounded-3xl p-6 border border-stone-200/90 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div>
            <h3 className="font-serif font-bold text-lg text-[#310B48]">
              Encomendas Recentes
            </h3>
            <p className="text-xs text-stone-500">Últimos pedidos registrados no sistema</p>
          </div>
          <button
            onClick={() => onSelectTab('orders')}
            className="text-xs font-bold text-[#E615A8] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Ver todas as encomendas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="py-12 text-center text-xs text-stone-400">
            Nenhuma encomenda cadastrada ainda. Clique em &quot;+ NOVA ENCOMENDA&quot; acima para começar!
          </div>
        ) : (
          <div className="space-y-3">
            {orders.slice(0, 5).map((ord) => {
              const firstItem = ord.items[0];
              const isAwaiting = ord.productionStatus === 'Aguardando confirmação';

              return (
                <div
                  key={ord.id}
                  onClick={() => onViewOrder(ord.id)}
                  className={`flex items-center justify-between p-4 rounded-2xl border transition cursor-pointer ${
                    isAwaiting
                      ? 'bg-[#F2E5FF]/40 border-[#E615A8]/50 hover:border-[#E615A8]'
                      : 'border-stone-100 hover:border-[#BA66F2] hover:bg-stone-50/70'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={getOrderPhoto(ord)}
                      alt={firstItem?.name || 'Encomenda'}
                      className="w-12 h-12 rounded-xl object-cover border border-stone-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-stone-900">{ord.id}</span>
                        <span className="font-semibold text-xs text-[#310B48] truncate">
                          {ord.clientName}
                        </span>
                        {isAwaiting && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-[#E615A8] text-white">
                            Aguardando Confirmação
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-stone-600 truncate mt-0.5">
                        {firstItem?.name || 'Peça Personalizada'}
                      </p>
                      <div className="flex items-center gap-2 text-[11px] text-stone-400 mt-0.5">
                        <span>Entrega: {ord.deliveryDate}</span>
                        <span>&bull;</span>
                        <span className="text-stone-500">{ord.source}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="font-bold text-sm text-[#310B48] font-serif">
                      {formatCurrency(ord.total)}
                    </div>
                    <span
                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md mt-1 ${
                        ord.productionStatus === 'Entregue'
                          ? 'bg-emerald-100 text-emerald-800'
                          : ord.productionStatus === 'Em produção'
                          ? 'bg-[#F2E5FF] text-[#7219B6]'
                          : isAwaiting
                          ? 'bg-pink-100 text-[#E615A8]'
                          : 'bg-stone-100 text-stone-700'
                      }`}
                    >
                      {ord.productionStatus}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
