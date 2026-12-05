// Drizzle schema for Etiqueta Mágica.
//
// One row per saved label project. The full design (size, background and
// the ordered layer list) lives in `data` as JSON validated by the action
// schemas in actions.ts. Uploaded images (logo, elements, background) are
// stored as blobs; layers reference them by blob key only.

import { integer, sqliteTable, text } from "../../space-compat";

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  data: text("data").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
