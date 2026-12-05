import { integer, sqliteTable, text } from "../../space-compat";

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id),
  description: text("description").notNull().default(""),
  imageBlobKey: text("image_blob_key"),
  imageMimeType: text("image_mime_type"),
  driveMoldeUrl: text("drive_molde_url").notNull().default(""),
  driveArtesUrl: text("drive_artes_url").notNull().default(""),
  driveDivulgacaoUrl: text("drive_divulgacao_url").notNull().default(""),
  youtubeUrl: text("youtube_url").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
