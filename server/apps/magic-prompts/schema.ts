import { integer, sqliteTable, text } from "../../space-compat";

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const prompts = sqliteTable("prompts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id),
  description: text("description").notNull().default(""),
  promptText: text("prompt_text").notNull(),
  imageBlobKey: text("image_blob_key"),
  imageMimeType: text("image_mime_type"),
  isFavorite: integer("is_favorite", { mode: "boolean" })
    .notNull()
    .default(false),
  copies: integer("copies").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const aiSettings = sqliteTable("ai_settings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  provider: text("provider").notNull().default("gemini"),
  model: text("model").notNull().default(""),
  apiKey: text("api_key"),
  analyzePhotoEnabled: integer("analyze_photo_enabled", { mode: "boolean" })
    .notNull()
    .default(true),
  createFromImageEnabled: integer("create_from_image_enabled", {
    mode: "boolean",
  })
    .notNull()
    .default(true),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
