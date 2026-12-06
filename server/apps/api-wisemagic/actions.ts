// Actions do Admin API WiseMagic.
//
// Regra central: a chave da API do Gemini é UMA só, fica guardada no
// servidor (tabela api_config, linha id = 1) e NUNCA volta inteira para o
// cliente. As actions devolvem apenas a chave mascarada, o status e os
// metadados. O teste de conexão roda no servidor, com a chave salva.

import { defineAction, z, type ActionsModule } from "../../space-compat";
import { desc, eq } from "../../space-compat";
import * as schema from "./schema";

const CONFIG_ID = 1;
const GEMINI_MODELS_URL =
  "https://generativelanguage.googleapis.com/v1beta/models";

function mascararChave(chave: string): string {
  if (chave.length <= 10) return "••••••••••••";
  return `${chave.slice(0, 6)}••••••••••••${chave.slice(-4)}`;
}

const testEntrySchema = z.object({
  id: z.number(),
  ok: z.boolean(),
  message: z.string(),
  modelsCount: z.number().nullable(),
  testedAt: z.string(),
});

const statusResponse = z.object({
  configured: z.boolean(),
  maskedKey: z.string().nullable(),
  updatedAt: z.string().nullable(),
  history: z.array(testEntrySchema),
});

const testResponse = z.object({
  ok: z.boolean(),
  message: z.string(),
  modelsCount: z.number().nullable(),
});

const okResponse = z.object({ ok: z.literal(true) });

export const Actions = {
  getStatus: defineAction({
    description:
      "Retorna o status da chave única do Gemini: se está cadastrada (só a versão mascarada), quando foi salva e o histórico de testes de conexão.",
    request: z.object({}),
    response: statusResponse,
    async handler(ctx): Promise<z.infer<typeof statusResponse>> {
      const db = ctx.db<typeof schema>();
      const configRows = await db
        .select()
        .from(schema.apiConfig)
        .where(eq(schema.apiConfig.id, CONFIG_ID))
        .limit(1);
      const config = configRows[0];
      const historyRows = await db
        .select()
        .from(schema.apiTestLog)
        .orderBy(desc(schema.apiTestLog.id))
        .limit(10);
      return {
        configured: config != null,
        maskedKey: config ? mascararChave(config.apiKey) : null,
        updatedAt: config ? config.updatedAt.toISOString() : null,
        history: historyRows.map((row) => ({
          id: row.id,
          ok: row.ok,
          message: row.message,
          modelsCount: row.modelsCount,
          testedAt: row.testedAt.toISOString(),
        })),
      };
    },
  }),

  saveKey: defineAction({
    description:
      "Salva (ou substitui) a chave única da API do Gemini no servidor. A chave vale para todos os aplicativos de IA da WiseMagic.",
    request: z.object({
      apiKey: z
        .string()
        .trim()
        .min(20, "A chave parece curta demais — confira se copiou a chave inteira.")
        .max(300, "A chave parece longa demais — confira o que foi colado.")
        .refine((v) => !/\s/.test(v), {
          message: "A chave não pode ter espaços no meio — copie de novo, sem espaços.",
        }),
    }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const now = new Date();
      await db
        .insert(schema.apiConfig)
        .values({
          id: CONFIG_ID,
          provider: "gemini",
          apiKey: args.apiKey,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: schema.apiConfig.id,
          set: { apiKey: args.apiKey, provider: "gemini", updatedAt: now },
        });
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  removeKey: defineAction({
    description:
      "Remove a chave do Gemini cadastrada. Os aplicativos de IA param de funcionar até uma nova chave ser salva.",
    request: z.object({}),
    response: okResponse,
    async handler(ctx): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db
        .delete(schema.apiConfig)
        .where(eq(schema.apiConfig.id, CONFIG_ID));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  testConnection: defineAction({
    description:
      "Testa a chave salva chamando a API do Gemini no servidor e registra o resultado no histórico. Nunca expõe a chave.",
    request: z.object({}),
    response: testResponse,
    async handler(ctx): Promise<z.infer<typeof testResponse>> {
      const db = ctx.db<typeof schema>();
      const configRows = await db
        .select()
        .from(schema.apiConfig)
        .where(eq(schema.apiConfig.id, CONFIG_ID))
        .limit(1);
      const config = configRows[0];
      if (!config) {
        return {
          ok: false,
          message: "Nenhuma chave cadastrada ainda — cole a chave e salve antes de testar.",
          modelsCount: null,
        };
      }

      let ok = false;
      let message: string;
      let modelsCount: number | null = null;

      try {
        const res = await fetch(GEMINI_MODELS_URL, {
          headers: { "x-goog-api-key": config.apiKey },
        });
        const body: unknown = await res.json().catch(() => null);
        if (res.ok) {
          const models =
            body != null &&
            typeof body === "object" &&
            "models" in body &&
            Array.isArray((body as { models: unknown }).models)
              ? (body as { models: unknown[] }).models
              : [];
          modelsCount = models.length;
          ok = true;
          message = `Conexão OK — o Google aceitou a chave e respondeu com ${modelsCount} modelos disponíveis. Todos os aplicativos de IA estão prontos.`;
        } else if (res.status === 400) {
          message =
            "O Google recusou a chave: ela não é válida. Confira se copiou a chave inteira, sem espaços, e salve de novo.";
        } else if (res.status === 403) {
          message =
            "O Google recusou a chave: ela não tem permissão para usar a API do Gemini. Gere uma chave nova no Google AI Studio e salve aqui.";
        } else {
          message = `O Google respondeu com um erro (HTTP ${res.status}). Tente testar de novo em alguns instantes.`;
        }
      } catch {
        message =
          "Não foi possível falar com o Google agora. Tente testar de novo em alguns instantes.";
      }

      await db.insert(schema.apiTestLog).values({
        ok,
        message,
        modelsCount,
      });
      ctx.invalidateQueries();
      return { ok, message, modelsCount };
    },
  }),
} satisfies ActionsModule;
