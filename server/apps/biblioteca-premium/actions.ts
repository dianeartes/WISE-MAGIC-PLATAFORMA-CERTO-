// Actions for the Admin Biblioteca Premium: owner-only project and category
// management. Project cover images live in ctx.blobs; rows live in ctx.db.

import { defineAction, z, type ActionsModule } from "../../space-compat";
import { asc, desc, eq } from "../../space-compat";
import * as schema from "./schema";

const projectShape = z.object({
  id: z.number(),
  name: z.string(),
  categoryId: z.number(),
  categoryName: z.string(),
  description: z.string(),
  imageUrl: z.string().nullable(),
  driveMoldeUrl: z.string(),
  driveArtesUrl: z.string(),
  driveDivulgacaoUrl: z.string(),
  youtubeUrl: z.string(),
  createdAt: z.string(),
});

const categoryShape = z.object({
  id: z.number(),
  name: z.string(),
  projectCount: z.number(),
});

type ProjectRow = typeof schema.projects.$inferSelect;

async function toProject(
  ctx: { blobs: { getUrl: (key: string) => Promise<string> } },
  row: ProjectRow,
  categoryName: string,
): Promise<z.infer<typeof projectShape>> {
  return {
    id: row.id,
    name: row.name,
    categoryId: row.categoryId,
    categoryName,
    description: row.description,
    imageUrl: row.imageBlobKey ? await ctx.blobs.getUrl(row.imageBlobKey) : null,
    driveMoldeUrl: row.driveMoldeUrl,
    driveArtesUrl: row.driveArtesUrl,
    driveDivulgacaoUrl: row.driveDivulgacaoUrl,
    youtubeUrl: row.youtubeUrl,
    createdAt: row.createdAt.toISOString(),
  };
}

const urlField = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\//i.test(v), {
    message: "O link precisa começar com http:// ou https://",
  });

const projectInput = {
  name: z.string().trim().min(1, "Dê um nome ao projeto").max(120),
  categoryId: z.number().int().positive(),
  description: z.string().trim().max(1000).default(""),
  driveMoldeUrl: urlField.default(""),
  driveArtesUrl: urlField.default(""),
  driveDivulgacaoUrl: urlField.default(""),
  youtubeUrl: urlField.default(""),
  image: z
    .object({
      dataBase64: z.string().min(1).max(14_000_000),
      mimeType: z.string().min(1).max(100),
    })
    .nullable()
    .optional(),
};

export const Actions = {
  listCategories: defineAction({
    description: "Lists all Biblioteca Premium categories with their project counts.",
    request: z.object({}),
    response: z.object({ categories: z.array(categoryShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const cats = await db
        .select()
        .from(schema.categories)
        .orderBy(asc(schema.categories.id));
      const projects = await db
        .select({ categoryId: schema.projects.categoryId })
        .from(schema.projects);
      const counts = new Map<number, number>();
      for (const p of projects) {
        counts.set(p.categoryId, (counts.get(p.categoryId) ?? 0) + 1);
      }
      return {
        categories: cats.map((c) => ({
          id: c.id,
          name: c.name,
          projectCount: counts.get(c.id) ?? 0,
        })),
      };
    },
  }),

  addCategory: defineAction({
    description: "Adds a new Biblioteca Premium category by name.",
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
          (c) => c.name.toLocaleLowerCase("pt-BR") === args.name.toLocaleLowerCase("pt-BR"),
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
    description: "Deletes a category that has no projects in it.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const inUse = await db
        .select({ id: schema.projects.id })
        .from(schema.projects)
        .where(eq(schema.projects.categoryId, args.id))
        .limit(1);
      if (inUse.length > 0) {
        throw new Error(
          "Essa categoria tem projetos cadastrados. Mova ou apague os projetos antes de excluir a categoria.",
        );
      }
      await db
        .delete(schema.categories)
        .where(eq(schema.categories.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  listProjects: defineAction({
    description: "Lists all registered Biblioteca Premium projects, newest first.",
    request: z.object({}),
    response: z.object({ projects: z.array(projectShape) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select({
          project: schema.projects,
          categoryName: schema.categories.name,
        })
        .from(schema.projects)
        .innerJoin(
          schema.categories,
          eq(schema.projects.categoryId, schema.categories.id),
        )
        .orderBy(desc(schema.projects.id));
      const projects: z.infer<typeof projectShape>[] = [];
      for (const row of rows) {
        projects.push(await toProject(ctx, row.project, row.categoryName));
      }
      return { projects };
    },
  }),

  createProject: defineAction({
    description:
      "Registers a new Biblioteca Premium project with optional cover image, category, description and Drive/YouTube links.",
    request: z.object(projectInput),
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
        imageBlobKey = `project-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        imageMimeType = args.image.mimeType;
        await ctx.blobs.put(imageBlobKey, bytes, { contentType: imageMimeType });
      }

      const result = await db
        .insert(schema.projects)
        .values({
          name: args.name,
          categoryId: args.categoryId,
          description: args.description,
          imageBlobKey,
          imageMimeType,
          driveMoldeUrl: args.driveMoldeUrl,
          driveArtesUrl: args.driveArtesUrl,
          driveDivulgacaoUrl: args.driveDivulgacaoUrl,
          youtubeUrl: args.youtubeUrl,
        })
        .returning({ id: schema.projects.id });
      const inserted = result[0];
      if (!inserted) throw new Error("Não foi possível salvar o projeto.");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updateProject: defineAction({
    description:
      "Updates a registered project; a new image replaces the cover, removeImage clears it.",
    request: z.object({
      id: z.number().int().positive(),
      ...projectInput,
      removeImage: z.boolean().default(false),
    }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.id, args.id))
        .limit(1);
      const current = existing[0];
      if (!current) throw new Error("Projeto não encontrado.");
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
        const key = `project-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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
        .update(schema.projects)
        .set({
          name: args.name,
          categoryId: args.categoryId,
          description: args.description,
          imageBlobKey,
          imageMimeType,
          driveMoldeUrl: args.driveMoldeUrl,
          driveArtesUrl: args.driveArtesUrl,
          driveDivulgacaoUrl: args.driveDivulgacaoUrl,
          youtubeUrl: args.youtubeUrl,
        })
        .where(eq(schema.projects.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  deleteProject: defineAction({
    description: "Deletes a registered project and its cover image.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select()
        .from(schema.projects)
        .where(eq(schema.projects.id, args.id))
        .limit(1);
      const current = existing[0];
      if (current?.imageBlobKey) await ctx.blobs.delete(current.imageBlobKey);
      await db
        .delete(schema.projects)
        .where(eq(schema.projects.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
