import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const costura_router = createModuleRouter(
  "costura",
  Actions,
  schema as unknown as Record<string, unknown>,
  // Só entra quem pagou (ou a dona): sem sessão/assinatura a ação é recusada.
  // Dados por cliente: cada conta usa seu próprio arquivo — moldes,
  // estoque e planejamentos de uma cliente não aparecem na conta de
  // outra. A dona continua no arquivo de antes.
  { guard: "premium", perUser: true },
);
