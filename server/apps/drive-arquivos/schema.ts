import { integer, sqliteTable, text } from "../../space-compat";

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const driveFiles = sqliteTable("drive_files", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
  categoryId: integer("category_id")
    .notNull()
    .references(() => categories.id),
  // "image" files are shown and downloaded as-is; "zip" files carry a
  // separate cover photo so clients can see what the package contains.
  kind: text("kind", { enum: ["image", "zip"] }).notNull(),
  fileName: text("file_name").notNull(),
  fileBlobKey: text("file_blob_key").notNull(),
  fileMimeType: text("file_mime_type").notNull(),
  sizeBytes: integer("size_bytes").notNull().default(0),
  coverBlobKey: text("cover_blob_key"),
  coverMimeType: text("cover_mime_type"),
  downloads: integer("downloads").notNull().default(0),
  // Legacy column, kept for existing rows: app-direction marking was
  // removed at the owner's request (each app pulls from the Drive through
  // its own "Pegar do Drive" button). Always "[]".
  apps: text("apps").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
