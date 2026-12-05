import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const magic_prompts_router = createModuleRouter(
  "magic-prompts",
  Actions,
  schema as unknown as Record<string, unknown>,
);
