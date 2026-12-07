import React, { useState, useRef } from 'react';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import {
  Order,
  Product,
  Client,
  ProductionStatus,
  ArtisanProfile,
} from '../types';
import { formatPhone } from '../utils/phoneMask';
import { compressImageFile } from '../utils/imageCompressor';
import {
  Package,
  Search,
  Plus,
  Eye,
  CheckCircle,
  Clock,
  DollarSign,
  Calendar,
  AlertTriangle,
  User,
  Phone,
  MapPin,
  Printer,
  X,
  CreditCard,
  MessageCircle,
  Trash2,
  Edit,
  Sparkles,
  Camera,
  Upload,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';

interface OrdersViewProps {
  orders: Order[];
  products: Product[];
  clients: Client[];
  profile?: ArtisanProfile | null;
  activeOrderId?: string | null;
  onClearActiveOrder?: () => void;
  onCreateOrder: (order: any) => Promise<void>;
  onUpdateOrder: (id: string, data: any) => Promise<void>;
  onConfirmOrder: (id: string, deliveryDate?: string) => Promise<void>;
  onAddPayment: (id: string, payment: any) => Promise<void>;
  onDeleteOrder: (id: string) => Promise<void>;
  onOpenReceipt: (order: Order) => void;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  orders,
  products,
  clients,
  profile,
  activeOrderId,
  onClearActiveOrder,
  onCreateOrder,
  onUpdateOrder,
  onConfirmOrder,
  onAddPayment,
  onDeleteOrder,
  onOpenReceipt,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(
    activeOrderId ? orders.find((o) => o.id === activeOrderId) || null : null
  );

  React.useEffect(() => {
    if (activeOrderId) {
      const match = orders.find((o) => o.id === activeOrderId);
      if (match) {
        setSelectedOrder(match);
      }
    }
  }, [activeOrderId, orders]);

  // Modal states
  const [showNewModal, setShowNewModal] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [printingOrder, setPrintingOrder] = useState<Order | null>(null);
  const [paymentModalOrder, setPaymentModalOrder] = useState<Order | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<string>('Pix');
  const [paymentNote, setPaymentNote] = useState<string>('Pagamento parcial / sinal');

  // Confirmation modal (allows setting delivery date before confirming)
  const [confirmingOrder, setConfirmingOrder] = useState<Order | null>(null);
  const [confirmedDeliveryDate, setConfirmedDeliveryDate] = useState('2026-10-20');
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);

  // Form state for creating/editing orders
  const [formClientName, setFormClientName] = useState('');
  const [formClientPhone, setFormClientPhone] = useState('');
  const [formClientAddress, setFormClientAddress] = useState('');
  const [formDeliveryDate, setFormDeliveryDate] = useState('2026-10-18');
  const [formOrderDate, setFormOrderDate] = useState('2026-10-12');
  const [formSelectedProductId, setFormSelectedProductId] = useState('');
  const [formItemName, setFormItemName] = useState('');
  const [formQuantity, setFormQuantity] = useState(1);
  const [formUnitPrice, setFormUnitPrice] = useState(0);
  const [formVariation, setFormVariation] = useState('');
  const [formCustomNotes, setFormCustomNotes] = useState('');
  const [formPhoto, setFormPhoto] = useState('');
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [formDiscount, setFormDiscount] = useState(0);
  const [formShipping, setFormShipping] = useState(0);
  const [formDepositPaid, setFormDepositPaid] = useState(0);
  const [formNotes, setFormNotes] = useState('');
  const [formStatus, setFormStatus] = useState<ProductionStatus>('Encomenda confirmada');
  const [showOrderProductPicker, setShowOrderProductPicker] = useState(false);

  // Helper para obter a foto correta da encomenda:
  // 1. Foto customizada da encomenda / item
  // 2. Reconhecimento automático do produto no catálogo (por ID ou por nome, ex: "pano de prato")
  // 3. Fallback apenas se não encontrar no catálogo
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

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsCompressingPhoto(true);
      const compressed = await compressImageFile(file, 1000, 0.82);
      setFormPhoto(compressed);
    } catch (err) {
      console.error('Erro ao comprimir imagem:', err);
    } finally {
      setIsCompressingPhoto(false);
      // Reset input value so the same file can be selected again if desired
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const pendingConfirmOrders = orders.filter(
    (o) => o.productionStatus === 'Aguardando confirmação' || o.productionStatus === 'Novo pedido'
  );

  // Filter logic
  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.clientName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      o.items.some((it) => it.name.toLowerCase().includes(searchTerm.toLowerCase()));

    if (!matchesSearch) return false;
    if (statusFilter === 'all') return true;
    if (statusFilter === 'Aguardando confirmação') {
      return o.productionStatus === 'Aguardando confirmação' || o.productionStatus === 'Novo pedido';
    }
    return o.productionStatus === statusFilter;
  });

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const resetForm = () => {
    setFormClientName('');
    setFormClientPhone('');
    setFormClientAddress('');
    setFormDeliveryDate('2026-10-18');
    setFormOrderDate('2026-10-12');
    setFormSelectedProductId('');
    setFormItemName('');
    setFormQuantity(1);
    setFormUnitPrice(0);
    setFormVariation('');
    setFormCustomNotes('');
    setFormPhoto('');
    setFormDiscount(0);
    setFormShipping(0);
    setFormDepositPaid(0);
    setFormNotes('');
    setFormStatus('Encomenda confirmada');
    setEditingOrder(null);
  };

  const openNewOrderModal = () => {
    resetForm();
    setShowNewModal(true);
  };

  const openEditModal = (order: Order) => {
    setEditingOrder(order);
    setFormClientName(order.clientName);
    setFormClientPhone(formatPhone(order.clientPhone));
    setFormClientAddress(order.clientAddress);
    setFormDeliveryDate(order.deliveryDate);
    setFormOrderDate(order.orderDate);
    const item = order.items[0];
    if (item) {
      setFormItemName(item.name);
      setFormQuantity(item.quantity);
      setFormUnitPrice(item.unitPrice);
      setFormVariation(item.selectedVariation || '');
      setFormCustomNotes(item.customizationNotes || '');
    }
    const detectedPhoto = getOrderPhoto(order);
    setFormPhoto(
      detectedPhoto && !detectedPhoto.includes('photo-1544816155-12df9643f363')
        ? detectedPhoto
        : ''
    );
    setFormDiscount(order.discount);
    setFormShipping(order.shipping);
    setFormDepositPaid(order.depositPaid);
    setFormNotes(order.notes || '');
    setFormStatus(order.productionStatus);
    setShowNewModal(true);
  };

  const handleSelectProduct = (prodId: string) => {
    setFormSelectedProductId(prodId);
    const prod = products.find((p) => p.id === prodId);
    if (prod) {
      setFormItemName(prod.name);
      setFormUnitPrice(prod.promoPrice ?? prod.price);
      const prodPhoto = prod.photo || (prod.photos && prod.photos[0]) || '';
      if (prodPhoto) {
        setFormPhoto(prodPhoto);
      }
      if (prod.variations && prod.variations.length > 0) {
        const defaultVar = prod.variations
          .map((v) => `${v.type}: ${v.options[0] || ''}`)
          .join(' | ');
        setFormVariation(defaultVar);
      }
    }
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const subtotal = formUnitPrice * formQuantity;

    const payload = {
      clientName: formClientName,
      clientPhone: formClientPhone,
      clientAddress: formClientAddress,
      orderDate: formOrderDate,
      deliveryDate: formDeliveryDate,
      productionStatus: formStatus,
      photo: formPhoto || undefined,
      items: [
        {
          productId: formSelectedProductId || undefined,
          name: formItemName || 'Item personalizado',
          photo: formPhoto || undefined,
          quantity: formQuantity,
          unitPrice: formUnitPrice,
          selectedVariation: formVariation,
          customizationNotes: formCustomNotes,
        },
      ],
      subtotal,
      discount: formDiscount,
      shipping: formShipping,
      depositPaid: formDepositPaid,
      notes: formNotes,
      source: editingOrder?.source || 'Manual',
    };

    if (editingOrder) {
      await onUpdateOrder(editingOrder.id, payload);
    } else {
      await onCreateOrder(payload);
    }

    setShowNewModal(false);
    resetForm();
  };

  const handleConfirmOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmingOrder) return;
    await onConfirmOrder(confirmingOrder.id, confirmedDeliveryDate);
    setConfirmingOrder(null);
  };

  const handleConfirmPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalOrder || paymentAmount <= 0) return;
    await onAddPayment(paymentModalOrder.id, {
      amount: paymentAmount,
      method: paymentMethod,
      note: paymentNote,
    });
    setPaymentModalOrder(null);
    setPaymentAmount(0);
  };

  const openWhatsApp = (phoneStr: string, orderId?: string) => {
    const clean = phoneStr.replace(/\D/g, '');
    const msg = orderId
      ? encodeURIComponent(`Olá! Estou entrando em contato sobre a sua encomenda ${orderId} no Meu Ateliê! ✨`)
      : '';
    window.open(`https://wa.me/55${clean}?text=${msg}`, '_blank');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#310B48] tracking-tight">
            Gestão de Encomendas
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-1">
            Controle de pedidos recebidos da loja online, confirmação manual e acompanhamento da produção.
          </p>
        </div>

        <button
          data-action="new-order"
          onClick={openNewOrderModal}
          className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#8219B8] to-[#E615A8] hover:opacity-95 text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Cadastrar Nova Encomenda</span>
        </button>
      </div>

      {/* Banner de Pedidos Aguardando Confirmação */}
      {pendingConfirmOrders.length > 0 && (
        <div className="p-4 rounded-3xl bg-gradient-to-r from-[#F2E5FF] to-white border-2 border-[#E615A8]/50 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#E615A8] text-white flex items-center justify-center font-black shrink-0 animate-pulse">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#310B48]">
                {pendingConfirmOrders.length} pedido{pendingConfirmOrders.length > 1 ? 's' : ''} aguardando confirmação manual da artesã
              </h3>
              <p className="text-xs text-stone-600">
                Pedidos recebidos pela loja virtual. Converse com a cliente no WhatsApp e clique em <strong>Confirmar Encomenda</strong>.
              </p>
            </div>
          </div>

          <button
            onClick={() => setStatusFilter('Aguardando confirmação')}
            className="px-4 py-2 rounded-xl bg-[#E615A8] hover:bg-[#F02BC2] text-white text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
          >
            Filtrar Pedidos Pendentes
          </button>
        </div>
      )}

      {/* Filters and Search */}
      <div className="bg-white p-4 rounded-3xl border border-stone-200/80 shadow-2xs flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por cliente, pedido (#ENC-...) ou produto..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-xl border border-stone-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#BA66F2]/30 focus:border-[#7219B6]"
          />
        </div>

        {/* Status Filter Tabs (Wise Magic colors) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {[
            { id: 'all', label: 'Todas' },
            {
              id: 'Aguardando confirmação',
              label: 'Aguardando Confirmação',
              badge: pendingConfirmOrders.length > 0 ? pendingConfirmOrders.length : undefined,
            },
            { id: 'Encomenda confirmada', label: 'Confirmadas' },
            { id: 'Em produção', label: 'Em Produção' },
            { id: 'Pronto para entrega', label: 'Prontos' },
            { id: 'Entregue', label: 'Entregues' },
            { id: 'Cancelado', label: 'Cancelados' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                statusFilter === tab.id
                  ? 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white shadow-xs'
                  : 'bg-[#F2E5FF]/60 text-[#310B48] hover:bg-[#F2E5FF]'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#E615A8] text-white text-[10px]">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Orders List Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredOrders.length === 0 ? (
          <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-stone-200 p-8">
            <Package className="w-12 h-12 text-[#BA66F2]/40 mx-auto mb-3" />
            <h3 className="font-serif font-bold text-lg text-[#310B48]">
              Nenhuma encomenda encontrada
            </h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
              Não encontramos pedidos com o filtro ou termo pesquisado.
            </p>
          </div>
        ) : (
          filteredOrders.map((ord) => {
            const firstItem = ord.items[0];
            const isAwaiting =
              ord.productionStatus === 'Aguardando confirmação' || ord.productionStatus === 'Novo pedido';
            const isDelivered = ord.productionStatus === 'Entregue';
            const isCanceled = ord.productionStatus === 'Cancelado';

            return (
              <div
                key={ord.id}
                className={`bg-white rounded-3xl border transition flex flex-col justify-between overflow-hidden group shadow-2xs hover:shadow-md ${
                  isAwaiting
                    ? 'border-[#E615A8] ring-1 ring-[#E615A8]/30 bg-gradient-to-b from-[#F2E5FF]/30 to-white'
                    : 'border-stone-200/90 hover:border-[#BA66F2]'
                }`}
              >
                {/* Card Header */}
                <div className="p-4 border-b border-stone-100">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-[#310B48] font-mono">
                          {ord.id}
                        </span>
                        <span className="text-[10px] font-bold text-[#7219B6] bg-[#F2E5FF] px-2 py-0.5 rounded-full border border-[#BA66F2]/20">
                          {ord.source}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-stone-900 mt-1 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-[#E615A8]" />
                        {ord.clientName}
                      </h3>
                      {ord.clientPhone && (
                        <button
                          onClick={() => openWhatsApp(ord.clientPhone, ord.id)}
                          className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1 mt-0.5 hover:underline cursor-pointer"
                        >
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <span>{ord.clientPhone}</span>
                          <span className="text-[10px] text-emerald-600">(WhatsApp)</span>
                        </button>
                      )}
                    </div>

                    {/* Status dropdown */}
                    <select
                      value={ord.productionStatus}
                      onChange={(e) =>
                        onUpdateOrder(ord.id, { productionStatus: e.target.value as ProductionStatus })
                      }
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-xl border appearance-none cursor-pointer focus:outline-none ${
                        isAwaiting
                          ? 'bg-[#E615A8] text-white border-[#E615A8]'
                          : isDelivered
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : isCanceled
                          ? 'bg-rose-50 text-rose-800 border-rose-300'
                          : ord.productionStatus === 'Em produção'
                          ? 'bg-[#F2E5FF] text-[#7219B6] border-[#BA66F2]'
                          : 'bg-amber-50 text-amber-800 border-amber-300'
                      }`}
                    >
                      <option value="Aguardando confirmação">Aguardando confirmação</option>
                      <option value="Encomenda confirmada">Encomenda confirmada</option>
                      <option value="Em produção">Em produção</option>
                      <option value="Pronto para entrega">Pronto para entrega</option>
                      <option value="Entregue">Entregue</option>
                      <option value="Cancelado">Cancelado</option>
                    </select>
                  </div>
                </div>

                {/* Card Body */}
                <div className="p-4 space-y-3 flex-1">
                  <div className="flex items-center gap-3">
                    <img
                      src={getOrderPhoto(ord)}
                      alt={firstItem?.name}
                      className="w-14 h-14 rounded-2xl object-cover border border-stone-200 shadow-2xs shrink-0 bg-stone-50"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-xs text-stone-900 leading-tight">
                        {firstItem?.quantity}x {firstItem?.name}
                      </div>
                      {firstItem?.selectedVariation && (
                        <p className="text-[11px] text-stone-500 mt-0.5 truncate">
                          {firstItem.selectedVariation}
                        </p>
                      )}
                      {firstItem?.customizationNotes && (
                        <div className="mt-1 text-[11px] bg-[#F2E5FF] text-[#310B48] px-2 py-0.5 rounded-lg border border-[#BA66F2]/30 inline-block font-medium">
                          &ldquo;{firstItem.customizationNotes}&rdquo;
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Delivery Date */}
                  <div className="flex items-center justify-between text-xs bg-stone-50 p-2.5 rounded-xl border border-stone-100">
                    <span className="text-stone-500 flex items-center gap-1 font-medium">
                      <Calendar className="w-3.5 h-3.5 text-stone-400" />
                      Data de Entrega:
                    </span>
                    <span className="font-bold text-stone-900">
                      {ord.deliveryDate || 'A definir'}
                    </span>
                  </div>

                  {/* Financial Status */}
                  <div className="space-y-1 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-stone-500 font-medium">Total:</span>
                      <span className="font-bold text-stone-900 font-serif">
                        {formatCurrency(ord.total)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-stone-500 font-medium">Sinal / Pago:</span>
                      <span className="font-bold text-emerald-700 font-serif">
                        {formatCurrency(ord.depositPaid)}
                      </span>
                    </div>

                    {ord.balanceDue > 0 && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-amber-700 font-medium">Saldo Pendente:</span>
                        <span className="font-bold text-amber-700 font-serif">
                          {formatCurrency(ord.balanceDue)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Action Banner for Awaiting Confirmation */}
                {isAwaiting && (
                  <div className="px-4 py-2.5 bg-gradient-to-r from-[#F2E5FF] to-white border-t border-[#BA66F2]/20 flex items-center justify-between gap-2">
                    <button
                      onClick={() => {
                        setConfirmingOrder(ord);
                        setConfirmedDeliveryDate(ord.deliveryDate || '2026-10-20');
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] hover:opacity-95 text-white text-xs font-bold shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>CONFIRMAR ENCOMENDA</span>
                    </button>
                  </div>
                )}

                {/* Card Footer with Quick Action Icons */}
                <div className="p-3 bg-stone-50 border-t border-stone-100 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setSelectedOrder(ord)}
                      title="Ver detalhes completos e histórico"
                      className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 transition cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEditModal(ord)}
                      title="Editar encomenda"
                      className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 transition cursor-pointer"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openWhatsApp(ord.clientPhone, ord.id)}
                      title="Conversar pelo WhatsApp"
                      className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-700 transition cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onOpenReceipt(ord)}
                      title="Emitir Recibo"
                      className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 transition cursor-pointer"
                    >
                      <Printer className="w-4 h-4 text-emerald-700" />
                    </button>
                    <button
                      onClick={() => setOrderToDelete(ord)}
                      title="Excluir encomenda"
                      className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {ord.balanceDue > 0 ? (
                    <button
                      onClick={() => {
                        setPaymentModalOrder(ord);
                        setPaymentAmount(ord.balanceDue);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition shadow-2xs cursor-pointer"
                    >
                      <DollarSign className="w-3.5 h-3.5" />
                      <span>Receber Saldo</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-lg flex items-center gap-1">
                      <CheckCircle className="w-3.5 h-3.5" />
                      Quitado
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* MODAL: Confirmar Encomenda Manualmente */}
      {confirmingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 className="font-serif font-bold text-lg text-[#310B48] flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-[#E615A8]" />
                Confirmar Encomenda {confirmingOrder.id}
              </h3>
              <button
                onClick={() => setConfirmingOrder(null)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-stone-600 mb-3 leading-relaxed">
              Você conversou com a cliente <strong>{confirmingOrder.clientName}</strong> no WhatsApp e deseja confirmar a confecção do pedido?
            </p>

            <form onSubmit={handleConfirmOrderSubmit} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-stone-700 block mb-1">
                  Confirme a Data Prevista de Entrega:
                </label>
                <input
                  type="date"
                  required
                  value={confirmedDeliveryDate}
                  onChange={(e) => setConfirmedDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold text-[#7219B6]"
                />
                <span className="text-[11px] text-stone-400 mt-1 block">
                  Ao confirmar, esta data será incluída na sua agenda e no sistema de alarmes automáticos.
                </span>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setConfirmingOrder(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold shadow-md cursor-pointer"
                >
                  Confirmar Encomenda
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Criar / Editar Encomenda */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-stone-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 className="font-serif font-bold text-lg text-[#310B48]">
                {editingOrder ? `Editar Encomenda ${editingOrder.id}` : 'Nova Encomenda Manual'}
              </h3>
              <button
                onClick={() => setShowNewModal(false)}
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="space-y-4 text-xs">
              {/* Cliente */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Nome da Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    value={formClientName}
                    onChange={(e) => setFormClientName(e.target.value)}
                    placeholder="Ex: Maria Silva"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    WhatsApp com DDD *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formClientPhone}
                    onChange={(e) => setFormClientPhone(formatPhone(e.target.value, formClientPhone))}
                    placeholder="(86) 99955-0248"
                    maxLength={15}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Endereço para Entrega
                </label>
                <input
                  type="text"
                  value={formClientAddress}
                  onChange={(e) => setFormClientAddress(e.target.value)}
                  placeholder="Ex: Rua das Flores, 142 - São Paulo - SP"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              {/* Produto */}
              <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-bold text-stone-800">Item da Encomenda</span>
                  {products.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <select
                        onChange={(e) => handleSelectProduct(e.target.value)}
                        value={formSelectedProductId}
                        className="px-2.5 py-1.5 rounded-xl border border-[#BA66F2]/40 bg-white text-xs font-semibold text-[#310B48]"
                      >
                        <option value="">-- Puxar do Catálogo --</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} - R$ {p.price.toFixed(2)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setShowOrderProductPicker(!showOrderProductPicker)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#F2E5FF] hover:bg-[#E615A8] text-[#7219B6] hover:text-white text-xs font-bold border border-[#BA66F2]/30 transition flex items-center gap-1 cursor-pointer"
                        title="Ver fotos das peças para escolher"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>{showOrderProductPicker ? 'Ocultar Fotos' : 'Ver com Fotos'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Galeria de Fotos Rápida para Selecionar Peça */}
                {showOrderProductPicker && products.length > 0 && (
                  <div className="p-3 bg-white rounded-2xl border border-[#BA66F2]/40 space-y-2 animate-in fade-in">
                    <span className="text-[11px] font-bold text-[#310B48] block">
                      Toque na foto para puxar a peça e os dados automaticamente:
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-52 overflow-y-auto pr-1">
                      {products.map((p) => {
                        const isChosen = formSelectedProductId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              handleSelectProduct(p.id);
                              setShowOrderProductPicker(false);
                            }}
                            className={`p-2 rounded-xl border text-left flex flex-col items-center gap-1 transition cursor-pointer ${
                              isChosen
                                ? 'border-[#7219B6] bg-[#F2E5FF]/70 ring-2 ring-[#BA66F2]'
                                : 'border-stone-200 hover:border-stone-400 bg-stone-50/50'
                            }`}
                          >
                            <img
                              src={p.photo || (p.photos && p.photos[0])}
                              alt={p.name}
                              className="w-14 h-14 object-cover rounded-lg border border-stone-200 bg-white"
                            />
                            <span className="text-[11px] font-bold text-stone-800 line-clamp-1 text-center w-full">
                              {p.name}
                            </span>
                            <span className="text-[10px] font-bold text-emerald-700">
                              R$ {p.price.toFixed(2)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Card de Peça Selecionada com Miniatura */}
                {(() => {
                  const selProd = products.find((p) => p.id === formSelectedProductId);
                  if (!selProd) return null;
                  return (
                    <div className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-[#BA66F2]/40 shadow-2xs animate-in fade-in">
                      <img
                        src={selProd.photo || (selProd.photos && selProd.photos[0])}
                        alt={selProd.name}
                        className="w-12 h-12 object-cover rounded-lg border border-stone-200 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-stone-900 truncate">
                            {selProd.name}
                          </span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#F2E5FF] text-[#7219B6]">
                            {selProd.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          Preço no catálogo: <strong className="text-emerald-700">R$ {selProd.price.toFixed(2)}</strong>
                          {selProd.productionDays ? ` • Prazo: ~${selProd.productionDays} dias úteis` : ''}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* Campo: Foto da Encomenda (Puxada do Catálogo ou Enviada Manualmente) */}
                <div className="p-3.5 bg-gradient-to-r from-[#FAF7F2] to-white rounded-2xl border border-[#BA66F2]/30 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-[#7219B6]" />
                      Foto da Encomenda
                    </label>
                    {formPhoto ? (
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-lg flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" /> Foto anexada
                      </span>
                    ) : (
                      <span className="text-[10px] font-medium text-stone-400">
                        Opcional
                      </span>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoUpload}
                  />

                  {formPhoto ? (
                    <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-stone-200 shadow-2xs">
                      <img
                        src={formPhoto}
                        alt="Foto da Encomenda"
                        className="w-16 h-16 object-cover rounded-xl border border-[#BA66F2]/40 shadow-xs shrink-0 bg-stone-50"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-xs font-bold text-stone-900 truncate">
                          {formSelectedProductId ? 'Foto carregada do produto' : 'Foto enviada para a encomenda'}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isCompressingPhoto}
                            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-[#F2E5FF] hover:bg-[#BA66F2]/30 text-[#7219B6] border border-[#BA66F2]/30 transition cursor-pointer flex items-center gap-1"
                          >
                            <Upload className="w-3 h-3" />
                            Trocar Foto
                          </button>
                          <button
                            type="button"
                            onClick={() => setFormPhoto('')}
                            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer flex items-center gap-1"
                          >
                            <Trash2 className="w-3 h-3" />
                            Remover Foto
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isCompressingPhoto}
                        className="w-full py-2.5 px-3 rounded-xl border-2 border-dashed border-[#BA66F2]/40 hover:border-[#7219B6] bg-white hover:bg-[#F2E5FF]/40 text-[#7219B6] text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                      >
                        {isCompressingPhoto ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-[#7219B6]" />
                            Comprimindo e enviando foto...
                          </>
                        ) : (
                          <>
                            <Camera className="w-4 h-4 text-[#7219B6]" />
                            📷 Enviar Foto da Peça (Câmera / Celular / PC)
                          </>
                        )}
                      </button>
                      <p className="text-[10px] text-stone-500 mt-1 leading-tight">
                        Ideal para encomendas especiais ou quando a cliente manda foto de referência pelo WhatsApp.
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Nome do Produto *
                  </label>
                  <input
                    type="text"
                    required
                    value={formItemName}
                    onChange={(e) => setFormItemName(e.target.value)}
                    placeholder="Ex: Bolsa Maternidade Térmica"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-stone-700 block mb-1">
                      Quantidade
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={formQuantity}
                      onChange={(e) => setFormQuantity(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-stone-700 block mb-1">
                      Preço Unitário (R$) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={formUnitPrice}
                      onChange={(e) => setFormUnitPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Variação (Cor / Tamanho / Modelo)
                  </label>
                  <input
                    type="text"
                    value={formVariation}
                    onChange={(e) => setFormVariation(e.target.value)}
                    placeholder="Ex: Cor: Bege Linho | Tamanho: Grande"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
                  />
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Personalização Solicitada (Nome a bordar / tema)
                  </label>
                  <input
                    type="text"
                    value={formCustomNotes}
                    onChange={(e) => setFormCustomNotes(e.target.value)}
                    placeholder='Ex: Nome: "Helena" com raminho dourado'
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
                  />
                </div>
              </div>

              {/* Datas & Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Data do Pedido
                  </label>
                  <input
                    type="date"
                    required
                    value={formOrderDate}
                    onChange={(e) => setFormOrderDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Data de Entrega *
                  </label>
                  <input
                    type="date"
                    required
                    value={formDeliveryDate}
                    onChange={(e) => setFormDeliveryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold text-[#7219B6]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Status de Produção
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as ProductionStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-semibold"
                  >
                    <option value="Aguardando confirmação">Aguardando confirmação</option>
                    <option value="Encomenda confirmada">Encomenda confirmada</option>
                    <option value="Em produção">Em produção</option>
                    <option value="Pronto para entrega">Pronto para entrega</option>
                    <option value="Entregue">Entregue</option>
                    <option value="Cancelado">Cancelado</option>
                  </select>
                </div>
              </div>

              {/* Financeiro — empilha no celular; 3 colunas só no computador. */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Desconto (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formDiscount}
                    onChange={(e) => setFormDiscount(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Frete (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formShipping}
                    onChange={(e) => setFormShipping(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Sinal Pago (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formDepositPaid}
                    onChange={(e) => setFormDepositPaid(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold text-emerald-700"
                  />
                </div>
              </div>

              {/* Total preview */}
              <div className="p-3 bg-[#F2E5FF] rounded-xl border border-[#BA66F2]/30 flex items-center justify-between font-semibold">
                <span>Total Estimado:</span>
                <span className="font-serif font-extrabold text-base text-[#310B48]">
                  {formatCurrency(formUnitPrice * formQuantity - formDiscount + formShipping)}
                </span>
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Observações Gerais
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Informações para a confecção..."
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold shadow-xs cursor-pointer"
                >
                  {editingOrder ? 'Salvar Alterações' : 'Criar Encomenda'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Registrar Pagamento Parcial ou Total */}
      {paymentModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 className="font-serif font-bold text-lg text-stone-900 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-600" />
                Registrar Pagamento
              </h3>
              <button
                onClick={() => setPaymentModalOrder(null)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-stone-600 mb-3">
              Recebimento referente à encomenda{' '}
              <strong className="text-stone-900">{paymentModalOrder.id}</strong> (
              {paymentModalOrder.clientName}).
            </p>

            <form onSubmit={handleConfirmPayment} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Valor Recebido (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(Number(e.target.value))}
                  className="w-full text-base font-bold px-3 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-emerald-800"
                />
                <span className="text-[11px] text-stone-400 mt-0.5 block">
                  Saldo em aberto:{' '}
                  <strong>{formatCurrency(paymentModalOrder.balanceDue)}</strong>
                </span>
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Forma de Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-medium"
                >
                  <option value="Pix">Pix</option>
                  <option value="Cartão de Crédito">Cartão de Crédito</option>
                  <option value="Cartão de Débito">Cartão de Débito</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="Boleto">Boleto</option>
                  <option value="Transferência">Transferência</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Observação
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Ex: Quitação na entrega do produto"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setPaymentModalOrder(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold shadow-xs cursor-pointer"
                >
                  Confirmar Recebimento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Ver Detalhes & Histórico da Encomenda */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#7219B6] bg-[#F2E5FF] px-2.5 py-0.5 rounded-full">
                  Ficha da Encomenda
                </span>
                <h3 className="font-serif font-bold text-xl text-[#310B48] mt-1">
                  {selectedOrder.id}
                </h3>
              </div>
              <button
                onClick={() => {
                  setSelectedOrder(null);
                  if (onClearActiveOrder) onClearActiveOrder();
                }}
                className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Cliente */}
              <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200">
                <h4 className="font-bold text-stone-800 mb-1 flex items-center gap-1.5">
                  <User className="w-4 h-4 text-[#E615A8]" />
                  {selectedOrder.clientName}
                </h4>
                <p className="text-stone-600 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-stone-400" />
                  {selectedOrder.clientPhone}
                </p>
                <p className="text-stone-600 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3 text-stone-400" />
                  {selectedOrder.clientAddress}
                </p>
              </div>

              {/* Itens */}
              <div>
                <h4 className="font-bold text-stone-800 mb-2">Itens Solicitados:</h4>
                {selectedOrder.items.map((it, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl border border-stone-200 flex items-center gap-3 mb-2 bg-stone-50/50"
                  >
                    <img
                      src={getOrderPhoto(selectedOrder)}
                      alt={it.name}
                      className="w-14 h-14 rounded-xl object-cover border border-stone-200 shrink-0 bg-white shadow-2xs"
                    />
                    <div>
                      <div className="font-bold text-stone-900">
                        {it.quantity}x {it.name}
                      </div>
                      {it.selectedVariation && (
                        <p className="text-[11px] text-stone-500">{it.selectedVariation}</p>
                      )}
                      {it.customizationNotes && (
                        <p className="text-[11px] font-semibold text-[#E615A8]">
                          Personalização: &ldquo;{it.customizationNotes}&rdquo;
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagamentos */}
              <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200">
                <div className="flex items-center justify-between font-bold text-emerald-950 mb-2">
                  <span>Pagamentos Realizados:</span>
                  <span className="font-serif">
                    {formatCurrency(selectedOrder.depositPaid)} de{' '}
                    {formatCurrency(selectedOrder.total)}
                  </span>
                </div>
                {selectedOrder.payments.length === 0 ? (
                  <p className="text-stone-500 italic text-[11px]">Nenhum pagamento registrado ainda.</p>
                ) : (
                  <div className="space-y-1">
                    {selectedOrder.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between text-[11px] bg-white p-2 rounded-lg border border-emerald-100"
                      >
                        <div>
                          <strong className="text-emerald-900">{formatCurrency(p.amount)}</strong>{' '}
                          via {p.method}
                          <span className="text-stone-400 block text-[10px]">{p.date} - {p.note}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Histórico */}
              <div>
                <h4 className="font-bold text-stone-800 mb-2">Histórico do Pedido:</h4>
                <div className="space-y-1.5 border-l-2 border-stone-200 pl-3 ml-1 max-h-36 overflow-y-auto">
                  {selectedOrder.history.map((h, i) => (
                    <div key={i} className="text-[11px]">
                      <span className="font-semibold text-stone-700">{h.action}</span>
                      <span className="text-[10px] text-stone-400 block">
                        {new Date(h.timestamp).toLocaleString('pt-BR')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setPrintingOrder(selectedOrder)}
                    className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-sm hover:opacity-95"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Ficha da Encomenda (PDF)</span>
                  </button>

                  <button
                    onClick={() => onOpenReceipt(selectedOrder)}
                    className="px-3.5 py-2 rounded-xl bg-stone-900 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer hover:bg-stone-800"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Emitir Recibo</span>
                  </button>
                </div>

                <button
                  onClick={() => {
                    setSelectedOrder(null);
                    if (onClearActiveOrder) onClearActiveOrder();
                  }}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Impressão da Ficha de Produção / Encomenda em PDF com Logo Oficial */}
      {printingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 mb-6 print:hidden">
              <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
                Ficha da Encomenda para Impressão / PDF
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#310B48] hover:bg-[#21072F] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md transition"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir / Salvar PDF</span>
                </button>
                <button
                  onClick={() => setPrintingOrder(null)}
                  className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Order Sheet */}
            <div id="printable-order" className="space-y-6 text-stone-800 border-2 border-stone-300 p-6 rounded-3xl bg-stone-50/40 text-xs">
              {/* Letterhead with Atelier Logo */}
              <div className="flex items-start justify-between border-b-2 border-[#7219B6] pb-4 gap-4">
                <div className="flex items-center gap-4">
                  {profile?.logo ? (
                    <img
                      src={profile.logo}
                      alt="Logomarca do Ateliê"
                      className="w-20 h-20 object-contain rounded-2xl border-2 border-[#BA66F2]/40 bg-white p-1 shrink-0 shadow-xs"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] text-white font-black text-2xl flex items-center justify-center shrink-0">
                      {profile?.name?.slice(0, 1) || 'A'}
                    </div>
                  )}
                  <div>
                    <h2 className="font-serif font-black text-2xl text-[#310B48] tracking-tight">
                      {profile?.name || 'MEU ATELIÊ'}
                    </h2>
                    <p className="text-sm font-semibold text-stone-700">
                      {profile?.artisanName || 'Diane Rocha'} &bull; Artesã Responsável
                    </p>
                    <p className="text-xs text-stone-600 font-medium">WhatsApp: {profile?.phone}</p>
                    {profile?.address && <p className="text-xs text-stone-500">{profile.address}</p>}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-black uppercase text-xs tracking-wider bg-[#310B48] text-white px-2.5 py-1 rounded-md">
                    FICHA DE PRODUÇÃO
                  </span>
                  <div className="font-mono font-extrabold text-base text-[#7219B6] mt-1">
                    #{printingOrder.id}
                  </div>
                  <div className="text-[11px] text-stone-500 mt-0.5">
                    Data: {printingOrder.orderDate}
                  </div>
                </div>
              </div>

              {/* Client & Delivery Info */}
              <div className="grid grid-cols-2 gap-3 bg-white p-4 rounded-2xl border border-stone-200">
                <div>
                  <span className="font-bold text-stone-400 uppercase text-[10px] block">Cliente:</span>
                  <div className="font-bold text-sm text-[#310B48]">{printingOrder.clientName}</div>
                  <div className="text-stone-600">{printingOrder.clientPhone}</div>
                  {printingOrder.clientAddress && (
                    <div className="text-stone-500 text-[11px] mt-0.5">{printingOrder.clientAddress}</div>
                  )}
                </div>

                <div>
                  <span className="font-bold text-stone-400 uppercase text-[10px] block">Prazo de Entrega:</span>
                  <div className="font-extrabold text-sm text-emerald-800">{printingOrder.deliveryDate}</div>
                  <div className="text-stone-600">Status: <strong>{printingOrder.productionStatus}</strong></div>
                  <div className="text-stone-500 text-[11px]">Origem: {printingOrder.source}</div>
                </div>
              </div>

              {/* Items Table */}
              <div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500 uppercase text-[10px]">
                      <th className="text-left py-2">Item / Descrição da Peça</th>
                      <th className="text-center py-2">Qtd</th>
                      <th className="text-right py-2">Valor Unit.</th>
                      <th className="text-right py-2">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {printingOrder.items.map((it, idx) => {
                      const itemPhoto = getOrderPhoto(printingOrder);
                      return (
                        <tr key={idx}>
                          <td className="py-2.5">
                            <div className="flex items-center gap-3">
                              {itemPhoto && (
                                <img
                                  src={itemPhoto}
                                  alt={it.name}
                                  className="w-12 h-12 rounded-lg object-cover border border-stone-300 shrink-0 bg-stone-50 print:w-14 print:h-14"
                                />
                              )}
                              <div>
                                <div className="font-bold text-stone-900">{it.name}</div>
                                {it.selectedVariation && (
                                  <div className="text-[11px] text-[#7219B6]">Variação: {it.selectedVariation}</div>
                                )}
                                {it.customizationNotes && (
                                  <div className="text-[11px] text-stone-600 italic">
                                    Personalização: &quot;{it.customizationNotes}&quot;
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-2.5 text-center font-bold">{it.quantity}</td>
                          <td className="py-2.5 text-right">{formatCurrency(it.unitPrice)}</td>
                          <td className="py-2.5 text-right font-bold">{formatCurrency(it.unitPrice * it.quantity)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Financial Box */}
              <div className="bg-white p-3.5 rounded-2xl border border-stone-200 max-w-xs ml-auto space-y-1">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatCurrency(printingOrder.subtotal)}</span>
                </div>
                {printingOrder.shipping > 0 && (
                  <div className="flex justify-between">
                    <span>Frete / Entrega:</span>
                    <span>{formatCurrency(printingOrder.shipping)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm text-[#310B48] pt-1 border-t border-stone-100">
                  <span>Total da Encomenda:</span>
                  <span>{formatCurrency(printingOrder.total)}</span>
                </div>
                <div className="flex justify-between text-emerald-800 font-semibold">
                  <span>Total Pago (Sinal):</span>
                  <span>{formatCurrency(printingOrder.depositPaid)}</span>
                </div>
                <div className="flex justify-between text-stone-900 font-bold">
                  <span>Saldo a Receber na Entrega:</span>
                  <span>{formatCurrency(printingOrder.balanceDue)}</span>
                </div>
              </div>

              {/* Footer */}
              <div className="pt-4 border-t border-stone-200 flex justify-between items-end text-[11px] text-stone-500">
                <div>
                  Impressão gerada em {new Date().toLocaleDateString('pt-BR')} &bull; {profile?.name || 'MEU ATELIÊ'}
                </div>
                <div className="text-center min-w-[180px]">
                  <div className="border-b border-stone-400 mb-1"></div>
                  <span>Assinatura da Artesã</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Seguro de Confirmação de Exclusão de Encomenda */}
      <ConfirmDeleteModal
        isOpen={!!orderToDelete}
        title="Excluir Encomenda"
        message="Tem certeza de que deseja excluir esta encomenda do sistema? Os dados e histórico deste pedido serão removidos."
        itemName={orderToDelete ? `Pedido #${orderToDelete.id} - ${orderToDelete.clientName}` : undefined}
        confirmLabel="Sim, Excluir Encomenda"
        onClose={() => setOrderToDelete(null)}
        onConfirm={async () => {
          if (orderToDelete) {
            await onDeleteOrder(orderToDelete.id);
            setOrderToDelete(null);
          }
        }}
      />
    </div>
  );
};
