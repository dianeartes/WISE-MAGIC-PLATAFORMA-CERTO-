// ---------------------------------------------------------------------------
// Autenticação — rotas do login e guarda de sessão.
//
// As ações de cadastro/login/recuperação/Google vivem no módulo portado do
// Login WiseMesk (server/apps/login). Aqui ficam só a montagem da rota e os
// guardas, que vivem em server/session.ts (sem dependência circular) e são
// reexportados para quem já importava daqui: o token da sessão vai no
// cabeçalho Authorization: Bearer <token> ou x-session-token (o cliente
// guarda o token no localStorage e o envia em cada chamada).
// ---------------------------------------------------------------------------
import { login_router } from "./apps/login/routes";

export { getSessionUser, requireAuth, requirePremium, requireOwner } from "./session";
export type { AuthedRequest } from "./session";

/** Roteador do login, montado em /api/auth. */
export const authRouter = login_router;
