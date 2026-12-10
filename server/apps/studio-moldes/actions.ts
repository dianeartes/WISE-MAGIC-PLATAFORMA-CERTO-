// Ações do Estúdio de Moldes no servidor: gabaritos da dona (compartilhados
// com todas as contas) e gabaritos de cada cliente (só dela).
//
// Como funciona:
// - A dona salva no arquivo compartilhado (data/apps/studio-moldes.json)
//   com shared=1: o molde aparece para todas as contas, em qualquer aparelho.
// - Cada cliente salva no seu próprio arquivo
//   (data/apps/studio-moldes_<email>.json): o molde só aparece para ela.
// - A leitura junta os dois: os meus + os compartilhados pela dona. Nunca
//   os de outra cliente — o arquivo dela nem é aberto aqui.
// - O dono é sempre carimbado a partir da sessão (ctx.user), nunca do que
//   o cliente manda: a cliente não consegue se passar pela dona nem publicar
//   no compartilhado.

import { JsonDb, asc, defineAction, eq, z, type ActionsModule } from "../../space-compat";
import * as schema from "./schema";

type TemplateRow = typeof schema.templates.$inferSelect;

const partSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(120),
  d: z.string().max(2_000_000).optional(),
  guideD: z.string().max(2_000_000).optional(),
  vb: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  maskAssetId: z.string().max(200).optional(),
  shape: z.unknown().optional(),
  w: z.number().min(0).max(100000),
  h: z.number().min(0).max(100000),
  x: z.number().min(-100000).max(100000),
  y: z.number().min(-100000).max(100000),
});

const templateSchema = z.object({
  id: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60),
  sheet: z
    .enum(["A4", "A3", "original", "custom", "plotter60", "plotter100", "plotter150"])
    .optional(),
  parts: z.array(partSchema).max(60),
  createdAt: z.number().optional(),
});

const templateOut = templateSchema.extend({
  ownerId: z.number().optional(),
  ownerEmail: z.string().optional(),
  sharedByOwner: z.boolean(),
});

/** Banco compartilhado (os moldes publicados pela dona). */
function sharedDb() {
  return new JsonDb("studio-moldes", schema);
}

function suffix(): string {
  try {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  } catch {
    return Math.random().toString(36).slice(2, 14);
  }
}

function toOut(row: TemplateRow): z.infer<typeof templateOut> {
  let parts: unknown = [];
  try {
    parts = JSON.parse(String(row.parts ?? "[]"));
  } catch {
    parts = [];
  }
  const createdAt =
    row.createdAt instanceof Date
      ? row.createdAt.getTime()
      : Number(row.createdAt ?? 0);
  return templateOut.parse({
    id: String(row.id),
    name: String(row.name ?? ""),
    category: String(row.category ?? "Personalizados"),
    ...(row.sheet ? { sheet: row.sheet } : {}),
    parts: Array.isArray(parts) ? parts : [],
    ...(row.ownerId != null ? { ownerId: Number(row.ownerId) } : {}),
    ...(row.ownerEmail ? { ownerEmail: String(row.ownerEmail) } : {}),
    sharedByOwner: Number(row.shared ?? 0) === 1,
    createdAt,
  });
}

async function listRows(db: JsonDb) {
  return db
    .select()
    .from(schema.templates)
    .orderBy(asc(schema.templates.category), asc(schema.templates.name));
}

export const Actions = {
  listTemplates: defineAction({
    description:
      "Lista os gabaritos que a conta logada pode ver: os moldes dela mais os moldes publicados pela dona. Nunca os de outra cliente.",
    request: z.object({}),
    response: z.object({ templates: z.array(templateOut) }),
    async handler(ctx) {
      const user = ctx.user!;
      const isOwner = user.role === "owner";
      // A dona usa o arquivo compartilhado; cada cliente usa o seu.
      const own = ctx.db<typeof schema>();
      const ownRows = await listRows(own);
      if (isOwner) return { templates: ownRows.map(toOut) };
      const sharedRows = await listRows(sharedDb());
      const seen = new Set(ownRows.map((r) => String(r.id)));
      const merged = [
        ...ownRows,
        ...sharedRows.filter(
          (r) => !seen.has(String(r.id)) && Number(r.shared ?? 0) === 1,
        ),
      ];
      return { templates: merged.map(toOut) };
    },
  }),

  saveTemplate: defineAction({
    description:
      "Cria ou atualiza um gabarito. A dona salva no compartilhado (aparece para todas as contas); a cliente salva só no arquivo dela. Salvar um molde da dona como cliente cria uma cópia própria com id novo — o original não muda.",
    request: z.object({ template: templateSchema }),
    response: z.object({ id: z.string(), forked: z.boolean() }),
    async handler(ctx, args) {
      const user = ctx.user!;
      const isOwner = user.role === "owner";
      const own = ctx.db<typeof schema>();
      const t = args.template;
      const row = {
        id: t.id,
        name: t.name,
        category: t.category,
        sheet: t.sheet ?? null,
        parts: JSON.stringify(t.parts),
        ownerId: user.id,
        ownerEmail: user.email,
        shared: isOwner ? 1 : 0,
        createdAt: t.createdAt ? new Date(t.createdAt) : new Date(),
      };
      const mine = await own
        .select()
        .from(schema.templates)
        .where(eq(schema.templates.id, t.id));
      if (mine.length > 0) {
        // Já é meu: atualiza sem mexer na data de criação.
        const { createdAt: _createdAt, ...rest } = row;
        await own
          .update(schema.templates)
          .set(rest)
          .where(eq(schema.templates.id, t.id));
        ctx.invalidateQueries();
        return { id: t.id, forked: false };
      }
      if (!isOwner) {
        const sharedRow = await sharedDb()
          .select()
          .from(schema.templates)
          .where(eq(schema.templates.id, t.id));
        if (sharedRow.length > 0) {
          // É um molde da dona: a cliente ganha uma cópia própria com id
          // novo — o original continua intacto e visível para todas.
          const forkId = `tpl_${suffix()}`;
          await own.insert(schema.templates).values({ ...row, id: forkId });
          ctx.invalidateQueries();
          return { id: forkId, forked: true };
        }
      }
      await own.insert(schema.templates).values(row);
      ctx.invalidateQueries();
      return { id: t.id, forked: false };
    },
  }),

  deleteTemplate: defineAction({
    description:
      "Apaga um gabarito. A dona apaga do compartilhado; a cliente só apaga os dela — molde da dona não apaga por cliente.",
    request: z.object({ id: z.string().min(1).max(100) }),
    response: z.object({ ok: z.literal(true) }),
    async handler(ctx, args): Promise<{ ok: true }> {
      const user = ctx.user!;
      const isOwner = user.role === "owner";
      const own = ctx.db<typeof schema>();
      const mine = await own
        .select()
        .from(schema.templates)
        .where(eq(schema.templates.id, args.id));
      if (mine.length > 0) {
        await own.delete(schema.templates).where(eq(schema.templates.id, args.id));
        ctx.invalidateQueries();
        return { ok: true as const };
      }
      if (!isOwner) {
        const sharedRow = await sharedDb()
          .select()
          .from(schema.templates)
          .where(eq(schema.templates.id, args.id));
        if (sharedRow.length > 0) {
          throw new Error(
            "Este molde é da dona e aparece para todas as contas — só ela pode apagar.",
          );
        }
      }
      throw new Error("Molde não encontrado.");
    },
  }),

  importTemplates: defineAction({
    description:
      "Importa de uma vez os gabaritos que estavam só no navegador para o servidor (migração única): os da dona vão para o compartilhado e aparecem para todas as contas; os da cliente vão só para o arquivo dela. Quem já existe no servidor não duplica.",
    request: z.object({ templates: z.array(templateSchema).max(100) }),
    response: z.object({ imported: z.number(), skipped: z.number() }),
    async handler(ctx, args) {
      const user = ctx.user!;
      const isOwner = user.role === "owner";
      const target = ctx.db<typeof schema>();
      const existingRows = await target
        .select({ id: schema.templates.id })
        .from(schema.templates);
      const existing = new Set(existingRows.map((r) => String(r.id)));
      const sharedIds = new Set<string>();
      if (!isOwner) {
        const sharedRows = await sharedDb()
          .select({ id: schema.templates.id })
          .from(schema.templates);
        for (const r of sharedRows) sharedIds.add(String(r.id));
      }
      const toInsert: Array<Record<string, unknown>> = [];
      let imported = 0;
      let skipped = 0;
      for (const t of args.templates) {
        if (existing.has(t.id)) {
          skipped++;
          continue;
        }
        // A cliente importando um molde que já é compartilhado ganha uma
        // cópia própria com id novo — o original da dona não muda.
        const id = !isOwner && sharedIds.has(t.id) ? `tpl_${suffix()}` : t.id;
        toInsert.push({
          id,
          name: t.name,
          category: t.category,
          sheet: t.sheet ?? null,
          parts: JSON.stringify(t.parts),
          ownerId: user.id,
          ownerEmail: user.email,
          shared: isOwner ? 1 : 0,
          createdAt: t.createdAt ? new Date(t.createdAt) : new Date(),
        });
        imported++;
      }
      if (toInsert.length > 0) {
        await target.insert(schema.templates).values(toInsert);
        ctx.invalidateQueries();
      }
      return { imported, skipped };
    },
  }),
} satisfies ActionsModule;
