import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const mascotinho_escolar_router = createModuleRouter(
  "mascotinho-escolar",
  Actions,
  schema as unknown as Record<string, unknown>,
  // Só entra quem pagou (ou a dona). Dados por cliente: cada conta usa
  // seu próprio arquivo — os projetos e as fotos de criança de uma
  // cliente nunca aparecem na conta de outra.
  { guard: "premium", perUser: true },
);
