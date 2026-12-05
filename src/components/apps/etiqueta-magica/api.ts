// Cliente tipado das ações do servidor (proxy fetch para /api/etiqueta-magica).
// Gerado na portagem: o `api` original do espaço postava em ./actions;
// aqui cada ação vira POST /api/etiqueta-magica/<acao> com o mesmo nome e tipos.
import type { Actions } from "../../../../server/apps/etiqueta-magica/actions";
import { createActionClient } from "../../../lib/space-client";

export const api = createActionClient<typeof Actions>("/api/etiqueta-magica");

export type { ApiRequest, ApiResponse } from "../../../lib/space-client";
