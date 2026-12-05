// Cliente tipado das ações do servidor (proxy fetch para /api/auth).
// Gerado na portagem: o `api` original do espaço postava em ./actions;
// aqui cada ação vira POST /api/auth/<acao> com o mesmo nome e tipos.
import type { Actions } from "../../server/apps/login/actions";
import { createActionClient } from "../lib/space-client";

export const api = createActionClient<typeof Actions>("/api/auth");

export type { ApiRequest, ApiResponse } from "../lib/space-client";
