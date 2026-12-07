// ---------------------------------------------------------------------------
// Mercado Pago — verificação de pagamento e webhook de assinatura.
//
// - checkMercadoPagoPayment: usado pelo botão "Já paguei — verificar agora"
//   da tela de login. Pergunta à API do Mercado Pago (só leitura, nunca
//   cobra nada) se o e-mail da conta tem assinatura autorizada ou um
//   pagamento aprovado recente no valor do plano (R$ 49,90).
// - Webhook POST /api/mercadopago/webhook: o Mercado Pago avisa quando a
//   assinatura é criada/paga; a assinatura é ativada sozinha em
//   subscriptions.ts. A assinatura do webhook (x-signature, HMAC com o
//   segredo) é conferida quando MERCADO_PAGO_WEBHOOK_SECRET está
//   configurado — sem ele, o aviso é aceito mas registrado em log, para o
//   dono configurar o segredo e fechar essa porta.
// ---------------------------------------------------------------------------
import crypto from "node:crypto";
import express, {
  type NextFunction,
  type Request,
  type Response as ExpressResponse,
  type Router,
} from "express";
import { getEffectiveSettings } from "./db";
import {
  activateSubscriptionByEmail,
  expireSubscriptionByEmail,
  PLAN_PRICE_BRL,
  THIRTY_DAYS_MS,
} from "./subscriptions";
import {
  cancelSubscriptionFinance,
  extractPhone,
  mapFormaPagamento,
  recordSubscriptionPayment,
} from "./apps/financeiro/recordPayment";

/** Detalhes do pagamento encontrado, para lançar no Admin Financeiro. */
export interface MercadoPagoPaymentDetails {
  /** "preapproval:<id>" ou "payment:<id>" — chave de idempotência. */
  mercadoPagoId: string;
  /** Quando o pagamento foi aprovado (ms) ou null. */
  approvedAt: number | null;
  /** Meio de pagamento já mapeado para o Financeiro. */
  formaPagamento: "PIX" | "Cartão" | "Dinheiro" | "Boleto" | "Outro";
  /** WhatsApp/telefone do pagador, quando o Mercado Pago trouxer. */
  phone: string;
  /** Valor pago, em reais. */
  amountBRL: number;
}

function fetchWithTimeout(
  url: string,
  init: RequestInit,
  ms: number,
): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(url, { ...init, signal: ctrl.signal }).finally(() =>
    clearTimeout(timer),
  );
}

export async function checkMercadoPagoPayment(
  accessToken: string,
  email: string,
): Promise<{
  paid: boolean;
  periodEnd: number | null;
  reachable: boolean;
  details: MercadoPagoPaymentDetails | null;
}> {
  if (!accessToken) return { paid: false, periodEnd: null, reachable: false, details: null };
  const headers = { Authorization: `Bearer ${accessToken}` };
  let reachable = false;
  try {
    const res = await fetchWithTimeout(
      `https://api.mercadopago.com/preapproval/search?payer_email=${encodeURIComponent(email)}&status=authorized`,
      { headers },
      8000,
    );
    reachable = true;
    if (res.ok) {
      const data = (await res.json()) as {
        results?: Array<Record<string, unknown>>;
      };
      const found = (data.results ?? [])[0];
      if (found) {
        const npd =
          typeof found["next_payment_date"] === "string"
            ? Date.parse(found["next_payment_date"])
            : NaN;
        return {
          paid: true,
          periodEnd: Number.isFinite(npd) ? npd : Date.now() + THIRTY_DAYS_MS,
          reachable,
          details: {
            mercadoPagoId: `preapproval:${String(found["id"] ?? "")}`,
            approvedAt: null,
            formaPagamento: mapFormaPagamento(
              null,
              typeof found["payment_method_id"] === "string"
                ? found["payment_method_id"]
                : null,
            ),
            phone: extractPhone(found),
            amountBRL: PLAN_PRICE_BRL,
          },
        };
      }
    }
  } catch {
    // cai para a busca de pagamentos
  }
  try {
    const res = await fetchWithTimeout(
      `https://api.mercadopago.com/v1/payments/search?payer.email=${encodeURIComponent(email)}&status=approved&sort=date_created&criteria=desc&range=date_created&begin_date=NOW-40DAYS&end_date=NOW`,
      { headers },
      8000,
    );
    reachable = true;
    if (res.ok) {
      const data = (await res.json()) as {
        results?: Array<Record<string, unknown>>;
      };
      for (const p of data.results ?? []) {
        const amount =
          typeof p["transaction_amount"] === "number"
            ? p["transaction_amount"]
            : 0;
        if (amount >= PLAN_PRICE_BRL - 0.01) {
          const approved =
            typeof p["date_approved"] === "string"
              ? Date.parse(p["date_approved"])
              : NaN;
          const base = Number.isFinite(approved) ? approved : Date.now();
          return {
            paid: true,
            periodEnd: Math.max(
              base + THIRTY_DAYS_MS,
              Date.now() + 24 * 60 * 60 * 1000,
            ),
            reachable,
            details: {
              mercadoPagoId: `payment:${String(p["id"] ?? "")}`,
              approvedAt: Number.isFinite(approved) ? approved : null,
              formaPagamento: mapFormaPagamento(
                typeof p["payment_type_id"] === "string" ? p["payment_type_id"] : null,
                typeof p["payment_method_id"] === "string"
                  ? p["payment_method_id"]
                  : null,
              ),
              phone: extractPhone(p),
              amountBRL: amount,
            },
          };
        }
      }
    }
  } catch {
    // Mercado Pago inalcançável: nada é liberado
  }
  return { paid: false, periodEnd: null, reachable, details: null };
}

// --- Webhook ---------------------------------------------------------------

function verifySignature(
  secret: string,
  rawBody: Buffer,
  req: Request,
): boolean {
  const signature = req.header("x-signature") ?? "";
  const requestId = req.header("x-request-id") ?? "";
  // x-signature: "ts=<ts>,v1=<hmac>"
  const parts = Object.fromEntries(
    signature.split(",").map((p) => {
      const [k, v] = p.split("=", 2);
      return [k?.trim(), v?.trim() ?? ""];
    }),
  );
  const ts = parts["ts"];
  const v1 = parts["v1"];
  if (!ts || !v1) return false;
  // O manifesto oficial do Mercado Pago é "id:<data.id>;request-id:<...>;ts:<...>;".
  const data = safeJson(rawBody);
  const dataId =
    (data as { data?: { id?: string | number } })?.data?.id ?? "";
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const hmac = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  if (v1.length !== hmac.length) return false;
  return crypto.timingSafeEqual(Buffer.from(hmac), Buffer.from(v1));
}

function safeJson(raw: Buffer): unknown {
  try {
    return JSON.parse(raw.toString("utf-8"));
  } catch {
    return null;
  }
}

async function handleWebhook(
  req: Request,
  res: ExpressResponse,
  next: NextFunction,
): Promise<void> {
  try {
    const raw = req.body as Buffer;
    const payload = safeJson(raw) as {
      type?: string;
      action?: string;
      data?: { id?: string | number };
    } | null;
    if (!payload) {
      res.status(400).json({ error: "Corpo inválido." });
      return;
    }
    const secret = process.env.MERCADO_PAGO_WEBHOOK_SECRET ?? "";
    if (secret) {
      if (!verifySignature(secret, raw, req)) {
        console.warn("[mercadopago] webhook com assinatura inválida; ignorado.");
        res.status(401).json({ error: "Assinatura inválida." });
        return;
      }
    } else {
      console.warn(
        "[mercadopago] MERCADO_PAGO_WEBHOOK_SECRET não configurado; webhook aceito sem verificar assinatura.",
      );
    }
    const settings = getEffectiveSettings();
    const token = settings.mercadoPagoAccessToken;
    if (!token) {
      // Sem token não dá para confirmar nada no Mercado Pago.
      res.status(200).json({ received: true, activated: false });
      return;
    }
    const topic = payload.type ?? payload.action ?? "";
    const resourceId = payload.data?.id;
    if (!resourceId) {
      res.status(200).json({ received: true, activated: false });
      return;
    }
    // Assinatura (preapproval) ou pagamento: busca o recurso e confirma.
    let payerEmail: string | null = null;
    let periodEnd: number | null = null;
    let approvedAt: number | null = null;
    let amountBRL = PLAN_PRICE_BRL;
    let formaPagamento: "PIX" | "Cartão" | "Dinheiro" | "Boleto" | "Outro" = "Outro";
    let phone = "";
    let cancelled = false;
    const isPreapproval =
      topic.includes("preapproval") || topic.includes("subscription");
    const url = isPreapproval
      ? `https://api.mercadopago.com/preapproval/${resourceId}`
      : `https://api.mercadopago.com/v1/payments/${resourceId}`;
    try {
      const r = await fetchWithTimeout(
        url,
        { headers: { Authorization: `Bearer ${token}` } },
        8000,
      );
      if (r.ok) {
        const d = (await r.json()) as Record<string, unknown>;
        const paymentMethodId =
          typeof d["payment_method_id"] === "string" ? d["payment_method_id"] : null;
        const paymentTypeId =
          typeof d["payment_type_id"] === "string" ? d["payment_type_id"] : null;
        formaPagamento = mapFormaPagamento(paymentTypeId, paymentMethodId);
        phone = extractPhone(d);
        if (isPreapproval) {
          const status = d["status"];
          payerEmail =
            (d["payer_email"] as string | undefined) ??
            ((d["payer"] as Record<string, unknown> | undefined)?.[
              "email"
            ] as string | undefined) ??
            null;
          if (status === "cancelled" && payerEmail) {
            cancelled = true;
          } else if (status === "authorized" && payerEmail) {
            const npd =
              typeof d["next_payment_date"] === "string"
                ? Date.parse(d["next_payment_date"])
                : NaN;
            periodEnd = Number.isFinite(npd)
              ? npd
              : Date.now() + THIRTY_DAYS_MS;
          }
        } else {
          const status = d["status"];
          const amount =
            typeof d["transaction_amount"] === "number"
              ? d["transaction_amount"]
              : 0;
          payerEmail =
            ((d["payer"] as Record<string, unknown> | undefined)?.[
              "email"
            ] as string | undefined) ?? null;
          if (status === "approved" && payerEmail && amount >= PLAN_PRICE_BRL - 0.01) {
            const approved =
              typeof d["date_approved"] === "string"
                ? Date.parse(d["date_approved"])
                : NaN;
            const base = Number.isFinite(approved) ? approved : Date.now();
            approvedAt = Number.isFinite(approved) ? approved : null;
            amountBRL = amount;
            periodEnd = base + THIRTY_DAYS_MS;
          }
        }
      }
    } catch {
      // Falha ao confirmar: responde 200 mesmo assim para o Mercado Pago não
      // reenviar em loop; o cliente pode usar "Já paguei — verificar agora".
    }
    // Assinatura cancelada no Mercado Pago: marca "Cancelada" no Financeiro
    // (mantendo o vencimento) e expira a assinatura da conta.
    if (cancelled && payerEmail) {
      await cancelSubscriptionFinance(payerEmail);
      expireSubscriptionByEmail(payerEmail);
      res.status(200).json({ received: true, activated: false, cancelled: true });
      return;
    }
    if (payerEmail && periodEnd) {
      const activated = activateSubscriptionByEmail(payerEmail, periodEnd);
      // O pagamento cai sozinho no Admin Financeiro (cliente, assinatura e
      // pagamento). Se o e-mail não casa com nenhuma conta, vira pendência
      // para a dona conferir — nunca some em silêncio.
      await recordSubscriptionPayment({
        email: payerEmail,
        mercadoPagoId: `${isPreapproval ? "preapproval" : "payment"}:${String(resourceId)}`,
        amountBRL,
        approvedAt: approvedAt ?? undefined,
        periodEnd,
        formaPagamento,
        phone,
      });
      res.status(200).json({ received: true, activated: !!activated });
      return;
    }
    res.status(200).json({ received: true, activated: false });
  } catch (err) {
    next(err);
  }
}

export function mercadopagoRouter(): Router {
  const router = express.Router();
  // Corpo cru: a assinatura do webhook é calculada sobre o corpo original.
  router.post(
    "/webhook",
    express.raw({ type: "*/*", limit: "1mb" }),
    handleWebhook,
  );
  return router;
}
