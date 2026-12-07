import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const galeria_story_router = createModuleRouter(
  "galeria-story",
  Actions,
  schema as unknown as Record<string, unknown>,
  // Admin: só a dona. Sem sessão de dona a ação é recusada no servidor.
  { guard: "owner" },
);
