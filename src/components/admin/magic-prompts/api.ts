// Cliente tipado das ações do servidor (proxy fetch para /api/magic-prompts).
// Gerado na portagem: o `api` original do espaço postava em ./actions;
// aqui cada ação vira POST /api/magic-prompts/<acao> com o mesmo nome e tipos.
import type { Actions } from "../../../../server/apps/magic-prompts/actions";
import { createActionClient } from "../../../lib/space-client";

export const api = createActionClient<typeof Actions>("/api/magic-prompts");

export type { ApiRequest, ApiResponse } from "../../../lib/space-client";
