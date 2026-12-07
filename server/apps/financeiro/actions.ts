import { defineAction, z, type ActionsModule } from "../../space-compat";
import { asc, desc, eq } from "../../space-compat";
import * as schema from "./schema";

const dataStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");

const clienteOut = z.object({
  id: z.number(),
  nome: z.string(),
  email: z.string(),
  telefone: z.string(),
  plano: z.string(),
  status: z.string(),
  data_nascimento: z.string(),
});

const assinaturaOut = z.object({
  id: z.number(),
  cliente_id: z.number(),
  cliente_nome: z.string(),
  cliente_email: z.string(),
  cliente_telefone: z.string(),
  plano: z.string(),
  valor: z.number(),
  status: z.string(),
  data_inicio: z.string(),
  proximo_vencimento: z.string(),
});

const pagamentoOut = z.object({
  id: z.number(),
  cliente_id: z.number(),
  cliente_nome: z.string(),
  valor: z.number(),
  data: z.string(),
  forma_pagamento: z.string(),
  descricao: z.string(),
});

const pendenciaOut = z.object({
  id: z.number(),
  email: z.string(),
  valor: z.number(),
  data: z.string(),
  forma_pagamento: z.string(),
  descricao: z.string(),
  motivo: z.string(),
});

const despesaOut = z.object({
  id: z.number(),
  descricao: z.string(),
  categoria: z.string(),
  valor: z.number(),
  data: z.string(),
});

const retiradaOut = z.object({
  id: z.number(),
  descricao: z.string(),
  valor: z.number(),
  data: z.string(),
});

const okResponse = z.object({ ok: z.literal(true) });

export const Actions = {
  getAll: defineAction({
    description:
      "Retorna todos os clientes, assinaturas, pagamentos, despesas e retiradas do financeiro para montar o dashboard e as listagens.",
    request: z.object({}),
    response: z.object({
      clientes: z.array(clienteOut),
      assinaturas: z.array(assinaturaOut),
      pagamentos: z.array(pagamentoOut),
      despesas: z.array(despesaOut),
      retiradas: z.array(retiradaOut),
      pendencias: z.array(pendenciaOut),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const clientes = await db.select().from(schema.clientes).orderBy(asc(schema.clientes.nome));
      const nomePorId = new Map(clientes.map((c) => [c.id, c.nome]));
      const clientePorId = new Map(clientes.map((c) => [c.id, c]));
      const assinaturas = await db
        .select()
        .from(schema.assinaturas)
        .orderBy(asc(schema.assinaturas.proximoVencimento));
      const pagamentos = await db
        .select()
        .from(schema.pagamentos)
        .orderBy(desc(schema.pagamentos.data), desc(schema.pagamentos.id));
      const despesas = await db
        .select()
        .from(schema.despesas)
        .orderBy(desc(schema.despesas.data), desc(schema.despesas.id));
      const retiradas = await db
        .select()
        .from(schema.retiradas)
        .orderBy(desc(schema.retiradas.data), desc(schema.retiradas.id));
      const pendencias = await db
        .select()
        .from(schema.pendencias)
        .orderBy(desc(schema.pendencias.createdAt));
      // Vencida é derivada na leitura, sem reescrever dados: assinatura Ativa
      // com o vencimento já passado aparece como vencida no dashboard, para
      // não parecer ativa quem não pagou a renovação.
      const hoje = new Date().toISOString().slice(0, 10);
      return {
        clientes: clientes.map((c) => ({
          id: c.id,
          nome: c.nome,
          email: c.email,
          telefone: c.telefone,
          plano: c.plano,
          status: c.status,
          data_nascimento: c.dataNascimento,
        })),
        assinaturas: assinaturas.map((a) => ({
          id: a.id,
          cliente_id: a.clienteId,
          cliente_nome: nomePorId.get(a.clienteId) ?? "Cliente removido",
          cliente_email: clientePorId.get(a.clienteId)?.email ?? "",
          cliente_telefone: clientePorId.get(a.clienteId)?.telefone ?? "",
          plano: a.plano,
          valor: a.valor,
          status:
            a.status === "Ativa" && a.proximoVencimento && a.proximoVencimento < hoje
              ? "Vencida"
              : a.status,
          data_inicio: a.dataInicio,
          proximo_vencimento: a.proximoVencimento,
        })),
        pagamentos: pagamentos.map((p) => ({
          id: p.id,
          cliente_id: p.clienteId,
          cliente_nome: nomePorId.get(p.clienteId) ?? "Cliente removido",
          valor: p.valor,
          data: p.data,
          forma_pagamento: p.formaPagamento,
          descricao: p.descricao,
        })),
        despesas: despesas.map((d) => ({
          id: d.id,
          descricao: d.descricao,
          categoria: d.categoria,
          valor: d.valor,
          data: d.data,
        })),
        retiradas: retiradas.map((r) => ({
          id: r.id,
          descricao: r.descricao,
          valor: r.valor,
          data: r.data,
        })),
        pendencias: pendencias.map((p) => ({
          id: p.id,
          email: p.email,
          valor: p.valor,
          data: p.data,
          forma_pagamento: p.formaPagamento,
          descricao: p.descricao,
          motivo: p.motivo,
        })),
      };
    },
  }),

  saveCliente: defineAction({
    description: "Cadastra um novo cliente ou atualiza um cliente existente (nome, contato, plano, status e data de nascimento).",
    request: z.object({
      id: z.number().int().positive().optional(),
      nome: z.string().trim().min(1, "Informe o nome da cliente").max(120),
      email: z.string().trim().max(120).default(""),
      telefone: z.string().trim().max(30).default(""),
      plano: z.string().trim().max(60).default(""),
      status: z.enum(["Ativo", "Inativo"]).default("Ativo"),
      data_nascimento: z.union([dataStr, z.literal("")]).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        nome: args.nome,
        email: args.email,
        telefone: args.telefone,
        plano: args.plano,
        status: args.status,
        dataNascimento: args.data_nascimento,
      };
      if (args.id) {
        await db.update(schema.clientes).set(values).where(eq(schema.clientes.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const inserted = await db
        .insert(schema.clientes)
        .values(values)
        .returning({ id: schema.clientes.id });
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível salvar a cliente.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteCliente: defineAction({
    description: "Exclui uma cliente; bloqueia se ela tiver assinaturas ou pagamentos lançados.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      const ass = await db
        .select({ id: schema.assinaturas.id })
        .from(schema.assinaturas)
        .where(eq(schema.assinaturas.clienteId, args.id))
        .limit(1);
      const pag = await db
        .select({ id: schema.pagamentos.id })
        .from(schema.pagamentos)
        .where(eq(schema.pagamentos.clienteId, args.id))
        .limit(1);
      if (ass.length > 0 || pag.length > 0) {
        throw new Error(
          "Esta cliente tem assinaturas ou pagamentos lançados. Exclua esses lançamentos antes de excluir a cliente.",
        );
      }
      await db.delete(schema.clientes).where(eq(schema.clientes.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveAssinatura: defineAction({
    description: "Cadastra ou atualiza uma assinatura de uma cliente (plano, valor, status, início e próximo vencimento).",
    request: z.object({
      id: z.number().int().positive().optional(),
      cliente_id: z.number().int().positive(),
      plano: z.string().trim().max(60).default(""),
      valor: z.number().min(0).max(1000000),
      status: z.enum(["Ativa", "Pendente", "Cancelada"]).default("Ativa"),
      data_inicio: z.union([dataStr, z.literal("")]).default(""),
      proximo_vencimento: dataStr,
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        clienteId: args.cliente_id,
        plano: args.plano,
        valor: args.valor,
        status: args.status,
        dataInicio: args.data_inicio,
        proximoVencimento: args.proximo_vencimento,
      };
      if (args.id) {
        await db.update(schema.assinaturas).set(values).where(eq(schema.assinaturas.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const inserted = await db
        .insert(schema.assinaturas)
        .values(values)
        .returning({ id: schema.assinaturas.id });
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível salvar a assinatura.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteAssinatura: defineAction({
    description: "Exclui uma assinatura.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.assinaturas).where(eq(schema.assinaturas.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  savePagamento: defineAction({
    description: "Lança ou atualiza um pagamento recebido de uma cliente (valor, data e forma de pagamento).",
    request: z.object({
      id: z.number().int().positive().optional(),
      cliente_id: z.number().int().positive(),
      valor: z.number().min(0.01, "Informe o valor do pagamento").max(1000000),
      data: dataStr,
      forma_pagamento: z.enum(["PIX", "Cartão", "Dinheiro", "Boleto", "Outro"]).default("PIX"),
      descricao: z.string().trim().max(200).default(""),
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        clienteId: args.cliente_id,
        valor: args.valor,
        data: args.data,
        formaPagamento: args.forma_pagamento,
        descricao: args.descricao,
      };
      if (args.id) {
        await db.update(schema.pagamentos).set(values).where(eq(schema.pagamentos.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const inserted = await db
        .insert(schema.pagamentos)
        .values(values)
        .returning({ id: schema.pagamentos.id });
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível salvar o pagamento.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deletePagamento: defineAction({
    description: "Exclui um pagamento lançado.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.pagamentos).where(eq(schema.pagamentos.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveDespesa: defineAction({
    description: "Lança ou atualiza uma despesa (descrição, categoria, valor e data).",
    request: z.object({
      id: z.number().int().positive().optional(),
      descricao: z.string().trim().min(1, "Descreva a despesa").max(200),
      categoria: z.string().trim().max(60).default(""),
      valor: z.number().min(0.01, "Informe o valor da despesa").max(1000000),
      data: dataStr,
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = {
        descricao: args.descricao,
        categoria: args.categoria,
        valor: args.valor,
        data: args.data,
      };
      if (args.id) {
        await db.update(schema.despesas).set(values).where(eq(schema.despesas.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const inserted = await db
        .insert(schema.despesas)
        .values(values)
        .returning({ id: schema.despesas.id });
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível salvar a despesa.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteDespesa: defineAction({
    description: "Exclui uma despesa lançada.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.despesas).where(eq(schema.despesas.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  saveRetirada: defineAction({
    description: "Lança ou atualiza uma retirada do caixa (descrição, valor e data).",
    request: z.object({
      id: z.number().int().positive().optional(),
      descricao: z.string().trim().max(200).default(""),
      valor: z.number().min(0.01, "Informe o valor da retirada").max(1000000),
      data: dataStr,
    }),
    response: z.object({ id: z.number() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const values = { descricao: args.descricao, valor: args.valor, data: args.data };
      if (args.id) {
        await db.update(schema.retiradas).set(values).where(eq(schema.retiradas.id, args.id));
        ctx.invalidateQueries();
        return { id: args.id };
      }
      const inserted = await db
        .insert(schema.retiradas)
        .values(values)
        .returning({ id: schema.retiradas.id });
      const row = inserted[0];
      if (!row) throw new Error("Não foi possível salvar a retirada.");
      ctx.invalidateQueries();
      return { id: row.id };
    },
  }),

  deleteRetirada: defineAction({
    description: "Exclui uma retirada lançada.",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.retiradas).where(eq(schema.retiradas.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),

  deletePendencia: defineAction({
    description:
      "Apaga uma pendência de pagamento sem conta, depois que a dona conferiu e resolveu (criou a conta ou conferiu no Mercado Pago).",
    request: z.object({ id: z.number().int().positive() }),
    response: okResponse,
    async handler(ctx, args): Promise<z.infer<typeof okResponse>> {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.pendencias).where(eq(schema.pendencias.id, args.id));
      ctx.invalidateQueries();
      return { ok: true as const };
    },
  }),
} satisfies ActionsModule;
