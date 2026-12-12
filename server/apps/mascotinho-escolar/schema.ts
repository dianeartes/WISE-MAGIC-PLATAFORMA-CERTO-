// Drizzle schema for Mascotinho Escolar.
//
// One row per saved school-kit project. The full project (child photo and
// mascot blob keys, theme, style, name, grade and the chosen pieces with
// quantities and sizes in cm) lives in `data` as JSON validated by the
// action schemas in actions.ts. Images are stored as blobs and referenced
// by key only. The module runs perUser, so each account has its own file.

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
