// Cliente tipado das ações do servidor (proxy fetch para /api/galeria-story).
// Gerado na portagem: o `api` original do espaço postava em ./actions;
// aqui cada ação vira POST /api/galeria-story/<acao> com o mesmo nome e tipos.
import type { Actions } from "../../../../server/apps/galeria-story/actions";
import { createActionClient } from "../../../lib/space-client";

export const api = createActionClient<typeof Actions>("/api/galeria-story");

export type { ApiRequest, ApiResponse } from "../../../lib/space-client";
