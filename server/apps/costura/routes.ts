import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const costura_router = createModuleRouter(
  "costura",
  Actions,
  schema as unknown as Record<string, unknown>,
  // Só entra quem pagou (ou a dona): sem sessão/assinatura a ação é recusada.
  { guard: "premium" },
);
