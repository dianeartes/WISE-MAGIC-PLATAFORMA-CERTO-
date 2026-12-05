// Cliente tipado das ações do servidor (proxy fetch para /api/drive-arquivos).
// Gerado na portagem: o `api` original do espaço postava em ./actions;
// aqui cada ação vira POST /api/drive-arquivos/<acao> com o mesmo nome e tipos.
import type { Actions } from "../../../../server/apps/drive-arquivos/actions";
import { createActionClient } from "../../../lib/space-client";

export const api = createActionClient<typeof Actions>("/api/drive-arquivos");

export type { ApiRequest, ApiResponse } from "../../../lib/space-client";
