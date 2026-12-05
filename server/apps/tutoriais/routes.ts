import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const tutoriais_router = createModuleRouter(
  "tutoriais",
  Actions,
  schema as unknown as Record<string, unknown>,
);
