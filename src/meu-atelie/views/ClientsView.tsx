import React, { useState } from 'react';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { Client, Order } from '../types';
import { formatPhone } from '../utils/phoneMask';
import {
  Users,
  Search,
  Plus,
  Phone,
  MapPin,
  MessageCircle,
  FileText,
  Package,
  Calendar,
  X,
  Trash2,
  Edit,
  History,
  LayoutList,
  LayoutGrid,
  Gift,
  ShoppingBag,
} from 'lucide-react';

interface ClientsViewProps {
  clients: Client[];
  orders: Order[];
  onCreateClient: (client: Partial<Client>) => Promise<void>;
  onUpdateClient: (id: string, client: Partial<Client>) => Promise<void>;
  onDeleteClient: (id: string) => Promise<void>;
  onViewOrder: (orderId: string) => void;
}

export const ClientsView: React.FC<ClientsViewProps> = ({
  clients,
  orders,
  onCreateClient,
  onUpdateClient,
  onDeleteClient,
  onViewOrder,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [selectedClientForHistory, setSelectedClientForHistory] = useState<Client | null>(null);
  const [desktopView, setDesktopView] = useState<'row' | 'card'>('row');
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [birthday, setBirthday] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const filteredClients = clients.filter((c) => {
    const term = searchTerm.toLowerCase();
    return (
      c.name.toLowerCase().includes(term) ||
      c.phone.includes(term) ||
      (c.city && c.city.toLowerCase().includes(term)) ||
      (c.birthday && c.birthday.toLowerCase().includes(term)) ||
      (c.address && c.address.toLowerCase().includes(term))
    );
  });

  const resetForm = () => {
    setName('');
    setPhone('');
    setEmail('');
    setCity('');
    setBirthday('');
    setAddress('');
    setNotes('');
    setEditingClient(null);
  };

  const openEditModal = (c: Client) => {
    setEditingClient(c);
    setName(c.name);
    setPhone(formatPhone(c.phone));
    setEmail(c.email || '');
    setCity(c.city || '');
    setBirthday(c.birthday || '');
    setAddress(c.address || '');
    setNotes(c.notes || '');
    setShowNewModal(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const payload = {
      name,
      phone,
      email,
      city,
      birthday,
      address,
      notes,
    };

    if (editingClient) {
      await onUpdateClient(editingClient.id, payload);
    } else {
      await onCreateClient(payload);
    }

    setShowNewModal(false);
    resetForm();
  };

  const openWhatsApp = (phoneStr: string) => {
    const clean = phoneStr.replace(/\D/g, '');
    window.open(`https://wa.me/55${clean}`, '_blank');
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 bg-orange-100 px-2.5 py-0.5 rounded-full inline-block mb-1.5">
            Relacionamento com Clientes
          </span>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-stone-900 tracking-tight">
            Cadastro de Clientes
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-1">
            Histórico completo de compras, preferências, endereço e contato direto por WhatsApp.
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
          <span>Cadastrar Cliente</span>
        </button>
      </div>

      {/* Search & Layout View Mode Switcher */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-stone-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center gap-3 w-full sm:max-w-md">
          <Search className="w-4 h-4 text-stone-400 shrink-0" />
          <input
            type="text"
            placeholder="Buscar cliente por nome, telefone ou endereço..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full text-xs sm:text-sm focus:outline-none"
          />
        </div>

        {/* Desktop View Switcher (Horizontal Lines vs Cards) */}
        <div className="hidden sm:flex items-center gap-1.5 p-1 bg-stone-100 rounded-xl text-xs">
          <button
            type="button"
            onClick={() => setDesktopView('row')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              desktopView === 'row'
                ? 'bg-white text-orange-600 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
            title="Visualizar em linhas horizontais (ocupa menos espaço)"
          >
            <LayoutList className="w-3.5 h-3.5" />
            <span>Linhas Horizontais</span>
          </button>
          <button
            type="button"
            onClick={() => setDesktopView('card')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              desktopView === 'card'
                ? 'bg-white text-orange-600 shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
            title="Visualizar em quadrinhos"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Quadrinhos</span>
          </button>
        </div>
      </div>

      {filteredClients.length === 0 ? (
        <div className="py-16 text-center bg-white rounded-3xl border border-stone-200 p-8">
          <Users className="w-12 h-12 text-stone-300 mx-auto mb-3" />
          <h3 className="font-serif font-bold text-lg text-stone-800">
            Nenhuma cliente encontrada
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
            Os dados das clientes são salvos automaticamente quando realizam pedidos na vitrine ou quando você cadastra manualmente.
          </p>
        </div>
      ) : (
        <>
          {/* DESKTOP: Exibição em Linha Horizontal (Ocupa pouco espaço) */}
          {desktopView === 'row' && (
            <div className="hidden sm:block bg-white rounded-3xl border border-stone-200/90 shadow-2xs overflow-hidden">
              <div className="grid grid-cols-12 gap-3 px-5 py-3.5 bg-stone-50 border-b border-stone-200 text-[11px] font-bold text-stone-500 uppercase tracking-wider">
                <div className="col-span-3">Cliente</div>
                <div className="col-span-2">WhatsApp / Contato</div>
                <div className="col-span-3">Endereço</div>
                <div className="col-span-2 text-right">Histórico & Compras</div>
                <div className="col-span-2 text-right">Ações</div>
              </div>

              <div className="divide-y divide-stone-100">
                {filteredClients.map((c) => {
                  const clientOrders = orders.filter(
                    (o) =>
                      o.clientId === c.id ||
                      (o.clientPhone && c.phone && o.clientPhone.replace(/\D/g, '') === c.phone.replace(/\D/g, ''))
                  );
                  const totalSpent = clientOrders.reduce((acc, o) => acc + o.total, 0);

                  return (
                    <div
                      key={c.id}
                      className="grid grid-cols-12 gap-3 px-5 py-3.5 items-center hover:bg-orange-50/30 transition group"
                    >
                      {/* Cliente */}
                      <div className="col-span-3 flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-orange-100 text-orange-600 font-serif font-black flex items-center justify-center text-xs shrink-0 shadow-2xs">
                          {c.name.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-stone-900 truncate" title={c.name}>
                            {c.name}
                          </h3>
                          {c.birthday && (
                            <span
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-pink-700 bg-pink-50 border border-pink-200/60 px-1.5 py-0.5 rounded-md mt-0.5 shrink-0"
                              title="Data de Aniversário"
                            >
                              <Gift className="w-3 h-3 text-pink-600" />
                              <span>{c.birthday}</span>
                            </span>
                          )}
                          {c.notes ? (
                            <p className="text-[11px] text-stone-400 italic truncate" title={c.notes}>
                              &ldquo;{c.notes}&rdquo;
                            </p>
                          ) : c.email ? (
                            <p className="text-[11px] text-stone-400 truncate">{c.email}</p>
                          ) : null}
                        </div>
                      </div>

                      {/* WhatsApp / Contato */}
                      <div className="col-span-2 flex items-center">
                        <button
                          onClick={() => openWhatsApp(c.phone)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-medium text-xs transition cursor-pointer border border-emerald-200/70"
                          title="Abrir WhatsApp da cliente"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="font-mono text-xs">{c.phone}</span>
                        </button>
                      </div>

                      {/* Endereço & Cidade */}
                      <div className="col-span-3 text-xs text-stone-600 min-w-0">
                        {c.city && (
                          <div className="font-bold text-stone-800 flex items-center gap-1 mb-0.5">
                            <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                            <span className="truncate">{c.city}</span>
                          </div>
                        )}
                        {c.address ? (
                          <span className="text-stone-500 text-[11px] block truncate" title={c.address}>
                            {c.address}
                          </span>
                        ) : !c.city ? (
                          <span className="text-stone-300 italic text-[11px]">Endereço não informado</span>
                        ) : null}
                      </div>

                      {/* Histórico & Total */}
                      <div className="col-span-2 text-right">
                        <div className="font-serif font-bold text-xs sm:text-sm text-emerald-800">
                          {formatCurrency(totalSpent)}
                        </div>
                        <div className="text-[11px] text-stone-500 font-medium">
                          {clientOrders.length} encomenda{clientOrders.length !== 1 ? 's' : ''}
                        </div>
                      </div>

                      {/* Ações */}
                      <div className="col-span-2 flex items-center justify-end gap-1">
                        <button
                          onClick={() => setSelectedClientForHistory(c)}
                          className="p-1.5 rounded-lg hover:bg-orange-100 text-stone-600 hover:text-orange-700 transition cursor-pointer"
                          title="Ver Pedidos"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openWhatsApp(c.phone)}
                          className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-700 transition cursor-pointer"
                          title="Chamar no WhatsApp"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(c)}
                          className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 transition cursor-pointer"
                          title="Editar dados da cliente"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setClientToDelete(c)}
                          className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                          title="Excluir cliente"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* DESKTOP (Caso selecione Modo Quadrinho): Grade de Cards */}
          {desktopView === 'card' && (
            <div className="hidden sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredClients.map((c) => {
                const clientOrders = orders.filter(
                  (o) =>
                    o.clientId === c.id ||
                    (o.clientPhone && c.phone && o.clientPhone.replace(/\D/g, '') === c.phone.replace(/\D/g, ''))
                );
                const totalSpent = clientOrders.reduce((acc, o) => acc + o.total, 0);

                return (
                  <div
                    key={c.id}
                    className="bg-white rounded-3xl border border-stone-200/90 hover:border-orange-300 shadow-xs hover:shadow-md transition flex flex-col justify-between overflow-hidden group"
                  >
                    <div className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-bold text-base text-stone-900 leading-tight">
                            {c.name}
                          </h3>
                          <button
                            onClick={() => openWhatsApp(c.phone)}
                            className="text-xs text-emerald-700 font-medium flex items-center gap-1 mt-1 hover:underline cursor-pointer"
                          >
                            <Phone className="w-3 h-3 text-emerald-600" />
                            <span>{c.phone}</span>
                          </button>
                        </div>

                        <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 font-serif font-black flex items-center justify-center text-sm shrink-0">
                          {c.name.slice(0, 1).toUpperCase()}
                        </div>
                      </div>

                      {c.birthday && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-700 bg-pink-50 border border-pink-200/70 px-2.5 py-1 rounded-xl">
                          <Gift className="w-3.5 h-3.5 text-pink-600" />
                          <span>Aniversário: {c.birthday}</span>
                        </div>
                      )}

                      {(c.city || c.address) && (
                        <div className="text-xs text-stone-600 bg-stone-50 p-2.5 rounded-xl border border-stone-100 space-y-0.5">
                          {c.city && (
                            <div className="font-bold text-stone-800 flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                              <span>{c.city}</span>
                            </div>
                          )}
                          {c.address && (
                            <p className="text-stone-500 text-[11px] leading-relaxed">
                              {c.address}
                            </p>
                          )}
                        </div>
                      )}

                      {c.notes && (
                        <p className="text-[11px] text-stone-500 italic">
                          &ldquo;{c.notes}&rdquo;
                        </p>
                      )}

                      <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs">
                        <div>
                          <span className="text-[10px] text-stone-400 block font-medium">Histórico</span>
                          <span className="font-bold text-stone-800">
                            {clientOrders.length} encomenda{clientOrders.length !== 1 ? 's' : ''}
                          </span>
                        </div>

                        <div className="text-right">
                          <span className="text-[10px] text-stone-400 block font-medium">Total em Compras</span>
                          <span className="font-serif font-bold text-emerald-800">
                            {formatCurrency(totalSpent)}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-3 bg-stone-50 border-t border-stone-100 flex items-center justify-between">
                      <button
                        onClick={() => setSelectedClientForHistory(c)}
                        className="flex items-center gap-1 text-xs font-semibold text-stone-700 hover:text-orange-600 cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>Ver Pedidos</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openWhatsApp(c.phone)}
                          title="Chamar no WhatsApp"
                          className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-700 transition cursor-pointer"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEditModal(c)}
                          title="Editar cliente"
                          className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 transition cursor-pointer"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setClientToDelete(c)}
                          title="Excluir cliente"
                          className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* MOBILE: Exibição em Quadrinhos (Apenas no celular, caso a artesã acesse pelo smartphone) */}
          <div className="block sm:hidden space-y-3.5">
            {filteredClients.map((c) => {
              const clientOrders = orders.filter(
                (o) =>
                  o.clientId === c.id ||
                  (o.clientPhone && c.phone && o.clientPhone.replace(/\D/g, '') === c.phone.replace(/\D/g, ''))
              );
              const totalSpent = clientOrders.reduce((acc, o) => acc + o.total, 0);

              return (
                <div
                  key={c.id}
                  className="bg-white rounded-3xl border border-stone-200/90 shadow-2xs overflow-hidden"
                >
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-bold text-base text-stone-900 leading-tight">
                          {c.name}
                        </h3>
                        <button
                          onClick={() => openWhatsApp(c.phone)}
                          className="text-xs text-emerald-700 font-medium flex items-center gap-1 mt-1 hover:underline cursor-pointer"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{c.phone}</span>
                        </button>
                      </div>

                      <div className="w-10 h-10 rounded-2xl bg-orange-100 text-orange-600 font-serif font-black flex items-center justify-center text-sm shrink-0">
                        {c.name.slice(0, 1).toUpperCase()}
                      </div>
                    </div>

                    {c.birthday && (
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-pink-700 bg-pink-50 border border-pink-200/70 px-2.5 py-1 rounded-xl">
                        <Gift className="w-3.5 h-3.5 text-pink-600" />
                        <span>Aniversário: {c.birthday}</span>
                      </div>
                    )}

                    {(c.city || c.address) && (
                      <div className="text-xs text-stone-600 bg-stone-50 p-2.5 rounded-xl border border-stone-100 space-y-0.5">
                        {c.city && (
                          <div className="font-bold text-stone-800 flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-orange-600 shrink-0" />
                            <span>{c.city}</span>
                          </div>
                        )}
                        {c.address && (
                          <p className="text-stone-500 text-[11px] leading-relaxed">
                            {c.address}
                          </p>
                        )}
                      </div>
                    )}

                    {c.notes && (
                      <p className="text-[11px] text-stone-500 italic">
                        &ldquo;{c.notes}&rdquo;
                      </p>
                    )}

                    <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-stone-400 block font-medium">Histórico</span>
                        <span className="font-bold text-stone-800">
                          {clientOrders.length} encomenda{clientOrders.length !== 1 ? 's' : ''}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-stone-400 block font-medium">Total em Compras</span>
                        <span className="font-serif font-bold text-emerald-800">
                          {formatCurrency(totalSpent)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="p-3 bg-stone-50 border-t border-stone-100 flex items-center justify-between">
                    <button
                      onClick={() => setSelectedClientForHistory(c)}
                      className="flex items-center gap-1 text-xs font-semibold text-stone-700 hover:text-orange-600 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5" />
                      <span>Ver Pedidos</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openWhatsApp(c.phone)}
                        title="Chamar no WhatsApp"
                        className="p-1.5 rounded-lg hover:bg-emerald-100 text-emerald-700 transition cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => openEditModal(c)}
                        title="Editar cliente"
                        className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 transition cursor-pointer"
                      >
                        <Edit className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => setClientToDelete(c)}
                        title="Excluir cliente"
                        className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* MODAL: Novo / Editar Cliente */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 className="font-serif font-bold text-lg text-stone-900">
                {editingClient ? 'Editar Cliente' : 'Cadastrar Cliente'}
              </h3>
              <button
                onClick={() => setShowNewModal(false)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClient} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Maria Silva Oliveira"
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
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value, phone))}
                  placeholder="(86) 99955-0248"
                  maxLength={15}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 font-mono"
                />
              </div>

              {/* Cidade e Aniversário (solicitados para promoções) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 flex items-center gap-1.5 mb-1">
                    <MapPin className="w-3.5 h-3.5 text-orange-600" />
                    <span>Cidade / Estado (UF)</span>
                  </label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Ex: Teresina - PI"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>

                <div>
                  <label className="font-semibold text-stone-700 flex items-center gap-1.5 mb-1">
                    <Gift className="w-3.5 h-3.5 text-pink-600" />
                    <span>Data de Aniversário</span>
                  </label>
                  <input
                    type="text"
                    value={birthday}
                    onChange={(e) => setBirthday(e.target.value)}
                    placeholder="Ex: 15/04 ou 15/04/1990"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                  <span className="text-[10px] text-stone-400 block mt-0.5">
                    Ótimo para promoções de aniversário 🎂
                  </span>
                </div>
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  E-mail
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ex: maria@email.com"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Endereço Completo
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ex: Av. Ipiranga, 450 - Centro, São Paulo - SP"
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                />
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Observações / Preferências
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Gosta de tons pastel, cliente de lembrancinhas, etc."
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
                  Salvar Cliente
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Histórico de Encomendas do Cliente */}
      {selectedClientForHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <div>
                <h3 className="font-serif font-bold text-lg text-stone-900">
                  Histórico de Compras
                </h3>
                <p className="text-xs text-stone-500">{selectedClientForHistory.name}</p>
              </div>
              <button
                onClick={() => setSelectedClientForHistory(null)}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Resumo da cliente (Telefone, Cidade e Aniversário) */}
            <div className="p-3 bg-orange-50/70 rounded-2xl border border-orange-200/60 mb-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
              <div className="flex items-center gap-1 text-emerald-800 font-bold">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>{selectedClientForHistory.phone}</span>
              </div>
              {selectedClientForHistory.city && (
                <div className="flex items-center gap-1 text-stone-700 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-orange-600" />
                  <span>{selectedClientForHistory.city}</span>
                </div>
              )}
              {selectedClientForHistory.birthday && (
                <div className="flex items-center gap-1 text-pink-700 font-bold">
                  <Gift className="w-3.5 h-3.5 text-pink-600" />
                  <span>Aniversário: {selectedClientForHistory.birthday}</span>
                </div>
              )}
            </div>

            {(() => {
              const clientOrders = orders.filter((o) => {
                const matchId = o.clientId && selectedClientForHistory.id && o.clientId === selectedClientForHistory.id;
                const cleanOrderPhone = o.clientPhone ? o.clientPhone.replace(/\D/g, '') : '';
                const cleanClientPhone = selectedClientForHistory.phone ? selectedClientForHistory.phone.replace(/\D/g, '') : '';
                const matchPhone = cleanOrderPhone && cleanClientPhone && cleanOrderPhone === cleanClientPhone;
                const matchName = o.clientName && selectedClientForHistory.name && o.clientName.trim().toLowerCase() === selectedClientForHistory.name.trim().toLowerCase();
                return matchId || matchPhone || matchName;
              });

              if (clientOrders.length === 0) {
                return (
                  <div className="py-10 px-4 text-center bg-stone-50/80 rounded-2xl border border-stone-200/80 space-y-2">
                    <ShoppingBag className="w-10 h-10 text-stone-300 mx-auto" />
                    <h4 className="font-bold text-stone-800 text-sm">
                      Nenhuma compra registrada ainda
                    </h4>
                    <p className="text-xs text-stone-500 max-w-sm mx-auto leading-relaxed">
                      Assim que a cliente fizer um pedido pela sua vitrine virtual ou quando você cadastrar uma encomenda para ela na aba <strong>Encomendas</strong>, todo o histórico (peças, datas, valores e status de entrega) aparecerá aqui automaticamente!
                    </p>
                  </div>
                );
              }

              const totalSpent = clientOrders.reduce((acc, curr) => acc + (curr.total || 0), 0);

              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-3 py-2 bg-[#F2E5FF]/60 rounded-xl border border-[#BA66F2]/30 text-xs font-semibold text-[#310B48]">
                    <span>Total de Compras: <strong>{clientOrders.length} pedido(s)</strong></span>
                    <span>Valor Acumulado: <strong className="text-emerald-700 font-bold">{formatCurrency(totalSpent)}</strong></span>
                  </div>

                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {clientOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="p-3 rounded-2xl border border-stone-200 bg-white hover:border-orange-300 shadow-2xs flex items-center justify-between text-xs transition"
                      >
                        <div>
                          <div className="font-bold text-stone-900 flex items-center gap-1.5">
                            <span className="font-mono text-[#7219B6]">{ord.id}</span>
                            <span>&bull;</span>
                            <span>{ord.items[0]?.name || 'Peça Personalizada'}</span>
                          </div>
                          <div className="text-[11px] text-stone-500 mt-0.5">
                            Data: {ord.orderDate} &bull; Entrega: {ord.deliveryDate}
                          </div>
                          <span className="inline-block mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 border border-stone-200 text-stone-700">
                            Status: {ord.productionStatus}
                          </span>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-serif font-bold text-sm text-stone-900">
                            {formatCurrency(ord.total)}
                          </div>
                          <button
                            onClick={() => {
                              setSelectedClientForHistory(null);
                              onViewOrder(ord.id);
                            }}
                            className="text-[11px] font-bold text-orange-600 hover:text-orange-700 hover:underline mt-1 block cursor-pointer"
                          >
                            Abrir Pedido &rarr;
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="pt-4 mt-2 flex justify-end border-t border-stone-100">
              <button
                onClick={() => setSelectedClientForHistory(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 text-xs font-semibold"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Seguro de Confirmação de Exclusão de Cliente */}
      <ConfirmDeleteModal
        isOpen={!!clientToDelete}
        title="Excluir Cliente"
        message="Tem certeza de que deseja remover esta cliente da sua lista de contatos do ateliê?"
        itemName={clientToDelete?.name}
        confirmLabel="Sim, Excluir Cliente"
        onClose={() => setClientToDelete(null)}
        onConfirm={async () => {
          if (clientToDelete) {
            await onDeleteClient(clientToDelete.id);
            setClientToDelete(null);
          }
        }}
      />
    </div>
  );
};
