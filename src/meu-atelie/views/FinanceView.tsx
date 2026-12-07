import React, { useState } from 'react';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';
import { FinanceSummary, FinanceEntry, ArtisanProfile, Order } from '../types';
import {
  BadgeDollarSign,
  Plus,
  TrendingUp,
  TrendingDown,
  CreditCard,
  Printer,
  Calendar,
  Filter,
  Trash2,
  X,
  PieChart,
  DollarSign,
  AlertCircle,
  Clock,
  Sparkles,
} from 'lucide-react';

interface FinanceViewProps {
  finance: FinanceSummary | null;
  orders: Order[];
  profile: ArtisanProfile | null;
  onAddFinanceEntry: (entry: Partial<FinanceEntry>) => Promise<void>;
  onDeleteFinanceEntry: (id: string) => Promise<void>;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  finance,
  orders,
  profile,
  onAddFinanceEntry,
  onDeleteFinanceEntry,
}) => {
  const [periodFilter, setPeriodFilter] = useState<'today' | 'week' | 'month' | 'all'>('month');
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showRevenueModal, setShowRevenueModal] = useState(false);
  const [entryToDelete, setEntryToDelete] = useState<{ id: string; description: string; amount: number } | null>(null);

  // Form states
  const [type, setType] = useState<'Despesa' | 'Receita'>('Despesa');
  const [category, setCategory] = useState('Tecidos e Aviamentos');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<number>(0);
  const [date, setDate] = useState('2026-10-12');
  const [paymentMethod, setPaymentMethod] = useState('Pix');

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const expenseCategories = [
    'Tecidos e Aviamentos',
    'Linhas e Bordados',
    'Sublimação e Tintas',
    'Papelaria e Embalagens',
    'Equipamentos e Manutenção',
    'Contas do Ateliê (Luz/Internet)',
    'Frete e Combustível',
    'Outros Gastos',
  ];

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0 || !description.trim()) return;

    await onAddFinanceEntry({
      type,
      category,
      description,
      amount: Number(amount),
      date,
      paymentMethod,
    });

    setDescription('');
    setAmount(0);
    setShowExpenseModal(false);
    setShowRevenueModal(false);
  };

  const handlePrintReport = () => {
    window.print();
  };

  // Combine order payments and direct finance entries for complete unified ledger
  const allTransactions: Array<{
    id: string;
    date: string;
    description: string;
    type: 'Entrada' | 'Saída';
    amount: number;
    method: string;
    isDeletable: boolean;
    category?: string;
  }> = [];

  // 1. Every payment actually received in orders
  for (const ord of orders) {
    for (const pay of ord.payments) {
      allTransactions.push({
        id: pay.id,
        date: pay.date,
        description: `Recebimento Encomenda #${ord.id} (${ord.clientName})`,
        type: 'Entrada',
        amount: pay.amount,
        method: pay.method,
        isDeletable: false,
        category: 'Encomenda',
      });
    }
  }

  // 2. Direct finance entries (expenses & direct revenue)
  if (finance?.entries) {
    for (const ent of finance.entries) {
      allTransactions.push({
        id: ent.id,
        date: ent.date,
        description: ent.description,
        type: ent.type === 'Receita' ? 'Entrada' : 'Saída',
        amount: ent.amount,
        method: ent.paymentMethod,
        isDeletable: true,
        category: ent.category,
      });
    }
  }

  // Sort descending by date
  allTransactions.sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2.5 py-0.5 rounded-full inline-block mb-1.5">
            Gestão Financeira & Fluxo de Caixa
          </span>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-stone-900 tracking-tight">
            Controle Financeiro do Ateliê
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 mt-1">
            Diferenciação precisa entre faturamento bruto, caixa efetivo, contas a receber e lucro líquido real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handlePrintReport}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 text-xs font-semibold shadow-2xs transition cursor-pointer"
          >
            <Printer className="w-4 h-4 text-stone-600" />
            <span>Exportar Relatório PDF</span>
          </button>

          <button
            onClick={() => {
              setType('Despesa');
              setCategory('Tecidos e Aviamentos');
              setShowExpenseModal(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-xs hover:shadow transition cursor-pointer"
          >
            <TrendingDown className="w-4 h-4" />
            <span>+ Nova Despesa</span>
          </button>

          <button
            onClick={() => {
              setType('Receita');
              setCategory('Venda Direta / Outros');
              setShowRevenueModal(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold shadow-xs hover:shadow transition cursor-pointer"
          >
            <TrendingUp className="w-4 h-4" />
            <span>+ Entrada Extra</span>
          </button>
        </div>
      </div>

      {/* Financial Reality Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        {/* Faturamento Total */}
        <div className="bg-white p-4.5 rounded-2xl border border-stone-200/80 shadow-xs">
          <span className="text-xs font-semibold text-stone-500 block mb-1">
            Faturamento Bruto
          </span>
          <div className="text-xl sm:text-2xl font-bold text-stone-900 font-serif">
            {formatCurrency(finance?.totalSalesBilled || 0)}
          </div>
          <p className="text-[10px] text-stone-400 mt-1">Total vendido contratado</p>
        </div>

        {/* Recebido Efetivamente no Caixa */}
        <div className="bg-emerald-50/70 p-4.5 rounded-2xl border border-emerald-300 shadow-xs">
          <span className="text-xs font-bold text-emerald-900 block mb-1 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
            Recebido no Caixa
          </span>
          <div className="text-xl sm:text-2xl font-extrabold text-emerald-800 font-serif">
            {formatCurrency(finance?.totalPaymentsReceived || 0)}
          </div>
          <p className="text-[10px] text-emerald-700 font-medium mt-1">Dinheiro em mãos ou na conta</p>
        </div>

        {/* Contas a Receber (Saldos pendentes) */}
        <div className="bg-amber-50/70 p-4.5 rounded-2xl border border-amber-300 shadow-xs">
          <span className="text-xs font-bold text-amber-900 block mb-1 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Contas a Receber
          </span>
          <div className="text-xl sm:text-2xl font-extrabold text-amber-800 font-serif">
            {formatCurrency(finance?.totalPendingReceivable || 0)}
          </div>
          <p className="text-[10px] text-amber-700 font-medium mt-1">Saldos pendentes de entrega</p>
        </div>

        {/* Despesas Pagas */}
        <div className="bg-rose-50/70 p-4.5 rounded-2xl border border-rose-300 shadow-xs">
          <span className="text-xs font-bold text-rose-900 block mb-1 flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-rose-600" />
            Despesas Totais
          </span>
          <div className="text-xl sm:text-2xl font-extrabold text-rose-800 font-serif">
            {formatCurrency(finance?.totalExpenses || 0)}
          </div>
          <p className="text-[10px] text-rose-700 font-medium mt-1">Materiais, embalagens, etc.</p>
        </div>

        {/* Lucro Líquido Real */}
        <div className="bg-gradient-to-br from-orange-500 to-amber-600 text-white p-4.5 rounded-2xl shadow-sm col-span-2 lg:col-span-1">
          <span className="text-xs font-bold text-orange-100 block mb-1 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-orange-200" />
            Lucro Real Estimado
          </span>
          <div className="text-xl sm:text-2xl font-black font-serif">
            {formatCurrency(finance?.netProfit || 0)}
          </div>
          <p className="text-[10px] text-orange-100 mt-1">
            (Entradas no caixa - Despesas pagas)
          </p>
        </div>
      </div>

      {/* Two Column Layout: Charts / Categories Breakdown & Detailed Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Breakdown by Payment Method & Category */}
        <div className="space-y-4">
          {/* Formas de Pagamento Recebidas */}
          <div className="bg-white rounded-3xl p-5 border border-stone-200/90 shadow-xs">
            <h3 className="font-serif font-bold text-base text-stone-900 mb-3 flex items-center gap-1.5">
              <CreditCard className="w-4 h-4 text-orange-600" />
              Entradas por Forma de Pagamento
            </h3>
            <div className="space-y-2">
              {Object.entries(finance?.paymentBreakdown || {}).map(([method, amount]) => (
                <div
                  key={method}
                  className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-stone-50 border border-stone-100"
                >
                  <span className="font-medium text-stone-700">{method}</span>
                  <span className="font-serif font-bold text-stone-900">
                    {formatCurrency(amount)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Despesas por Categoria */}
          <div className="bg-white rounded-3xl p-5 border border-stone-200/90 shadow-xs">
            <h3 className="font-serif font-bold text-base text-stone-900 mb-3 flex items-center gap-1.5">
              <PieChart className="w-4 h-4 text-rose-600" />
              Despesas por Categoria
            </h3>
            <div className="space-y-2">
              {Object.entries(finance?.expenseByCategory || {}).length === 0 ? (
                <p className="text-xs text-stone-400 italic">Nenhuma despesa registrada.</p>
              ) : (
                Object.entries(finance?.expenseByCategory || {}).map(([cat, amount]) => (
                  <div
                    key={cat}
                    className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-rose-50/50 border border-rose-100"
                  >
                    <span className="font-medium text-stone-700">{cat}</span>
                    <span className="font-serif font-bold text-rose-800">
                      {formatCurrency(amount)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Complete Unified Transaction Ledger (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-5 border border-stone-200/90 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-serif font-bold text-lg text-stone-900">
                Extrato Financeiro do Ateliê
              </h3>
              <p className="text-xs text-stone-500">Histórico de todas as entradas e saídas</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-stone-400 uppercase text-[10px]">
                  <th className="text-left py-2">Data</th>
                  <th className="text-left py-2">Descrição / Origem</th>
                  <th className="text-left py-2">Forma</th>
                  <th className="text-right py-2">Valor</th>
                  <th className="text-right py-2 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {allTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-stone-400">
                      <p className="font-semibold text-stone-600">Extrato financeiro limpo.</p>
                      <p className="text-[11px] text-stone-400 mt-1">
                        Nenhuma movimentação registrada. Use os botões acima para lançar despesas ou entradas.
                      </p>
                    </td>
                  </tr>
                ) : (
                  allTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-stone-50/70 transition">
                      <td className="py-3 text-stone-500 whitespace-nowrap">{tx.date}</td>
                      <td className="py-3">
                        <div className="font-semibold text-stone-900">{tx.description}</div>
                        {tx.category && (
                          <span className="text-[10px] text-stone-400">{tx.category}</span>
                        )}
                      </td>
                      <td className="py-3 text-stone-600 whitespace-nowrap">{tx.method}</td>
                      <td
                        className={`py-3 text-right font-serif font-bold whitespace-nowrap ${
                          tx.type === 'Entrada' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {tx.type === 'Entrada' ? '+' : '-'} {formatCurrency(tx.amount)}
                      </td>
                      <td className="py-3 text-right">
                        {tx.isDeletable && (
                          <button
                            onClick={() => setEntryToDelete(tx)}
                            className="p-1.5 rounded-lg text-rose-600 hover:text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200/60 transition cursor-pointer shadow-2xs"
                            title="Excluir este lançamento financeiro"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* MODAL: Cadastrar Despesa / Saída */}
      {(showExpenseModal || showRevenueModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
              <h3 className="font-serif font-bold text-lg text-stone-900 flex items-center gap-2">
                {type === 'Despesa' ? (
                  <>
                    <TrendingDown className="w-5 h-5 text-rose-600" />
                    Registrar Despesa
                  </>
                ) : (
                  <>
                    <TrendingUp className="w-5 h-5 text-emerald-600" />
                    Registrar Entrada Extra
                  </>
                )}
              </h3>
              <button
                onClick={() => {
                  setShowExpenseModal(false);
                  setShowRevenueModal(false);
                }}
                className="p-1 rounded-full text-stone-400 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Descrição do Lançamento *
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    type === 'Despesa'
                      ? 'Ex: Compra de 5 metros de linho e zíper no Brás'
                      : 'Ex: Venda de retalhos de tecido ou curso presencial'
                  }
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Valor (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className={`w-full text-base font-bold px-3 py-2 rounded-xl border border-stone-300 ${
                      type === 'Despesa' ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  />
                </div>

                <div>
                  <label className="font-semibold text-stone-700 block mb-1">
                    Data *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Categoria
                </label>
                {type === 'Despesa' ? (
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  >
                    {expenseCategories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    placeholder="Ex: Venda Direta / Oficina"
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                )}
              </div>

              <div>
                <label className="font-semibold text-stone-700 block mb-1">
                  Forma de Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300"
                >
                  <option value="Pix">Pix</option>
                  <option value="Cartão de Crédito">Cartão de Crédito</option>
                  <option value="Cartão de Débito">Cartão de Débito</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="Boleto">Boleto</option>
                </select>
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowExpenseModal(false);
                    setShowRevenueModal(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2 rounded-xl text-white font-bold shadow-xs cursor-pointer ${
                    type === 'Despesa'
                      ? 'bg-rose-600 hover:bg-rose-500'
                      : 'bg-emerald-700 hover:bg-emerald-600'
                  }`}
                >
                  Salvar Lançamento
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Report Only for Print / PDF with Official Atelier Logo */}
      <div id="printable-finance" className="hidden print:block space-y-6 text-stone-900 text-xs">
        <div className="flex items-start justify-between border-b-2 border-[#7219B6] pb-4 gap-4">
          <div className="flex items-center gap-4">
            {profile?.logo ? (
              <img
                src={profile.logo}
                alt="Logomarca do Ateliê"
                className="w-20 h-20 object-contain rounded-2xl border-2 border-[#BA66F2]/40 bg-white p-1 shrink-0"
              />
            ) : (
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] text-white font-black text-2xl flex items-center justify-center shrink-0">
                {profile?.name?.slice(0, 1) || 'A'}
              </div>
            )}
            <div>
              <h2 className="font-serif font-black text-2xl text-[#310B48]">
                {profile?.name || 'MEU ATELIÊ'}
              </h2>
              <p className="text-sm font-semibold text-stone-700">{profile?.artisanName || 'Diane Rocha'} &bull; Artesã Responsável</p>
              <p className="text-xs text-stone-600">WhatsApp: {profile?.phone}</p>
              {profile?.address && <p className="text-xs text-stone-500">{profile.address}</p>}
            </div>
          </div>
          <div className="text-right">
            <span className="font-black uppercase text-xs tracking-wider bg-[#310B48] text-white px-3 py-1 rounded-md">
              RELATÓRIO FINANCEIRO
            </span>
            <div className="text-xs text-stone-500 mt-1">
              Emitido em {new Date().toLocaleDateString('pt-BR')}
            </div>
          </div>
        </div>

        {/* Financial Summary — 2 colunas no celular (4 ficava com ~85px
            por cartão e quebrava os valores); 4 só no computador. */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="border border-stone-300 p-3 rounded-xl bg-stone-50">
            <span className="text-[10px] uppercase font-bold text-stone-500">Vendas do Mês:</span>
            <div className="font-serif font-bold text-sm text-[#310B48] mt-0.5">
              {formatCurrency(finance?.totalSalesBilled || 0)}
            </div>
          </div>
          <div className="border border-emerald-300 p-3 rounded-xl bg-emerald-50">
            <span className="text-[10px] uppercase font-bold text-emerald-800">Recebido em Caixa:</span>
            <div className="font-serif font-bold text-sm text-emerald-900 mt-0.5">
              {formatCurrency(finance?.totalPaymentsReceived || 0)}
            </div>
          </div>
          <div className="border border-rose-300 p-3 rounded-xl bg-rose-50">
            <span className="text-[10px] uppercase font-bold text-rose-800">Total Despesas:</span>
            <div className="font-serif font-bold text-sm text-rose-900 mt-0.5">
              {formatCurrency(finance?.totalExpenses || 0)}
            </div>
          </div>
          <div className="border border-purple-300 p-3 rounded-xl bg-purple-50">
            <span className="text-[10px] uppercase font-bold text-[#7219B6]">Resultado Líquido:</span>
            <div className="font-serif font-bold text-sm text-[#310B48] mt-0.5">
              {formatCurrency(finance?.netProfit || 0)}
            </div>
          </div>
        </div>

        {/* Transactions Table */}
        <div>
          <h4 className="font-bold text-sm text-[#310B48] mb-2">Movimentações Financeiras:</h4>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b-2 border-stone-300 text-stone-600 uppercase text-[10px]">
                <th className="text-left py-2">Data</th>
                <th className="text-left py-2">Descrição</th>
                <th className="text-center py-2">Tipo</th>
                <th className="text-center py-2">Forma</th>
                <th className="text-right py-2">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {allTransactions.slice(0, 40).map((t) => (
                <tr key={t.id}>
                  <td className="py-2 text-stone-500">{t.date}</td>
                  <td className="py-2 font-medium text-stone-800">{t.description}</td>
                  <td className="py-2 text-center font-bold">
                    <span className={t.type === 'Entrada' ? 'text-emerald-700' : 'text-rose-700'}>
                      {t.type}
                    </span>
                  </td>
                  <td className="py-2 text-center text-stone-600">{t.method}</td>
                  <td className="py-2 text-right font-bold">
                    <span className={t.type === 'Entrada' ? 'text-emerald-800' : 'text-rose-800'}>
                      {t.type === 'Entrada' ? '+' : '-'} {formatCurrency(t.amount)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Seguro de Confirmação de Exclusão Financeira */}
      <ConfirmDeleteModal
        isOpen={!!entryToDelete}
        title="Excluir Lançamento Financeiro"
        message="Tem certeza de que deseja remover este lançamento do seu fluxo de caixa?"
        itemName={entryToDelete ? `${entryToDelete.description} (${formatCurrency(entryToDelete.amount)})` : undefined}
        confirmLabel="Sim, Excluir Lançamento"
        onClose={() => setEntryToDelete(null)}
        onConfirm={async () => {
          if (entryToDelete) {
            await onDeleteFinanceEntry(entryToDelete.id);
            setEntryToDelete(null);
          }
        }}
      />
    </div>
  );
};
