// Cliente tipado das ações do servidor (proxy fetch para
// /api/mascotinho-escolar): cada ação vira POST
// /api/mascotinho-escolar/<acao> com o mesmo nome e tipos.
import type { Actions } from "../../../../server/apps/mascotinho-escolar/actions";
import { createActionClient } from "../../../lib/space-client";

export const api = createActionClient<typeof Actions>("/api/mascotinho-escolar");

export type { ApiRequest, ApiResponse } from "../../../lib/space-client";
