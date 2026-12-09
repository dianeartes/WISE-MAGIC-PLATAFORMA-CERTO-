// Importa no Precifiq Artes os materiais calculados no Magic Costura.
//
// O Costura grava a entrega na chave PRECIFIQ_IMPORT_KEY (ver
// src/lib/precifiq-handoff.ts) e abre o Precifiq. Aqui a entrega vira um
// produto novo, com os materiais como componentes, nas quantidades certas
// (já multiplicadas pela quantidade de peças do lote).
//
// Preço: o Costura não tem valor, então o preço unitário fica para a pessoa
// preencher no produto. Se o material já existir no Precifiq com preço, o
// preço que já está lá é aproveitado; se não existir, o componente chega
// com preço zero e a pessoa preenche no próprio produto.

import { supabase } from "../integrations/supabase/client";
import {
  PRECIFIQ_IMPORT_KEY,
  normalizarNomeMaterial,
  type ImportacaoDoCostura,
  type MaterialDoCostura,
} from "@/lib/precifiq-handoff";

const db = supabase as any;

export { PRECIFIQ_IMPORT_KEY };
export type { ImportacaoDoCostura, MaterialDoCostura };

function slugMaterial(nome: string): string {
  return (
    normalizarNomeMaterial(nome)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "material"
  );
}

function validarImportacao(raw: unknown): ImportacaoDoCostura | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Partial<ImportacaoDoCostura>;
  if (p.origem !== "magic-costura") return null;
  if (typeof p.produtoNome !== "string" || !p.produtoNome.trim()) return null;
  if (!Array.isArray(p.materiais)) return null;
  const materiais: MaterialDoCostura[] = [];
  for (const m of p.materiais) {
    if (!m || typeof m !== "object") continue;
    const item = m as Partial<MaterialDoCostura>;
    const nome = typeof item.nome === "string" ? item.nome.trim() : "";
    const quantidade = Number(item.quantidade);
    const unidade = typeof item.unidade === "string" ? item.unidade.trim() : "";
    if (!nome || !Number.isFinite(quantidade) || quantidade <= 0 || !unidade) continue;
    materiais.push({ nome, quantidade, unidade });
  }
  if (materiais.length === 0) return null;
  return {
    origem: "magic-costura",
    produtoNome: p.produtoNome.trim(),
    quantidadePecas: Number(p.quantidadePecas) > 0 ? Math.round(Number(p.quantidadePecas)) : 1,
    email: typeof p.email === "string" ? p.email : undefined,
    criadoEm: typeof p.criadoEm === "string" ? p.criadoEm : "",
    materiais,
  };
}

/** Lê a entrega pendente do Costura, sem apagar (apaga só depois de importar). */
export function lerImportacaoPendente(): ImportacaoDoCostura | null {
  try {
    const raw = window.localStorage.getItem(PRECIFIQ_IMPORT_KEY);
    if (!raw) return null;
    return validarImportacao(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** Apaga a entrega pendente do Costura (depois de importar ou descartar). */
export function descartarImportacaoPendente(): void {
  try {
    window.localStorage.removeItem(PRECIFIQ_IMPORT_KEY);
  } catch {
    // Sem armazenamento, nada a apagar.
  }
}

export type ImportacaoResultado = {
  produto: any;
  /** Quantos materiais já tinham preço no Precifiq e foram aproveitados. */
  comPreco: number;
  /** Quantos materiais chegaram sem preço (a pessoa preenche no produto). */
  semPreco: number;
};

/**
 * Cria o produto no Precifiq com os materiais do Costura como componentes.
 * Os materiais vão para os dados da conta logada (o cliente local do
 * Precifiq já separa as tabelas por conta). Se a entrega for de outra
 * conta, devolve null e nada é importado.
 */
export async function importarDoCostura(
  payload: ImportacaoDoCostura,
): Promise<ImportacaoResultado | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // Separação por cliente (PR #19): a entrega só entra nos dados da conta
  // que calculou a peça. Se a conta logada for outra, descarta sem importar.
  if (payload.email && user.email && payload.email.toLowerCase() !== user.email.toLowerCase()) {
    return null;
  }

  const { data: materiais, error } = await supabase
    .from("materiais")
    .select("id, nome, tipo, custo_calculado, unidade")
    .eq("user_id", user.id);
  if (error) throw error;

  const porNome = new Map<string, any>();
  for (const m of materiais || []) porNome.set(normalizarNomeMaterial(String(m.nome || "")), m);

  let comPreco = 0;
  const componentes = payload.materiais.map((item, i) => {
    const existente = porNome.get(normalizarNomeMaterial(item.nome));
    const custoUnitario = existente ? Number(existente.custo_calculado) || 0 : 0;
    if (existente) comPreco += 1;
    return {
      id: Date.now() + i,
      materialId: existente ? String(existente.id) : `costura-${slugMaterial(item.nome)}`,
      materialNome: item.nome,
      quantidade: item.quantidade,
      unidade: item.unidade,
      custoUnitario,
      custoTotal: item.quantidade * custoUnitario,
    };
  });
  const custoTotal = componentes.reduce((acc, c) => acc + c.custoTotal, 0);

  const { data, error: insertError } = await db
    .from("produtos")
    .insert({
      id: crypto.randomUUID(),
      user_id: user.id,
      nome: payload.produtoNome,
      descricao: `Do Magic Costura: materiais de ${payload.quantidadePecas} peça(s) — coloque o preço de cada material para precificar.`,
      horas_prod: 0,
      comprimento: 0,
      largura: 0,
      altura: 0,
      peso: 0,
      foto_url: "",
      componentes,
      custo_total: custoTotal,
    })
    .select("*")
    .single();
  if (insertError) throw insertError;

  return { produto: data, comPreco, semPreco: componentes.length - comPreco };
}
