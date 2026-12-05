// Drizzle schema for Admin Tutoriais (WiseMesk / Wise Magic).
//
// Two tables:
//   categories — groupings the owner creates (e.g. "Começando na plataforma").
//   tutorials  — one row per step-by-step video. Only the YouTube URL the
//                owner pasted and the video ID extracted from it are stored;
//                thumbnails and playback load from YouTube at view time.

import { integer, sqliteTable, text } from "../../space-compat";

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const tutorials = sqliteTable("tutorials", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  youtubeUrl: text("youtube_url").notNull(),
  videoId: text("video_id").notNull(),
  categoryId: integer("category_id").references(() => categories.id),
  sortOrder: integer("sort_order").notNull().default(0),
  published: integer("published", { mode: "boolean" }).notNull().default(true),
  views: integer("views").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
