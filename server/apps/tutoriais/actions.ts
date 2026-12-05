// Actions for Admin Tutoriais — the WiseMesk owner's panel for step-by-step
// YouTube tutorials. The owner pastes a YouTube link; the server extracts and
// validates the video ID, stores the tutorial, and the client view shows the
// published videos grouped by category, playing through YouTube embeds.

import { defineAction, z, type ActionsModule, type Ctx } from "../../space-compat";
import { asc, desc, eq, sql } from "../../space-compat";
import type { BatchItem } from "../../space-compat";
import * as schema from "./schema";

// ---------------------------------------------------------------------------
// YouTube link handling
// ---------------------------------------------------------------------------

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

/**
 * Extracts the 11-character video ID from any YouTube link format the owner
 * might paste (watch, youtu.be, shorts, embed, live) or from a bare ID.
 * Returns null when the text is not a recognizable YouTube video link.
 */
function extractVideoId(raw: string): string | null {
  const s = raw.trim();
  if (VIDEO_ID_RE.test(s)) return s;
  const patterns = [
    /youtube\.com\/watch\?(?:[^#\s]*&)?v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/embed\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/live\/([A-Za-z0-9_-]{11})/,
    /youtube-nocookie\.com\/embed\/([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = s.match(pattern);
    const id = match?.[1];
    if (id) return id;
  }
  return null;
}

const INVALID_LINK_MESSAGE =
  "Esse link não parece ser de um vídeo do YouTube. Cole o link do vídeo (youtube.com ou youtu.be).";

// ---------------------------------------------------------------------------
// Shared shapes
// ---------------------------------------------------------------------------

const tutorialShape = z.object({
  id: z.number(),
  title: z.string(),
  description: z.string(),
  youtubeUrl: z.string(),
  videoId: z.string(),
  categoryId: z.number().nullable(),
  sortOrder: z.number(),
  published: z.boolean(),
  views: z.number(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

type TutorialRow = typeof schema.tutorials.$inferSelect;

function toTutorial(row: TutorialRow): z.infer<typeof tutorialShape> {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    youtubeUrl: row.youtubeUrl,
    videoId: row.videoId,
    categoryId: row.categoryId ?? null,
    sortOrder: row.sortOrder,
    published: row.published,
    views: row.views,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const okResponse = z.object({ ok: z.literal(true) });

async function nextSortOrder(
  ctx: Ctx,
  table: typeof schema.categories | typeof schema.tutorials,
): Promise<number> {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select({ sortOrder: table.sortOrder })
    .from(table)
    .orderBy(desc(table.sortOrder))
    .limit(1);
  return (rows[0]?.sortOrder ?? -1) + 1;
}

export const Actions = {
  getOverview: defineAction({
    description:
      "Returns the whole tutorials admin state: categories with counts, all tutorials (published and drafts), and dashboard totals.",
    request: z.object({}),
    response: z.object({
      categories: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          sortOrder: z.number(),
          tutorialCount: z.number(),
          publishedCount: z.number(),
        }),
      ),
      tutorials: z.array(tutorialShape),
      stats: z.object({
        total: z.number(),
        published: z.number(),
        drafts: z.number(),
        categoryCount: z.number(),
        totalViews: z.number(),
      }),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const [categoryRows, tutorialRows] = await Promise.all([
        db
          .select()
          .from(schema.categories)
          .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.id)),
        db
          .select()
          .from(schema.tutorials)
          .orderBy(asc(schema.tutorials.sortOrder), asc(schema.tutorials.id)),
      ]);
      const tutorials = tutorialRows.map(toTutorial);
      return {
        categories: categoryRows.map((cat) => {
          const inCategory = tutorials.filter((t) => t.categoryId === cat.id);
          return {
            id: cat.id,
            name: cat.name,
            sortOrder: cat.sortOrder,
            tutorialCount: inCategory.length,
            publishedCount: inCategory.filter((t) => t.published).length,
          };
        }),
        tutorials,
        stats: {
          total: tutorials.length,
          published: tutorials.filter((t) => t.published).length,
          drafts: tutorials.filter((t) => !t.published).length,
          categoryCount: categoryRows.length,
          totalViews: tutorials.reduce((sum, t) => sum + t.views, 0),
        },
      };
    },
  }),

  createCategory: defineAction({
    description: "Creates a tutorial category with the given name.",
    request: z.object({ name: z.string().trim().min(1).max(60) }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const sortOrder = await nextSortOrder(ctx, schema.categories);
      const result = await db
        .insert(schema.categories)
        .values({ name: args.name, sortOrder })
        .returning({ id: schema.categories.id });
      const inserted = result[0];
      if (!inserted) throw new Error("createCategory: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  renameCategory: defineAction({
    description: "Renames an existing tutorial category.",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(60),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.categories)
        .set({ name: args.name })
        .where(eq(schema.categories.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteCategory: defineAction({
    description:
      "Deletes a tutorial category; its tutorials are kept and become uncategorized.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const statements: BatchItem<"sqlite">[] = [
        db
          .update(schema.tutorials)
          .set({ categoryId: null, updatedAt: new Date() })
          .where(eq(schema.tutorials.categoryId, args.id)),
        db.delete(schema.categories).where(eq(schema.categories.id, args.id)),
      ];
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  createTutorial: defineAction({
    description:
      "Adds a tutorial from a pasted YouTube link, validating and extracting the video ID on the server.",
    request: z.object({
      title: z.string().trim().min(1).max(120),
      description: z.string().trim().max(600).default(""),
      youtubeUrl: z.string().trim().min(1).max(500),
      categoryId: z.number().int().positive().nullable().default(null),
      published: z.boolean().default(true),
    }),
    response: z.object({ id: z.number(), videoId: z.string() }),
    async handler(ctx, args) {
      const videoId = extractVideoId(args.youtubeUrl);
      if (!videoId) throw new Error(INVALID_LINK_MESSAGE);
      const db = ctx.db<typeof schema>();
      if (args.categoryId !== null) {
        const found = await db
          .select({ id: schema.categories.id })
          .from(schema.categories)
          .where(eq(schema.categories.id, args.categoryId))
          .limit(1);
        if (!found[0]) throw new Error("Categoria não encontrada.");
      }
      const sortOrder = await nextSortOrder(ctx, schema.tutorials);
      const result = await db
        .insert(schema.tutorials)
        .values({
          title: args.title,
          description: args.description,
          youtubeUrl: args.youtubeUrl,
          videoId,
          categoryId: args.categoryId,
          sortOrder,
          published: args.published,
        })
        .returning({ id: schema.tutorials.id });
      const inserted = result[0];
      if (!inserted) throw new Error("createTutorial: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id, videoId };
    },
  }),

  updateTutorial: defineAction({
    description:
      "Edits a tutorial's title, description, YouTube link, category and published state.",
    request: z.object({
      id: z.number().int().positive(),
      title: z.string().trim().min(1).max(120),
      description: z.string().trim().max(600).default(""),
      youtubeUrl: z.string().trim().min(1).max(500),
      categoryId: z.number().int().positive().nullable().default(null),
      published: z.boolean(),
    }),
    response: z.object({ ok: z.literal(true), videoId: z.string() }),
    async handler(ctx, args) {
      const videoId = extractVideoId(args.youtubeUrl);
      if (!videoId) throw new Error(INVALID_LINK_MESSAGE);
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.tutorials)
        .set({
          title: args.title,
          description: args.description,
          youtubeUrl: args.youtubeUrl,
          videoId,
          categoryId: args.categoryId,
          published: args.published,
          updatedAt: new Date(),
        })
        .where(eq(schema.tutorials.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const, videoId };
    },
  }),

  setTutorialPublished: defineAction({
    description: "Publishes or unpublishes (drafts) one tutorial.",
    request: z.object({
      id: z.number().int().positive(),
      published: z.boolean(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.tutorials)
        .set({ published: args.published, updatedAt: new Date() })
        .where(eq(schema.tutorials.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  moveTutorial: defineAction({
    description:
      "Moves a tutorial one step up or down within its category group (or the uncategorized group), which is the order clients see.",
    request: z.object({
      id: z.number().int().positive(),
      direction: z.enum(["up", "down"]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.tutorials)
        .orderBy(asc(schema.tutorials.sortOrder), asc(schema.tutorials.id));
      const target = rows.find((r) => r.id === args.id);
      if (!target) throw new Error("Tutorial não encontrado.");
      const group = rows.filter(
        (r) => (r.categoryId ?? null) === (target.categoryId ?? null),
      );
      const index = group.findIndex((r) => r.id === args.id);
      const swapIndex = args.direction === "up" ? index - 1 : index + 1;
      const neighbor = group[swapIndex];
      if (index < 0 || !neighbor) return { ok: true as const };
      const reordered = [...group];
      reordered[index] = neighbor;
      reordered[swapIndex] = target;
      const statements: BatchItem<"sqlite">[] = reordered.map((row, i) =>
        db
          .update(schema.tutorials)
          .set({ sortOrder: i * 10 })
          .where(eq(schema.tutorials.id, row.id)),
      );
      const [first, ...rest] = statements;
      if (first) await db.batch([first, ...rest]);
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteTutorial: defineAction({
    description: "Deletes one tutorial permanently.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.tutorials)
        .where(eq(schema.tutorials.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  registerView: defineAction({
    description:
      "Counts one view when a tutorial starts playing in the client view.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.tutorials)
        .set({ views: sql`${schema.tutorials.views} + 1` })
        .where(eq(schema.tutorials.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
