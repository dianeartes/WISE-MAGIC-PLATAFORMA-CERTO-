import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const etiqueta_magica_router = createModuleRouter(
  "etiqueta-magica",
  Actions,
  schema as unknown as Record<string, unknown>,
  // Só entra quem pagou (ou a dona): sem sessão/assinatura a ação é recusada.
  { guard: "premium" },
);
