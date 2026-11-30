import React, { useState, useRef } from 'react';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Quote, ArtisanProfile, Product, Order } from '../types';
import {
  FileSpreadsheet,
  Plus,
  Search,
  Printer,
  MessageCircle,
  ArrowRightLeft,
  Trash2,
  Edit,
  Eye,
  CheckCircle,
  Clock,
  DollarSign,
  X,
  FileCheck,
  Send,
  Download,
  BookOpen,
  Camera,
  Upload,
  Loader2,
  Image as ImageIcon,
} from 'lucide-react';
import { generateQuotePdf } from '../utils/pdfExport';
import { formatPhone } from '../utils/phoneMask';
import { compressImageFile } from '../utils/imageCompressor';

interface QuotesViewProps {
  quotes: Quote[];
  orders?: Order[];
  profile: ArtisanProfile | null;
  products: Product[];
  onCreateQuote: (quote: Partial<Quote>) => Promise<void>;
  onUpdateQuote: (id: string, quote: Partial<Quote>) => Promise<void>;
  onConvertToOrder: (id: string) => Promise<void>;
  onDeleteQuote: (id: string) => Promise<void>;
  onViewOrder: (id: string) => void;
}

export const QuotesView: React.FC<QuotesViewProps> = ({
  quotes,
  orders = [],
  profile,
  products,
  onCreateQuote,
  onUpdateQuote,
  onConvertToOrder,
  onDeleteQuote,
  onViewOrder,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [viewingQuote, setViewingQuote] = useState<Quote | null>(null);
  const [quoteToDelete, setQuoteToDelete] = useState<Quote | null>(null);
  const [selectedCatalogProductId, setSelectedCatalogProductId] = useState('');
  const [showQuoteProductPicker, setShowQuoteProductPicker] = useState(false);

  // Form state
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientAddress, setClientAddress] = useState('');
  const [itemName, setItemName] = useState('');
  const [itemQuantity, setItemQuantity] = useState(1);
  const [itemPrice, setItemPrice] = useState(0);
  const [itemNotes, setItemNotes] = useState('');
  const [formPhoto, setFormPhoto] = useState('');
  const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [discount, setDiscount] = useState(0);
  const [shipping, setShipping] = useState(0);
  const [validityDays, setValidityDays] = useState(10);
  const [estimatedDeliveryDays, setEstimatedDeliveryDays] = useState(7);
  const [paymentTerms, setPaymentTerms] = useState(
    '50% de sinal na confirmação e 50% na retirada ou envio (Pix ou Cartão)'
  );
  const [notes, setNotes] = useState('');

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const getQuotePhoto = (q: Quote): string | undefined => {
    const firstItem = q.items?.[0];
    const candidate = q.photo || firstItem?.photo;
    if (candidate && !candidate.includes('photo-1544816155-12df9643f363')) {
      return candidate;
    }
    if (firstItem?.productId) {
      const match = products.find((p) => p.id === firstItem.productId);
      const pPhoto = match?.photo || (match?.photos && match.photos[0]);
      if (pPhoto) return pPhoto;
    }
    if (firstItem?.name) {
      const cleanName = firstItem.name.trim().toLowerCase();
      const match = products.find((p) => {
        const pn = p.name.trim().toLowerCase();
        return pn === cleanName || pn.includes(cleanName) || cleanName.includes(pn);
      });
      const pPhoto = match?.photo || (match?.photos && match.photos[0]);
      if (pPhoto) return pPhoto;
    }
    return candidate;
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsCompressingPhoto(true);
      const compressed = await compressImageFile(file, 1000, 0.82);
      setFormPhoto(compressed);
    } catch (err) {
      console.error('Erro ao comprimir imagem do orçamento:', err);
    } finally {
      setIsCompressingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const filteredQuotes = quotes.filter(
    (q) =>
      q.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      q.clientName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const resetForm = () => {
    setClientName('');
    setClientPhone('');
    setClientAddress('');
    setItemName('');
    setItemQuantity(1);
    setItemPrice(0);
    setItemNotes('');
    setFormPhoto('');
    setDiscount(0);
    setShipping(0);
    setValidityDays(10);
    setEstimatedDeliveryDays(7);
    setNotes('');
    setSelectedCatalogProductId('');
    setShowQuoteProductPicker(false);
  };

  const handleSelectCatalogProduct = (prodId: string) => {
    setSelectedCatalogProductId(prodId);
    const p = products.find((prod) => prod.id === prodId);
    if (p) {
      setItemName(p.name);
      setItemPrice(p.promoPrice ?? p.price);
      setEstimatedDeliveryDays(p.productionDays || 7);
      const prodPhoto = p.photo || (p.photos && p.photos[0]) || '';
      if (prodPhoto) {
        setFormPhoto(prodPhoto);
      }
      if (p.variations && p.variations.length > 0) {
        const defaultVar = p.variations
          .map((v) => `${v.type}: ${v.options[0] || ''}`)
          .join(' | ');
        setItemNotes(defaultVar);
      }
    }
  };

  const handleSaveQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const subtotal = itemPrice * itemQuantity;

    const payload = {
      clientName,
      clientPhone,
      clientAddress,
      photo: formPhoto || undefined,
      items: [
        {
          productId: selectedCatalogProductId || undefined,
          name: itemName,
          photo: formPhoto || undefined,
          quantity: itemQuantity,
          unitPrice: itemPrice,
          notes: itemNotes,
        },
      ],
      subtotal,
      discount,
      shipping,
      validityDays,
      estimatedDeliveryDays,
      paymentTerms,
      notes,
    };

    await onCreateQuote(payload);
    setShowNewModal(false);
    resetForm();
  };

  const handleShareWhatsApp = (quote: Quote) => {
    const cleanPhone = (quote.clientPhone || '').replace(/\D/g, '');
    const lines = [
      `🌸 *ORÇAMENTO ARTESANAL - ${profile?.name || 'MEU ATELIÊ'}*`,
      `📄 *Número:* ${quote.id}`,
      `👤 *Cliente:* ${quote.clientName}`,
      '',
      '🛍️ *Itens:*',
      ...quote.items.map(
        (it) => `• ${it.quantity}x ${it.name} - ${formatCurrency(it.unitPrice * it.quantity)}`
      ),
      '',
      quote.shipping > 0 ? `📦 *Frete:* ${formatCurrency(quote.shipping)}` : '',
      quote.discount > 0 ? `🏷️ *Desconto:* ${formatCurrency(quote.discount)}` : '',
      `💰 *VALOR TOTAL:* ${formatCurrency(quote.total)}`,
      `⏳ *Prazo de Produção:* ~${quote.estimatedDeliveryDays} dias úteis`,
      `📅 *Validade deste Orçamento:* ${quote.validityDays} dias`,
      `💳 *Condições:* ${quote.paymentTerms}`,
      '',
      `Ficamos à disposição para confeccionar com muito amor! ✨`,
    ].filter(Boolean);

    const text = encodeURIComponent(lines.join('\n'));
    window.open(`https://wa.me/55${cleanPhone}?text=${text}`, '_blank');
  };

  const [quotePdfBlobUrl, setQuotePdfBlobUrl] = useState<string | null>(null);
  const [isGeneratingQuotePdf, setIsGeneratingQuotePdf] = useState(false);

  const handleDownloadQuotePdf = () => {
    if (!viewingQuote) return;
    try {
      setIsGeneratingQuotePdf(true);
      const url = generateQuotePdf(viewingQuote, profile);
      setQuotePdfBlobUrl(url);
    } catch (err) {
      console.error('Error generating quote PDF:', err);
    } finally {
      setIsGeneratingQuotePdf(false);
    }
  };

  const handlePrintQuote = () => {
    window.print();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-stone-900 tracking-tight">
            Orçamentos & Recibos
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-1">
            Elabore propostas personalizadas e converta em encomenda com 1 clique quando a cliente aprovar.
          </p>
        </div>

        <button
          onClick={() => {
            resetForm();
            setShowNewModal(true);
          }}
          className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Novo Orçamento</span>
        </button>
      </div>

      {/* Search */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200/80 shadow-xs flex items-center gap-3">
        <Search className="w-4 h-4 text-stone-400" />
        <input
          type="text"
          placeholder="Buscar por cliente ou código do orçamento (#ORC-...)..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full text-xs sm:text-sm focus:outline-none"
        />
      </div>

      {/* Quotes Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredQuotes.length === 0 ? (
          <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-stone-200 p-8">
            <FileSpreadsheet className="w-12 h-12 text-stone-300 mx-auto mb-3" />
            <h3 className="font-serif font-bold text-lg text-stone-800">
              Nenhum orçamento cadastrado
            </h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
              Crie orçamentos profissionais com dados do ateliê, foto das peças, condições e converta em pedido automaticamente.
            </p>
          </div>
        ) : (
          filteredQuotes.map((q) => {
            const isConverted = q.status === 'Convertido';
            return (
              <div
                key={q.id}
                className="bg-white rounded-3xl border border-stone-200/90 hover:border-orange-300 shadow-xs hover:shadow-md transition flex flex-col justify-between overflow-hidden"
              >
                <div className="p-4 border-b border-stone-100">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-extrabold text-sm text-stone-900">
                      {q.id}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        isConverted
                          ? 'bg-emerald-100 text-emerald-800'
                          : q.status === 'Aprovado'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {q.status}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-stone-900 mt-2">
                    {q.clientName}
                  </h3>
                  {q.clientPhone && (
                    <p className="text-[11px] text-stone-500">{q.clientPhone}</p>
                  )}
                </div>

                <div className="p-4 space-y-2 flex-1">
                  {(() => {
                    const qPhoto = getQuotePhoto(q);
                    return (
                      <div className="flex items-center gap-3">
                        {qPhoto && (
                          <img
                            src={qPhoto}
                            alt={q.items[0]?.name || 'Peça'}
                            className="w-12 h-12 rounded-xl object-cover border border-stone-200 shrink-0 bg-stone-50"
                          />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          {q.items.map((it, i) => (
                            <div key={i} className="text-xs text-stone-700 flex justify-between">
                              <span className="truncate">
                                {it.quantity}x {it.name}
                              </span>
                              <span className="font-semibold text-stone-900 shrink-0 ml-1">
                                {formatCurrency(it.unitPrice * it.quantity)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs font-bold text-stone-900">
                    <span>Total da Proposta:</span>
                    <span className="font-serif text-base text-orange-600 font-extrabold">
                      {formatCurrency(q.total)}
                    </span>
                  </div>

                  <div className="text-[10px] text-stone-400 flex items-center justify-between pt-1">
                    <span>Prazo: ~{q.estimatedDeliveryDays} dias</span>
                    <span>Validade: {q.validityDays} dias</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="p-3 bg-stone-50 border-t border-stone-100 flex items-center justify-between gap-1">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setViewingQuote(q)}
                      title="Visualizar e Imprimir Orçamento (PDF)"
                      className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 transition cursor-pointer"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleShareWhatsApp(q)}
                      title="Compartilhar no WhatsApp"
                      className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-700 transition cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setQuoteToDelete(q)}
                      title="Excluir orçamento"
                      className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* CRITICAL BUTTON: "Transformar em Encomenda" ou "Ver Pedido" */}
                  {!isConverted ? (
                    <button
                      onClick={() => onConvertToOrder(q.id)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition shadow-xs cursor-pointer"
                      title="Converter em novo pedido oficial sem recadastrar!"
                    >
                      <ArrowRightLeft className="w-3.5 h-3.5" />
                      <span>Transformar em Encomenda</span>
                    </button>
                  ) : (() => {
                    const linkedOrder = q.convertedOrderId
                      ? orders.find((o) => o.id === q.convertedOrderId)
                      : null;

                    if (linkedOrder) {
                      return (
                        <button
                          onClick={() => onViewOrder(linkedOrder.id)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-800 text-xs font-semibold cursor-pointer transition shadow-2xs"
                          title="Abrir detalhes da encomenda no ateliê"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                          <span>Ver Pedido ({linkedOrder.id})</span>
                        </button>
                      );
                    }

                    return (
                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        <span
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-lg bg-stone-100 text-stone-600 border border-stone-200"
                          title="Este pedido foi excluído da lista de encomendas, mas o orçamento e o recibo ficam guardados como histórico do ateliê."
                        >
                          Pedido Excluído ({q.convertedOrderId})
                        </span>
                        <button
                          onClick={() => onConvertToOrder(q.id)}
                          className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition shadow-2xs cursor-pointer"
                          title="Recriar esta encomenda na aba Encomendas"
                        >
                          <ArrowRightLeft className="w-3 h-3" />
                          <span>Recriar Pedido</span>
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* MODAL: Novo Orçamento */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 className="font-serif font-bold text-lg text-stone-900">
                Novo Orçamento Comercial
              </h3>
              <button
                onClick={() => setShowNewModal(false)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuote} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Nome da Cliente *
                  </label>
                  <input
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Ex: Camila Fernandes"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    WhatsApp da Cliente *
                  </label>
                  <input
                    type="tel"
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(formatPhone(e.target.value, clientPhone))}
                    placeholder="(86) 99955-0248"
                    maxLength={15}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Endereço / Cidade
                </label>
                <input
                  type="text"
                  value={clientAddress}
                  onChange={(e) => setClientAddress(e.target.value)}
                  placeholder="Ex: São Paulo - SP"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              {/* Item */}
              <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="font-bold text-stone-800">Item do Orçamento</span>
                  {products.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <select
                        onChange={(e) => handleSelectCatalogProduct(e.target.value)}
                        value={selectedCatalogProductId}
                        className="px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white text-xs font-semibold text-stone-900"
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
                        onClick={() => setShowQuoteProductPicker(!showQuoteProductPicker)}
                        className="px-2.5 py-1.5 rounded-xl bg-orange-100 hover:bg-orange-600 text-orange-800 hover:text-white text-xs font-bold border border-orange-300/50 transition flex items-center gap-1 cursor-pointer"
                        title="Ver fotos das peças para escolher"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{showQuoteProductPicker ? 'Ocultar Fotos' : 'Ver com Fotos'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Galeria de Fotos Rápida para Selecionar Peça no Orçamento */}
                {showQuoteProductPicker && products.length > 0 && (
                  <div className="p-3 bg-white rounded-2xl border border-orange-200/80 space-y-2 animate-in fade-in">
                    <span className="text-[11px] font-bold text-stone-800 block">
                      Toque na foto para preencher a proposta automaticamente:
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-h-52 overflow-y-auto pr-1">
                      {products.map((p) => {
                        const isChosen = selectedCatalogProductId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => {
                              handleSelectCatalogProduct(p.id);
                              setShowQuoteProductPicker(false);
                            }}
                            className={`p-2 rounded-xl border text-left flex flex-col items-center gap-1 transition cursor-pointer ${
                              isChosen
                                ? 'border-orange-500 bg-orange-50 ring-2 ring-orange-300'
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
                            <span className="text-[10px] font-bold text-orange-600">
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
                  const selProd = products.find((p) => p.id === selectedCatalogProductId);
                  if (!selProd) return null;
                  return (
                    <div className="flex items-center gap-3 p-2.5 bg-white rounded-xl border border-orange-200 shadow-2xs animate-in fade-in">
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
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-800">
                            {selProd.category}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          Preço base: <strong className="text-orange-600">R$ {selProd.price.toFixed(2)}</strong>
                          {selProd.productionDays ? ` • Prazo estimado: ~${selProd.productionDays} dias úteis` : ''}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* Campo: Foto da Peça / Proposta */}
                <div className="p-3.5 bg-gradient-to-r from-orange-50/50 to-white rounded-2xl border border-orange-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-orange-600" />
                      Foto da Peça / Proposta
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
                        alt="Foto da Peça"
                        className="w-16 h-16 object-cover rounded-xl border border-orange-200 shadow-xs shrink-0 bg-stone-50"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-xs font-bold text-stone-900 truncate">
                          {selectedCatalogProductId ? 'Foto carregada do produto' : 'Foto enviada para o orçamento'}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isCompressingPhoto}
                            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 transition cursor-pointer flex items-center gap-1"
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
                        className="w-full py-2.5 px-3 rounded-xl border-2 border-dashed border-orange-300 hover:border-orange-500 bg-white hover:bg-orange-50/40 text-orange-700 text-xs font-bold transition flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                      >
                        {isCompressingPhoto ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
                            Comprimindo e anexando foto...
                          </>
                        ) : (
                          <>
                            <Camera className="w-4 h-4 text-orange-600" />
                            📷 Enviar Foto da Peça (Câmera / Celular / PC)
                          </>
                        )}
                      </button>
                      <p className="text-[10px] text-stone-500 mt-1 leading-tight">
                        Puxe do catálogo ou envie uma foto personalizada para a cliente ver a proposta com nitidez.
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Descrição da Peça *
                  </label>
                  <input
                    type="text"
                    required
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="Ex: Caneca Porcelana Sublimada com Caixa Cartonada"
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
                      value={itemQuantity}
                      onChange={(e) => setItemQuantity(Number(e.target.value))}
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
                      value={itemPrice}
                      onChange={(e) => setItemPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Valores adicionais */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Desconto (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={discount}
                    onChange={(e) => setDiscount(Number(e.target.value))}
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
                    value={shipping}
                    onChange={(e) => setShipping(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Prazo Prod. (dias)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={estimatedDeliveryDays}
                    onChange={(e) => setEstimatedDeliveryDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
              </div>

              <div className="p-3 bg-orange-50/80 rounded-xl border border-orange-200 flex items-center justify-between font-semibold">
                <span>Total Calculado:</span>
                <span className="font-serif font-extrabold text-base text-stone-900">
                  {formatCurrency(itemPrice * itemQuantity - discount + shipping)}
                </span>
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Condições de Pagamento
                </label>
                <input
                  type="text"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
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
                  className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold shadow-xs cursor-pointer"
                >
                  Gerar Orçamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Visualização Profissional / Impressão / PDF do Orçamento */}
      {viewingQuote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-8 shadow-2xl border border-stone-200 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-stone-200 mb-6 print:hidden">
              <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
                Visualização do Orçamento
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadQuotePdf}
                  disabled={isGeneratingQuotePdf}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] hover:opacity-95 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md transition disabled:opacity-50"
                  title="Baixar Arquivo PDF Oficial do Orçamento"
                >
                  <Download className="w-4 h-4" />
                  <span>{isGeneratingQuotePdf ? 'Gerando...' : '📥 Baixar em PDF'}</span>
                </button>

                {quotePdfBlobUrl && (
                  <a
                    href={quotePdfBlobUrl}
                    download={`Orcamento_${(viewingQuote?.clientName || 'Cliente').replace(/\s+/g, '_')}.pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition"
                    title="Clique se o download não iniciou automaticamente"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Salvar Arquivo</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={handlePrintQuote}
                  className="px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  title="Imprimir pelo navegador"
                >
                  <Printer className="w-4 h-4" />
                  <span>Imprimir</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewingQuote(null);
                    setQuotePdfBlobUrl(null);
                  }}
                  className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Letterhead Paper */}
            <div id="printable-quote" className="space-y-6 text-stone-800">
              {/* Header with Official Atelier Logo */}
              <div className="flex items-start justify-between border-b-2 border-[#7219B6] pb-5 gap-4">
                <div className="flex items-center gap-4">
                  {profile?.logo ? (
                    <img
                      src={profile.logo}
                      alt="Logomarca do Ateliê"
                      className="w-20 h-20 sm:w-24 sm:h-24 object-contain rounded-2xl border-2 border-[#BA66F2]/40 bg-white p-1 shrink-0 shadow-xs"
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
                    <p className="text-xs text-stone-600 font-medium">WhatsApp: {profile?.phone} {profile?.email ? `| ${profile.email}` : ''}</p>
                    {profile?.address && <p className="text-xs text-stone-500">{profile.address}</p>}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#E615A8] bg-[#F2E5FF] px-2.5 py-1 rounded-md inline-block">
                    Proposta de Orçamento
                  </div>
                  <div className="font-mono font-extrabold text-xl text-[#310B48] mt-1">
                    #{viewingQuote.id}
                  </div>
                  <div className="text-xs text-stone-500 mt-1">
                    Emitido em: {new Date(viewingQuote.createdAt).toLocaleDateString('pt-BR')}
                  </div>
                </div>
              </div>

              {/* Client Box */}
              <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 text-xs">
                <span className="font-bold text-stone-500 uppercase tracking-wider text-[10px] block mb-1">
                  Dados da Cliente:
                </span>
                <div className="font-bold text-sm text-stone-900">{viewingQuote.clientName}</div>
                <div className="text-stone-600">{viewingQuote.clientPhone}</div>
                {viewingQuote.clientAddress && (
                  <div className="text-stone-600">{viewingQuote.clientAddress}</div>
                )}
              </div>

              {/* Items Table */}
              <div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-stone-500 uppercase text-[10px]">
                      <th className="text-left py-2">Item / Descrição</th>
                      <th className="text-center py-2">Qtd</th>
                      <th className="text-right py-2">Valor Unit.</th>
                      <th className="text-right py-2">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {viewingQuote.items.map((it, idx) => {
                      const qPhoto = getQuotePhoto(viewingQuote);
                      return (
                        <tr key={idx}>
                          <td className="py-3 font-semibold text-stone-900">
                            <div className="flex items-center gap-3">
                              {qPhoto && (
                                <img
                                  src={qPhoto}
                                  alt={it.name}
                                  className="w-12 h-12 rounded-lg object-cover border border-stone-200 shrink-0 bg-stone-50"
                                />
                              )}
                              <div>
                                <div>{it.name}</div>
                                {it.notes && (
                                  <div className="text-[11px] text-stone-500 font-normal mt-0.5">
                                    {it.notes}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="py-3 text-center text-stone-600">{it.quantity}</td>
                          <td className="py-3 text-right text-stone-600">
                            {formatCurrency(it.unitPrice)}
                          </td>
                          <td className="py-3 text-right font-bold text-stone-900">
                            {formatCurrency(it.unitPrice * it.quantity)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Financial Totals */}
              <div className="border-t border-stone-200 pt-3 space-y-1.5 text-xs max-w-xs ml-auto">
                <div className="flex justify-between text-stone-600">
                  <span>Subtotal:</span>
                  <span>{formatCurrency(viewingQuote.subtotal)}</span>
                </div>
                {viewingQuote.shipping > 0 && (
                  <div className="flex justify-between text-stone-600">
                    <span>Frete / Entrega:</span>
                    <span>{formatCurrency(viewingQuote.shipping)}</span>
                  </div>
                )}
                {viewingQuote.discount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Desconto:</span>
                    <span>- {formatCurrency(viewingQuote.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-extrabold text-stone-900 border-t border-stone-200 pt-2">
                  <span>VALOR TOTAL:</span>
                  <span className="font-serif text-orange-600">
                    {formatCurrency(viewingQuote.total)}
                  </span>
                </div>
              </div>

              {/* Terms and Sign-off */}
              <div className="p-4 bg-orange-50/50 rounded-2xl border border-orange-100 text-xs space-y-1">
                <div>
                  <strong>Condições de Pagamento:</strong> {viewingQuote.paymentTerms}
                </div>
                <div>
                  <strong>Prazo Estimado de Confecção:</strong> ~{viewingQuote.estimatedDeliveryDays} dias úteis
                </div>
                <div>
                  <strong>Validade deste Orçamento:</strong> {viewingQuote.validityDays} dias corridos
                </div>
                {profile?.pixKey && (
                  <div className="pt-1 text-emerald-800 font-semibold">
                    Chave Pix para confirmação do sinal: {profile.pixKey}
                  </div>
                )}
              </div>

              <div className="pt-8 text-center text-xs text-stone-400 border-t border-stone-100 space-y-1">
                <p>Obrigada pela preferência! Feito à mão com todo o carinho e dedicação.</p>
                <p className="text-[10px] text-stone-400 print:hidden">
                  📄 Registro oficial permanente: esta proposta e recibo permanecem arquivados com segurança mesmo se a encomenda for removida da linha de produção.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Seguro de Confirmação de Exclusão de Orçamento */}
      <ConfirmDeleteModal
        isOpen={!!quoteToDelete}
        title="Excluir Orçamento"
        message="Tem certeza de que deseja remover este orçamento? Os dados e proposta enviados serão excluídos."
        itemName={quoteToDelete ? `Orçamento #${quoteToDelete.id} - ${quoteToDelete.clientName}` : undefined}
        confirmLabel="Sim, Excluir Orçamento"
        onClose={() => setQuoteToDelete(null)}
        onConfirm={async () => {
          if (quoteToDelete) {
            await onDeleteQuote(quoteToDelete.id);
            setQuoteToDelete(null);
          }
        }}
      />
    </div>
  );
};
