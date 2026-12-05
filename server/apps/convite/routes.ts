import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const convite_router = createModuleRouter(
  "convite",
  Actions,
  schema as unknown as Record<string, unknown>,
);
