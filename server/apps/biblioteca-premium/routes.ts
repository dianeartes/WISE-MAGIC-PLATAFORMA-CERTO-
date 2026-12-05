import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const biblioteca_premium_router = createModuleRouter(
  "biblioteca-premium",
  Actions,
  schema as unknown as Record<string, unknown>,
);
