import React from 'react';
import { DeliveryAlert } from '../types';
import {
  AlertTriangle,
  Clock,
  CheckCircle,
  Eye,
  CalendarCheck,
  BellRing,
  Sparkles,
} from 'lucide-react';

interface DeliveryAlarmBannerProps {
  alerts: DeliveryAlert[];
  onViewOrder: (orderId: string) => void;
  onDismiss: (orderId: string) => void;
  onSnooze: (orderId: string) => void;
  onMarkDelivered: (orderId: string) => void;
}

export const DeliveryAlarmBanner: React.FC<DeliveryAlarmBannerProps> = ({
  alerts,
  onViewOrder,
  onDismiss,
  onSnooze,
  onMarkDelivered,
}) => {
  if (!alerts || alerts.length === 0) {
    return null;
  }

  return (
    <div className="bg-[#F2E5FF]/40 border-b border-[#BA66F2]/30">
      <div className="max-w-7xl mx-auto px-4 py-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#E615A8] opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-[#E615A8]"></span>
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-[#310B48] flex items-center gap-1.5">
              <BellRing className="w-3.5 h-3.5 text-[#E615A8]" />
              Alarme de Produção & Entregas ({alerts.length})
            </span>
          </div>
          <span className="text-[11px] text-[#7219B6] font-medium hidden sm:inline">
            Avisos automáticos configurados
          </span>
        </div>

        <div className="space-y-2">
          {alerts.map((alert) => {
            const isToday = alert.type === 'today';
            const isOverdue = alert.type === 'overdue';
            const isCritical2Days = alert.type === 'critical_2_days';

            let borderClass = 'border-[#BA66F2]/40 bg-white text-[#33243E] shadow-sm';
            let badgeBg = 'bg-[#7219B6] text-white';
            let icon = <Clock className="w-5 h-5 text-[#7219B6] shrink-0" />;

            if (isOverdue) {
              borderClass = 'border-rose-400 bg-rose-50/90 text-rose-950 shadow-sm';
              badgeBg = 'bg-rose-600 text-white';
              icon = <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />;
            } else if (isToday) {
              borderClass = 'border-[#E615A8] bg-[#F2E5FF]/80 text-[#310B48] ring-1 ring-[#E615A8]/50 shadow-md';
              badgeBg = 'bg-[#E615A8] text-white animate-pulse';
              icon = <Sparkles className="w-5 h-5 text-[#E615A8] shrink-0" />;
            } else if (isCritical2Days) {
              borderClass = 'border-[#BA66F2] bg-white text-[#33243E] ring-1 ring-[#BA66F2]/30 shadow-md';
              badgeBg = 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white';
              icon = <AlertTriangle className="w-5 h-5 text-[#E615A8] shrink-0" />;
            }

            return (
              <div
                key={alert.id}
                className={`p-3.5 rounded-2xl border transition-all ${borderClass} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5">{icon}</div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider ${badgeBg}`}>
                        {alert.title}
                      </span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#F2E5FF] text-[#310B48] border border-[#BA66F2]/20">
                        {alert.orderId}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded bg-stone-100 text-stone-700 border border-stone-200">
                        Status: <strong>{alert.productionStatus}</strong>
                      </span>
                    </div>

                    <div className="text-sm font-medium text-stone-900">
                      Cliente: <strong className="text-stone-950">{alert.clientName}</strong> &bull; Produto:{' '}
                      <span className="text-stone-800 font-semibold">{alert.productName}</span>
                    </div>

                    <div className="text-xs text-stone-600 mt-0.5 flex items-center gap-3">
                      <span>
                        Data prevista de entrega: <strong className="text-stone-800">{alert.deliveryDate}</strong>
                      </span>
                      {alert.daysDiff > 0 && (
                        <span className="font-semibold text-[#E615A8]">
                          (Restam {alert.daysDiff} dia{alert.daysDiff > 1 ? 's' : ''})
                        </span>
                      )}
                      {alert.daysDiff === 0 && (
                        <span className="font-bold text-[#E615A8] underline">
                          (Entrega programada para hoje!)
                        </span>
                      )}
                      {alert.daysDiff < 0 && (
                        <span className="font-bold text-rose-700">
                          (Venceu há {Math.abs(alert.daysDiff)} dia{Math.abs(alert.daysDiff) > 1 ? 's' : ''})
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Direct Action Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 self-end sm:self-center shrink-0">
                  <button
                    onClick={() => onViewOrder(alert.orderId)}
                    title="Abrir detalhes completos da encomenda"
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-stone-50 text-stone-800 text-xs font-semibold border border-stone-300 shadow-2xs transition cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-stone-600" />
                    <span>Ver Encomenda</span>
                  </button>

                  <button
                    onClick={() => onDismiss(alert.orderId)}
                    title="Marcar aviso como visto"
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-stone-50 text-stone-700 text-xs font-medium border border-stone-300 transition cursor-pointer"
                  >
                    <span>Marcar como Visto</span>
                  </button>

                  <button
                    onClick={() => onSnooze(alert.orderId)}
                    title="Adiar aviso para amanhã"
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-stone-50 text-stone-700 text-xs font-medium border border-stone-300 transition cursor-pointer"
                  >
                    <CalendarCheck className="w-3.5 h-3.5 text-[#BA66F2]" />
                    <span>Adiar (+1 dia)</span>
                  </button>

                  <button
                    onClick={() => onMarkDelivered(alert.orderId)}
                    title="Marcar pedido como concluído e entregue"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Marcar Concluído</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
