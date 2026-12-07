import { integer, real, sqliteTable, text } from "../../space-compat";

export const clientes = sqliteTable("clientes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  nome: text("nome").notNull(),
  email: text("email").notNull().default(""),
  telefone: text("telefone").notNull().default(""),
  plano: text("plano").notNull().default(""),
  status: text("status", { enum: ["Ativo", "Inativo"] }).notNull().default("Ativo"),
  dataNascimento: text("data_nascimento").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const assinaturas = sqliteTable("assinaturas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clienteId: integer("cliente_id").notNull(),
  plano: text("plano").notNull().default(""),
  valor: real("valor").notNull().default(0),
  status: text("status", { enum: ["Ativa", "Pendente", "Cancelada"] }).notNull().default("Ativa"),
  dataInicio: text("data_inicio").notNull().default(""),
  proximoVencimento: text("proximo_vencimento").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const pagamentos = sqliteTable("pagamentos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  clienteId: integer("cliente_id").notNull(),
  valor: real("valor").notNull().default(0),
  data: text("data").notNull().default(""),
  formaPagamento: text("forma_pagamento", {
    enum: ["PIX", "Cartão", "Dinheiro", "Boleto", "Outro"],
  })
    .notNull()
    .default("PIX"),
  descricao: text("descricao").notNull().default(""),
  // ID do recurso no Mercado Pago (preapproval:<id> ou payment:<id>) que
  // gerou este lançamento. Serve para o webhook não lançar o mesmo
  // pagamento duas vezes quando o Mercado Pago reenvia o aviso.
  mercadoPagoId: text("mercado_pago_id").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

// Pagamentos confirmados no Mercado Pago cujo e-mail do pagador não casa com
// nenhuma conta WiseMagic. Não viram cliente nem lançamento: ficam aqui para
// a dona conferir (o dinheiro entrou no Mercado Pago, mas não se sabe de quem
// é a conta) e apagar quando resolver.
export const pendencias = sqliteTable("pendencias", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull().default(""),
  valor: real("valor").notNull().default(0),
  data: text("data").notNull().default(""),
  formaPagamento: text("forma_pagamento", {
    enum: ["PIX", "Cartão", "Dinheiro", "Boleto", "Outro"],
  })
    .notNull()
    .default("Outro"),
  descricao: text("descricao").notNull().default(""),
  mercadoPagoId: text("mercado_pago_id").notNull().default(""),
  motivo: text("motivo").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const despesas = sqliteTable("despesas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  descricao: text("descricao").notNull().default(""),
  categoria: text("categoria").notNull().default(""),
  valor: real("valor").notNull().default(0),
  data: text("data").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const retiradas = sqliteTable("retiradas", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  descricao: text("descricao").notNull().default(""),
  valor: real("valor").notNull().default(0),
  data: text("data").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
