import { createModuleRouter } from "../../space-compat";
import { Actions } from "./actions";
import * as schema from "./schema";

export const studio_moldes_router = createModuleRouter(
  "studio-moldes",
  Actions,
  schema as unknown as Record<string, unknown>,
  // Só entra quem pagou (ou a dona). Cada conta usa seu próprio arquivo
  // para os moldes dela; a dona usa o arquivo compartilhado, e os moldes
  // dela aparecem para todas as contas (a leitura junta os dois arquivos).
  { guard: "premium", perUser: true },
);
