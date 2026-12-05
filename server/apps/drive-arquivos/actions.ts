// Actions for the Admin Drive de Arquivos panel (owner-only admin for the
// WiseMesk "Drive de Arquivos" section). The owner uploads files from her
// computer: PNG/JPG papers and elements (shown and downloaded as-is) and
// ZIP packages (which carry a cover photo so the client can see what the
// package is before downloading). File bytes live in ctx.blobs; metadata
// rows live in ctx.db.

import { defineAction, z, type ActionsModule, type Ctx } from "../../space-compat";
import { asc, desc, eq, sql } from "../../space-compat";
import * as schema from "./schema";

// Category names come from the owner's own screenshot of the client-side
// Drive de Arquivos. Seeded once, only when the table is empty.
const DEFAULT_CATEGORIES = [
  "Artes para Canecas",
  "Papéis Florais",
  "Papéis Poá",
  "Papéis Quadriculados",
  "Papéis Listrados & Tramas",
  "Ilustrações Corujinhas",
  "Elementos & Cliparts",
] as const;

const IMAGE_MIME_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);
const ZIP_MIME_TYPES = new Set([
  "application/zip",
  "application/x-zip-compressed",
  "application/octet-stream",
]);

type Db = ReturnType<Ctx["db"]>;

async function ensureCategories(db: Db) {
  const existing = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .limit(1);
  if (existing.length === 0) {
    await db.insert(schema.categories).values(
      DEFAULT_CATEGORIES.map((name, i) => ({ name, sortOrder: i })),
    );
  }
}

const categoryOut = z.object({
  id: z.number(),
  name: z.string(),
  fileCount: z.number(),
});

const fileOut = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string(),
  categoryId: z.number(),
  categoryName: z.string(),
  kind: z.enum(["image", "zip"]),
  formatLabel: z.string(),
  fileName: z.string(),
  sizeBytes: z.number(),
  previewUrl: z.string().nullable(),
  hasCover: z.boolean(),
  downloads: z.number(),
  createdAt: z.string(),
});

type FileOut = z.infer<typeof fileOut>;

function formatLabelFor(kind: "image" | "zip", mimeType: string): string {
  if (kind === "zip") return "ZIP";
  if (mimeType === "image/png") return "PNG";
  if (mimeType === "image/webp") return "WEBP";
  return "JPG";
}

async function toFileOut(
  ctx: Ctx,
  row: typeof schema.driveFiles.$inferSelect,
  categoryName: string,
): Promise<FileOut> {
  const previewKey =
    row.kind === "image" ? row.fileBlobKey : row.coverBlobKey;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    categoryId: row.categoryId,
    categoryName,
    kind: row.kind,
    formatLabel: formatLabelFor(row.kind, row.fileMimeType),
    fileName: row.fileName,
    sizeBytes: row.sizeBytes,
    previewUrl: previewKey ? await ctx.blobs.getUrl(previewKey) : null,
    hasCover: row.coverBlobKey != null,
    downloads: row.downloads,
    createdAt: row.createdAt.toISOString(),
  };
}

async function loadCategoryMap(db: Db) {
  const cats = await db.select().from(schema.categories);
  return new Map(cats.map((c) => [c.id, c.name]));
}

async function listCategoriesWithCounts(db: Db) {
  const counts = await db
    .select({
      categoryId: schema.driveFiles.categoryId,
      n: sql<number>`count(*)`,
    })
    .from(schema.driveFiles)
    .groupBy(schema.driveFiles.categoryId);
  const countByCat = new Map(counts.map((c) => [c.categoryId, c.n]));
  const cats = await db
    .select()
    .from(schema.categories)
    .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.id));
  return cats.map((c) => ({
    id: c.id,
    name: c.name,
    fileCount: countByCat.get(c.id) ?? 0,
  }));
}

const okResponse = z.object({ ok: z.literal(true) });

const uploadPayload = z.object({
  fileName: z.string().trim().min(1).max(200),
  dataBase64: z.string().min(1).max(70_000_000),
  mimeType: z.string().min(1).max(80),
});

export const Actions = {
  getOverview: defineAction({
    description:
      "Returns the Drive admin overview: file/category/download totals, total stored size, per-category counts, recent uploads and most downloaded files.",
    request: z.object({}),
    response: z.object({
      totalFiles: z.number(),
      totalCategories: z.number(),
      totalDownloads: z.number(),
      totalImages: z.number(),
      totalZips: z.number(),
      totalSizeBytes: z.number(),
      categories: z.array(categoryOut),
      recent: z.array(fileOut),
      topDownloaded: z.array(fileOut),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await ensureCategories(db);
      const catMap = await loadCategoryMap(db);
      const categories = await listCategoriesWithCounts(db);

      const totals = await db
        .select({
          files: sql<number>`count(*)`,
          downloads: sql<number>`coalesce(sum(${schema.driveFiles.downloads}), 0)`,
          size: sql<number>`coalesce(sum(${schema.driveFiles.sizeBytes}), 0)`,
          images: sql<number>`coalesce(sum(case when ${schema.driveFiles.kind} = 'image' then 1 else 0 end), 0)`,
          zips: sql<number>`coalesce(sum(case when ${schema.driveFiles.kind} = 'zip' then 1 else 0 end), 0)`,
        })
        .from(schema.driveFiles);
      const t = totals[0] ?? {
        files: 0,
        downloads: 0,
        size: 0,
        images: 0,
        zips: 0,
      };

      const recentRows = await db
        .select()
        .from(schema.driveFiles)
        .orderBy(desc(schema.driveFiles.id))
        .limit(6);
      const topRows = await db
        .select()
        .from(schema.driveFiles)
        .orderBy(desc(schema.driveFiles.downloads), desc(schema.driveFiles.id))
        .limit(6);

      return {
        totalFiles: t.files,
        totalCategories: categories.length,
        totalDownloads: t.downloads,
        totalImages: t.images,
        totalZips: t.zips,
        totalSizeBytes: t.size,
        categories,
        recent: await Promise.all(
          recentRows.map((r) =>
            toFileOut(ctx, r, catMap.get(r.categoryId) ?? ""),
          ),
        ),
        topDownloaded: await Promise.all(
          topRows.map((r) =>
            toFileOut(ctx, r, catMap.get(r.categoryId) ?? ""),
          ),
        ),
      };
    },
  }),

  listCategories: defineAction({
    description: "Lists all Drive categories with their file counts.",
    request: z.object({}),
    response: z.object({ categories: z.array(categoryOut) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await ensureCategories(db);
      return { categories: await listCategoriesWithCounts(db) };
    },
  }),

  addCategory: defineAction({
    description: "Creates a new Drive category with the given name.",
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
      const maxOrder = await db
        .select({
          m: sql<number>`coalesce(max(${schema.categories.sortOrder}), -1)`,
        })
        .from(schema.categories);
      const result = await db
        .insert(schema.categories)
        .values({ name: args.name, sortOrder: (maxOrder[0]?.m ?? -1) + 1 })
        .returning({ id: schema.categories.id });
      const inserted = result[0];
      if (!inserted) throw new Error("Não foi possível criar a categoria.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  renameCategory: defineAction({
    description: "Renames an existing Drive category.",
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
      "Deletes a Drive category; files in it must be moved or deleted first.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const used = await db
        .select({ id: schema.driveFiles.id })
        .from(schema.driveFiles)
        .where(eq(schema.driveFiles.categoryId, args.id))
        .limit(1);
      if (used.length > 0) {
        throw new Error(
          "Esta categoria ainda tem arquivos. Mova ou apague os arquivos antes de excluir a categoria.",
        );
      }
      await db
        .delete(schema.categories)
        .where(eq(schema.categories.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listFiles: defineAction({
    description:
      "Lists Drive files, newest first, optionally filtered by category and a search term.",
    request: z.object({
      categoryId: z.number().int().positive().optional(),
      search: z.string().trim().max(80).optional(),
    }),
    response: z.object({ files: z.array(fileOut) }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await ensureCategories(db);
      const catMap = await loadCategoryMap(db);
      let query = db.select().from(schema.driveFiles).$dynamic();
      if (args.categoryId != null) {
        query = query.where(eq(schema.driveFiles.categoryId, args.categoryId));
      }
      if (args.search) {
        query = query.where(
          sql`lower(${schema.driveFiles.name}) like ${"%" + args.search.toLowerCase() + "%"}`,
        );
      }
      const rows = await query.orderBy(desc(schema.driveFiles.id)).limit(500);
      return {
        files: await Promise.all(
          rows.map((r) => toFileOut(ctx, r, catMap.get(r.categoryId) ?? "")),
        ),
      };
    },
  }),

  uploadFile: defineAction({
    description:
      "Uploads one file from the owner's computer: an image (PNG/JPG/WEBP) shown as-is, or a ZIP package with an optional cover photo the client sees before downloading.",
    request: z.object({
      categoryId: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
      description: z.string().trim().max(300).default(""),
      file: uploadPayload,
      cover: uploadPayload.optional(),
    }),
    response: z.object({ id: z.number() }),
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

      const isZipName = /\.zip$/i.test(args.file.fileName);
      const isImage = IMAGE_MIME_TYPES.has(args.file.mimeType);
      const isZip = isZipName || ZIP_MIME_TYPES.has(args.file.mimeType);
      if (!isImage && !isZip) {
        throw new Error(
          "Formato não aceito. Envie uma imagem PNG/JPG ou um arquivo ZIP.",
        );
      }
      const kind: "image" | "zip" = isZip && !isImage ? "zip" : "image";

      const bytes = Buffer.from(args.file.dataBase64, "base64");
      if (bytes.length === 0) {
        throw new Error("O arquivo veio vazio. Tente enviar de novo.");
      }
      const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const fileKey = `drive/files/${stamp}`;
      await ctx.blobs.put(fileKey, bytes, {
        contentType: args.file.mimeType,
      });

      let coverKey: string | null = null;
      let coverMime: string | null = null;
      if (args.cover) {
        if (!IMAGE_MIME_TYPES.has(args.cover.mimeType)) {
          throw new Error("A foto de capa precisa ser uma imagem PNG ou JPG.");
        }
        const coverBytes = Buffer.from(args.cover.dataBase64, "base64");
        if (coverBytes.length > 0) {
          coverKey = `drive/covers/${stamp}`;
          coverMime = args.cover.mimeType;
          await ctx.blobs.put(coverKey, coverBytes, {
            contentType: args.cover.mimeType,
          });
        }
      }

      const result = await db
        .insert(schema.driveFiles)
        .values({
          name: args.name,
          description: args.description,
          categoryId: args.categoryId,
          kind,
          fileName: args.file.fileName,
          fileBlobKey: fileKey,
          fileMimeType: args.file.mimeType,
          sizeBytes: bytes.length,
          coverBlobKey: coverKey,
          coverMimeType: coverMime,
          apps: "[]",
        })
        .returning({ id: schema.driveFiles.id });
      const inserted = result[0];
      if (!inserted) throw new Error("Não foi possível salvar o arquivo.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updateFile: defineAction({
    description:
      "Edits a Drive file: name, description and category; can also replace its cover photo.",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
      description: z.string().trim().max(300).default(""),
      categoryId: z.number().int().positive(),
      cover: uploadPayload.optional(),
    }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.driveFiles)
        .where(eq(schema.driveFiles.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Arquivo não encontrado.");

      const patch: Partial<typeof schema.driveFiles.$inferInsert> = {
        name: args.name,
        description: args.description,
        categoryId: args.categoryId,
      };
      if (args.cover) {
        if (!IMAGE_MIME_TYPES.has(args.cover.mimeType)) {
          throw new Error("A foto de capa precisa ser uma imagem PNG ou JPG.");
        }
        const coverBytes = Buffer.from(args.cover.dataBase64, "base64");
        if (coverBytes.length === 0) {
          throw new Error("A foto de capa veio vazia. Tente de novo.");
        }
        const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        const coverKey = `drive/covers/${stamp}`;
        await ctx.blobs.put(coverKey, coverBytes, {
          contentType: args.cover.mimeType,
        });
        if (row.coverBlobKey) {
          await ctx.blobs.delete(row.coverBlobKey);
        }
        patch.coverBlobKey = coverKey;
        patch.coverMimeType = args.cover.mimeType;
      }

      await db
        .update(schema.driveFiles)
        .set(patch)
        .where(eq(schema.driveFiles.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  registerDownload: defineAction({
    description:
      "Registers one download of a Drive file and returns its file URL and original file name so the client can save it.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ url: z.string(), name: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.driveFiles)
        .where(eq(schema.driveFiles.id, args.id))
        .limit(1);
      const row = rows[0];
      if (!row) throw new Error("Arquivo não encontrado.");
      await db
        .update(schema.driveFiles)
        .set({ downloads: row.downloads + 1 })
        .where(eq(schema.driveFiles.id, args.id));
      ctx.invalidateQueries();
      return {
        url: await ctx.blobs.getUrl(row.fileBlobKey),
        name: row.fileName,
      };
    },
  }),

  deleteFile: defineAction({
    description: "Deletes one Drive file, its stored bytes and its cover photo.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select({
          fileBlobKey: schema.driveFiles.fileBlobKey,
          coverBlobKey: schema.driveFiles.coverBlobKey,
        })
        .from(schema.driveFiles)
        .where(eq(schema.driveFiles.id, args.id))
        .limit(1);
      const row = rows[0];
      if (row) {
        await ctx.blobs.delete(row.fileBlobKey);
        if (row.coverBlobKey) {
          await ctx.blobs.delete(row.coverBlobKey);
        }
      }
      await db
        .delete(schema.driveFiles)
        .where(eq(schema.driveFiles.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
