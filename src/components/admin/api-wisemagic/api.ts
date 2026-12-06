// Cliente tipado das ações do servidor (proxy fetch para /api/api-wisemagic).
// Gerado na portagem: o `api` original do espaço postava em ./actions;
// aqui cada ação vira POST /api/api-wisemagic/<acao> com o mesmo nome e tipos.
import type { Actions } from "../../../../server/apps/api-wisemagic/actions";
import { createActionClient } from "../../../lib/space-client";

export const api = createActionClient<typeof Actions>("/api/api-wisemagic");

export type { ApiRequest, ApiResponse } from "../../../lib/space-client";
