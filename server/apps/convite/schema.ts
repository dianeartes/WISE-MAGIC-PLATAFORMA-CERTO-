import { integer, sqliteTable, text } from "../../space-compat";

export const invitations = sqliteTable("invitations", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull().default("Aniversário infantil"),
  status: text("status", {
    enum: ["rascunho", "publicado", "arquivado"],
  })
    .notNull()
    .default("rascunho"),
  slug: text("slug"),
  coverBlobKey: text("cover_blob_key"),
  design: text("design").notNull().default("{}"),
  details: text("details").notNull().default("{}"),
  publishedSnapshot: text("published_snapshot"),
  publishedAt: integer("published_at", { mode: "timestamp_ms" }),
  views: integer("views").notNull().default(0),
  mapClicks: integer("map_clicks").notNull().default(0),
  favorite: integer("favorite").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const versions = sqliteTable("versions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  invitationId: integer("invitation_id").notNull(),
  snapshot: text("snapshot").notNull(),
  note: text("note").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const libraryImages = sqliteTable("library_images", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  kind: text("kind").notNull().default("elemento"),
  blobKey: text("blob_key").notNull(),
  mime: text("mime").notNull().default("image/png"),
  size: integer("size").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const customFonts = sqliteTable("custom_fonts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  family: text("family").notNull(),
  blobKey: text("blob_key").notNull(),
  format: text("format").notNull().default("ttf"),
  size: integer("size").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const rsvps = sqliteTable("rsvps", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  invitationId: integer("invitation_id").notNull(),
  guestName: text("guest_name").notNull(),
  attending: text("attending", { enum: ["sim", "nao"] })
    .notNull()
    .default("sim"),
  companions: integer("companions").notNull().default(0),
  note: text("note").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const messages = sqliteTable("messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  invitationId: integer("invitation_id").notNull(),
  guestName: text("guest_name").notNull(),
  message: text("message").notNull(),
  status: text("status", {
    enum: ["pendente", "aprovada", "oculta"],
  })
    .notNull()
    .default("pendente"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
