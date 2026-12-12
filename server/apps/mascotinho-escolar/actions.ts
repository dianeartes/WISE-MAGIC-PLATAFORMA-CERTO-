// Actions for Mascotinho Escolar.
//
// A project is one child's school kit: the photo she sent, the mascot the
// AI generated from it (both stored as blobs, referenced by key), the
// theme and drawing style, name/grade/school and the chosen pieces with
// quantity and exact size in cm. Projects are validated JSON in the
// projects table. The module runs perUser (see routes.ts), so each
// account only ever sees its own projects.

import { defineAction, z, type ActionsModule } from "../../space-compat";
import { desc, eq } from "../../space-compat";
import * as schema from "./schema";

const pieceSchema = z.object({
  id: z.enum([
    "etiqueta-caderno",
    "etiqueta-livro",
    "etiqueta-lapis",
    "capa-caderno",
    "chaveiro",
    "garrafinha",
    "folha-dados",
    "bottons",
  ]),
  enabled: z.boolean().default(true),
  quantity: z.number().int().min(1).max(200).default(1),
  widthCm: z.number().min(0.5).max(40),
  heightCm: z.number().min(0.5).max(40),
});

const projectDataSchema = z.object({
  photoKey: z.string().max(300).nullable().default(null),
  mascotKey: z.string().max(300).nullable().default(null),
  themeId: z.string().max(60).default("cowboy"),
  themeText: z.string().max(120).default(""),
  style: z.enum(["3d", "cartoon"]).default("3d"),
  childName: z.string().max(60).default(""),
  grade: z.string().max(40).default(""),
  school: z.string().max(80).default(""),
  turma: z.string().max(60).default(""),
  endereco: z.string().max(160).default(""),
  telefone: z.string().max(40).default(""),
  responsavel: z.string().max(80).default(""),
  pieces: z.array(pieceSchema).max(8).default([]),
  edit: z
    .object({
      bgColor: z.string().max(20).default(""),
      accentColor: z.string().max(20).default(""),
      plaque: z.enum(["branca", "colorida", "sem"]).default("branca"),
      decorOn: z.boolean().default(true),
      decorSymbol: z.string().max(8).default(""),
      capaBg: z.enum(["tema", "claro", "escuro", "branco"]).default("tema"),
      mascotScale: z.number().min(0.5).max(1.8).default(1),
      mascotDx: z.number().min(-1).max(1).default(0),
      mascotDy: z.number().min(-1).max(1).default(0),
      nameDx: z.number().min(-1).max(1).default(0),
      nameDy: z.number().min(-1).max(1).default(0),
      decorDx: z.number().min(-1).max(1).default(0),
      decorDy: z.number().min(-1).max(1).default(0),
    })
    .default({
      bgColor: "",
      accentColor: "",
      plaque: "branca",
      decorOn: true,
      decorSymbol: "",
      capaBg: "tema",
      mascotScale: 1,
      mascotDx: 0,
      mascotDy: 0,
      nameDx: 0,
      nameDy: 0,
      decorDx: 0,
      decorDy: 0,
    }),
});

export type Piece = z.infer<typeof pieceSchema>;
export type ProjectData = z.infer<typeof projectDataSchema>;

const projectShape = z.object({
  id: z.number(),
  name: z.string(),
  data: projectDataSchema,
  updatedAt: z.string(),
});

const listResponse = z.object({ projects: z.array(projectShape) });
const oneResponse = z.object({ project: projectShape });

type ProjectOut = z.infer<typeof projectShape>;

function toOut(row: typeof schema.projects.$inferSelect): ProjectOut {
  let data: ProjectData;
  try {
    data = projectDataSchema.parse(JSON.parse(row.data));
  } catch {
    data = {
      photoKey: null,
      mascotKey: null,
      themeId: "cowboy",
      themeText: "",
      style: "3d",
      childName: "",
      grade: "",
      school: "",
      turma: "",
      endereco: "",
      telefone: "",
      responsavel: "",
      pieces: [],
      edit: {
        bgColor: "",
        accentColor: "",
        plaque: "branca",
        decorOn: true,
        decorSymbol: "",
        capaBg: "tema",
        mascotScale: 1,
        mascotDx: 0,
        mascotDy: 0,
        nameDx: 0,
        nameDy: 0,
        decorDx: 0,
        decorDy: 0,
      },
    };
  }
  return {
    id: row.id,
    name: row.name,
    data,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const Actions = {
  listProjects: defineAction({
    description: "Lista os projetos do Mascotinho Escolar salvos, do mais recente para o mais antigo.",
    request: z.object({}),
    response: listResponse,
    async handler(ctx): Promise<z.infer<typeof listResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.projects)
        .orderBy(desc(schema.projects.updatedAt))
        .limit(100);
      return { projects: rows.map(toOut) };
    },
  }),

  createProject: defineAction({
    description: "Cria um novo projeto do Mascotinho Escolar com foto, mascotinho, tema e peças.",
    request: z.object({
      name: z.string().trim().min(1).max(80),
      data: projectDataSchema,
    }),
    response: oneResponse,
    async handler(ctx, args): Promise<z.infer<typeof oneResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const result = await db
        .insert(schema.projects)
        .values({ name: args.name, data: JSON.stringify(args.data), createdAt: now, updatedAt: now })
        .returning();
      const row = result[0];
      if (!row) throw new Error("Não foi possível criar o projeto.");
      ctx.invalidateQueries();
      return { project: toOut(row) };
    },
  }),

  updateProject: defineAction({
    description: "Salva as alterações de um projeto do Mascotinho Escolar (nome e dados completos).",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(80),
      data: projectDataSchema,
    }),
    response: oneResponse,
    async handler(ctx, args): Promise<z.infer<typeof oneResponse>> {
      const db = ctx.db<typeof schema>();
      const result = await db
        .update(schema.projects)
        .set({ name: args.name, data: JSON.stringify(args.data), updatedAt: new Date() })
        .where(eq(schema.projects.id, args.id))
        .returning();
      const row = result[0];
      if (!row) throw new Error("Projeto não encontrado.");
      ctx.invalidateQueries();
      return { project: toOut(row) };
    },
  }),

  deleteProject: defineAction({
    description: "Exclui um projeto do Mascotinho Escolar salvo.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.projects).where(eq(schema.projects.id, args.id));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),

  uploadImage: defineAction({
    description: "Envia uma imagem (foto da criança ou mascotinho gerado) e devolve a chave e o endereço dela.",
    request: z.object({
      dataBase64: z.string().min(1).max(14_000_000),
      mimeType: z.string().min(1).max(60),
    }),
    response: z.object({ key: z.string(), url: z.string() }),
    async handler(ctx, args) {
      const allowed = ["image/png", "image/jpeg", "image/webp"];
      if (!allowed.includes(args.mimeType)) {
        throw new Error("Formato não aceito. Envie PNG, JPG ou WebP.");
      }
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length > 10_000_000) {
        throw new Error("Imagem muito grande. O limite é 10 MB.");
      }
      const ext = args.mimeType === "image/png" ? "png" : args.mimeType === "image/webp" ? "webp" : "jpg";
      const key = `img/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mimeType });
      const url = await ctx.blobs.getUrl(key);
      return { key, url };
    },
  }),

  imageUrl: defineAction({
    description: "Devolve o endereço atual de uma imagem já enviada, a partir da chave dela.",
    request: z.object({ key: z.string().min(1).max(300) }),
    response: z.object({ url: z.string() }),
    async handler(ctx, args) {
      const url = await ctx.blobs.getUrl(args.key);
      return { url };
    },
  }),
} satisfies ActionsModule;
