// Cliente tipado das ações do servidor (proxy fetch para /api/tutoriais).
// Gerado na portagem: o `api` original do espaço postava em ./actions;
// aqui cada ação vira POST /api/tutoriais/<acao> com o mesmo nome e tipos.
import type { Actions } from "../../../../server/apps/tutoriais/actions";
import { createActionClient } from "../../../lib/space-client";

export const api = createActionClient<typeof Actions>("/api/tutoriais");

export type { ApiRequest, ApiResponse } from "../../../lib/space-client";
