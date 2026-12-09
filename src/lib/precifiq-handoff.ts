// Contrato da entrega do Magic Costura para o Precifiq Artes.
//
// O Costura só calcula QUANTIDADE de material (por peça e por lote) — preço
// não entra no cálculo. Quando a pessoa quer precificar a peça, o Costura
// grava esta entrega numa chave do localStorage e abre o Precifiq Artes;
// o Precifiq lê a chave ao abrir e cria o produto com os materiais, nas
// quantidades certas, para a pessoa só colocar o preço de cada material.
// A chave é consumida uma única vez: depois de lida, o Precifiq apaga.
//
// Separação por cliente (PR #19): o Precifiq guarda tudo no navegador,
// separado por conta, então a entrega só entra nos dados da conta que
// calculou a peça — o e-mail da entrega tem que ser o da conta logada.

export const PRECIFIQ_IMPORT_KEY = "precifiq_importar_do_costura";

export type MaterialDoCostura = {
  /** Nome do material como está na peça (ex.: "Viés de gorgurão"). */
  nome: string;
  /** Quantidade total do lote (gasto por peça × quantidade de peças). */
  quantidade: number;
  /** Unidade do Costura (ex.: "m", "cm", "un", "folhas"). */
  unidade: string;
};

export type ImportacaoDoCostura = {
  origem: "magic-costura";
  /** Nome do produto que vai ser criado no Precifiq (peça + lote). */
  produtoNome: string;
  /** Quantidade de peças do lote calculado no Costura. */
  quantidadePecas: number;
  /** E-mail da conta logada: o Precifiq só importa se for a mesma conta. */
  email?: string;
  criadoEm: string;
  materiais: MaterialDoCostura[];
};

/** Nome normalizado para comparar materiais (ignora maiúsculas e espaços). */
export function normalizarNomeMaterial(nome: string): string {
  return nome.trim().toLowerCase();
}
