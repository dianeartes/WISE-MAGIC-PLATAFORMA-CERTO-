// Cliente tipado das ações do servidor (proxy fetch para /api/biblioteca-premium).
// Gerado na portagem: o `api` original do espaço postava em ./actions;
// aqui cada ação vira POST /api/biblioteca-premium/<acao> com o mesmo nome e tipos.
import type { Actions } from "../../../../server/apps/biblioteca-premium/actions";
import { createActionClient } from "../../../lib/space-client";

export const api = createActionClient<typeof Actions>("/api/biblioteca-premium");

export type { ApiRequest, ApiResponse } from "../../../lib/space-client";
