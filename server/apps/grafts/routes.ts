import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const grafts_router = createModuleRouter(
  "grafts",
  Actions,
  schema as unknown as Record<string, unknown>,
  // Só entra quem pagou (ou a dona): sem sessão/assinatura a ação é recusada.
  // Dados por cliente: cada conta usa seu próprio arquivo — materiais,
  // produtos, fichas, cálculos, vendas e despesas de uma cliente não
  // aparecem na conta de outra. A dona continua no arquivo de antes.
  { guard: "premium", perUser: true },
);
