// Actions do Magic Costura: biblioteca de moldes, estoque e produção.

import { defineAction, z, type ActionsModule } from "../../space-compat";
import { asc, desc, eq } from "../../space-compat";
import * as schema from "./schema";

const partSchema = z.object({
  name: z.string().trim().min(1).max(80),
  material: z.string().trim().max(60).default(""),
  qty: z.number().int().min(1).max(999),
  shape: z.string().trim().max(30).default("retangular"),
  formulaL: z.string().trim().max(200).default(""),
  formulaW: z.string().trim().max(200).default(""),
  allowRotate: z.boolean().default(false),
  notes: z.string().max(500).default(""),
  /**
   * Contorno de verdade do molde, vindo do Estúdio de Moldes (o `d` exato
   * do gabarito, em mm). Sem ele o plano de corte desenha a parte como
   * retângulo e o filtro de moldes não a reconhece — por isso ele tem que
   * sobreviver ao salvar a receita (o zod tira as chaves que não estão no
   * esquema). O `d` de um molde vindo de PDF pode ter centenas de KB.
   */
  outlineD: z.string().trim().max(1000000).optional(),
  /** viewBox [x, y, w, h] do `outlineD`, em mm. */
  outlineVb: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
  /**
   * Id do gabarito do Estúdio de onde a parte foi puxada (e id da parte
   * dentro do gabarito). Marca a parte como molde mesmo sem o contorno
   * salvo — ao abrir o cálculo, o contorno de verdade é buscado de novo na
   * biblioteca do Estúdio por este id. O zod tira as chaves que não estão
   * no esquema, por isso a marca tem que estar aqui para sobreviver ao salvar.
   */
  templateId: z.string().trim().max(120).optional(),
  templatePartId: z.string().trim().max(120).optional(),
});

const paramSchema = z.object({
  key: z.string().trim().min(1).max(40),
  label: z.string().trim().max(60).default(""),
  value: z.number().min(0).max(100000),
});

const supplySchema = z.object({
  name: z.string().trim().min(1).max(80),
  qtyPerUnit: z.number().min(0).max(1000000),
  unit: z.string().trim().max(10).default("un"),
  roll: z.boolean().default(false),
  safetyPct: z.number().min(0).max(500).default(0),
  where: z.string().max(120).default(""),
});

const recipeSchema = z.object({
  params: z.array(paramSchema).max(30).default([]),
  parts: z.array(partSchema).max(60).default([]),
  supplies: z.array(supplySchema).max(60).default([]),
  history: z
    .array(
      z.object({
        version: z.number(),
        at: z.string(),
        note: z.string().max(300),
      }),
    )
    .max(100)
    .default([]),
});

const patternFields = {
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(60),
  description: z.string().max(2000).default(""),
  constructionType: z.string().max(200).default(""),
  unit: z.string().trim().max(10).default("cm"),
  status: z.enum(["rascunho", "testado", "validado"]).default("rascunho"),
  fabricType: z.string().max(200).default(""),
  printDirection: z.string().max(120).default(""),
  reinforcements: z.string().max(500).default(""),
  instructions: z.string().max(8000).default(""),
  seamMargin: z.number().min(0).max(50).default(1),
  finishMargin: z.number().min(0).max(50).default(0),
  minutesPerUnit: z.number().min(0).max(100000).nullable().default(null),
  recipe: recipeSchema,
};

const patternOut = z.object({
  id: z.number(),
  name: z.string(),
  category: z.string(),
  origin: z.string(),
  description: z.string(),
  constructionType: z.string(),
  unit: z.string(),
  status: z.string(),
  version: z.number(),
  fabricType: z.string(),
  printDirection: z.string(),
  reinforcements: z.string(),
  instructions: z.string(),
  seamMargin: z.number(),
  finishMargin: z.number(),
  minutesPerUnit: z.number().nullable(),
  imageUrl: z.string().nullable(),
  recipe: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

type PatternRow = typeof schema.patterns.$inferSelect;

async function toOut(ctx: { blobs: { getUrl(key: string): Promise<string> } }, row: PatternRow) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    origin: row.origin,
    description: row.description,
    constructionType: row.constructionType,
    unit: row.unit,
    status: row.status,
    version: row.version,
    fabricType: row.fabricType,
    printDirection: row.printDirection,
    reinforcements: row.reinforcements,
    instructions: row.instructions,
    seamMargin: row.seamMargin,
    finishMargin: row.finishMargin,
    minutesPerUnit: row.minutesPerUnit,
    imageUrl: row.imageBlobKey ? await ctx.blobs.getUrl(row.imageBlobKey) : null,
    recipe: row.recipe,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const okResponse = z.object({ ok: z.literal(true) });

export const Actions = {
  purgeDemoLibrary: defineAction({
    description:
      "Remove de uma vez os moldes demonstrativos da biblioteca inicial; ficam só os moldes que a pessoa cadastrou com a própria foto.",
    request: z.object({}),
    response: z.object({ removed: z.number() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select({ id: schema.patterns.id })
        .from(schema.patterns)
        .where(eq(schema.patterns.origin, "biblioteca"));
      if (existing.length > 0) {
        await db.delete(schema.patterns).where(eq(schema.patterns.origin, "biblioteca"));
      }
      ctx.invalidateQueries();
      return { removed: existing.length };
    },
  }),

  seedCasaPrincesa: defineAction({
    description:
      "Cadastra uma única vez a peça de teste real da Artes, a bolsinha casinha Casa da Princesa, com as medidas exatas que ela passou (painel 1,25 m × 38 cm de tactel, nylon 600, napa e EVA; 95 cm de zíper; 31 cm de alça; 1,06 m de vivo; 3,50 m de viés de gorgurão; 2 cursores; 7 folhas A4 de sublimação), para ela ver o cálculo pronto no app. Se a peça já existir, completa o viés de gorgurão de 3,50 m sem duplicar.",
    request: z.object({}),
    response: z.object({ id: z.number(), created: z.boolean() }),
    handler: async (ctx): Promise<{ id: number; created: boolean }> => {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select({ id: schema.patterns.id, name: schema.patterns.name })
        .from(schema.patterns);
      const found = existing.find((r) => r.name.includes("Casa da Princesa"));
      const viesSupply = {
        name: "Viés de gorgurão",
        qtyPerUnit: 3.5,
        unit: "m",
        roll: true,
        safetyPct: 0,
        where: "em cima da tampa, embaixo e por dentro de toda a bolsa",
      };
      if (found) {
        // Peça já cadastrada: garante o viés de gorgurão de 3,50 m que
        // faltava, sem duplicar a peça nem mexer nas outras medidas.
        const rows = await db.select().from(schema.patterns).where(eq(schema.patterns.id, found.id));
        const current = rows[0];
        if (!current) return { id: found.id, created: false };
        let recipe: z.infer<typeof recipeSchema> = { params: [], parts: [], supplies: [], history: [] };
        try {
          recipe = recipeSchema.parse(JSON.parse(current.recipe));
        } catch {
          recipe = { params: [], parts: [], supplies: [], history: [] };
        }
        const idx = recipe.supplies.findIndex((s) => {
          const n = s.name.trim().toLowerCase();
          return n.includes("gorgur") || n.includes("viés") || n.includes("vies");
        });
        const existingVies = idx >= 0 ? recipe.supplies[idx] : undefined;
        const viesOk =
          existingVies !== undefined &&
          existingVies.name === viesSupply.name &&
          existingVies.qtyPerUnit === viesSupply.qtyPerUnit &&
          existingVies.unit === viesSupply.unit &&
          existingVies.where === viesSupply.where;
        const instructionsOk = current.instructions.includes("3,50 m de viés de gorgurão");
        if (viesOk && instructionsOk) return { id: found.id, created: false };
        const supplies = [...recipe.supplies];
        if (idx >= 0) supplies[idx] = viesSupply;
        else supplies.push(viesSupply);
        let instructions = current.instructions;
        if (!instructionsOk) {
          if (instructions.includes("a quantidade do viés ainda não foi medida")) {
            instructions = instructions.replace(
              "Aplicar o vivo só em cima da tampa e o viés em cima da tampa, embaixo e por dentro de toda a bolsa (a quantidade do viés ainda não foi medida).",
              "Aplicar o vivo só em cima da tampa e 3,50 m de viés de gorgurão em cima da tampa, embaixo e por dentro de toda a bolsa.",
            );
          } else if (!instructions.includes("viés de gorgurão")) {
            instructions = `${instructions} Aplicar 3,50 m de viés de gorgurão em cima da tampa, embaixo e por dentro de toda a bolsa.`.trim();
          }
        }
        const newVersion = current.version + 1;
        const newRecipe = {
          ...recipe,
          supplies,
          history: [
            ...recipe.history,
            {
              version: newVersion,
              at: new Date().toISOString(),
              note: "Adicionado o viés de gorgurão: 3,50 m por peça, em cima da tampa, embaixo e por dentro de toda a bolsa.",
            },
          ],
        };
        await db
          .update(schema.patterns)
          .set({ recipe: JSON.stringify(newRecipe), instructions, version: newVersion, updatedAt: new Date() })
          .where(eq(schema.patterns.id, found.id));
        ctx.invalidateQueries();
        return { id: found.id, created: false };
      }
      const now = new Date().toISOString();
      const painel = (material: string, notes: string) => ({
        name: `Painel em ${material}`,
        material,
        qty: 1,
        shape: "retangular",
        formulaL: "comprimentoPainel",
        formulaW: "larguraPainel",
        allowRotate: false,
        notes,
      });
      const recipe = {
        params: [
          { key: "comprimentoPainel", label: "Comprimento do painel (tactel, nylon 600, napa e EVA)", value: 125 },
          { key: "larguraPainel", label: "Largura do painel", value: 38 },
        ],
        parts: [
          painel("Tactel", "Painel de 1,25 m × 38 cm que recebe a sublimação."),
          painel("Nylon 600", "Mesmo painel de 1,25 m × 38 cm."),
          painel("Napa", "Forro — mesmo painel de 1,25 m × 38 cm."),
          painel("EVA", "Estrutura — mesmo painel de 1,25 m × 38 cm."),
        ],
        supplies: [
          { name: "Tactel", qtyPerUnit: 1.25, unit: "m", roll: true, safetyPct: 0, where: "painel de 1,25 m × 38 cm" },
          { name: "Nylon 600", qtyPerUnit: 1.25, unit: "m", roll: true, safetyPct: 0, where: "painel de 1,25 m × 38 cm" },
          { name: "Napa", qtyPerUnit: 1.25, unit: "m", roll: true, safetyPct: 0, where: "forro — painel de 1,25 m × 38 cm" },
          { name: "EVA", qtyPerUnit: 1.25, unit: "m", roll: true, safetyPct: 0, where: "painel de 1,25 m × 38 cm" },
          { name: "Zíper", qtyPerUnit: 95, unit: "cm", roll: true, safetyPct: 0, where: "" },
          { name: "Cursor", qtyPerUnit: 2, unit: "un", roll: false, safetyPct: 0, where: "no zíper" },
          { name: "Alça", qtyPerUnit: 31, unit: "cm", roll: true, safetyPct: 0, where: "alça de mão da casinha" },
          { name: "Vivo", qtyPerUnit: 1.06, unit: "m", roll: true, safetyPct: 0, where: "só em cima da tampa" },
          { name: "Viés de gorgurão", qtyPerUnit: 3.5, unit: "m", roll: true, safetyPct: 0, where: "em cima da tampa, embaixo e por dentro de toda a bolsa" },
          { name: "Folha A4 (sublimação)", qtyPerUnit: 7, unit: "folhas", roll: false, safetyPct: 0, where: "estampa da casinha" },
        ],
        history: [
          {
            version: 1,
            at: now,
            note: "Peça cadastrada com as medidas reais passadas pela Artes: painel de 1,25 m × 38 cm de tactel, nylon 600, napa e EVA, 95 cm de zíper, 31 cm de alça, 1,06 m de vivo, 3,50 m de viés de gorgurão, 2 cursores e 7 folhas A4 de sublimação.",
          },
        ],
      };
      const result = await db
        .insert(schema.patterns)
        .values({
          name: "Bolsinha Casinha — Casa da Princesa",
          category: "Bolsinhas",
          origin: "usuario",
          description:
            "Bolsinha em formato de casinha, sublimada, com as medidas reais da peça que a Artes fez: tactel, nylon 600, napa e EVA cortados no painel de 1,25 m × 38 cm.",
          constructionType: "Sublimação em painel",
          unit: "cm",
          status: "testado",
          version: 1,
          fabricType: "Tactel, nylon 600, napa (forro) e EVA",
          printDirection: "Estampa sublimada — 7 folhas A4 por peça",
          reinforcements: "EVA",
          instructions:
            "Sublimar as 7 folhas A4 da estampa. Cortar tactel, nylon 600, napa e EVA no painel de 1,25 m × 38 cm. Aplicar o vivo só em cima da tampa e 3,50 m de viés de gorgurão em cima da tampa, embaixo e por dentro de toda a bolsa. Fechar com o zíper de 95 cm e os 2 cursores e prender a alça de 31 cm.",
          seamMargin: 1,
          finishMargin: 0,
          minutesPerUnit: null,
          recipe: JSON.stringify(recipe),
        })
        .returning({ id: schema.patterns.id });
      const inserted = result[0];
      if (!inserted) throw new Error("seedCasaPrincesa: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id, created: true };
    },
  }),

  listPatterns: defineAction({
    description: "Lista todos os moldes (biblioteca e do usuário), por categoria e nome.",
    request: z.object({}),
    response: z.object({ patterns: z.array(patternOut) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.patterns)
        .orderBy(asc(schema.patterns.category), asc(schema.patterns.name));
      const patterns = [];
      for (const row of rows) patterns.push(await toOut(ctx, row));
      return { patterns };
    },
  }),

  createPattern: defineAction({
    description: "Cria um molde novo na biblioteca particular do usuário.",
    request: z.object(patternFields),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const recipe = {
        ...args.recipe,
        history: [{ version: 1, at: new Date().toISOString(), note: "Molde criado." }],
      };
      const result = await db
        .insert(schema.patterns)
        .values({
          name: args.name,
          category: args.category,
          origin: "usuario",
          description: args.description,
          constructionType: args.constructionType,
          unit: args.unit,
          status: args.status,
          version: 1,
          fabricType: args.fabricType,
          printDirection: args.printDirection,
          reinforcements: args.reinforcements,
          instructions: args.instructions,
          seamMargin: args.seamMargin,
          finishMargin: args.finishMargin,
          minutesPerUnit: args.minutesPerUnit,
          recipe: JSON.stringify(recipe),
        })
        .returning({ id: schema.patterns.id });
      const inserted = result[0];
      if (!inserted) throw new Error("createPattern: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  updatePattern: defineAction({
    description: "Atualiza um molde, sobe a versão da receita e registra a alteração no histórico.",
    request: z.object({ id: z.number().int().positive(), note: z.string().max(300).default(""), ...patternFields }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.patterns).where(eq(schema.patterns.id, args.id));
      const current = rows[0];
      if (!current) throw new Error("Molde não encontrado.");
      const newVersion = current.version + 1;
      let oldRecipe: z.infer<typeof recipeSchema> = { params: [], parts: [], supplies: [], history: [] };
      try {
        oldRecipe = recipeSchema.parse(JSON.parse(current.recipe));
      } catch {
        oldRecipe = { params: [], parts: [], supplies: [], history: [] };
      }
      const recipe = {
        params: args.recipe.params,
        parts: args.recipe.parts,
        supplies: args.recipe.supplies,
        history: [
          ...oldRecipe.history,
          { version: newVersion, at: new Date().toISOString(), note: args.note || "Receita atualizada." },
        ],
      };
      await db
        .update(schema.patterns)
        .set({
          name: args.name,
          category: args.category,
          description: args.description,
          constructionType: args.constructionType,
          unit: args.unit,
          status: args.status,
          fabricType: args.fabricType,
          printDirection: args.printDirection,
          reinforcements: args.reinforcements,
          instructions: args.instructions,
          seamMargin: args.seamMargin,
          finishMargin: args.finishMargin,
          minutesPerUnit: args.minutesPerUnit,
          version: newVersion,
          recipe: JSON.stringify(recipe),
          updatedAt: new Date(),
        })
        .where(eq(schema.patterns.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  setPatternStatus: defineAction({
    description: "Muda o status de validação de um molde (rascunho, testado ou validado) e registra no histórico.",
    request: z.object({
      id: z.number().int().positive(),
      status: z.enum(["rascunho", "testado", "validado"]),
    }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.patterns).where(eq(schema.patterns.id, args.id));
      const current = rows[0];
      if (!current) throw new Error("Molde não encontrado.");
      let recipe: z.infer<typeof recipeSchema> = { params: [], parts: [], supplies: [], history: [] };
      try {
        recipe = recipeSchema.parse(JSON.parse(current.recipe));
      } catch {
        recipe = { params: [], parts: [], supplies: [], history: [] };
      }
      const label = args.status === "testado" ? "Marcado como testado." : args.status === "validado" ? "Marcado como validado." : "Voltou para rascunho.";
      recipe.history = [...recipe.history, { version: current.version, at: new Date().toISOString(), note: label }];
      await db
        .update(schema.patterns)
        .set({ status: args.status, recipe: JSON.stringify(recipe), updatedAt: new Date() })
        .where(eq(schema.patterns.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  duplicatePattern: defineAction({
    description: "Duplica um molde (da biblioteca ou do usuário) como molde particular editável.",
    request: z.object({ id: z.number().int().positive() }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.patterns).where(eq(schema.patterns.id, args.id));
      const src = rows[0];
      if (!src) throw new Error("Molde não encontrado.");
      let recipe: z.infer<typeof recipeSchema> = { params: [], parts: [], supplies: [], history: [] };
      try {
        recipe = recipeSchema.parse(JSON.parse(src.recipe));
      } catch {
        recipe = { params: [], parts: [], supplies: [], history: [] };
      }
      recipe.history = [
        { version: 1, at: new Date().toISOString(), note: `Cópia de "${src.name}" (v${src.version}).` },
      ];
      const result = await db
        .insert(schema.patterns)
        .values({
          name: `${src.name} (cópia)`,
          category: src.category,
          origin: "usuario",
          description: src.description,
          constructionType: src.constructionType,
          unit: src.unit,
          status: "rascunho",
          version: 1,
          fabricType: src.fabricType,
          printDirection: src.printDirection,
          reinforcements: src.reinforcements,
          instructions: src.instructions,
          seamMargin: src.seamMargin,
          finishMargin: src.finishMargin,
          minutesPerUnit: src.minutesPerUnit,
          imageBlobKey: src.imageBlobKey,
          recipe: JSON.stringify(recipe),
        })
        .returning({ id: schema.patterns.id });
      const inserted = result[0];
      if (!inserted) throw new Error("duplicatePattern: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deletePattern: defineAction({
    description: "Exclui um molde da biblioteca do usuário.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.patterns).where(eq(schema.patterns.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  uploadPatternImage: defineAction({
    description: "Envia a foto de um molde (JPG, PNG ou WebP) e guarda no armazenamento do app.",
    request: z.object({
      id: z.number().int().positive(),
      dataBase64: z.string().min(1),
      mimeType: z.string(),
    }),
    response: z.object({ imageUrl: z.string() }),
    async handler(ctx, args) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(args.mimeType)) {
        throw new Error("Formato de imagem não aceito. Use JPG, PNG ou WebP.");
      }
      const bytes = Buffer.from(args.dataBase64, "base64");
      if (bytes.length > 8 * 1024 * 1024) {
        throw new Error("A foto pode ter no máximo 8 MB.");
      }
      const db = ctx.db<typeof schema>();
      const key = `pattern-${args.id}-${Date.now()}`;
      await ctx.blobs.put(key, bytes, { contentType: args.mimeType });
      await db
        .update(schema.patterns)
        .set({ imageBlobKey: key, updatedAt: new Date() })
        .where(eq(schema.patterns.id, args.id));
      ctx.invalidateQueries();
      return { imageUrl: await ctx.blobs.getUrl(key) };
    },
  }),

  removePatternImage: defineAction({
    description: "Remove a foto de um molde.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.patterns).where(eq(schema.patterns.id, args.id));
      const current = rows[0];
      if (current?.imageBlobKey) {
        await ctx.blobs.delete(current.imageBlobKey);
      }
      await db
        .update(schema.patterns)
        .set({ imageBlobKey: null, updatedAt: new Date() })
        .where(eq(schema.patterns.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listStock: defineAction({
    description: "Lista os itens do estoque do ateliê.",
    request: z.object({}),
    response: z.object({
      items: z.array(
        z.object({ id: z.number(), name: z.string(), unit: z.string(), quantity: z.number() }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.stockItems).orderBy(asc(schema.stockItems.name));
      return {
        items: rows.map((r) => ({ id: r.id, name: r.name, unit: r.unit, quantity: r.quantity })),
      };
    },
  }),

  saveStockItem: defineAction({
    description: "Cria ou atualiza um item do estoque (nome, unidade e quantidade).",
    request: z.object({
      id: z.number().int().positive().nullable().default(null),
      name: z.string().trim().min(1).max(80),
      unit: z.string().trim().max(10).default("un"),
      quantity: z.number().min(0).max(100000000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      if (args.id) {
        await db
          .update(schema.stockItems)
          .set({ name: args.name, unit: args.unit, quantity: args.quantity, updatedAt: new Date() })
          .where(eq(schema.stockItems.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const result = await db
        .insert(schema.stockItems)
        .values({ name: args.name, unit: args.unit, quantity: args.quantity })
        .returning({ id: schema.stockItems.id });
      const inserted = result[0];
      if (!inserted) throw new Error("saveStockItem: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  deleteStockItem: defineAction({
    description: "Exclui um item do estoque.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.stockItems).where(eq(schema.stockItems.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  listPlans: defineAction({
    description: "Lista os planejamentos de produção salvos, do mais recente para o mais antigo.",
    request: z.object({}),
    response: z.object({
      plans: z.array(
        z.object({
          id: z.number(),
          name: z.string(),
          status: z.string(),
          items: z.string(),
          snapshot: z.string(),
          createdAt: z.string(),
        }),
      ),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.productionPlans)
        .orderBy(desc(schema.productionPlans.id));
      return {
        plans: rows.map((r) => ({
          id: r.id,
          name: r.name,
          status: r.status,
          items: r.items,
          snapshot: r.snapshot,
          createdAt: r.createdAt.toISOString(),
        })),
      };
    },
  }),

  savePlan: defineAction({
    description: "Salva um planejamento de produção com os itens e a foto do cálculo consolidado.",
    request: z.object({
      name: z.string().trim().min(1).max(120),
      items: z.string().max(20000),
      snapshot: z.string().max(60000),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const result = await db
        .insert(schema.productionPlans)
        .values({ name: args.name, status: "planejado", items: args.items, snapshot: args.snapshot })
        .returning({ id: schema.productionPlans.id });
      const inserted = result[0];
      if (!inserted) throw new Error("savePlan: insert returned no rows");
      ctx.invalidateQueries();
      return { id: inserted.id };
    },
  }),

  confirmPlan: defineAction({
    description:
      "Confirma uma produção: desconta do estoque o consumo que foi salvo no planejamento e marca como confirmado. Só desconta uma vez.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.productionPlans)
        .where(eq(schema.productionPlans.id, args.id));
      const plan = rows[0];
      if (!plan) throw new Error("Planejamento não encontrado.");
      if (plan.status === "confirmado") throw new Error("Esta produção já foi confirmada.");
      let deductions: { name: string; unit: string; qty: number }[] = [];
      try {
        const snap = JSON.parse(plan.snapshot) as {
          deductions?: { name: string; unit: string; qty: number }[];
        };
        deductions = Array.isArray(snap.deductions) ? snap.deductions : [];
      } catch {
        deductions = [];
      }
      const stock = await db.select().from(schema.stockItems);
      for (const d of deductions) {
        const item = stock.find(
          (s) => s.name.trim().toLowerCase() === d.name.trim().toLowerCase() && s.unit === d.unit,
        );
        if (item) {
          await db
            .update(schema.stockItems)
            .set({ quantity: Math.max(0, item.quantity - d.qty), updatedAt: new Date() })
            .where(eq(schema.stockItems.id, item.id));
        }
      }
      await db
        .update(schema.productionPlans)
        .set({ status: "confirmado" })
        .where(eq(schema.productionPlans.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deletePlan: defineAction({
    description: "Exclui um planejamento de produção salvo.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    handler: async (ctx, args): Promise<z.infer<typeof okResponse>> => {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.productionPlans).where(eq(schema.productionPlans.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
