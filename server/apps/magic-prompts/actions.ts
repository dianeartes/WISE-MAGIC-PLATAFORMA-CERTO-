// Actions for the Admin Magic Prompts: owner-only prompt and category
// management, plus the app-wide AI API configuration. Prompt photos live in
// ctx.blobs; rows live in ctx.db. The saved API key is never returned in
// full — reads expose only whether one exists and its last 4 characters.

import { defineAction, z, type ActionsModule } from "../../space-compat";
import { asc, desc, eq, sql } from "../../space-compat";
import * as schema from "./schema";

const promptShape = z.object({
  id: z.number(),
  title: z.string(),
  categoryId: z.number(),
  categoryName: z.string(),
  description: z.string(),
  promptText: z.string(),
  imageUrl: z.string().nullable(),
  isFavorite: z.boolean(),
  copies: z.number(),
  createdAt: z.string(),
});

const categoryShape = z.object({
  id: z.number(),
  name: z.string(),
  promptCount: z.number(),
});

const aiConfigShape = z.object({
  provider: z.string(),
  model: z.string(),
  hasKey: z.boolean(),
  maskedKey: z.string().nullable(),
  analyzePhotoEnabled: z.boolean(),
  createFromImageEnabled: z.boolean(),
  status: z.enum(["awaiting", "configured"]),
});

type PromptRow = typeof schema.prompts.$inferSelect;
type AiRow = typeof schema.aiSettings.$inferSelect;

async function toPrompt(
  ctx: { blobs: { getUrl: (key: string) => Promise<string> } },
  row: PromptRow,
  categoryName: string,
): Promise<z.infer<typeof promptShape>> {
  return {
    id: row.id,
    title: row.title,
    categoryId: row.categoryId,
    categoryName,
    description: row.description,
    promptText: row.promptText,
    imageUrl: row.imageBlobKey ? await ctx.blobs.getUrl(row.imageBlobKey) : null,
    isFavorite: row.isFavorite,
    copies: row.copies,
    createdAt: row.createdAt.toISOString(),
  };
}

function toAiConfig(row: AiRow | undefined): z.infer<typeof aiConfigShape> {
  if (!row) {
    return {
      provider: "gemini",
      model: "",
      hasKey: false,
      maskedKey: null,
      analyzePhotoEnabled: true,
      createFromImageEnabled: true,
      status: "awaiting",
    };
  }
  const key = row.apiKey?.trim() ?? "";
  return {
    provider: row.provider,
    model: row.model,
    hasKey: key.length > 0,
    maskedKey: key.length > 0 ? `••••••••${key.slice(-4)}` : null,
    analyzePhotoEnabled: row.analyzePhotoEnabled,
    createFromImageEnabled: row.createFromImageEnabled,
    status: key.length > 0 ? "configured" : "awaiting",
  };
}

const promptInput = {
  title: z.string().trim().min(1, "Dê um título ao prompt").max(120),
  categoryId: z.number().int().positive(),
  description: z.string().trim().max(500).default(""),
  promptText: z
    .string()
    .trim()
    .min(1, "Cole o texto do prompt")
    .max(8000),
  isFavorite: z.boolean().default(false),
  image: z
    .object({
      dataBase64: z.string().min(1).max(14_000_000),
      mimeType: z.string().min(1).max(100),
    })
    .nullable()
    .optional(),
};

const okResponse = z.object({ ok: z.literal(true) });

export const Actions = {
  listCategories: defineAction({
    description: "Lists all Magic Prompts categories with their prompt counts.",
    request: z.object({}),
    response: z.object({ categories: z.array(categoryShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const cats = await db
        .select()
        .from(schema.categories)
        .orderBy(asc(schema.categories.id));
      const rows = await db
        .select({ categoryId: schema.prompts.categoryId })
        .from(schema.prompts);
      const counts = new Map<number, number>();
      for (const p of rows) {
        counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
      }
      return {
        categories: cats.map((c) => ({
          id: c.id,
          name: c.name,
          promptCount: counts.get(c.id) ?? 0,
        })),
      };
    },
  }),

  addCategory: defineAction({
    description: "Adds a new Magic Prompts category by name.",
    request: z.object({
      name: z.string().trim().min(1, "Escreva o nome da categoria").max(60),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.categories)
        .orderBy(asc(schema.categories.id));
      if (
        existing.some(
          (c) =>
            c.name.toLocaleLowerCase("pt-BR") ===
            args.name.toLocaleLowerCase("pt-BR"),
        )
      ) {
        throw new Error("Essa categoria já existe.");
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

  deleteCategory: defineAction({
    description: "Deletes a Magic Prompts category that has no prompts in it.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const inUse = await db
        .select({ id: schema.prompts.id })
        .from(schema.prompts)
        .where(eq(schema.prompts.categoryId, args.id))
        .limit(1);
      if (inUse.length > 0) {
        throw new Error(
          "Essa categoria tem prompts cadastrados. Mova ou apague os prompts antes de excluir a categoria.",
        );
      }
      await db
        .delete(schema.categories)
        .where(eq(schema.categories.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listPrompts: defineAction({
    description: "Lists all registered Magic Prompts, newest first.",
    request: z.object({}),
    response: z.object({ prompts: z.array(promptShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select({
          prompt: schema.prompts,
          categoryName: schema.categories.name,
        })
        .from(schema.prompts)
        .innerJoin(
          schema.categories,
          eq(schema.prompts.categoryId, schema.categories.id),
        )
        .orderBy(desc(schema.prompts.id));
      const prompts: z.infer<typeof promptShape>[] = [];
      for (const row of rows) {
        prompts.push(await toPrompt(ctx, row.prompt, row.categoryName));
      }
      return { prompts };
    },
  }),

  createPrompt: defineAction({
    description:
      "Registers a new Magic Prompt with a reference photo, title, category and the copyable prompt text.",
    request: z.object(promptInput),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const cat = await db
        .select({ id: schema.categories.id })
        .from(schema.categories)
        .where(eq(schema.categories.id, args.categoryId))
        .limit(1);
      if (cat.length === 0) throw new Error("Escolha uma categoria válida.");

      let imageBlobKey: string | null = null;
      let imageMimeType: string | null = null;
      if (args.image) {
        if (!args.image.mimeType.startsWith("image/")) {
          throw new Error("O arquivo escolhido não é uma imagem.");
        }
        const bytes = Buffer.from(args.image.dataBase64, "base64");
        imageBlobKey = `prompt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        imageMimeType = args.image.mimeType;
        await ctx.blobs.put(imageBlobKey, bytes, {
          contentType: imageMimeType,
        });
      }

      const result = await db
        .insert(schema.prompts)
        .values({
          title: args.title,
          categoryId: args.categoryId,
          description: args.description,
          promptText: args.promptText,
          imageBlobKey,
          imageMimeType,
          isFavorite: args.isFavorite,
        })
        .returning({ id: schema.prompts.id });
      const inserted = result[0];
      if (!inserted) throw new Error("Não foi possível salvar o prompt.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updatePrompt: defineAction({
    description:
      "Updates a registered prompt; a new image replaces the photo, removeImage clears it.",
    request: z.object({
      id: z.number().int().positive(),
      ...promptInput,
      removeImage: z.boolean().default(false),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.prompts)
        .where(eq(schema.prompts.id, args.id))
        .limit(1);
      const current = existing[0];
      if (!current) throw new Error("Prompt não encontrado.");
      const cat = await db
        .select({ id: schema.categories.id })
        .from(schema.categories)
        .where(eq(schema.categories.id, args.categoryId))
        .limit(1);
      if (cat.length === 0) throw new Error("Escolha uma categoria válida.");

      let imageBlobKey = current.imageBlobKey;
      let imageMimeType = current.imageMimeType;
      if (args.image) {
        if (!args.image.mimeType.startsWith("image/")) {
          throw new Error("O arquivo escolhido não é uma imagem.");
        }
        const bytes = Buffer.from(args.image.dataBase64, "base64");
        const key = `prompt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        await ctx.blobs.put(key, bytes, { contentType: args.image.mimeType });
        if (imageBlobKey) await ctx.blobs.delete(imageBlobKey);
        imageBlobKey = key;
        imageMimeType = args.image.mimeType;
      } else if (args.removeImage) {
        if (imageBlobKey) await ctx.blobs.delete(imageBlobKey);
        imageBlobKey = null;
        imageMimeType = null;
      }

      await db
        .update(schema.prompts)
        .set({
          title: args.title,
          categoryId: args.categoryId,
          description: args.description,
          promptText: args.promptText,
          imageBlobKey,
          imageMimeType,
          isFavorite: args.isFavorite,
        })
        .where(eq(schema.prompts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deletePrompt: defineAction({
    description: "Deletes a registered prompt and its reference photo.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.prompts)
        .where(eq(schema.prompts.id, args.id))
        .limit(1);
      const current = existing[0];
      if (current?.imageBlobKey) await ctx.blobs.delete(current.imageBlobKey);
      await db.delete(schema.prompts).where(eq(schema.prompts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  toggleFavorite: defineAction({
    description: "Marks or unmarks a prompt as a favorite.",
    request: z.object({
      id: z.number().int().positive(),
      isFavorite: z.boolean(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.prompts)
        .set({ isFavorite: args.isFavorite })
        .where(eq(schema.prompts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  registerCopy: defineAction({
    description: "Counts one copy of a prompt's text.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.prompts)
        .set({ copies: sql`${schema.prompts.copies} + 1` })
        .where(eq(schema.prompts.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  getAiConfig: defineAction({
    description:
      "Returns the app-wide AI API configuration status; the saved key itself is never returned, only a masked tail.",
    request: z.object({}),
    response: aiConfigShape,
    async handler(ctx): Promise<z.infer<typeof aiConfigShape>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.aiSettings)
        .orderBy(asc(schema.aiSettings.id))
        .limit(1);
      return toAiConfig(rows[0]);
    },
  }),

  saveAiConfig: defineAction({
    description:
      "Saves the app-wide AI API configuration (provider, model, key and which AI features are enabled). An empty key field keeps the previously saved key unless clearKey is set.",
    request: z.object({
      provider: z.enum(["gemini", "openai"]),
      model: z.string().trim().max(120).default(""),
      apiKey: z.string().trim().max(500).default(""),
      clearKey: z.boolean().default(false),
      analyzePhotoEnabled: z.boolean().default(true),
      createFromImageEnabled: z.boolean().default(true),
    }),
    response: aiConfigShape,
    async handler(ctx, args): Promise<z.infer<typeof aiConfigShape>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.aiSettings)
        .orderBy(asc(schema.aiSettings.id))
        .limit(1);
      const current = rows[0];
      const nextKey = args.clearKey
        ? null
        : args.apiKey !== ""
          ? args.apiKey
          : (current?.apiKey ?? null);
      const values = {
        provider: args.provider,
        model: args.model,
        apiKey: nextKey,
        analyzePhotoEnabled: args.analyzePhotoEnabled,
        createFromImageEnabled: args.createFromImageEnabled,
        updatedAt: new Date(),
      };
      if (current) {
        await db
          .update(schema.aiSettings)
          .set(values)
          .where(eq(schema.aiSettings.id, current.id));
      } else {
        await db.insert(schema.aiSettings).values(values);
      }
      const saved = await db
        .select()
        .from(schema.aiSettings)
        .orderBy(asc(schema.aiSettings.id))
        .limit(1);
      ctx.invalidateQueries();
      return toAiConfig(saved[0]);
    },
  }),
} satisfies ActionsModule;
