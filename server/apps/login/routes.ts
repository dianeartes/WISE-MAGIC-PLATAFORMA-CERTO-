import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

// O login usa data/auth.json — o mesmo arquivo que server/db.ts lê e escreve
// (readAuthStore/saveAuthStore), para o webhook e o guarda de sessão verem
// as mesmas contas que as ações do login.
export const login_router = createModuleRouter(
  "login",
  Actions,
  schema as unknown as Record<string, unknown>,
  { storeFile: "auth.json" },
);
