// Estúdio de Moldes — gabaritos no servidor.
//
// Um gabarito é um documento JSON (partes com o contorno vetorial), por isso
// as partes ficam numa coluna JSON (parts), como a receita do Magic Costura.
// O arquivo compartilhado (data/apps/studio-moldes.json) guarda os moldes
// publicados pela dona — aparecem para todas as contas, em qualquer
// aparelho. Cada cliente usa seu próprio arquivo
// (data/apps/studio-moldes_<email>.json) com os moldes dela, que nunca
// aparecem para outra conta (perUser).

import { integer, sqliteTable, text } from "../../space-compat";

export const templates = sqliteTable("templates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  sheet: text("sheet"),
  parts: text("parts").notNull().default("[]"),
  ownerId: integer("owner_id"),
  ownerEmail: text("owner_email"),
  /** 1 = publicado pela dona, aparece para todas as contas. */
  shared: integer("shared").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
