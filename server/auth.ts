// ---------------------------------------------------------------------------
// Autenticação — rotas do login e guarda de sessão.
//
// As ações de cadastro/login/recuperação/Google vivem no módulo portado do
// Login WiseMesk (server/apps/login). Aqui ficam só a montagem da rota e o
// guarda que o resto do servidor usa para saber quem está logado: o token
// da sessão vai no cabeçalho Authorization: Bearer <token> (o cliente
// guarda o token no localStorage e o envia em cada chamada).
// ---------------------------------------------------------------------------
import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { login_router } from "./apps/login/routes";
import { readAuthStore, type AuthUser } from "./db";

/** Roteador do login, montado em /api/auth. */
export const authRouter = login_router;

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
  return req.header("x-session-token") || null;
}

/** Devolve o usuário da sessão do pedido, ou null quando não há sessão. */
export function getSessionUser(req: Request): AuthUser | null {
  const token = sessionToken(req);
  if (!token) return null;
  const store = readAuthStore();
  const session = store.sessions.find(
    (s) => s.tokenHash === sha256Hex(token),
  );
  if (!session || session.expiresAt < Date.now()) return null;
  return store.users.find((u) => u.id === session.userId) ?? null;
}

/**
 * Guarda de rota: exige sessão válida e pendura o usuário em req.user.
 * As telas do cliente usam a ação `me` do módulo de login; este guarda é
 * para as rotas de servidor que precisarem de autenticação.
 */
export function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): void {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: "Entre na sua conta para continuar." });
    return;
  }
  req.user = user;
  next();
}
