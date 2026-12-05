// Magic Costura — schema.
//
// patterns: receitas técnicas de moldes (biblioteca demonstrativa + moldes
// do usuário). As partes de corte, parâmetros, fórmulas e aviamentos ficam
// em colunas JSON (recipe) porque são documentos editáveis da receita.
// stock_items: estoque simples de materiais/aviamentos do ateliê.
// production_plans: planejamentos de produção salvos (itens + foto do
// cálculo no momento em que foi salvo).

import { integer, real, sqliteTable, text } from "../../space-compat";

export const patterns = sqliteTable("patterns", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  origin: text("origin", { enum: ["biblioteca", "usuario"] })
    .notNull()
    .default("usuario"),
  description: text("description").notNull().default(""),
  constructionType: text("construction_type").notNull().default(""),
  unit: text("unit").notNull().default("cm"),
  status: text("status", { enum: ["rascunho", "testado", "validado"] })
    .notNull()
    .default("rascunho"),
  version: integer("version").notNull().default(1),
  fabricType: text("fabric_type").notNull().default(""),
  printDirection: text("print_direction").notNull().default(""),
  reinforcements: text("reinforcements").notNull().default(""),
  instructions: text("instructions").notNull().default(""),
  seamMargin: real("seam_margin").notNull().default(1),
  finishMargin: real("finish_margin").notNull().default(0),
  minutesPerUnit: real("minutes_per_unit"),
  imageBlobKey: text("image_blob_key"),
  recipe: text("recipe").notNull().default("{}"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const stockItems = sqliteTable("stock_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  unit: text("unit").notNull().default("un"),
  quantity: real("quantity").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const productionPlans = sqliteTable("production_plans", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  status: text("status", { enum: ["planejado", "confirmado"] })
    .notNull()
    .default("planejado"),
  items: text("items").notNull().default("[]"),
  snapshot: text("snapshot").notNull().default("{}"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
