import { defineAction, z, type ActionsModule, type Ctx } from "../../space-compat";
import { and, count, desc, eq, sql } from "../../space-compat";
import * as schema from "./schema";

const okResponse = z.object({ ok: z.literal(true) });

const invitationSummary = z.object({
  id: z.number(),
  name: z.string(),
  category: z.string(),
  status: z.string(),
  slug: z.string().nullable(),
  cover_url: z.string().nullable(),
  design: z.string(),
  event_date: z.string(),
  views: z.number(),
  favorite: z.boolean(),
  published_at: z.string().nullable(),
  updated_at: z.string(),
  rsvp_yes: z.number(),
  rsvp_no: z.number(),
  pending_messages: z.number(),
});

type InvitationSummary = z.infer<typeof invitationSummary>;

function parseDetailsField(detailsJson: string, field: string): string {
  try {
    const parsed = JSON.parse(detailsJson) as Record<string, unknown>;
    const v = parsed[field];
    return typeof v === "string" ? v : "";
  } catch {
    return "";
  }
}

async function summarize(
  ctx: Ctx,
  row: typeof schema.invitations.$inferSelect,
): Promise<InvitationSummary> {
  const db = ctx.db<typeof schema>();
  const [yesRows, noRows, msgRows] = await Promise.all([
    db
      .select({ c: count() })
      .from(schema.rsvps)
      .where(
        and(
          eq(schema.rsvps.invitationId, row.id),
          eq(schema.rsvps.attending, "sim"),
        ),
      ),
    db
      .select({ c: count() })
      .from(schema.rsvps)
      .where(
        and(
          eq(schema.rsvps.invitationId, row.id),
          eq(schema.rsvps.attending, "nao"),
        ),
      ),
    db
      .select({ c: count() })
      .from(schema.messages)
      .where(
        and(
          eq(schema.messages.invitationId, row.id),
          eq(schema.messages.status, "pendente"),
        ),
      ),
  ]);
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    status: row.status,
    slug: row.slug,
    cover_url: row.coverBlobKey ? await ctx.blobs.getUrl(row.coverBlobKey) : null,
    design: row.design,
    event_date: parseDetailsField(row.details, "eventDate"),
    views: row.views,
    favorite: row.favorite === 1,
    published_at: row.publishedAt ? row.publishedAt.toISOString() : null,
    updated_at: row.updatedAt.toISOString(),
    rsvp_yes: yesRows[0]?.c ?? 0,
    rsvp_no: noRows[0]?.c ?? 0,
    pending_messages: msgRows[0]?.c ?? 0,
  };
}

async function getRow(ctx: Ctx, id: number) {
  const db = ctx.db<typeof schema>();
  const rows = await db
    .select()
    .from(schema.invitations)
    .where(eq(schema.invitations.id, id))
    .limit(1);
  const row = rows[0];
  if (!row) throw new Error("Convite não encontrado.");
  return row;
}

async function uniqueSlug(ctx: Ctx, base: string): Promise<string> {
  const db = ctx.db<typeof schema>();
  const clean = base.trim() || "convite";
  let candidate = clean;
  let n = 2;
  for (;;) {
    const rows = await db
      .select({ id: schema.invitations.id })
      .from(schema.invitations)
      .where(eq(schema.invitations.slug, candidate))
      .limit(1);
    if (rows.length === 0) return candidate;
    candidate = `${clean}-${n}`;
    n += 1;
  }
}

async function saveVersion(
  ctx: Ctx,
  invitationId: number,
  design: string,
  details: string,
  note: string,
) {
  const db = ctx.db<typeof schema>();
  await db.insert(schema.versions).values({
    invitationId,
    snapshot: JSON.stringify({ design, details }),
    note,
  });
}

export const Actions = {
  listInvitations: defineAction({
    description: "Lista todos os convites do Magic Convite com status, estatísticas rápidas e capa.",
    request: z.object({}),
    response: z.object({ invitations: z.array(invitationSummary) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.invitations)
        .orderBy(desc(schema.invitations.updatedAt));
      const invitations: InvitationSummary[] = [];
      for (const row of rows) invitations.push(await summarize(ctx, row));
      return { invitations };
    },
  }),

  getStats: defineAction({
    description: "Retorna os totais do painel: convites por status, confirmações, mensagens e visualizações.",
    request: z.object({}),
    response: z.object({
      total: z.number(),
      drafts: z.number(),
      published: z.number(),
      archived: z.number(),
      total_views: z.number(),
      total_rsvp_yes: z.number(),
      total_rsvp_no: z.number(),
      total_companions: z.number(),
      pending_messages: z.number(),
      library_count: z.number(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const inv = await db.select().from(schema.invitations);
      const rsvpAgg = await db
        .select({
          attending: schema.rsvps.attending,
          c: count(),
          companions: sql<number>`coalesce(sum(${schema.rsvps.companions}),0)`,
        })
        .from(schema.rsvps)
        .groupBy(schema.rsvps.attending);
      const pending = await db
        .select({ c: count() })
        .from(schema.messages)
        .where(eq(schema.messages.status, "pendente"));
      const lib = await db.select({ c: count() }).from(schema.libraryImages);
      const yes = rsvpAgg.find((r) => r.attending === "sim");
      const no = rsvpAgg.find((r) => r.attending === "nao");
      return {
        total: inv.length,
        drafts: inv.filter((i) => i.status === "rascunho").length,
        published: inv.filter((i) => i.status === "publicado").length,
        archived: inv.filter((i) => i.status === "arquivado").length,
        total_views: inv.reduce((acc, i) => acc + i.views, 0),
        total_rsvp_yes: yes?.c ?? 0,
        total_rsvp_no: no?.c ?? 0,
        total_companions: yes?.companions ?? 0,
        pending_messages: pending[0]?.c ?? 0,
        library_count: lib[0]?.c ?? 0,
      };
    },
  }),

  createInvitation: defineAction({
    description: "Cria um convite novo (do zero ou a partir de um modelo) e retorna o id.",
    request: z.object({
      name: z.string().trim().min(1).max(120),
      category: z.string().min(1).max(60),
      design: z.string().max(2_000_000),
      details: z.string().max(500_000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.invitations)
        .values({
          name: args.name,
          category: args.category,
          design: args.design,
          details: args.details,
          status: "rascunho",
        })
        .returning({ id: schema.invitations.id });
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível criar o convite.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  getInvitation: defineAction({
    description: "Retorna um convite completo (design e detalhes) para edição.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      id: z.number(),
      name: z.string(),
      category: z.string(),
      status: z.string(),
      slug: z.string().nullable(),
      design: z.string(),
      details: z.string(),
      published_at: z.string().nullable(),
      updated_at: z.string(),
    }),
    async handler(ctx, args) {
      const row = await getRow(ctx, args.id);
      return {
        id: row.id,
        name: row.name,
        category: row.category,
        status: row.status,
        slug: row.slug,
        design: row.design,
        details: row.details,
        published_at: row.publishedAt ? row.publishedAt.toISOString() : null,
        updated_at: row.updatedAt.toISOString(),
      };
    },
  }),

  updateInvitation: defineAction({
    description: "Salva nome, categoria, design e detalhes de um convite (salvamento do editor).",
    request: z.object({
      id: z.number().int().positive(),
      name: z.string().trim().min(1).max(120),
      category: z.string().min(1).max(60),
      design: z.string().max(2_000_000),
      details: z.string().max(500_000),
      cover_blob_key: z.string().max(300).nullable(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await getRow(ctx, args.id);
      await db
        .update(schema.invitations)
        .set({
          name: args.name,
          category: args.category,
          design: args.design,
          details: args.details,
          coverBlobKey: args.cover_blob_key,
          updatedAt: new Date(),
        })
        .where(eq(schema.invitations.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteInvitation: defineAction({
    description: "Exclui um convite e suas confirmações, mensagens e versões.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.rsvps).where(eq(schema.rsvps.invitationId, args.id));
      await db.delete(schema.messages).where(eq(schema.messages.invitationId, args.id));
      await db.delete(schema.versions).where(eq(schema.versions.invitationId, args.id));
      await db.delete(schema.invitations).where(eq(schema.invitations.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  duplicateInvitation: defineAction({
    description: "Duplica um convite como novo rascunho (sem link publicado).",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const row = await getRow(ctx, args.id);
      const inserted = await db
        .insert(schema.invitations)
        .values({
          name: `${row.name} (cópia)`.slice(0, 120),
          category: row.category,
          design: row.design,
          details: row.details,
          coverBlobKey: row.coverBlobKey,
          status: "rascunho",
        })
        .returning({ id: schema.invitations.id });
      const created = inserted[0];
      if (!created) throw new Error("Não foi possível duplicar o convite.");
      ctx.invalidateQueries();
      return { id: created.id };
    },
  }),

  setStatus: defineAction({
    description: "Arquiva ou desarquiva um convite.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["rascunho", "arquivado"]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await getRow(ctx, args.id);
      await db
        .update(schema.invitations)
        .set({ status: args.status, updatedAt: new Date() })
        .where(eq(schema.invitations.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  toggleFavorite: defineAction({
    description: "Marca ou desmarca um convite como favorito.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ favorite: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const row = await getRow(ctx, args.id);
      const next = row.favorite === 1 ? 0 : 1;
      await db
        .update(schema.invitations)
        .set({ favorite: next })
        .where(eq(schema.invitations.id, args.id));
      ctx.invalidateQueries();
      return { favorite: next === 1 };
    },
  }),

  publishInvitation: defineAction({
    description:
      "Publica o convite (ou publica uma atualização) mantendo o mesmo link permanente e guardando uma versão.",
    request: z.object({
      id: z.number().int().positive(),
      slug_base: z.string().max(60),
    }),
    response: z.object({ slug: z.string() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const row = await getRow(ctx, args.id);
      const slug = row.slug ?? (await uniqueSlug(ctx, args.slug_base));
      const now = new Date();
      await saveVersion(
        ctx,
        row.id,
        row.design,
        row.details,
        row.publishedAt ? "Atualização publicada" : "Publicação",
      );
      await db
        .update(schema.invitations)
        .set({
          slug,
          status: "publicado",
          publishedSnapshot: JSON.stringify({
            design: row.design,
            details: row.details,
          }),
          publishedAt: row.publishedAt ?? now,
          updatedAt: now,
        })
        .where(eq(schema.invitations.id, row.id));
      ctx.invalidateQueries();
      return { slug };
    },
  }),

  listVersions: defineAction({
    description: "Lista as versões salvas de um convite (publicações e restaurações).",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      versions: z.array(
        z.object({
          id: z.number(),
          note: z.string(),
          created_at: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.versions)
        .where(eq(schema.versions.invitationId, args.id))
        .orderBy(desc(schema.versions.id))
        .limit(30);
      return {
        versions: rows.map((v) => ({
          id: v.id,
          note: v.note,
          created_at: v.createdAt.toISOString(),
        })),
      };
    },
  }),

  restoreVersion: defineAction({
    description: "Restaura uma versão anterior do convite para a área de edição.",
    request: z.object({
      id: z.number().int().positive(),
      version_id: z.number().int().positive(),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const row = await getRow(ctx, args.id);
      const vrows = await db
        .select()
        .from(schema.versions)
        .where(
          and(
            eq(schema.versions.id, args.version_id),
            eq(schema.versions.invitationId, args.id),
          ),
        )
        .limit(1);
      const version = vrows[0];
      if (!version) throw new Error("Versão não encontrada.");
      const snapshot = JSON.parse(version.snapshot) as {
        design: string;
        details: string;
      };
      await saveVersion(ctx, row.id, row.design, row.details, "Antes da restauração");
      await db
        .update(schema.invitations)
        .set({
          design: snapshot.design,
          details: snapshot.details,
          updatedAt: new Date(),
        })
        .where(eq(schema.invitations.id, row.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  uploadImage: defineAction({
    description: "Envia uma imagem para a biblioteca do Magic Convite, preservando o arquivo original.",
    request: z.object({
      name: z.string().trim().min(1).max(120),
      kind: z.string().min(1).max(30),
      data_base64: z.string().min(1),
      mime_type: z.string().min(1).max(60),
    }),
    response: z.object({ id: z.number(), blob_key: z.string(), url: z.string() }),
    async handler(ctx, args) {
      const bytes = Buffer.from(args.data_base64, "base64");
      if (bytes.length > 20 * 1024 * 1024) {
        throw new Error("A imagem é maior que 20 MB.");
      }
      const ext = args.mime_type.includes("png")
        ? "png"
        : args.mime_type.includes("webp")
          ? "webp"
          : args.mime_type.includes("gif")
            ? "gif"
            : "jpg";
      const key = `img/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mime_type });
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.libraryImages)
        .values({
          name: args.name,
          kind: args.kind,
          blobKey: key,
          mime: args.mime_type,
          size: bytes.length,
        })
        .returning({ id: schema.libraryImages.id });
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível salvar a imagem.");
      ctx.invalidateQueries();
      return { id: row.id, blob_key: key, url: await ctx.blobs.getUrl(key) };
    },
  }),

  uploadAudio: defineAction({
    description: "Envia um arquivo de áudio (música do convite) e retorna a chave do arquivo.",
    request: z.object({
      name: z.string().trim().min(1).max(120),
      data_base64: z.string().min(1),
      mime_type: z.string().min(1).max(60),
    }),
    response: z.object({ blob_key: z.string(), url: z.string() }),
    async handler(ctx, args) {
      const bytes = Buffer.from(args.data_base64, "base64");
      if (bytes.length > 25 * 1024 * 1024) {
        throw new Error("O áudio é maior que 25 MB.");
      }
      const ext = args.mime_type.includes("ogg")
        ? "ogg"
        : args.mime_type.includes("wav")
          ? "wav"
          : args.mime_type.includes("mpeg")
            ? "mp3"
            : "mp3";
      const key = `audio/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mime_type });
      return { blob_key: key, url: await ctx.blobs.getUrl(key) };
    },
  }),

  uploadVideo: defineAction({
    description: "Envia um vídeo animado do convite e retorna a chave do arquivo.",
    request: z.object({
      name: z.string().trim().min(1).max(120),
      data_base64: z.string().min(1),
      mime_type: z.string().min(1).max(60),
    }),
    response: z.object({ blob_key: z.string(), url: z.string() }),
    async handler(ctx, args) {
      const bytes = Buffer.from(args.data_base64, "base64");
      if (bytes.length > 48 * 1024 * 1024) {
        throw new Error("O vídeo é maior que 48 MB.");
      }
      const ext = args.mime_type.includes("webm")
        ? "webm"
        : args.mime_type.includes("quicktime")
          ? "mov"
          : "mp4";
      const key = `video/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${ext}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mime_type });
      return { blob_key: key, url: await ctx.blobs.getUrl(key) };
    },
  }),

  listLibrary: defineAction({
    description: "Lista as imagens da biblioteca (fundos, personagens, fotos e elementos).",
    request: z.object({}),
    response: z.object({
      images: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          kind: z.string(),
          blob_key: z.string(),
          url: z.string(),
          size: z.number(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.libraryImages)
        .orderBy(desc(schema.libraryImages.id));
      const images = [];
      for (const row of rows) {
        images.push({
          id: row.id,
          name: row.name,
          kind: row.kind,
          blob_key: row.blobKey,
          url: await ctx.blobs.getUrl(row.blobKey),
          size: row.size,
        });
      }
      return { images };
    },
  }),

  deleteLibraryImage: defineAction({
    description: "Exclui uma imagem da biblioteca.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.libraryImages)
        .where(eq(schema.libraryImages.id, args.id))
        .limit(1);
      const row = rows[0];
      if (row) {
        await ctx.blobs.delete(row.blobKey);
        await db
          .delete(schema.libraryImages)
          .where(eq(schema.libraryImages.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  uploadFont: defineAction({
    description:
      "Envia uma fonte própria (TTF, OTF, WOFF ou WOFF2) para usar nos textos dos convites.",
    request: z.object({
      name: z.string().trim().min(1).max(80),
      data_base64: z.string().min(1),
    }),
    response: z.object({
      id: z.number(),
      name: z.string(),
      family: z.string(),
      url: z.string(),
    }),
    async handler(ctx, args) {
      const bytes = Buffer.from(args.data_base64, "base64");
      if (bytes.length > 15 * 1024 * 1024) {
        throw new Error("A fonte é maior que 15 MB.");
      }
      const head = bytes.subarray(0, 4).toString("latin1");
      const sig = bytes.subarray(0, 4);
      let format = "";
      let contentType = "font/ttf";
      if (head === "wOF2") {
        format = "woff2";
        contentType = "font/woff2";
      } else if (head === "wOFF") {
        format = "woff";
        contentType = "font/woff";
      } else if (head === "OTTO") {
        format = "otf";
        contentType = "font/otf";
      } else if (
        (sig[0] === 0x00 && sig[1] === 0x01 && sig[2] === 0x00 && sig[3] === 0x00) ||
        head === "true" ||
        head === "ttcf"
      ) {
        format = "ttf";
        contentType = "font/ttf";
      }
      if (!format) {
        throw new Error("Arquivo não reconhecido. Envie uma fonte TTF, OTF, WOFF ou WOFF2.");
      }
      const token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      const family = `mc-fonte-${token}`;
      const key = `font/${token}.${format}`;
      await ctx.blobs.put(key, bytes, { contentType });
      const db = ctx.db<typeof schema>();
      const inserted = await db
        .insert(schema.customFonts)
        .values({ name: args.name, family, blobKey: key, format, size: bytes.length })
        .returning({ id: schema.customFonts.id });
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível salvar a fonte.");
      ctx.invalidateQueries();
      return { id: row.id, name: args.name, family, url: await ctx.blobs.getUrl(key) };
    },
  }),

  listFonts: defineAction({
    description: "Lista as fontes próprias enviadas pelo usuário.",
    request: z.object({}),
    response: z.object({
      fonts: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          family: z.string(),
          format: z.string(),
          size: z.number(),
          url: z.string(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.customFonts)
        .orderBy(desc(schema.customFonts.id));
      const fonts = [];
      for (const row of rows) {
        fonts.push({
          id: row.id,
          name: row.name,
          family: row.family,
          format: row.format,
          size: row.size,
          url: await ctx.blobs.getUrl(row.blobKey),
        });
      }
      return { fonts };
    },
  }),

  deleteFont: defineAction({
    description: "Exclui uma fonte própria enviada pelo usuário.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.customFonts)
        .where(eq(schema.customFonts.id, args.id))
        .limit(1);
      const row = rows[0];
      if (row) {
        await ctx.blobs.delete(row.blobKey);
        await db.delete(schema.customFonts).where(eq(schema.customFonts.id, args.id));
      }
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  getBlobUrls: defineAction({
    description: "Resolve as URLs de exibição de arquivos (imagens e áudio) a partir das chaves.",
    request: z.object({ keys: z.array(z.string().max(300)).max(60) }),
    response: z.object({ urls: z.record(z.string(), z.string()) }),
    async handler(ctx, args) {
      const urls: Record<string, string> = {};
      for (const key of args.keys) {
        if (key) urls[key] = await ctx.blobs.getUrl(key);
      }
      return { urls };
    },
  }),

  getPublicInvitation: defineAction({
    description:
      "Retorna a versão publicada de um convite pelo seu link (slug) e conta uma visualização.",
    request: z.object({
      slug: z.string().min(1).max(80),
      count_view: z.boolean().default(true),
    }),
    response: z.object({
      found: z.boolean(),
      name: z.string(),
      category: z.string(),
      design: z.string(),
      details: z.string(),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.invitations)
        .where(eq(schema.invitations.slug, args.slug))
        .limit(1);
      const row = rows[0];
      if (!row || row.status !== "publicado" || !row.publishedSnapshot) {
        return { found: false, name: "", category: "", design: "{}", details: "{}" };
      }
      if (args.count_view) {
        await db
          .update(schema.invitations)
          .set({ views: sql`${schema.invitations.views} + 1` })
          .where(eq(schema.invitations.id, row.id));
      }
      const snapshot = JSON.parse(row.publishedSnapshot) as {
        design: string;
        details: string;
      };
      return {
        found: true,
        name: row.name,
        category: row.category,
        design: snapshot.design,
        details: snapshot.details,
      };
    },
  }),

  submitRsvp: defineAction({
    description: "Registra a confirmação (ou ausência) de um convidado em um convite publicado.",
    request: z.object({
      slug: z.string().min(1).max(80),
      guest_name: z.string().trim().min(1).max(80),
      attending: z.enum(["sim", "nao"]),
      companions: z.number().int().min(0).max(20),
      note: z.string().max(300).default(""),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.invitations)
        .where(eq(schema.invitations.slug, args.slug))
        .limit(1);
      const row = rows[0];
      if (!row || row.status !== "publicado") {
        throw new Error("Convite não encontrado.");
      }
      const details = JSON.parse(row.publishedSnapshot ?? "{}") as {
        details?: string;
      };
      let maxCompanions = 20;
      let deadline = "";
      try {
        const d = JSON.parse(details.details ?? "{}") as Record<string, unknown>;
        if (typeof d.maxCompanions === "number") maxCompanions = d.maxCompanions;
        if (typeof d.rsvpDeadline === "string") deadline = d.rsvpDeadline;
      } catch {
        /* defaults */
      }
      if (deadline && new Date(`${deadline}T23:59:59`) < new Date()) {
        throw new Error("O prazo de confirmação já encerrou.");
      }
      await db.insert(schema.rsvps).values({
        invitationId: row.id,
        guestName: args.guest_name,
        attending: args.attending,
        companions: Math.min(args.companions, maxCompanions),
        note: args.note,
      });
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  submitMessage: defineAction({
    description: "Registra uma mensagem de convidado no livro de mensagens (aguarda aprovação).",
    request: z.object({
      slug: z.string().min(1).max(80),
      guest_name: z.string().trim().min(1).max(80),
      message: z.string().trim().min(1).max(500),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.invitations)
        .where(eq(schema.invitations.slug, args.slug))
        .limit(1);
      const row = rows[0];
      if (!row || row.status !== "publicado") {
        throw new Error("Convite não encontrado.");
      }
      await db.insert(schema.messages).values({
        invitationId: row.id,
        guestName: args.guest_name,
        message: args.message,
        status: "pendente",
      });
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  trackMapClick: defineAction({
    description: "Conta um clique no botão de localização de um convite publicado.",
    request: z.object({ slug: z.string().min(1).max(80) }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.invitations)
        .set({ mapClicks: sql`${schema.invitations.mapClicks} + 1` })
        .where(eq(schema.invitations.slug, args.slug));
      return { ok: true as const };
    },
  }),

  getPanel: defineAction({
    description:
      "Retorna o painel de um convite: estatísticas, confirmações e mensagens recebidas.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({
      name: z.string(),
      slug: z.string().nullable(),
      status: z.string(),
      views: z.number(),
      map_clicks: z.number(),
      published_at: z.string().nullable(),
      updated_at: z.string(),
      rsvp_yes: z.number(),
      rsvp_no: z.number(),
      total_companions: z.number(),
      rsvps: z.array(
        z.object({
          id: z.number(),
          guest_name: z.string(),
          attending: z.string(),
          companions: z.number(),
          note: z.string(),
          created_at: z.string(),
        }),
      ),
      messages: z.array(
        z.object({
          id: z.number(),
          guest_name: z.string(),
          message: z.string(),
          status: z.string(),
          created_at: z.string(),
        }),
      ),
    }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const row = await getRow(ctx, args.id);
      const rsvpRows = await db
        .select()
        .from(schema.rsvps)
        .where(eq(schema.rsvps.invitationId, args.id))
        .orderBy(desc(schema.rsvps.id));
      const msgRows = await db
        .select()
        .from(schema.messages)
        .where(eq(schema.messages.invitationId, args.id))
        .orderBy(desc(schema.messages.id));
      const yes = rsvpRows.filter((r) => r.attending === "sim");
      return {
        name: row.name,
        slug: row.slug,
        status: row.status,
        views: row.views,
        map_clicks: row.mapClicks,
        published_at: row.publishedAt ? row.publishedAt.toISOString() : null,
        updated_at: row.updatedAt.toISOString(),
        rsvp_yes: yes.length,
        rsvp_no: rsvpRows.length - yes.length,
        total_companions: yes.reduce((acc, r) => acc + r.companions, 0),
        rsvps: rsvpRows.map((r) => ({
          id: r.id,
          guest_name: r.guestName,
          attending: r.attending,
          companions: r.companions,
          note: r.note,
          created_at: r.createdAt.toISOString(),
        })),
        messages: msgRows.map((m) => ({
          id: m.id,
          guest_name: m.guestName,
          message: m.message,
          status: m.status,
          created_at: m.createdAt.toISOString(),
        })),
      };
    },
  }),

  setMessageStatus: defineAction({
    description: "Aprova, oculta ou volta uma mensagem do livro de mensagens para pendente.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["pendente", "aprovada", "oculta"]),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db
        .update(schema.messages)
        .set({ status: args.status })
        .where(eq(schema.messages.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteMessage: defineAction({
    description: "Exclui uma mensagem do livro de mensagens.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.messages).where(eq(schema.messages.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deleteRsvp: defineAction({
    description: "Exclui uma confirmação de presença registrada.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.rsvps).where(eq(schema.rsvps.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
