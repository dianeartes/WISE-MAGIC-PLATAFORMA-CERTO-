import React, { useState } from 'react';
import { Order, ArtisanProfile } from '../types';
import { Printer, X, Receipt, CheckCircle2, Download } from 'lucide-react';
import { generateReceiptPdf } from '../utils/pdfExport';

interface ReceiptModalProps {
  order: Order | null;
  profile: ArtisanProfile | null;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  order,
  profile,
  onClose,
}) => {
  if (!order) return null;

  const [receiptPdfBlobUrl, setReceiptPdfBlobUrl] = useState<string | null>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const amountReceived = order.depositPaid;
  const todayFormatted = new Date().toLocaleDateString('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const handleDownloadPdf = () => {
    try {
      setIsGeneratingPdf(true);
      const url = generateReceiptPdf(order, profile);
      setReceiptPdfBlobUrl(url);
    } catch (err) {
      console.error('Error generating receipt PDF:', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-stone-200 my-8">
        {/* Header Controls (Hidden on Print) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-stone-200 mb-6 gap-3 print:hidden">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-serif font-black text-lg text-stone-900">
                Recibo de Pagamento Oficial
              </h3>
              <p className="text-xs text-stone-500">Documento pronto para envio no WhatsApp e download em PDF</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-md transition disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              <span>{isGeneratingPdf ? 'Gerando...' : '📥 Baixar em PDF'}</span>
            </button>

            {receiptPdfBlobUrl && (
              <a
                href={receiptPdfBlobUrl}
                download={`Recibo_${(order.clientName || 'Cliente').replace(/\s+/g, '_')}.pdf`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-1 shadow-md transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Salvar Arquivo</span>
              </a>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-stone-400 hover:bg-stone-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Certificate with Official Atelier Logo */}
        <div id="printable-receipt" className="border-2 border-stone-800 p-6 sm:p-8 rounded-3xl space-y-6 text-stone-900 text-sm bg-stone-50/50">
          {/* Letterhead with Atelier Logo */}
          <div className="flex items-center justify-between border-b-2 border-stone-800 pb-5 gap-4">
            <div className="flex items-center gap-4">
              {profile?.logo ? (
                <img
                  src={profile.logo}
                  alt="Logomarca do Ateliê"
                  className="w-20 h-20 object-contain rounded-2xl border-2 border-stone-300 bg-white p-1 shrink-0 shadow-xs"
                />
              ) : (
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] text-white font-black text-2xl flex items-center justify-center shrink-0">
                  {profile?.name?.slice(0, 1) || 'A'}
                </div>
              )}
              <div>
                <h2 className="font-serif font-black text-2xl text-stone-900 tracking-tight">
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
              <span className="font-black uppercase text-xs tracking-wider bg-stone-900 text-white px-3 py-1 rounded-lg">
                RECIBO
              </span>
              <div className="font-mono font-bold text-sm text-stone-700 mt-1.5">
                Nº {order.id}-REC
              </div>
              <div className="font-serif font-black text-xl text-emerald-800 mt-1">
                {formatCurrency(amountReceived)}
              </div>
            </div>
          </div>

          {/* Statement */}
          <div className="space-y-4 leading-relaxed text-sm sm:text-base">
            <p>
              Recebemos de <strong className="text-stone-900">{order.clientName}</strong>, a quantia de{' '}
              <strong className="text-emerald-900 font-black underline">
                {formatCurrency(amountReceived)}
              </strong>
              , referente ao {order.paymentStatus === 'Pago total' ? 'pagamento total' : 'sinal / pagamento parcial'} da encomenda{' '}
              <strong className="font-mono">#{order.id}</strong> (
              {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}).
            </p>

            <div className="bg-white p-4 rounded-2xl border border-stone-200 space-y-2 text-sm">
              <div className="flex justify-between">
                <span>Valor Total da Encomenda:</span>
                <span className="font-bold">{formatCurrency(order.total)}</span>
              </div>
              <div className="flex justify-between text-emerald-800 font-bold">
                <span>Total Pago até o momento:</span>
                <span>{formatCurrency(order.depositPaid)}</span>
              </div>
              <div className="flex justify-between text-stone-700 font-bold pt-1.5 border-t border-stone-100">
                <span>Saldo Restante a Pagar na Entrega:</span>
                <span>{formatCurrency(order.balanceDue)}</span>
              </div>
            </div>

            {order.payments && order.payments.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="font-bold text-xs uppercase tracking-wider text-stone-500 block">
                  Histórico de Pagamentos Desta Encomenda:
                </span>
                <div className="divide-y divide-stone-200 border border-stone-200 rounded-xl overflow-hidden bg-white text-xs">
                  {order.payments.map((p) => (
                    <div key={p.id} className="p-2.5 flex justify-between items-center">
                      <div>
                        <strong>{formatCurrency(p.amount)}</strong> &bull; {p.method}
                        <span className="text-stone-400 block text-[11px]">{p.note}</span>
                      </div>
                      <span className="text-stone-500">{p.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-xs text-stone-500 italic">
              Agradecemos imensamente pela preferência e confiança em nosso trabalho artesanal!
            </p>
          </div>

          {/* Signature and Date */}
          <div className="pt-6 border-t border-stone-300 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="text-stone-600">
              Emitido em {todayFormatted}
            </div>

            <div className="text-center min-w-[200px]">
              <div className="border-b border-stone-800 w-full mb-1"></div>
              <span className="font-bold text-stone-800">{profile?.name || 'MEU ATELIÊ'}</span>
              <span className="block text-[11px] text-stone-500">{profile?.artisanName}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
