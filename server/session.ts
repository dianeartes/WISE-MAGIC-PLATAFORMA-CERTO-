// ---------------------------------------------------------------------------
// Sessão e guardas de acesso — WiseMagic.
//
// Um único lugar para saber quem está logado e o que pode fazer, usado pelo
// roteador de actions (server/space-compat.ts), pelo apiRouter
// (server/routes.ts) e pelo auth.ts. Fica num arquivo sem dependências
// circulares: só lê data/auth.json (server/db.ts) e a assinatura
// (server/subscriptions.ts).
//
// Regra da dona: cliente só entra na plataforma com assinatura ativa; a dona
// (role "owner") passa sem pagar. O token da sessão chega no cabeçalho
// Authorization: Bearer <token> ou x-session-token (o cliente envia em toda
// chamada de ação — veja src/lib/space-client.ts) ou, para as ações do
// login, no corpo { token }.
// ---------------------------------------------------------------------------
import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { readAuthStore, type AuthUser } from "./db";
import { effectiveSubscription } from "./subscriptions";

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf-8").digest("hex");
}

function sessionToken(req: Request): string | null {
  const auth = req.header("authorization") ?? "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim() || null;
  }
  const headerToken = req.header("x-session-token");
  if (headerToken) return headerToken.trim() || null;
  // Ações do login (e algumas antigas) mandam o token no corpo.
  const body = (req as { body?: unknown }).body;
  if (body && typeof body === "object") {
    const t = (body as Record<string, unknown>).token;
    if (typeof t === "string" && t.trim()) return t.trim();
  }
  return null;
}

/** Devolve o usuário dono de um token de sessão, ou null quando o token
 * é inválido ou a sessão expirou. Usado pelo login HTTP e pelo WebSocket
 * da Live API (que recebe o token na URL, fora do Express). */
export function getUserByToken(token: string): AuthUser | null {
  if (!token || !token.trim()) return null;
  const store = readAuthStore();
  const session = store.sessions.find(
    (s) => s.tokenHash === sha256Hex(token.trim()),
  );
  if (!session || session.expiresAt < Date.now()) return null;
  return store.users.find((u) => u.id === session.userId) ?? null;
}

/** Devolve o usuário da sessão do pedido, ou null quando não há sessão. */
export function getSessionUser(req: Request): AuthUser | null {
  const token = sessionToken(req);
  if (!token) return null;
  return getUserByToken(token);
}

/** true quando a conta é da dona ou tem assinatura ativa e não vencida. */
export function hasPremiumAccess(user: AuthUser): boolean {
  if (user.role === "owner") return true;
  const store = readAuthStore();
  const sub = effectiveSubscription(store, user.id);
  return sub.status === "active";
}

/**
 * Verifica o acesso de um pedido. Devolve true quando pode continuar (e
 * pendura o usuário em req.user); quando devolve false, já respondeu 401
 * (sem sessão) ou 403 (sem assinatura ativa).
 */
export function authorize(
  req: AuthedRequest,
  res: Response,
  kind: "auth" | "premium" | "owner",
): boolean {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({
      success: false,
      error: "Entre na sua conta para continuar.",
    });
    return false;
  }
  req.user = user;
  if (kind === "auth") return true;
  if (kind === "owner") {
    if (user.role !== "owner") {
      res.status(403).json({
        success: false,
        error: "Só o dono da plataforma pode ver isso.",
      });
      return false;
    }
    return true;
  }
  // premium
  if (!hasPremiumAccess(user)) {
    res.status(403).json({
      success: false,
      error:
        "Assine o Plano Mensal para entrar na WiseMagic. Se você já pagou, toque em “Já paguei — verificar agora”.",
    });
    return false;
  }
  return true;
}

/**
 * Guarda de rota: exige sessão válida e pendura o usuário em req.user.
 */
export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (authorize(req, res, "auth")) next();
}

/**
 * Guarda de rota: sessão válida + (dona OU assinatura ativa e não vencida).
 * É o portão que protege as ferramentas e as APIs dos aplicativos.
 */
export function requirePremium(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (authorize(req, res, "premium")) next();
}

/**
 * Guarda de rota: sessão válida + role "owner". É o portão do admin.
 */
export function requireOwner(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  if (authorize(req, res, "owner")) next();
}
