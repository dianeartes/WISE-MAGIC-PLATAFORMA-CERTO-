// Schema do Admin API WiseMagic.
//
// `api_config` guarda NO MÁXIMO uma linha (id = 1): a chave única da API do
// Gemini que vale para todos os aplicativos de IA da WiseMagic. A chave
// completa vive só no servidor — nenhuma action a devolve ao cliente, que
// recebe apenas a versão mascarada.
//
// `api_test_log` registra cada teste de conexão feito pelo botão
// "Testar conexão" (data/hora, deu certo ou não, e a mensagem).

import { integer, sqliteTable, text } from "../../space-compat";

export const apiConfig = sqliteTable("api_config", {
  id: integer("id").primaryKey(),
  provider: text("provider").notNull().default("gemini"),
  apiKey: text("api_key").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const apiTestLog = sqliteTable("api_test_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ok: integer("ok", { mode: "boolean" }).notNull(),
  message: text("message").notNull(),
  modelsCount: integer("models_count"),
  testedAt: integer("tested_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
