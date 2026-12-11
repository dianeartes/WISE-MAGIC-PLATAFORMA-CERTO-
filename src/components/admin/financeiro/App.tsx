import "./theme.css";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "../../../lib/space-client";
import {
AlertTriangle,
ArrowDownToLine,
Banknote,
Cake,
CreditCard,
LayoutDashboard,
Pencil,
Plus,
ReceiptText,
Repeat,
Search,
Trash2,
TrendingDown,
TrendingUp,
UserCheck,
UserMinus,
Users,
Wallet,
X,
} from "lucide-react";
import {
Area,
AreaChart,
Bar,
BarChart,
CartesianGrid,
Cell,
Legend,
Pie,
PieChart,
ResponsiveContainer,
Tooltip,
XAxis,
YAxis,
} from "recharts";
import { SafeAreaTopScrim } from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import { api, type ApiResponse } from "./api";
import type { Actions } from "../../../../server/apps/financeiro/actions";
const bannerWiseMagic = "/images/banner-wisemagic.png"; // subir public/images/banner-wisemagic.png (2,2 MB) via web do GitHub

const FIELDS = actionFields<typeof Actions>();

type Data = ApiResponse<typeof api, "getAll">;
type Cliente = Data["clientes"][number];
type Assinatura = Data["assinaturas"][number];
type Pagamento = Data["pagamentos"][number];
type Despesa = Data["despesas"][number];
type Retirada = Data["retiradas"][number];

type Section = "dashboard" | "clientes" | "assinaturas" | "pagamentos" | "despesas" | "retiradas";

const PLANOS_SUGERIDOS = ["Mensal", "Trimestral", "Semestral", "Anual", "Vitalício"];
const FORMAS = ["PIX", "Cartão", "Dinheiro", "Boleto", "Outro"] as const;
const PIE_COLORS = ["#c084fc", "#e0218a", "#38bdf8", "#8b5cf6", "#fbbf24", "#34d399"];

export function brl(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function parseDate(s: string): Date | null {
  if (!s) return null;
  const d = new Date(`${s}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtDate(s: string): string {
  const d = parseDate(s);
  return d ? d.toLocaleDateString("pt-BR") : "—";
}

function todayStr(): string {
  const n = new Date();
  const m = String(n.getMonth() + 1).padStart(2, "0");
  const d = String(n.getDate()).padStart(2, "0");
  return `${n.getFullYear()}-${m}-${d}`;
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function diffDays(dateStr: string): number {
  const d = parseDate(dateStr);
  if (!d) return Number.POSITIVE_INFINITY;
  return Math.round((startOfDay(d).getTime() - startOfDay(new Date()).getTime()) / 86400000);
}

function calcIdade(nascStr: string): number {
  const nasc = parseDate(nascStr);
  if (!nasc) return 0;
  const now = new Date();
  let idade = now.getFullYear() - nasc.getFullYear();
  const m = now.getMonth() - nasc.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < nasc.getDate())) idade -= 1;
  return idade;
}

function parseValor(s: string): number {
  const n = Number(s.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
}

/* ---------- componentes pequenos ---------- */

function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "violet",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  icon: ReactNode;
  tone?: "violet" | "success" | "danger" | "warning" | "magenta";
}) {
  const tones: Record<string, string> = {
    violet: "bg-[#8b5cf6]/20 text-[#c084fc]",
    success: "bg-[#34d399]/15 text-[#34d399]",
    danger: "bg-[#f87171]/15 text-[#f87171]",
    warning: "bg-[#fbbf24]/15 text-[#fbbf24]",
    magenta: "bg-[#e0218a]/20 text-[#f472b6]",
  };
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs lg:text-sm font-medium tracking-wide text-[var(--dim)] uppercase">{label}</p>
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span>
      </div>
      <p className="font-display mt-1 text-2xl font-bold break-words">{value}</p>
      {hint ? <p className="mt-0.5 text-xs lg:text-sm text-[var(--dim)]">{hint}</p> : null}
    </div>
  );
}

function SectionCard({
  title,
  description,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 ${className}`}>
      <h3 className="font-display text-base font-bold">{title}</h3>
      {description ? <p className="mt-0.5 text-xs lg:text-sm text-[var(--dim)]">{description}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Pill({ tone, children }: { tone: "danger" | "warning" | "info" | "success"; children: ReactNode }) {
  const tones: Record<string, string> = {
    danger: "bg-[#f87171]/15 text-[#fca5a5] border-[#f87171]/30",
    warning: "bg-[#fbbf24]/15 text-[#fcd34d] border-[#fbbf24]/30",
    info: "bg-[#38bdf8]/15 text-[#7dd3fc] border-[#38bdf8]/30",
    success: "bg-[#34d399]/15 text-[#6ee7b7] border-[#34d399]/30",
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

function EmptyState({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-4 py-10 text-center">
      <p className="text-sm lg:text-base text-[var(--dim)]">{text}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border transition ${
        danger
          ? "border-[#f87171]/40 text-[#f87171] hover:bg-[#f87171]/10"
          : "border-[var(--border)] text-[var(--dim)] hover:bg-white/5 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm lg:text-base font-semibold">{label}</span>
      {children}
    </label>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          <IconBtn label="Fechar" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconBtn>
        </div>
        {children}
      </div>
    </div>
  );
}

function ConfirmDelete({
  title,
  text,
  onCancel,
  onConfirm,
  pending,
}: {
  title: string;
  text: string;
  onCancel: () => void;
  onConfirm: () => void;
  pending: boolean;
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="text-sm lg:text-base text-[var(--dim)]">{text}</p>
      <div className="mt-5 flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 rounded-full border border-[var(--border)] px-4 py-2.5 text-sm lg:text-base font-semibold"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={pending}
          className="flex-1 rounded-full bg-[#dc2626] px-4 py-2.5 text-sm lg:text-base font-bold text-white disabled:opacity-50"
        >
          {pending ? "Excluindo…" : "Excluir"}
        </button>
      </div>
    </Modal>
  );
}

function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-[#f87171]/40 bg-[#f87171]/10 px-3 py-2 text-sm lg:text-base text-[#fca5a5]">
      {message}
    </p>
  );
}

function SubmitBtn({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="grad-btn w-full rounded-full px-5 py-3 text-sm lg:text-base font-bold shadow-lg shadow-[#e0218a]/25 disabled:opacity-50"
    >
      {pending ? "Salvando…" : children}
    </button>
  );
}

/* ---------- Dashboard ---------- */

function Dashboard({
  data,
  go,
  invalidate,
}: {
  data: Data;
  go: (s: Section) => void;
  invalidate: () => void;
}) {
  const { clientes, assinaturas, pagamentos, despesas, retiradas, pendencias } = data;

  const delPendenciaMut = useMutation({
    mutationFn: async (id: number) => await api.deletePendencia({ id }),
    onSuccess: () => invalidate(),
  });

  const stats = useMemo(() => {
    const now = new Date();
    const startDay = startOfDay(now);
    const startWeek = new Date(now);
    startWeek.setDate(now.getDate() - 7);
    const startMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startYear = new Date(now.getFullYear(), 0, 1);
    const sum = (arr: { valor: number }[]) => arr.reduce((a, b) => a + b.valor, 0);
    const inRange = <T extends { data: string }>(arr: T[], from: Date) =>
      arr.filter((x) => {
        const d = parseDate(x.data);
        return d !== null && d >= from;
      });

    const totalRec = sum(pagamentos);
    const totalDes = sum(despesas);
    const totalRet = sum(retiradas);
    const porForma = (forma: string) =>
      pagamentos.filter((p) => p.forma_pagamento === forma).reduce((a, b) => a + b.valor, 0);

    return {
      total: clientes.length,
      ativos: clientes.filter((c) => c.status === "Ativo").length,
      inativos: clientes.filter((c) => c.status === "Inativo").length,
      recDia: sum(inRange(pagamentos, startDay)),
      recSem: sum(inRange(pagamentos, startWeek)),
      recMes: sum(inRange(pagamentos, startMonth)),
      recAno: sum(inRange(pagamentos, startYear)),
      totalRec,
      previstoProx30: assinaturas
        .filter((a) => a.status !== "Cancelada")
        .filter((a) => {
          const d = diffDays(a.proximo_vencimento);
          return d >= 0 && d <= 30;
        })
        .reduce((a, b) => a + b.valor, 0),
      desDia: sum(inRange(despesas, startDay)),
      desMes: sum(inRange(despesas, startMonth)),
      desAno: sum(inRange(despesas, startYear)),
      totalDes,
      totalRet,
      lucro: totalRec - totalDes,
      saldo: totalRec - totalDes - totalRet,
      pix: porForma("PIX"),
      cartao: porForma("Cartão"),
    };
  }, [clientes, assinaturas, pagamentos, despesas, retiradas]);

  const serieMensal = useMemo(() => {
    const months = Array.from({ length: 6 }).map((_, i) => {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - (5 - i));
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return { key, label: d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "") };
    });
    return months.map(({ key, label }) => {
      const receitas = pagamentos.filter((p) => p.data.startsWith(key)).reduce((a, b) => a + b.valor, 0);
      const desp = despesas.filter((d) => d.data.startsWith(key)).reduce((a, b) => a + b.valor, 0);
      return { mes: label, Receitas: receitas, Despesas: desp };
    });
  }, [pagamentos, despesas]);

  const porPlano = useMemo(() => {
    const map = new Map<string, number>();
    clientes.forEach((c) => {
      const plano = c.plano.trim() || "Sem plano";
      map.set(plano, (map.get(plano) ?? 0) + 1);
    });
    return Array.from(map, ([name, value]) => ({ name, value }));
  }, [clientes]);

  const porFormaData = useMemo(
    () =>
      FORMAS.map((f) => ({
        name: f,
        value: pagamentos.filter((p) => p.forma_pagamento === f).reduce((a, b) => a + b.valor, 0),
      })).filter((x) => x.value > 0),
    [pagamentos],
  );

  const alertas = useMemo(
    () =>
      assinaturas
        .filter((a) => a.status !== "Cancelada")
        .map((a) => ({ a, dias: diffDays(a.proximo_vencimento) }))
        .filter((x) => x.dias <= 7)
        .sort((x, y) => x.dias - y.dias)
        .slice(0, 6),
    [assinaturas],
  );

  // Alerta de vencimento em 2 dias: assinaturas ativas que vencem hoje,
  // amanhã ou depois de amanhã, para a dona falar com a cliente antes de
  // o acesso cair. Vencidas não entram aqui (já aparecem como vencidas
  // na lista de assinaturas e no alerta de 7 dias).
  const vencendoEm2Dias = useMemo(
    () =>
      assinaturas
        .filter((a) => a.status !== "Cancelada")
        .map((a) => ({ a, dias: diffDays(a.proximo_vencimento) }))
        .filter((x) => x.dias >= 0 && x.dias <= 2)
        .sort((x, y) => x.dias - y.dias),
    [assinaturas],
  );

  const mesAtual = new Date().getMonth();
  const aniversariantesMes = clientes.filter((c) => {
    const d = parseDate(c.data_nascimento);
    return d !== null && d.getMonth() === mesAtual;
  });

  const aniversariantes = useMemo(() => {
    const now = new Date();
    const hoje = startOfDay(now);
    return clientes
      .map((c) => {
        const nasc = parseDate(c.data_nascimento);
        if (!nasc) return null;
        const proximo = new Date(now.getFullYear(), nasc.getMonth(), nasc.getDate());
        if (proximo < hoje) proximo.setFullYear(now.getFullYear() + 1);
        const diasAte = Math.round((proximo.getTime() - hoje.getTime()) / 86400000);
        return { c, diasAte, idade: calcIdade(c.data_nascimento) + (diasAte === 0 ? 0 : 0) };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null && x.diasAte <= 30)
      .sort((a, b) => a.diasAte - b.diasAte)
      .slice(0, 6);
  }, [clientes]);

  const ultimosPagamentos = pagamentos.slice(0, 6);
  const tooltipStyle = {
    background: "#2d1552",
    border: "1px solid #3b2560",
    borderRadius: 12,
    color: "#f5eefc",
  } as const;

  return (
    <div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#8b5cf6]/50 bg-gradient-to-br from-[#8b5cf6]/30 to-[#e0218a]/20 p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs lg:text-sm font-semibold tracking-wide text-[#d8c8f5] uppercase">Saldo atual</p>
            <Wallet className="h-5 w-5 text-[#e9d5ff]" />
          </div>
          <p className={`font-display mt-2 text-3xl font-extrabold ${stats.saldo >= 0 ? "text-white" : "text-[#fca5a5]"}`}>
            {brl(stats.saldo)}
          </p>
          <p className="mt-1 text-xs lg:text-sm text-[#d8c8f5]">Recebido − despesas − retiradas</p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs lg:text-sm font-semibold tracking-wide text-[var(--dim)] uppercase">Lucro líquido</p>
            <TrendingUp className="h-5 w-5 text-[#34d399]" />
          </div>
          <p className={`font-display mt-2 text-3xl font-extrabold ${stats.lucro >= 0 ? "text-[#34d399]" : "text-[#f87171]"}`}>
            {brl(stats.lucro)}
          </p>
          <p className="mt-1 text-xs lg:text-sm text-[var(--dim)]">Receitas − despesas (tudo)</p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <p className="text-xs lg:text-sm font-semibold tracking-wide text-[var(--dim)] uppercase">Previsto em 30 dias</p>
            <Repeat className="h-5 w-5 text-[#c084fc]" />
          </div>
          <p className="font-display mt-2 text-3xl font-extrabold text-[#c084fc]">{brl(stats.previstoProx30)}</p>
          <p className="mt-1 text-xs lg:text-sm text-[var(--dim)]">Assinaturas que vencem nos próximos 30 dias</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total de clientes" value={stats.total} hint={`${stats.ativos} ativas`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Clientes ativas" value={stats.ativos} hint="Assinaturas em dia" icon={<UserCheck className="h-5 w-5" />} tone="success" />
        <StatCard label="Inativas" value={stats.inativos} hint="Canceladas / pausadas" icon={<UserMinus className="h-5 w-5" />} tone="danger" />
        <StatCard label="Aniversariantes do mês" value={aniversariantesMes.length} hint="Clientes fazem aniversário" icon={<Cake className="h-5 w-5" />} tone="magenta" />
        <StatCard label="Receita hoje" value={brl(stats.recDia)} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Receita semana" value={brl(stats.recSem)} hint="Últimos 7 dias" icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Receita mês" value={brl(stats.recMes)} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Receita ano" value={brl(stats.recAno)} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Total recebido" value={brl(stats.totalRec)} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Despesas hoje" value={brl(stats.desDia)} icon={<TrendingDown className="h-5 w-5" />} tone="danger" />
        <StatCard label="Despesas mês" value={brl(stats.desMes)} icon={<TrendingDown className="h-5 w-5" />} tone="danger" />
        <StatCard label="Despesas ano" value={brl(stats.desAno)} hint={`Total: ${brl(stats.totalDes)}`} icon={<TrendingDown className="h-5 w-5" />} tone="danger" />
        <StatCard label="Total retiradas" value={brl(stats.totalRet)} icon={<ArrowDownToLine className="h-5 w-5" />} tone="warning" />
        <StatCard label="Recebido em PIX" value={brl(stats.pix)} icon={<Banknote className="h-5 w-5" />} tone="magenta" />
        <StatCard label="Recebido em cartão" value={brl(stats.cartao)} icon={<CreditCard className="h-5 w-5" />} tone="magenta" />
      </div>

      <div className="mt-4">
        <SectionCard
          title={`Vencendo em 2 dias (${vencendoEm2Dias.length})`}
          description="Assinaturas que vencem em até 2 dias — fale com a cliente para ela pagar e não perder o acesso"
        >
          {vencendoEm2Dias.length === 0 ? (
            <p className="text-sm lg:text-base text-[var(--dim)]">Nenhuma assinatura vencendo nos próximos 2 dias.</p>
          ) : (
            <ul className="space-y-2">
              {vencendoEm2Dias.map(({ a, dias }) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#fbbf24]/40 bg-[#fbbf24]/10 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm lg:text-base font-semibold">{a.cliente_nome}</p>
                    <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                      {a.cliente_email || "Sem e-mail"}
                      {a.cliente_telefone ? ` • WhatsApp ${a.cliente_telefone}` : " • Sem WhatsApp"}
                    </p>
                    <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                      {a.plano || "Mensal"} • {brl(a.valor)} • vence em {fmtDate(a.proximo_vencimento)}
                    </p>
                  </div>
                  {dias === 0 ? (
                    <Pill tone="warning">Vence hoje</Pill>
                  ) : dias === 1 ? (
                    <Pill tone="warning">Amanhã</Pill>
                  ) : (
                    <Pill tone="info">Em 2 dias</Pill>
                  )}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => go("assinaturas")}
            className="mt-3 text-sm lg:text-base font-semibold text-[#c084fc] underline-offset-2 hover:underline"
          >
            Ver todas as assinaturas
          </button>
        </SectionCard>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard className="xl:col-span-2" title="Receitas × Despesas (6 meses)" description="Evolução mensal do resultado">
          {pagamentos.length === 0 && despesas.length === 0 ? (
            <p className="py-10 text-center text-sm lg:text-base text-[var(--dim)]">
              Lance pagamentos e despesas para ver a evolução aqui.
            </p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer>
                <AreaChart data={serieMensal} margin={{ left: 0, right: 12, top: 10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gRec" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#c084fc" stopOpacity={0.55} />
                      <stop offset="100%" stopColor="#c084fc" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gDes" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e0218a" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="#e0218a" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#3b2560" strokeDasharray="3 3" />
                  <XAxis dataKey="mes" stroke="#b9a8d9" fontSize={12} />
                  <YAxis stroke="#b9a8d9" fontSize={12} tickFormatter={(v: number) => brl(v).replace("R$", "")} width={70} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => brl(Number(v ?? 0))} />
                  <Legend />
                  <Area type="monotone" dataKey="Receitas" stroke="#c084fc" fill="url(#gRec)" strokeWidth={2} />
                  <Area type="monotone" dataKey="Despesas" stroke="#e0218a" fill="url(#gDes)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Clientes por plano" description="Distribuição das clientes cadastradas">
          {clientes.length === 0 ? (
            <p className="py-10 text-center text-sm lg:text-base text-[var(--dim)]">Nenhuma cliente cadastrada ainda.</p>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={porPlano} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={4}>
                    {porPlano.map((p, i) => (
                      <Cell key={p.name} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Receita por forma de pagamento" className="xl:col-span-2">
          {porFormaData.length === 0 ? (
            <p className="py-10 text-center text-sm lg:text-base text-[var(--dim)]">Nenhum pagamento lançado ainda.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer>
                <BarChart data={porFormaData} margin={{ left: 0, right: 12, top: 10, bottom: 0 }}>
                  <CartesianGrid stroke="#3b2560" strokeDasharray="3 3" />
                  <XAxis dataKey="name" stroke="#b9a8d9" fontSize={12} />
                  <YAxis stroke="#b9a8d9" fontSize={12} tickFormatter={(v: number) => brl(v).replace("R$", "")} width={70} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => brl(Number(v ?? 0))} />
                  <Bar dataKey="value" name="Recebido" fill="#8b5cf6" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Alertas de vencimento" description="Próximos 7 dias e atrasadas">
          {alertas.length === 0 ? (
            <p className="text-sm lg:text-base text-[var(--dim)]">Nenhum vencimento próximo.</p>
          ) : (
            <ul className="space-y-2">
              {alertas.map(({ a, dias }) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[rgba(21,8,38,0.5)] p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm lg:text-base font-semibold">{a.cliente_nome}</p>
                    <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                      {a.plano || "Assinatura"} • {fmtDate(a.proximo_vencimento)} • {brl(a.valor)}
                    </p>
                  </div>
                  {dias < 0 ? (
                    <Pill tone="danger">
                      <AlertTriangle className="mr-1 h-3 w-3" />
                      Atraso {Math.abs(dias)}d
                    </Pill>
                  ) : dias === 0 ? (
                    <Pill tone="warning">Vence hoje</Pill>
                  ) : dias === 1 ? (
                    <Pill tone="warning">Amanhã</Pill>
                  ) : (
                    <Pill tone="info">Em {dias}d</Pill>
                  )}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => go("assinaturas")}
            className="mt-3 text-sm lg:text-base font-semibold text-[#c084fc] underline-offset-2 hover:underline"
          >
            Ver todas as assinaturas
          </button>
        </SectionCard>
      </div>

      {pendencias.length > 0 && (
        <div className="mt-4">
          <SectionCard
            title="Pagamentos sem conta — conferir"
            description="O dinheiro entrou no Mercado Pago, mas o e-mail do pagador não casa com nenhuma conta"
          >
            <ul className="space-y-2">
              {pendencias.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#f87171]/40 bg-[#f87171]/10 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm lg:text-base font-semibold">{p.email}</p>
                    <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                      {fmtDate(p.data)} • {p.forma_pagamento} • {p.motivo}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-display font-bold whitespace-nowrap text-[#34d399]">
                      {brl(p.valor)}
                    </span>
                    <button
                      type="button"
                      disabled={delPendenciaMut.isPending}
                      onClick={() => delPendenciaMut.mutate(p.id)}
                      className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs lg:text-sm font-semibold disabled:opacity-50"
                    >
                      Já resolvi
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs lg:text-sm text-[var(--dim)]">
              Confira o pagamento no Mercado Pago ou crie a conta com esse e-mail; depois
              toque em “Já resolvi” para tirar daqui.
            </p>
          </SectionCard>
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        <SectionCard title="Aniversariantes" description="Próximos 30 dias">
          {aniversariantes.length === 0 ? (
            <p className="text-sm lg:text-base text-[var(--dim)]">Sem aniversários próximos.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {aniversariantes.map(({ c, diasAte, idade }) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#e0218a]/15 text-[#f472b6]">
                      <Cake className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm lg:text-base font-semibold">{c.nome}</p>
                      <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                        {fmtDate(c.data_nascimento)} • faz {idade + 1} anos
                      </p>
                    </div>
                  </div>
                  <Pill tone={diasAte === 0 ? "success" : "info"}>{diasAte === 0 ? "Hoje" : `Em ${diasAte}d`}</Pill>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard title="Últimos pagamentos" description="Pagamentos mais recentes lançados">
          {ultimosPagamentos.length === 0 ? (
            <p className="text-sm lg:text-base text-[var(--dim)]">Nenhum pagamento lançado ainda.</p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {ultimosPagamentos.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm lg:text-base font-semibold">{p.cliente_nome}</p>
                    <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                      {fmtDate(p.data)} • {p.forma_pagamento}
                    </p>
                  </div>
                  <span className="font-display font-bold text-[#34d399]">{brl(p.valor)}</span>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => go("pagamentos")}
            className="mt-3 text-sm lg:text-base font-semibold text-[#c084fc] underline-offset-2 hover:underline"
          >
            Ver todos os pagamentos
          </button>
        </SectionCard>
      </div>
    </div>
  );
}

/* ---------- Formulários ---------- */

function ClienteForm({
  initial,
  onClose,
  invalidate,
}: {
  initial: Cliente | null;
  onClose: () => void;
  invalidate: () => void;
}) {
  const [nome, setNome] = useState(initial?.nome ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [telefone, setTelefone] = useState(initial?.telefone ?? "");
  const [plano, setPlano] = useState(initial?.plano ?? "");
  const [status, setStatus] = useState<"Ativo" | "Inativo">(initial?.status === "Inativo" ? "Inativo" : "Ativo");
  const [nascimento, setNascimento] = useState(initial?.data_nascimento ?? "");
  const [erro, setErro] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () =>
      await api.saveCliente({
        ...(initial ? { id: initial.id } : {}),
        nome: nome.trim(),
        email: email.trim(),
        telefone: telefone.trim(),
        plano: plano.trim(),
        status,
        data_nascimento: nascimento,
      }),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (e) => setErro(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!nome.trim()) {
      setErro("Informe o nome da cliente.");
      return;
    }
    setErro(null);
    save.mutate();
  }

  return (
    <Modal title={initial ? "Editar cliente" : "Nova cliente"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nome">
          <input {...FIELDS.saveCliente.nome} className="field" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome da cliente" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="E-mail">
            <input {...FIELDS.saveCliente.email} type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="cliente@email.com" />
          </Field>
          <Field label="Telefone / WhatsApp">
            <input {...FIELDS.saveCliente.telefone} className="field" value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(00) 00000-0000" />
          </Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Plano">
            <input
              {...FIELDS.saveCliente.plano}
              className="field"
              value={plano}
              onChange={(e) => setPlano(e.target.value)}
              placeholder="Ex.: Mensal"
              list="planos-sugeridos"
            />
            <datalist id="planos-sugeridos">
              {PLANOS_SUGERIDOS.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </Field>
          <Field label="Status">
            <select
              aria-label="Status da cliente"
              className="field"
              value={status}
              onChange={(e) => setStatus(e.target.value as "Ativo" | "Inativo")}
            >
              <option value="Ativo">Ativo</option>
              <option value="Inativo">Inativo</option>
            </select>
          </Field>
        </div>
        <Field label="Data de nascimento">
          <input
            aria-label="Data de nascimento"
            type="date"
            className="field"
            value={nascimento}
            onChange={(e) => setNascimento(e.target.value)}
          />
        </Field>
        <FormError message={erro} />
        <SubmitBtn pending={save.isPending}>{initial ? "Salvar alterações" : "Cadastrar cliente"}</SubmitBtn>
      </form>
    </Modal>
  );
}

function AssinaturaForm({
  initial,
  clientes,
  onClose,
  invalidate,
}: {
  initial: Assinatura | null;
  clientes: Cliente[];
  onClose: () => void;
  invalidate: () => void;
}) {
  const [clienteId, setClienteId] = useState<number>(initial?.cliente_id ?? clientes[0]?.id ?? 0);
  const [plano, setPlano] = useState(initial?.plano ?? "");
  const [valor, setValor] = useState(initial ? String(initial.valor).replace(".", ",") : "");
  const [status, setStatus] = useState<"Ativa" | "Pendente" | "Cancelada">(
    initial?.status === "Pendente" || initial?.status === "Cancelada" ? initial.status : "Ativa",
  );
  const [inicio, setInicio] = useState(initial?.data_inicio ?? todayStr());
  const [vencimento, setVencimento] = useState(initial?.proximo_vencimento ?? todayStr());
  const [erro, setErro] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () =>
      await api.saveAssinatura({
        ...(initial ? { id: initial.id } : {}),
        cliente_id: clienteId,
        plano: plano.trim(),
        valor: parseValor(valor),
        status,
        data_inicio: inicio,
        proximo_vencimento: vencimento,
      }),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (e) => setErro(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!clienteId) {
      setErro("Escolha a cliente da assinatura.");
      return;
    }
    const v = parseValor(valor);
    if (!Number.isFinite(v) || v < 0) {
      setErro("Informe um valor válido para a assinatura.");
      return;
    }
    if (!vencimento) {
      setErro("Informe o próximo vencimento.");
      return;
    }
    setErro(null);
    save.mutate();
  }

  return (
    <Modal title={initial ? "Editar assinatura" : "Nova assinatura"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Cliente">
          <select
            aria-label="Cliente da assinatura"
            className="field"
            value={clienteId}
            onChange={(e) => setClienteId(Number(e.target.value))}
          >
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Plano">
            <input {...FIELDS.saveAssinatura.plano} className="field" value={plano} onChange={(e) => setPlano(e.target.value)} placeholder="Ex.: Mensal" list="planos-sugeridos" />
          </Field>
          <Field label="Valor (R$)">
            <input
              aria-label="Valor da assinatura em reais"
              className="field"
              inputMode="decimal"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              placeholder="29,90"
            />
          </Field>
        </div>
        <Field label="Status">
          <select
            aria-label="Status da assinatura"
            className="field"
            value={status}
            onChange={(e) => setStatus(e.target.value as "Ativa" | "Pendente" | "Cancelada")}
          >
            <option value="Ativa">Ativa</option>
            <option value="Pendente">Pendente</option>
            <option value="Cancelada">Cancelada</option>
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Data de início">
            <input aria-label="Data de início" type="date" className="field" value={inicio} onChange={(e) => setInicio(e.target.value)} />
          </Field>
          <Field label="Próximo vencimento">
            <input aria-label="Próximo vencimento" type="date" className="field" value={vencimento} onChange={(e) => setVencimento(e.target.value)} />
          </Field>
        </div>
        <FormError message={erro} />
        <SubmitBtn pending={save.isPending}>{initial ? "Salvar alterações" : "Cadastrar assinatura"}</SubmitBtn>
      </form>
    </Modal>
  );
}

function PagamentoForm({
  initial,
  clientes,
  onClose,
  invalidate,
}: {
  initial: Pagamento | null;
  clientes: Cliente[];
  onClose: () => void;
  invalidate: () => void;
}) {
  const [clienteId, setClienteId] = useState<number>(initial?.cliente_id ?? clientes[0]?.id ?? 0);
  const [valor, setValor] = useState(initial ? String(initial.valor).replace(".", ",") : "");
  const [data, setData] = useState(initial?.data ?? todayStr());
  const [forma, setForma] = useState<(typeof FORMAS)[number]>(
    FORMAS.includes(initial?.forma_pagamento as (typeof FORMAS)[number])
      ? (initial!.forma_pagamento as (typeof FORMAS)[number])
      : "PIX",
  );
  const [descricao, setDescricao] = useState(initial?.descricao ?? "");
  const [erro, setErro] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () =>
      await api.savePagamento({
        ...(initial ? { id: initial.id } : {}),
        cliente_id: clienteId,
        valor: parseValor(valor),
        data,
        forma_pagamento: forma,
        descricao: descricao.trim(),
      }),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (e) => setErro(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!clienteId) {
      setErro("Escolha a cliente do pagamento.");
      return;
    }
    const v = parseValor(valor);
    if (!Number.isFinite(v) || v <= 0) {
      setErro("Informe um valor válido para o pagamento.");
      return;
    }
    if (!data) {
      setErro("Informe a data do pagamento.");
      return;
    }
    setErro(null);
    save.mutate();
  }

  return (
    <Modal title={initial ? "Editar pagamento" : "Lançar pagamento"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Cliente">
          <select aria-label="Cliente do pagamento" className="field" value={clienteId} onChange={(e) => setClienteId(Number(e.target.value))}>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Valor (R$)">
            <input aria-label="Valor do pagamento em reais" className="field" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="29,90" />
          </Field>
          <Field label="Data">
            <input aria-label="Data do pagamento" type="date" className="field" value={data} onChange={(e) => setData(e.target.value)} />
          </Field>
        </div>
        <Field label="Forma de pagamento">
          <select aria-label="Forma de pagamento" className="field" value={forma} onChange={(e) => setForma(e.target.value as (typeof FORMAS)[number])}>
            {FORMAS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Descrição (opcional)">
          <input {...FIELDS.savePagamento.descricao} className="field" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: Mensalidade de dezembro" />
        </Field>
        <FormError message={erro} />
        <SubmitBtn pending={save.isPending}>{initial ? "Salvar alterações" : "Lançar pagamento"}</SubmitBtn>
      </form>
    </Modal>
  );
}

function DespesaForm({
  initial,
  onClose,
  invalidate,
}: {
  initial: Despesa | null;
  onClose: () => void;
  invalidate: () => void;
}) {
  const [descricao, setDescricao] = useState(initial?.descricao ?? "");
  const [categoria, setCategoria] = useState(initial?.categoria ?? "");
  const [valor, setValor] = useState(initial ? String(initial.valor).replace(".", ",") : "");
  const [data, setData] = useState(initial?.data ?? todayStr());
  const [erro, setErro] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () =>
      await api.saveDespesa({
        ...(initial ? { id: initial.id } : {}),
        descricao: descricao.trim(),
        categoria: categoria.trim(),
        valor: parseValor(valor),
        data,
      }),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (e) => setErro(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!descricao.trim()) {
      setErro("Descreva a despesa.");
      return;
    }
    const v = parseValor(valor);
    if (!Number.isFinite(v) || v <= 0) {
      setErro("Informe um valor válido para a despesa.");
      return;
    }
    if (!data) {
      setErro("Informe a data da despesa.");
      return;
    }
    setErro(null);
    save.mutate();
  }

  return (
    <Modal title={initial ? "Editar despesa" : "Lançar despesa"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Descrição">
          <input {...FIELDS.saveDespesa.descricao} className="field" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: Assinatura de ferramenta" />
        </Field>
        <Field label="Categoria (opcional)">
          <input {...FIELDS.saveDespesa.categoria} className="field" value={categoria} onChange={(e) => setCategoria(e.target.value)} placeholder="Ex.: Ferramentas, Taxas, Materiais" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Valor (R$)">
            <input aria-label="Valor da despesa em reais" className="field" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="49,90" />
          </Field>
          <Field label="Data">
            <input aria-label="Data da despesa" type="date" className="field" value={data} onChange={(e) => setData(e.target.value)} />
          </Field>
        </div>
        <FormError message={erro} />
        <SubmitBtn pending={save.isPending}>{initial ? "Salvar alterações" : "Lançar despesa"}</SubmitBtn>
      </form>
    </Modal>
  );
}

function RetiradaForm({
  initial,
  onClose,
  invalidate,
}: {
  initial: Retirada | null;
  onClose: () => void;
  invalidate: () => void;
}) {
  const [descricao, setDescricao] = useState(initial?.descricao ?? "");
  const [valor, setValor] = useState(initial ? String(initial.valor).replace(".", ",") : "");
  const [data, setData] = useState(initial?.data ?? todayStr());
  const [erro, setErro] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () =>
      await api.saveRetirada({
        ...(initial ? { id: initial.id } : {}),
        descricao: descricao.trim(),
        valor: parseValor(valor),
        data,
      }),
    onSuccess: () => {
      invalidate();
      onClose();
    },
    onError: (e) => setErro(e instanceof Error ? e.message : "Não foi possível salvar. Tente de novo."),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const v = parseValor(valor);
    if (!Number.isFinite(v) || v <= 0) {
      setErro("Informe um valor válido para a retirada.");
      return;
    }
    if (!data) {
      setErro("Informe a data da retirada.");
      return;
    }
    setErro(null);
    save.mutate();
  }

  return (
    <Modal title={initial ? "Editar retirada" : "Lançar retirada"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Descrição (opcional)">
          <input {...FIELDS.saveRetirada.descricao} className="field" value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Ex.: Retirada do mês" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Valor (R$)">
            <input aria-label="Valor da retirada em reais" className="field" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="500,00" />
          </Field>
          <Field label="Data">
            <input aria-label="Data da retirada" type="date" className="field" value={data} onChange={(e) => setData(e.target.value)} />
          </Field>
        </div>
        <FormError message={erro} />
        <SubmitBtn pending={save.isPending}>{initial ? "Salvar alterações" : "Lançar retirada"}</SubmitBtn>
      </form>
    </Modal>
  );
}

/* ---------- Seções de listagem ---------- */

function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--dim)]" />
      <input
        aria-label={label}
        className="field pl-9"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={label}
      />
    </div>
  );
}

function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="grad-btn inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm lg:text-base font-bold whitespace-nowrap shadow-lg shadow-[#e0218a]/25"
    >
      <Plus className="h-4 w-4" />
      {label}
    </button>
  );
}

function ClientesSection({ data, invalidate }: { data: Data; invalidate: () => void }) {
  const [busca, setBusca] = useState("");
  const [form, setForm] = useState<{ open: boolean; item: Cliente | null }>({ open: false, item: null });
  const [del, setDel] = useState<Cliente | null>(null);
  const [delErro, setDelErro] = useState<string | null>(null);

  const delMut = useMutation({
    mutationFn: async (id: number) => await api.deleteCliente({ id }),
    onSuccess: () => {
      invalidate();
      setDel(null);
      setDelErro(null);
    },
    onError: (e) => setDelErro(e instanceof Error ? e.message : "Não foi possível excluir."),
  });

  const lista = data.clientes.filter(
    (c) =>
      c.nome.toLowerCase().includes(busca.toLowerCase()) ||
      c.plano.toLowerCase().includes(busca.toLowerCase()) ||
      c.email.toLowerCase().includes(busca.toLowerCase()),
  );

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={busca} onChange={setBusca} label="Buscar cliente por nome, plano ou e-mail" />
        <div className="ml-auto">
          <AddButton label="Nova cliente" onClick={() => setForm({ open: true, item: null })} />
        </div>
      </div>
      {lista.length === 0 ? (
        <EmptyState
          text={data.clientes.length === 0 ? "Nenhuma cliente cadastrada ainda. Cadastre a primeira para começar." : "Nenhuma cliente encontrada para essa busca."}
          action={data.clientes.length === 0 ? <AddButton label="Cadastrar cliente" onClick={() => setForm({ open: true, item: null })} /> : undefined}
        />
      ) : (
        <ul className="space-y-3">
          {lista.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#8b5cf6] to-[#e0218a] font-display text-sm lg:text-base font-bold text-white">
                {c.nome.trim().slice(0, 2).toUpperCase() || "?"}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.nome}</p>
                <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                  {[c.plano || "Sem plano", c.telefone, c.email].filter(Boolean).join(" • ") || "Sem contato"}
                </p>
                {c.data_nascimento ? (
                  <p className="truncate text-xs lg:text-sm text-[var(--dim)]">Nascimento: {fmtDate(c.data_nascimento)}</p>
                ) : null}
              </div>
              <Pill tone={c.status === "Ativo" ? "success" : "danger"}>{c.status}</Pill>
              <IconBtn label={`Editar ${c.nome}`} onClick={() => setForm({ open: true, item: c })}>
                <Pencil className="h-4 w-4" />
              </IconBtn>
              <IconBtn label={`Excluir ${c.nome}`} danger onClick={() => { setDel(c); setDelErro(null); }}>
                <Trash2 className="h-4 w-4" />
              </IconBtn>
            </li>
          ))}
        </ul>
      )}
      {form.open ? (
        <ClienteForm initial={form.item} onClose={() => setForm({ open: false, item: null })} invalidate={invalidate} />
      ) : null}
      {del ? (
        <ConfirmDelete
          title="Excluir cliente"
          text={delErro ?? `Excluir ${del.nome}? Essa ação não pode ser desfeita.`}
          onCancel={() => setDel(null)}
          onConfirm={() => delMut.mutate(del.id)}
          pending={delMut.isPending}
        />
      ) : null}
    </div>
  );
}

function AssinaturasSection({ data, invalidate }: { data: Data; invalidate: () => void }) {
  const [busca, setBusca] = useState("");
  const [form, setForm] = useState<{ open: boolean; item: Assinatura | null }>({ open: false, item: null });
  const [del, setDel] = useState<Assinatura | null>(null);

  const delMut = useMutation({
    mutationFn: async (id: number) => await api.deleteAssinatura({ id }),
    onSuccess: () => {
      invalidate();
      setDel(null);
    },
  });

  const lista = data.assinaturas.filter(
    (a) =>
      a.cliente_nome.toLowerCase().includes(busca.toLowerCase()) ||
      a.plano.toLowerCase().includes(busca.toLowerCase()),
  );
  const semClientes = data.clientes.length === 0;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={busca} onChange={setBusca} label="Buscar assinatura por cliente ou plano" />
        <div className="ml-auto">
          <AddButton label="Nova assinatura" onClick={() => setForm({ open: true, item: null })} />
        </div>
      </div>
      {semClientes ? (
        <EmptyState text="Cadastre uma cliente primeiro — a assinatura é ligada a uma cliente." />
      ) : lista.length === 0 ? (
        <EmptyState
          text={data.assinaturas.length === 0 ? "Nenhuma assinatura cadastrada ainda." : "Nenhuma assinatura encontrada para essa busca."}
          action={data.assinaturas.length === 0 ? <AddButton label="Cadastrar assinatura" onClick={() => setForm({ open: true, item: null })} /> : undefined}
        />
      ) : (
        <ul className="space-y-3">
          {lista.map((a) => {
            const dias = diffDays(a.proximo_vencimento);
            return (
              <li key={a.id} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{a.cliente_nome}</p>
                  <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                    {a.plano || "Assinatura"} • {brl(a.valor)} • vence em {fmtDate(a.proximo_vencimento)}
                  </p>
                </div>
                {a.status === "Cancelada" ? (
                  <Pill tone="danger">Cancelada</Pill>
                ) : a.status === "Pendente" ? (
                  <Pill tone="warning">Pendente</Pill>
                ) : dias < 0 ? (
                  <Pill tone="danger">Atraso {Math.abs(dias)}d</Pill>
                ) : dias === 0 ? (
                  <Pill tone="warning">Vence hoje</Pill>
                ) : dias <= 7 ? (
                  <Pill tone="warning">Em {dias}d</Pill>
                ) : (
                  <Pill tone="success">Ativa</Pill>
                )}
                <IconBtn label={`Editar assinatura de ${a.cliente_nome}`} onClick={() => setForm({ open: true, item: a })}>
                  <Pencil className="h-4 w-4" />
                </IconBtn>
                <IconBtn label={`Excluir assinatura de ${a.cliente_nome}`} danger onClick={() => setDel(a)}>
                  <Trash2 className="h-4 w-4" />
                </IconBtn>
              </li>
            );
          })}
        </ul>
      )}
      {form.open && !semClientes ? (
        <AssinaturaForm initial={form.item} clientes={data.clientes} onClose={() => setForm({ open: false, item: null })} invalidate={invalidate} />
      ) : null}
      {del ? (
        <ConfirmDelete
          title="Excluir assinatura"
          text={`Excluir a assinatura de ${del.cliente_nome}? Essa ação não pode ser desfeita.`}
          onCancel={() => setDel(null)}
          onConfirm={() => delMut.mutate(del.id)}
          pending={delMut.isPending}
        />
      ) : null}
    </div>
  );
}

function PagamentosSection({ data, invalidate }: { data: Data; invalidate: () => void }) {
  const [busca, setBusca] = useState("");
  const [form, setForm] = useState<{ open: boolean; item: Pagamento | null }>({ open: false, item: null });
  const [del, setDel] = useState<Pagamento | null>(null);

  const delMut = useMutation({
    mutationFn: async (id: number) => await api.deletePagamento({ id }),
    onSuccess: () => {
      invalidate();
      setDel(null);
    },
  });

  const lista = data.pagamentos.filter(
    (p) =>
      p.cliente_nome.toLowerCase().includes(busca.toLowerCase()) ||
      p.forma_pagamento.toLowerCase().includes(busca.toLowerCase()) ||
      p.descricao.toLowerCase().includes(busca.toLowerCase()),
  );
  const total = lista.reduce((a, b) => a + b.valor, 0);
  const semClientes = data.clientes.length === 0;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={busca} onChange={setBusca} label="Buscar pagamento por cliente, forma ou descrição" />
        <span className="text-sm lg:text-base text-[var(--dim)]">
          Total na lista: <strong className="text-[#34d399]">{brl(total)}</strong>
        </span>
        <div className="ml-auto">
          <AddButton label="Lançar pagamento" onClick={() => setForm({ open: true, item: null })} />
        </div>
      </div>
      {semClientes ? (
        <EmptyState text="Cadastre uma cliente primeiro — o pagamento é ligado a uma cliente." />
      ) : lista.length === 0 ? (
        <EmptyState
          text={data.pagamentos.length === 0 ? "Nenhum pagamento lançado ainda." : "Nenhum pagamento encontrado para essa busca."}
          action={data.pagamentos.length === 0 ? <AddButton label="Lançar pagamento" onClick={() => setForm({ open: true, item: null })} /> : undefined}
        />
      ) : (
        <ul className="space-y-3">
          {lista.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.cliente_nome}</p>
                <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                  {fmtDate(p.data)} • {p.forma_pagamento}
                  {p.descricao ? ` • ${p.descricao}` : ""}
                </p>
              </div>
              <span className="font-display font-bold whitespace-nowrap text-[#34d399]">{brl(p.valor)}</span>
              <IconBtn label={`Editar pagamento de ${p.cliente_nome}`} onClick={() => setForm({ open: true, item: p })}>
                <Pencil className="h-4 w-4" />
              </IconBtn>
              <IconBtn label={`Excluir pagamento de ${p.cliente_nome}`} danger onClick={() => setDel(p)}>
                <Trash2 className="h-4 w-4" />
              </IconBtn>
            </li>
          ))}
        </ul>
      )}
      {form.open && !semClientes ? (
        <PagamentoForm initial={form.item} clientes={data.clientes} onClose={() => setForm({ open: false, item: null })} invalidate={invalidate} />
      ) : null}
      {del ? (
        <ConfirmDelete
          title="Excluir pagamento"
          text={`Excluir o pagamento de ${brl(del.valor)} de ${del.cliente_nome}? Essa ação não pode ser desfeita.`}
          onCancel={() => setDel(null)}
          onConfirm={() => delMut.mutate(del.id)}
          pending={delMut.isPending}
        />
      ) : null}
    </div>
  );
}

function DespesasSection({ data, invalidate }: { data: Data; invalidate: () => void }) {
  const [busca, setBusca] = useState("");
  const [form, setForm] = useState<{ open: boolean; item: Despesa | null }>({ open: false, item: null });
  const [del, setDel] = useState<Despesa | null>(null);

  const delMut = useMutation({
    mutationFn: async (id: number) => await api.deleteDespesa({ id }),
    onSuccess: () => {
      invalidate();
      setDel(null);
    },
  });

  const lista = data.despesas.filter(
    (d) =>
      d.descricao.toLowerCase().includes(busca.toLowerCase()) ||
      d.categoria.toLowerCase().includes(busca.toLowerCase()),
  );
  const total = lista.reduce((a, b) => a + b.valor, 0);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={busca} onChange={setBusca} label="Buscar despesa por descrição ou categoria" />
        <span className="text-sm lg:text-base text-[var(--dim)]">
          Total na lista: <strong className="text-[#f87171]">{brl(total)}</strong>
        </span>
        <div className="ml-auto">
          <AddButton label="Lançar despesa" onClick={() => setForm({ open: true, item: null })} />
        </div>
      </div>
      {lista.length === 0 ? (
        <EmptyState
          text={data.despesas.length === 0 ? "Nenhuma despesa lançada ainda." : "Nenhuma despesa encontrada para essa busca."}
          action={data.despesas.length === 0 ? <AddButton label="Lançar despesa" onClick={() => setForm({ open: true, item: null })} /> : undefined}
        />
      ) : (
        <ul className="space-y-3">
          {lista.map((d) => (
            <li key={d.id} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{d.descricao}</p>
                <p className="truncate text-xs lg:text-sm text-[var(--dim)]">
                  {fmtDate(d.data)}
                  {d.categoria ? ` • ${d.categoria}` : ""}
                </p>
              </div>
              <span className="font-display font-bold whitespace-nowrap text-[#f87171]">{brl(d.valor)}</span>
              <IconBtn label={`Editar despesa ${d.descricao}`} onClick={() => setForm({ open: true, item: d })}>
                <Pencil className="h-4 w-4" />
              </IconBtn>
              <IconBtn label={`Excluir despesa ${d.descricao}`} danger onClick={() => setDel(d)}>
                <Trash2 className="h-4 w-4" />
              </IconBtn>
            </li>
          ))}
        </ul>
      )}
      {form.open ? (
        <DespesaForm initial={form.item} onClose={() => setForm({ open: false, item: null })} invalidate={invalidate} />
      ) : null}
      {del ? (
        <ConfirmDelete
          title="Excluir despesa"
          text={`Excluir a despesa "${del.descricao}" de ${brl(del.valor)}? Essa ação não pode ser desfeita.`}
          onCancel={() => setDel(null)}
          onConfirm={() => delMut.mutate(del.id)}
          pending={delMut.isPending}
        />
      ) : null}
    </div>
  );
}

function RetiradasSection({ data, invalidate }: { data: Data; invalidate: () => void }) {
  const [busca, setBusca] = useState("");
  const [form, setForm] = useState<{ open: boolean; item: Retirada | null }>({ open: false, item: null });
  const [del, setDel] = useState<Retirada | null>(null);

  const delMut = useMutation({
    mutationFn: async (id: number) => await api.deleteRetirada({ id }),
    onSuccess: () => {
      invalidate();
      setDel(null);
    },
  });

  const lista = data.retiradas.filter((r) => r.descricao.toLowerCase().includes(busca.toLowerCase()));
  const total = lista.reduce((a, b) => a + b.valor, 0);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <SearchBox value={busca} onChange={setBusca} label="Buscar retirada por descrição" />
        <span className="text-sm lg:text-base text-[var(--dim)]">
          Total na lista: <strong className="text-[#fbbf24]">{brl(total)}</strong>
        </span>
        <div className="ml-auto">
          <AddButton label="Lançar retirada" onClick={() => setForm({ open: true, item: null })} />
        </div>
      </div>
      {lista.length === 0 ? (
        <EmptyState
          text={data.retiradas.length === 0 ? "Nenhuma retirada lançada ainda." : "Nenhuma retirada encontrada para essa busca."}
          action={data.retiradas.length === 0 ? <AddButton label="Lançar retirada" onClick={() => setForm({ open: true, item: null })} /> : undefined}
        />
      ) : (
        <ul className="space-y-3">
          {lista.map((r) => (
            <li key={r.id} className="flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{r.descricao || "Retirada"}</p>
                <p className="truncate text-xs lg:text-sm text-[var(--dim)]">{fmtDate(r.data)}</p>
              </div>
              <span className="font-display font-bold whitespace-nowrap text-[#fbbf24]">{brl(r.valor)}</span>
              <IconBtn label={`Editar retirada de ${fmtDate(r.data)}`} onClick={() => setForm({ open: true, item: r })}>
                <Pencil className="h-4 w-4" />
              </IconBtn>
              <IconBtn label={`Excluir retirada de ${fmtDate(r.data)}`} danger onClick={() => setDel(r)}>
                <Trash2 className="h-4 w-4" />
              </IconBtn>
            </li>
          ))}
        </ul>
      )}
      {form.open ? (
        <RetiradaForm initial={form.item} onClose={() => setForm({ open: false, item: null })} invalidate={invalidate} />
      ) : null}
      {del ? (
        <ConfirmDelete
          title="Excluir retirada"
          text={`Excluir a retirada de ${brl(del.valor)} de ${fmtDate(del.data)}? Essa ação não pode ser desfeita.`}
          onCancel={() => setDel(null)}
          onConfirm={() => delMut.mutate(del.id)}
          pending={delMut.isPending}
        />
      ) : null}
    </div>
  );
}

/* ---------- App ---------- */

const NAV: { id: Section; label: string; icon: ReactNode }[] = [
  { id: "dashboard", label: "Dashboard", icon: <LayoutDashboard className="h-5 w-5" /> },
  { id: "clientes", label: "Clientes", icon: <Users className="h-5 w-5" /> },
  { id: "assinaturas", label: "Assinaturas", icon: <Repeat className="h-5 w-5" /> },
  { id: "pagamentos", label: "Pagamentos", icon: <Wallet className="h-5 w-5" /> },
  { id: "despesas", label: "Despesas", icon: <ReceiptText className="h-5 w-5" /> },
  { id: "retiradas", label: "Retiradas", icon: <ArrowDownToLine className="h-5 w-5" /> },
];

const TITLES: Record<Section, { title: string; sub: string }> = {
  dashboard: { title: "Dashboard", sub: "Visão completa da saúde financeira da WiseMagic" },
  clientes: { title: "Clientes", sub: "Cadastre e acompanhe suas clientes" },
  assinaturas: { title: "Assinaturas", sub: "Planos, valores e próximos vencimentos" },
  pagamentos: { title: "Pagamentos", sub: "Tudo que entrou: PIX, cartão, dinheiro e boleto" },
  despesas: { title: "Despesas", sub: "Custos e gastos da operação" },
  retiradas: { title: "Retiradas", sub: "Valores retirados do caixa" },
};

function AppInner() {
  const [section, setSection] = useState<Section>("dashboard");
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["financeiro"], queryFn: () => api.getAll({}) });
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["financeiro"] });
  };

  const counts: Record<Section, number | null> = {
    dashboard: null,
    clientes: query.data?.clientes.length ?? null,
    assinaturas: query.data?.assinaturas.length ?? null,
    pagamentos: query.data?.pagamentos.length ?? null,
    despesas: query.data?.despesas.length ?? null,
    retiradas: query.data?.retiradas.length ?? null,
  };

  const header = TITLES[section];

  return (
    <div className="financeiro-app min-h-screen">
      <SafeAreaTopScrim backgroundColor="#150826" />
      <div className="mx-auto flex w-full flex-col lg:max-w-none lg:flex-row">
        {/* Menu lateral (desktop) / topo (celular) */}
        <aside className="shrink-0 lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:border-r lg:border-[var(--border)] lg:p-4">
          <div className="px-4 pt-5 pb-3 lg:px-2 lg:pt-2">
            <p className="text-[11px] lg:text-sm font-bold tracking-[0.18em] text-[var(--dim)] uppercase">Admin • Financeiro</p>
            <h1 className="font-display mt-1 text-2xl font-extrabold">
              WiseMagic <span className="grad-text">Finance</span>
            </h1>
          </div>
          <nav aria-label="Seções do financeiro" className="flex gap-2 overflow-x-auto px-4 pb-4 lg:flex-col lg:overflow-visible lg:px-0">
            {NAV.map((item) => {
              const active = section === item.id;
              const count = counts[item.id];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  aria-current={active ? "page" : undefined}
                  className={`flex shrink-0 items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold whitespace-nowrap transition ${
                    active
                      ? "bg-gradient-to-r from-[#8b5cf6] to-[#e0218a] text-white shadow-lg shadow-[#e0218a]/25"
                      : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)] hover:text-white lg:border-transparent lg:bg-transparent"
                  }`}
                >
                  {item.icon}
                  {item.label}
                  {count !== null ? (
                    <span
                      className={`ml-auto rounded-full px-2 py-0.5 text-xs font-bold ${
                        active ? "bg-white/20 text-white" : "bg-white/5 text-[var(--dim)]"
                      }`}
                    >
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1 px-4 pb-10 lg:p-6">
          {section === "dashboard" ? (
            <img
              src={bannerWiseMagic}
              alt="WiseMagic — Plataforma Magica"
              className="mb-5 w-full rounded-2xl border border-[var(--border)] object-cover"
            />
          ) : null}
          <header className="mb-5">
            <h2 className="font-display text-2xl font-extrabold sm:text-3xl">{header.title}</h2>
            <p className="mt-1 text-sm lg:text-base text-[var(--dim)]">{header.sub}</p>
          </header>

          {query.isPending ? (
            <p className="py-16 text-center text-sm lg:text-base text-[var(--dim)]">Carregando o financeiro…</p>
          ) : query.isError || !query.data ? (
            <div className="rounded-2xl border border-[#f87171]/40 bg-[#f87171]/10 px-4 py-8 text-center">
              <p className="text-sm lg:text-base text-[#fca5a5]">Não foi possível carregar os dados do financeiro.</p>
              <button
                type="button"
                onClick={() => void query.refetch()}
                className="grad-btn mt-4 rounded-full px-5 py-2.5 text-sm lg:text-base font-bold"
              >
                Tentar de novo
              </button>
            </div>
          ) : section === "dashboard" ? (
            <Dashboard data={query.data} go={setSection} invalidate={invalidate} />
          ) : section === "clientes" ? (
            <ClientesSection data={query.data} invalidate={invalidate} />
          ) : section === "assinaturas" ? (
            <AssinaturasSection data={query.data} invalidate={invalidate} />
          ) : section === "pagamentos" ? (
            <PagamentosSection data={query.data} invalidate={invalidate} />
          ) : section === "despesas" ? (
            <DespesasSection data={query.data} invalidate={invalidate} />
          ) : (
            <RetiradasSection data={query.data} invalidate={invalidate} />
          )}
        </main>
      </div>
    </div>
  );
}


export function App({ onClose }: { onClose?: () => void }) {
  // Quando o aplicativo abre a partir de um botão da WiseMagic, o App passa
  // onClose e esta barra aparece no topo para voltar à plataforma. No uso
  // isolado (sem onClose) o aplicativo abre exatamente como no espaço.
  return (
    <QueryClientProvider client={queryClient}>
      {onClose ? (
        <div className="financeiro-app sticky top-0 z-50 flex items-center gap-3 border-b border-white/10 bg-black/95 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm lg:text-base font-bold text-white hover:bg-white/10"
          >
            ← Voltar
          </button>
          <span className="text-xs lg:text-sm font-bold uppercase tracking-wider text-white/60">
            WiseMagic
          </span>
        </div>
      ) : null}
      <AppInner />
    </QueryClientProvider>
  );
}
