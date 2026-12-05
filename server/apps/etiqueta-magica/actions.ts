// Actions for Etiqueta Mágica.
//
// Projects are saved label designs. Each design is validated JSON stored in
// the projects table; uploaded images (logo, decorative elements and the
// background photo) are stored as blobs and referenced by key inside the
// design's layer list.

import { defineAction, z, type ActionsModule } from "../../space-compat";
import { desc, eq } from "../../space-compat";
import * as schema from "./schema";

const layerSchema = z.object({
  id: z.string().min(1).max(64),
  kind: z.enum(["logo", "elemento", "texto", "fundo"]),
  blobKey: z.string().max(300).nullable().default(null),
  text: z.string().max(200).default(""),
  // Position and size as fractions of the label's width/height (0..1 range,
  // slightly out-of-range values are allowed so art can bleed off an edge).
  x: z.number().min(-0.5).max(1.5),
  y: z.number().min(-0.5).max(1.5),
  w: z.number().min(0.02).max(2),
  rotation: z.number().min(-360).max(360),
  fontSizeCm: z.number().min(0.2).max(10).default(0.8),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#1c1c22"),
  bold: z.boolean().default(false),
  font: z.enum(["padrao", "manuscrita", "classica", "redonda"]).default("padrao"),
  // Fonte enviada pela própria pessoa (arquivo do computador dela): a chave
  // do blob com o arquivo da fonte e o nome dela. Quando fontBlobKey está
  // preenchido, ele vale mais que o campo `font` acima.
  fontBlobKey: z.string().max(300).nullable().default(null),
  fontName: z.string().max(120).default(""),
  // "multiply" makes a white background disappear over light label art,
  // which is how the black sewing-machine art sits on the pink satin.
  blend: z.enum(["normal", "multiply"]).default("normal"),
  outlineColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#ffffff"),
  outlineWidthCm: z.number().min(0).max(0.3).default(0),
});

const designSchema = z.object({
  widthCm: z.number().min(1).max(30),
  heightCm: z.number().min(1).max(30),
  bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  bgBlobKey: z.string().max(300).nullable().default(null),
  // Sewing allowance on the left and right edges, in cm (0 = no guides).
  seamCm: z.number().min(0).max(2).default(0),
  layers: z.array(layerSchema).max(60),
});

export type Layer = z.infer<typeof layerSchema>;
export type Design = z.infer<typeof designSchema>;

const projectShape = z.object({
  id: z.number(),
  name: z.string(),
  design: designSchema,
  updatedAt: z.string(),
});

const listResponse = z.object({ projects: z.array(projectShape) });
const oneResponse = z.object({ project: projectShape });

type ProjectOut = z.infer<typeof projectShape>;

function toOut(row: typeof schema.projects.$inferSelect): ProjectOut {
  let design: Design;
  try {
    design = designSchema.parse(JSON.parse(row.data));
  } catch {
    design = { widthCm: 5, heightCm: 8, bgColor: "#ffffff", bgBlobKey: null, seamCm: 0, layers: [] };
  }
  return {
    id: row.id,
    name: row.name,
    design,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const Actions = {
  listProjects: defineAction({
    description: "Lista os projetos de etiqueta salvos, do mais recente para o mais antigo.",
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
    description: "Cria um novo projeto de etiqueta com nome, tamanho e fundo iniciais.",
    request: z.object({
      name: z.string().trim().min(1).max(80),
      design: designSchema,
    }),
    response: oneResponse,
    async handler(ctx, args): Promise<z.infer<typeof oneResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      const result = await db
        .insert(schema.projects)
        .values({ name: args.name, data: JSON.stringify(args.design), createdAt: now, updatedAt: now })
        .returning();
      const row = result[0];
      if (!row) throw new Error("Não foi possível criar o projeto.");
      ctx.invalidateQueries();
      return { project: toOut(row) };
    },
  }),

  updateProject: defineAction({
    description: "Salva as alterações de um projeto de etiqueta (nome e desenho completo).",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(80),
      design: designSchema,
    }),
    response: oneResponse,
    async handler(ctx, args): Promise<z.infer<typeof oneResponse>> {
      const db = ctx.db<typeof schema>();
      const result = await db
        .update(schema.projects)
        .set({ name: args.name, data: JSON.stringify(args.design), updatedAt: new Date() })
        .where(eq(schema.projects.id, args.id))
        .returning();
      const row = result[0];
      if (!row) throw new Error("Projeto não encontrado.");
      ctx.invalidateQueries();
      return { project: toOut(row) };
    },
  }),

  deleteProject: defineAction({
    description: "Exclui um projeto de etiqueta salvo.",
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
    description: "Envia uma imagem (logo, elemento ou fundo) e devolve a chave e o endereço dela.",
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

  listMyImages: defineAction({
    description: "Lista as chaves das imagens que a pessoa já enviou neste app (fundos e elementos dos projetos salvos), para reaproveitar pelo botão Pegar do Drive.",
    request: z.object({}),
    response: z.object({ keys: z.array(z.string()) }),
    async handler(ctx): Promise<{ keys: string[] }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.projects).orderBy(desc(schema.projects.updatedAt)).limit(100);
      const keys: string[] = [];
      const seen = new Set<string>();
      const push = (k: unknown) => {
        if (typeof k === "string" && k && !k.startsWith("asset:") && !seen.has(k)) {
          seen.add(k);
          keys.push(k);
        }
      };
      for (const row of rows) {
        try {
          const d = JSON.parse(row.data) as { bgBlobKey?: unknown; layers?: { blobKey?: unknown }[] };
          push(d.bgBlobKey);
          for (const l of d.layers ?? []) push(l.blobKey);
        } catch {
          // Projeto com dados ilegíveis é ignorado.
        }
        if (keys.length >= 60) break;
      }
      return { keys: keys.slice(0, 60) };
    },
  }),

  uploadFont: defineAction({
    description: "Envia um arquivo de fonte (TTF, OTF, WOFF ou WOFF2) do computador da pessoa e devolve a chave e o nome dela, para usar nos textos da etiqueta.",
    request: z.object({
      dataBase64: z.string().min(1).max(9_000_000),
      fileName: z.string().trim().min(1).max(120),
    }),
    response: z.object({ key: z.string(), name: z.string() }),
    async handler(ctx, args) {
      const lower = args.fileName.toLowerCase();
      const ext = lower.endsWith(".ttf")
        ? "ttf"
        : lower.endsWith(".otf")
          ? "otf"
          : lower.endsWith(".woff2")
            ? "woff2"
            : lower.endsWith(".woff")
              ? "woff"
              : null;
      if (!ext) {
        throw new Error("Formato não aceito. Envie uma fonte .ttf, .otf, .woff ou .woff2.");
      }
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length === 0 || bytes.length > 6_000_000) {
        throw new Error("Arquivo de fonte muito grande. O limite é 6 MB.");
      }
      const contentType =
        ext === "ttf" ? "font/ttf" : ext === "otf" ? "font/otf" : ext === "woff2" ? "font/woff2" : "font/woff";
      const key = `font/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      await ctx.blobs.put(key, bytes, { contentType });
      const name = args.fileName.replace(/\.(ttf|otf|woff2?)$/i, "").trim() || "Minha fonte";
      return { key, name };
    },
  }),

  listMyFonts: defineAction({
    description: "Lista as fontes que a pessoa já enviou e usou nas etiquetas salvas (chave e nome), para escolher de novo sem enviar outra vez.",
    request: z.object({}),
    response: z.object({
      fonts: z.array(z.object({ key: z.string(), name: z.string() })),
    }),
    async handler(ctx): Promise<{ fonts: { key: string; name: string }[] }> {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.projects).orderBy(desc(schema.projects.updatedAt)).limit(100);
      const fonts: { key: string; name: string }[] = [];
      const seen = new Set<string>();
      for (const row of rows) {
        try {
          const d = JSON.parse(row.data) as { layers?: { fontBlobKey?: unknown; fontName?: unknown }[] };
          for (const l of d.layers ?? []) {
            if (typeof l.fontBlobKey === "string" && l.fontBlobKey && !seen.has(l.fontBlobKey)) {
              seen.add(l.fontBlobKey);
              fonts.push({ key: l.fontBlobKey, name: typeof l.fontName === "string" && l.fontName ? l.fontName : "Minha fonte" });
            }
          }
        } catch {
          // Projeto com dados ilegíveis é ignorado.
        }
        if (fonts.length >= 30) break;
      }
      return { fonts: fonts.slice(0, 30) };
    },
  }),

  fontUrl: defineAction({
    description: "Devolve o endereço atual de um arquivo de fonte já enviado, a partir da chave dele.",
    request: z.object({ key: z.string().min(1).max(300) }),
    response: z.object({ url: z.string() }),
    async handler(ctx, args) {
      const url = await ctx.blobs.getUrl(args.key);
      return { url };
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
