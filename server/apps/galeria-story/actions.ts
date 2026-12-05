// Actions for the Admin Galeria Story panel (owner-only admin for the
// WiseMesk "Galeria Story" section). Categories and sticker metadata live
// in ctx.db; sticker image bytes live in ctx.blobs.

import { defineAction, z, type ActionsModule, type Ctx } from "../../space-compat";
import { asc, desc, eq, sql } from "../../space-compat";
import * as schema from "./schema";

// The category names come from the owner's own reference screenshot of his
// Story Criativo panel. They are seeded once, only when the table is empty.
const DEFAULT_CATEGORIES = [
  "Bom Dia",
  "Boa Tarde",
  "Boa Noite",
  "Costura Criativa",
  "Sublimação",
  "Frases Motivacionais",
  "Vendas",
  "Promoções",
  "Encomendas",
  "Bastidores",
  "Cristã",
  "Gratidão",
  "Empreendedorismo",
  "Datas Comemorativas",
  "Trabalhos",
] as const;

type Db = ReturnType<Ctx["db"]>;

async function ensureCategories(db: Db) {
  const existing = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .limit(1);
  if (existing.length === 0) {
    await db.insert(schema.categories).values(
      DEFAULT_CATEGORIES.map((name) => ({ name })),
    );
  }
}

const categoryOut = z.object({
  id: z.number(),
  name: z.string(),
  stickerCount: z.number(),
});

const stickerOut = z.object({
  id: z.number(),
  name: z.string(),
  categoryId: z.number(),
  categoryName: z.string(),
  imageUrl: z.string(),
  mimeType: z.string(),
  sizeBytes: z.number(),
  isFavorite: z.boolean(),
  isFeatured: z.boolean(),
  isTrending: z.boolean(),
  downloads: z.number(),
  createdAt: z.string(),
});

type StickerOut = z.infer<typeof stickerOut>;

async function toStickerOut(
  ctx: Ctx,
  row: typeof schema.stickers.$inferSelect,
  categoryName: string,
): Promise<StickerOut> {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    categoryName,
    imageUrl: await ctx.blobs.getUrl(row.blobKey),
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    isFavorite: row.isFavorite === 1,
    isFeatured: row.isFeatured === 1,
    isTrending: row.isTrending === 1,
    downloads: row.downloads,
    createdAt: row.createdAt.toISOString(),
  };
}

async function loadCategoryMap(db: Db) {
  const cats = await db.select().from(schema.categories);
  return new Map(cats.map((c) => [c.id, c.name]));
}

const okResponse = z.object({ ok: z.literal(true) });

export const Actions = {
  getOverview: defineAction({
    description:
      "Returns the admin overview: sticker/category/download totals, per-category counts, recent uploads and most downloaded stickers.",
    request: z.object({}),
    response: z.object({
      totalStickers: z.number(),
      totalCategories: z.number(),
      totalDownloads: z.number(),
      totalFavorites: z.number(),
      categories: z.array(categoryOut),
      recent: z.array(stickerOut),
      topDownloaded: z.array(stickerOut),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await ensureCategories(db);
      const catMap = await loadCategoryMap(db);

      const counts = await db
        .select({
          categoryId: schema.stickers.categoryId,
          n: sql<number>`count(*)`,
        })
        .from(schema.stickers)
        .groupBy(schema.stickers.categoryId);
      const countByCat = new Map(counts.map((c) => [c.categoryId, c.n]));

      const cats = await db
        .select()
        .from(schema.categories)
        .orderBy(asc(schema.categories.name));
      const categories = cats.map((c) => ({
        id: c.id,
        name: c.name,
        stickerCount: countByCat.get(c.id) ?? 0,
      }));

      const totals = await db
        .select({
          stickers: sql<number>`count(*)`,
          downloads: sql<number>`coalesce(sum(${schema.stickers.downloads}), 0)`,
          favorites: sql<number>`coalesce(sum(${schema.stickers.isFavorite}), 0)`,
        })
        .from(schema.stickers);
      const t = totals[0] ?? { stickers: 0, downloads: 0, favorites: 0 };

      const recentRows = await db
        .select()
        .from(schema.stickers)
        .orderBy(desc(schema.stickers.id))
        .limit(8);
      const topRows = await db
        .select()
        .from(schema.stickers)
        .orderBy(desc(schema.stickers.downloads), desc(schema.stickers.id))
        .limit(8);

      return {
        totalStickers: t.stickers,
        totalCategories: cats.length,
        totalDownloads: t.downloads,
        totalFavorites: t.favorites,
        categories,
        recent: await Promise.all(
          recentRows.map((r) =>
            toStickerOut(ctx, r, catMap.get(r.categoryId) ?? ""),
          ),
        ),
        topDownloaded: await Promise.all(
          topRows.map((r) =>
            toStickerOut(ctx, r, catMap.get(r.categoryId) ?? ""),
          ),
        ),
      };
    },
  }),

  listCategories: defineAction({
    description: "Lists all sticker categories with their sticker counts.",
    request: z.object({}),
    response: z.object({ categories: z.array(categoryOut) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await ensureCategories(db);
      const counts = await db
        .select({
          categoryId: schema.stickers.categoryId,
          n: sql<number>`count(*)`,
        })
        .from(schema.stickers)
        .groupBy(schema.stickers.categoryId);
      const countByCat = new Map(counts.map((c) => [c.categoryId, c.n]));
      const cats = await db
        .select()
        .from(schema.categories)
        .orderBy(asc(schema.categories.name));
      return {
        categories: cats.map((c) => ({
          id: c.id,
          name: c.name,
          stickerCount: countByCat.get(c.id) ?? 0,
        })),
      };
    },
  }),

  addCategory: defineAction({
    description: "Creates a new sticker category with the given name.",
    request: z.object({ name: z.string().trim().min(1).max(60) }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await ensureCategories(db);
      const dup = await db
        .select({ id: schema.categories.id })
        .from(schema.categories)
        .where(sql`lower(${schema.categories.name}) = lower(${args.name})`)
        .limit(1);
      if (dup.length > 0) {
        throw new Error("Já existe uma categoria com esse nome.");
      }
      const result = await db
        .insert(schema.categories)
        .values({ name: args.name })
        .returning({ id: schema.categories.id });
      const inserted = result[0];
      if (!inserted) throw new Error("Não foi possível criar a categoria.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  renameCategory: defineAction({
    description: "Renames an existing sticker category.",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(60),
    }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const dup = await db
        .select({ id: schema.categories.id })
        .from(schema.categories)
        .where(sql`lower(${schema.categories.name}) = lower(${args.name})`)
        .limit(1);
      const clash = dup[0];
      if (clash && clash.id !== args.id) {
        throw new Error("Já existe uma categoria com esse nome.");
      }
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
      "Deletes a sticker category; stickers in it must be moved or deleted first.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const used = await db
        .select({ id: schema.stickers.id })
        .from(schema.stickers)
        .where(eq(schema.stickers.categoryId, args.id))
        .limit(1);
      if (used.length > 0) {
        throw new Error(
          "Esta categoria ainda tem figurinhas. Mova ou apague as figurinhas antes de excluir a categoria.",
        );
      }
      await db
        .delete(schema.categories)
        .where(eq(schema.categories.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listStickers: defineAction({
    description:
      "Lists stickers, newest first, optionally filtered by category and a search term.",
    request: z.object({
      categoryId: z.number().int().positive().optional(),
      search: z.string().trim().max(80).optional(),
    }),
    response: z.object({ stickers: z.array(stickerOut) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await ensureCategories(db);
      const catMap = await loadCategoryMap(db);
      let query = db.select().from(schema.stickers).$dynamic();
      if (args.categoryId != null) {
        query = query.where(eq(schema.stickers.categoryId, args.categoryId));
      }
      if (args.search) {
        query = query.where(
          sql`lower(${schema.stickers.name}) like ${"%" + args.search.toLowerCase() + "%"}`,
        );
      }
      const rows = await query
        .orderBy(desc(schema.stickers.id))
        .limit(500);
      return {
        stickers: await Promise.all(
          rows.map((r) => toStickerOut(ctx, r, catMap.get(r.categoryId) ?? "")),
        ),
      };
    },
  }),

  uploadStickers: defineAction({
    description:
      "Batch-uploads sticker image files (PNG/JPG) into one category; bytes are stored as blobs and one sticker row is created per file.",
    request: z.object({
      categoryId: z.number().int().positive(),
      files: z
        .array(
          z.object({
            name: z.string().trim().min(1).max(120),
            dataBase64: z.string().min(1).max(14_000_000),
            mimeType: z.string().min(1).max(60),
          }),
        )
        .min(1)
        .max(100),
    }),
    response: z.object({ created: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await ensureCategories(db);
      const cat = await db
        .select({ id: schema.categories.id })
        .from(schema.categories)
        .where(eq(schema.categories.id, args.categoryId))
        .limit(1);
      if (cat.length === 0) {
        throw new Error("Selecione uma categoria válida.");
      }
      const allowed = new Set(["image/png", "image/jpeg", "image/webp"]);
      let created = 0;
      for (const file of args.files) {
        if (!allowed.has(file.mimeType)) continue;
        const bytes = Buffer.from(file.dataBase64, "base64");
        if (bytes.length === 0) continue;
        const ext =
          file.mimeType === "image/png"
            ? "png"
            : file.mimeType === "image/webp"
              ? "webp"
              : "jpg";
        const key = `stickers/${Date.now()}-${created}-${Math.random()
          .toString(36)
          .slice(2, 10)}.${ext}`;
        await ctx.blobs.put(key, bytes, { contentType: file.mimeType });
        const cleanName = file.name.replace(/\.[a-z0-9]+$/i, "").trim();
        await db.insert(schema.stickers).values({
          name: cleanName || file.name,
          categoryId: args.categoryId,
          blobKey: key,
          mimeType: file.mimeType,
          sizeBytes: bytes.length,
        });
        created += 1;
      }
      if (created === 0) {
        throw new Error(
          "Nenhum arquivo válido foi enviado. Envie imagens PNG ou JPG.",
        );
      }
      ctx.invalidateQueries();
      return { created };
    },
  }),

  renameSticker: defineAction({
    description: "Renames one sticker.",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
    }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.stickers)
        .set({ name: args.name })
        .where(eq(schema.stickers.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  moveSticker: defineAction({
    description: "Moves one sticker to another category.",
    request: z.object({
      id: z.number().int().positive(),
      categoryId: z.number().int().positive(),
    }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.stickers)
        .set({ categoryId: args.categoryId })
        .where(eq(schema.stickers.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  toggleStickerFlag: defineAction({
    description:
      "Toggles one of a sticker's flags: favorite (star), featured (destaque) or trending (em alta).",
    request: z.object({
      id: z.number().int().positive(),
      flag: z.enum(["favorite", "featured", "trending"]),
      value: z.boolean(),
    }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const patch =
        args.flag === "favorite"
          ? { isFavorite: args.value ? 1 : 0 }
          : args.flag === "featured"
            ? { isFeatured: args.value ? 1 : 0 }
            : { isTrending: args.value ? 1 : 0 };
      await db
        .update(schema.stickers)
        .set(patch)
        .where(eq(schema.stickers.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  registerDownload: defineAction({
    description:
      "Registers one download of a sticker and returns its file URL and name so the client can save it.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ url: z.string(), name: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.stickers)
        .where(eq(schema.stickers.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Figurinha não encontrada.");
      await db
        .update(schema.stickers)
        .set({ downloads: row.downloads + 1 })
        .where(eq(schema.stickers.id, args.id));
      ctx.invalidateQueries();
      const ext =
        row.mimeType === "image/png"
          ? "png"
          : row.mimeType === "image/webp"
            ? "webp"
            : "jpg";
      return {
        url: await ctx.blobs.getUrl(row.blobKey),
        name: `${row.name}.${ext}`,
      };
    },
  }),

  deleteSticker: defineAction({
    description: "Deletes one sticker and its stored image file.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select({ blobKey: schema.stickers.blobKey })
        .from(schema.stickers)
        .where(eq(schema.stickers.id, args.id))
        .limit(1);
      const row = rows[0];
      if (row) {
        await ctx.blobs.delete(row.blobKey);
      }
      await db
        .delete(schema.stickers)
        .where(eq(schema.stickers.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
