// ---------------------------------------------------------------------------
// Assinatura WiseMagic — plano único Mensal R$ 49,90, Premium por 30 dias.
//
// O plano foi criado pelo dono no Mercado Pago e o link oficial é
// https://mpago.la/28Zm9ea (o mesmo que a tela de login abre no botão
// Assinar). A liberação do Premium é automática: o botão "Já paguei —
// verificar agora" (login) e o webhook do Mercado Pago (mercadopago.ts)
// ativam a assinatura aqui, sem confirmação manual do dono.
// ---------------------------------------------------------------------------
import {
  readAuthStore,
  saveAuthStore,
  type AuthStore,
  type AuthSubscription,
} from "./db";

export const PLAN_NAME = "Mensal";
export const PLAN_PRICE_CENTS = 4990;
export const PLAN_PRICE_BRL = 49.9;
export const PLAN_LINK_DEFAULT = "https://mpago.la/28Zm9ea";
export const APP_DOMAIN = "www.wisemagic.com.br";
export const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
export const RESET_MS = 30 * 60 * 1000;
export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/** Assinatura vigente de um usuário (expirada vira "expired" na leitura). */
export function effectiveSubscription(
  store: AuthStore,
  userId: number,
): AuthSubscription & { status: string } {
  let sub = store.subscriptions.find((s) => s.userId === userId);
  if (!sub) {
    sub = {
      id: nextId(store.subscriptions),
      userId,
      plan: PLAN_NAME,
      priceCents: PLAN_PRICE_CENTS,
      status: "none",
      currentPeriodEnd: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    store.subscriptions.push(sub);
  }
  if (
    sub.status === "active" &&
    sub.currentPeriodEnd != null &&
    sub.currentPeriodEnd < Date.now()
  ) {
    sub.status = "expired";
    sub.updatedAt = Date.now();
  }
  return sub as AuthSubscription & { status: string };
}

function nextId(rows: Array<{ id: number }>): number {
  return rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;
}

/**
 * Expira a assinatura de um usuário pelo e-mail da conta (ex.: assinatura
 * cancelada no Mercado Pago). Mantém o currentPeriodEnd; a leitura já trata
 * "expired" como sem Premium. Devolve false quando não há conta.
 */
export function expireSubscriptionByEmail(email: string): boolean {
  const store = readAuthStore();
  const user = store.users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
  );
  if (!user) return false;
  const sub = effectiveSubscription(store, user.id);
  if (sub.status === "active" || sub.status === "pending") {
    sub.status = "expired";
    sub.updatedAt = Date.now();
    saveAuthStore(store);
  }
  return true;
}

/**
 * Ativa (ou renova) a assinatura Mensal de um usuário pelo e-mail da conta.
 * Usado pelo webhook do Mercado Pago quando o pagamento é confirmado.
 * Devolve null quando não existe conta com esse e-mail.
 */
export function activateSubscriptionByEmail(
  email: string,
  periodEnd: number,
): { userId: number; periodEnd: number } | null {
  const store = readAuthStore();
  const user = store.users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase(),
  );
  if (!user) return null;
  const sub = effectiveSubscription(store, user.id);
  sub.status = "active";
  sub.plan = PLAN_NAME;
  sub.priceCents = PLAN_PRICE_CENTS;
  // Renovação nunca encurta um período já pago.
  sub.currentPeriodEnd = Math.max(sub.currentPeriodEnd ?? 0, periodEnd);
  sub.updatedAt = Date.now();
  saveAuthStore(store);
  return { userId: user.id, periodEnd: sub.currentPeriodEnd! };
}
