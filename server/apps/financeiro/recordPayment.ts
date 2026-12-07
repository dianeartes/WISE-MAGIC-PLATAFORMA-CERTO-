// ---------------------------------------------------------------------------
// Pagamento caindo sozinho no Admin Financeiro.
//
// Quando o Mercado Pago confirma a assinatura Mensal (webhook ou botão
// "Já paguei"), esta função lança tudo no Financeiro sem a dona preencher
// nada: a cliente (nome, e-mail e WhatsApp quando vier), a assinatura
// (Mensal R$ 49,90, com o próximo vencimento) e o pagamento.
//
// - Escreve DIRETO no JsonDb do módulo "financeiro" (data/apps/financeiro.json),
//   sem passar por HTTP: as rotas do Financeiro são só para a dona, mas esta
//   chamada interna vem do webhook/sync, que não têm sessão de dona.
// - Idempotente: o Mercado Pago pode reenviar o mesmo aviso; antes de lançar,
//   verifica se já existe um pagamento com o mesmo mercadoPagoId.
// - Se o e-mail do pagador não casa com nenhuma conta WiseMagic, o pagamento
//   NÃO some: fica numa pendência para a dona conferir (o dinheiro entrou no
//   Mercado Pago, mas não se sabe de quem é a conta).
// ---------------------------------------------------------------------------
import { JsonDb, eq } from "../../space-compat";
import { readAuthStore } from "../../db";
import { PLAN_PRICE_BRL } from "../../subscriptions";
import * as schema from "./schema";

export type FormaPagamento = "PIX" | "Cartão" | "Dinheiro" | "Boleto" | "Outro";

export interface PaymentRecordInput {
  /** E-mail do pagador (o que casa com a conta WiseMagic). */
  email: string;
  /** ID do recurso no Mercado Pago: "preapproval:<id>" ou "payment:<id>". */
  mercadoPagoId: string;
  /** Valor pago, em reais (padrão: preço do plano). */
  amountBRL?: number;
  /** Quando o pagamento foi aprovado (ms). Padrão: agora. */
  approvedAt?: number;
  /** Fim do período pago (ms). Vira o próximo vencimento. */
  periodEnd: number;
  /** Meio de pagamento já mapeado para o Financeiro. */
  formaPagamento?: FormaPagamento;
  /** WhatsApp/telefone do pagador, quando o Mercado Pago trouxer. */
  phone?: string;
}

export interface PaymentRecordResult {
  /** true quando o pagamento foi lançado agora; false quando já existia. */
  created: boolean;
  /** ID do pagamento no Financeiro (ou da pendência, quando sem conta). */
  pagamentoId: number | null;
  /** true quando o pagamento caiu em pendência (sem conta com esse e-mail). */
  semConta: boolean;
  clienteId: number | null;
}

/**
 * Mapeia o meio de pagamento do Mercado Pago para o Financeiro.
 * O Mercado Pago devolve payment_type_id ("credit_card", "debit_card",
 * "ticket", "bank_transfer", "account_money") e/ou payment_method_id
 * ("pix", "visa", "master", "bolbradesco"...). Sem o campo, não inventa
 * PIX: cai em "Outro".
 */
export function mapFormaPagamento(
  paymentTypeId?: string | null,
  paymentMethodId?: string | null,
): FormaPagamento {
  const type = (paymentTypeId ?? "").toLowerCase();
  const method = (paymentMethodId ?? "").toLowerCase();
  if (type === "ticket" || method.startsWith("bol")) return "Boleto";
  if (type === "bank_transfer" || method === "pix") return "PIX";
  if (
    type === "credit_card" ||
    type === "debit_card" ||
    ["visa", "master", "amex", "elo", "hipercard", "diners"].includes(method)
  ) {
    return "Cartão";
  }
  return "Outro";
}

/** Extrai o telefone do pagador do recurso do Mercado Pago, quando vier. */
export function extractPhone(resource: Record<string, unknown>): string {
  const payer = resource["payer"] as Record<string, unknown> | undefined;
  const phone = payer?.["phone"] as Record<string, unknown> | undefined;
  if (!phone) return "";
  const area = typeof phone["area_code"] === "string" ? phone["area_code"] : "";
  const number = typeof phone["number"] === "string" ? phone["number"] : "";
  return `${area}${number}`.replace(/\D/g, "");
}

function dateStr(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function openDb(): JsonDb {
  return new JsonDb("financeiro", schema as unknown as Record<string, unknown>);
}

export async function recordSubscriptionPayment(
  input: PaymentRecordInput,
): Promise<PaymentRecordResult> {
  const db = openDb();
  const email = input.email.trim().toLowerCase();
  const amount = input.amountBRL ?? PLAN_PRICE_BRL;
  const approvedAt = input.approvedAt ?? Date.now();
  const formaPagamento = input.formaPagamento ?? "Outro";
  const phone = (input.phone ?? "").trim();

  // 1. Idempotência: o mesmo aviso reenviado não lança duas vezes.
  const existing = await db
    .select()
    .from(schema.pagamentos)
    .where(eq(schema.pagamentos.mercadoPagoId, input.mercadoPagoId));
  if (existing.length > 0) {
    return {
      created: false,
      pagamentoId: existing[0]!.id,
      semConta: false,
      clienteId: existing[0]!.clienteId,
    };
  }
  const pending = await db
    .select()
    .from(schema.pendencias)
    .where(eq(schema.pendencias.mercadoPagoId, input.mercadoPagoId));
  if (pending.length > 0) {
    return { created: false, pagamentoId: pending[0]!.id, semConta: true, clienteId: null };
  }

  // 2. A conta WiseMagic com esse e-mail (nome e WhatsApp vêm dela).
  const store = readAuthStore();
  const user = store.users.find((u) => u.email.toLowerCase() === email);
  if (!user) {
    console.warn(
      `[financeiro] pagamento ${input.mercadoPagoId} de ${email} sem conta WiseMagic — lançado como pendência para conferir.`,
    );
    const inserted = await db
      .insert(schema.pendencias)
      .values({
        email,
        valor: amount,
        data: dateStr(approvedAt),
        formaPagamento,
        descricao: "Assinatura Mensal — Mercado Pago",
        mercadoPagoId: input.mercadoPagoId,
        motivo: "Pagamento sem conta — conferir",
      })
      .returning({ id: schema.pendencias.id });
    return {
      created: true,
      pagamentoId: inserted[0]?.id ?? null,
      semConta: true,
      clienteId: null,
    };
  }

  // 3. Cliente: cria ou atualiza pelo e-mail, sem apagar o que já tem.
  const nome = user.name?.trim() || email.split("@")[0] || "Assinante";
  const telefone = phone || (user.telefone ?? "").trim();
  const rows = await db
    .select()
    .from(schema.clientes)
    .where(eq(schema.clientes.email, email));
  let clienteId: number;
  const existingCliente = rows[0];
  if (existingCliente) {
    clienteId = existingCliente.id;
    await db
      .update(schema.clientes)
      .set({
        // Nome atualizado só se a conta tiver nome; telefone só preenche
        // quando ainda está vazio (a dona pode ter corrigido à mão).
        nome: nome || existingCliente.nome,
        plano: "Mensal",
        status: "Ativo",
        telefone:
          telefone || existingCliente.telefone || "",
      })
      .where(eq(schema.clientes.id, clienteId));
  } else {
    const inserted = await db
      .insert(schema.clientes)
      .values({
        nome,
        email,
        telefone,
        plano: "Mensal",
        status: "Ativo",
        dataNascimento: "",
      })
      .returning({ id: schema.clientes.id });
    clienteId = inserted[0]!.id;
  }

  // 4. Assinatura: uma por cliente; renovação só empurra o vencimento.
  const vencimento = dateStr(input.periodEnd);
  const subs = await db
    .select()
    .from(schema.assinaturas)
    .where(eq(schema.assinaturas.clienteId, clienteId));
  const existingSub = subs[0];
  if (existingSub) {
    await db
      .update(schema.assinaturas)
      .set({
        plano: "Mensal",
        valor: amount,
        status: "Ativa",
        proximoVencimento: vencimento,
      })
      .where(eq(schema.assinaturas.id, existingSub.id));
  } else {
    await db.insert(schema.assinaturas).values({
      clienteId,
      plano: "Mensal",
      valor: amount,
      status: "Ativa",
      dataInicio: dateStr(approvedAt),
      proximoVencimento: vencimento,
    });
  }

  // 5. Pagamento.
  const inserted = await db
    .insert(schema.pagamentos)
    .values({
      clienteId,
      valor: amount,
      data: dateStr(approvedAt),
      formaPagamento,
      descricao: "Assinatura Mensal — Mercado Pago",
      mercadoPagoId: input.mercadoPagoId,
    })
    .returning({ id: schema.pagamentos.id });

  return {
    created: true,
    pagamentoId: inserted[0]?.id ?? null,
    semConta: false,
    clienteId,
  };
}

/**
 * Assinatura cancelada no Mercado Pago: marca "Cancelada" no Financeiro
 * (mantendo o vencimento) para a dona ver que aquela cliente saiu.
 */
export async function cancelSubscriptionFinance(email: string): Promise<boolean> {
  const db = openDb();
  const rows = await db
    .select()
    .from(schema.clientes)
    .where(eq(schema.clientes.email, email.trim().toLowerCase()));
  const cliente = rows[0];
  if (!cliente) return false;
  const subs = await db
    .select()
    .from(schema.assinaturas)
    .where(eq(schema.assinaturas.clienteId, cliente.id));
  const sub = subs[0];
  if (!sub) return false;
  if (sub.status !== "Cancelada") {
    await db
      .update(schema.assinaturas)
      .set({ status: "Cancelada" })
      .where(eq(schema.assinaturas.id, sub.id));
  }
  return true;
}

/**
 * Quando a cliente preenche o WhatsApp no perfil, leva o número para o
 * Financeiro — só preenche quando ainda está vazio, sem apagar o que a
 * dona já corrigiu à mão. Best-effort: nunca derruba o salvamento do perfil.
 */
export async function syncTelefoneToFinanceiro(
  email: string,
  telefone: string,
): Promise<void> {
  try {
    const clean = telefone.trim();
    if (!clean) return;
    const db = openDb();
    const rows = await db
      .select()
      .from(schema.clientes)
      .where(eq(schema.clientes.email, email.trim().toLowerCase()));
    const cliente = rows[0];
    if (!cliente || cliente.telefone) return;
    await db
      .update(schema.clientes)
      .set({ telefone: clean })
      .where(eq(schema.clientes.id, cliente.id));
  } catch (err) {
    console.warn("[financeiro] não foi possível sincronizar o WhatsApp:", err);
  }
}
