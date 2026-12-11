import { addAssetFromBlob, getAssetBlob } from "./assets";
import type { StoredAsset } from "./types";

/** Textos curtos para o botão enquanto o fundo é removido. */
export function shortBgStage(stage: string): string {
  if (stage.includes("Carregando modelo")) return "Carregando modelo…";
  if (stage.includes("Detectando silhueta")) return "Detectando silhueta…";
  if (stage.includes("Refinando")) return "Refinando…";
  if (stage.includes("Isolando")) return "Removendo fundo…";
  if (/estúdio/i.test(stage)) return "Tentando outro método…";
  return "Removendo fundo…";
}

/**
 * Remove o fundo da imagem de um asset e grava o resultado como asset novo.
 * O motor é importado na hora (dynamic import) para o onnxruntime-web, que
 * é pesado, só entrar no pacote quando a artesã apertar o botão.
 * Devolve o asset novo; o resultado tem as mesmas dimensões da original,
 * então a imagem sem fundo cai no mesmo lugar e tamanho.
 */
export async function removeBackgroundFromAsset(
  assetId: string,
  name: string,
  onProgress?: (stage: string) => void,
): Promise<StoredAsset> {
  const blob = await getAssetBlob(assetId);
  if (!blob) throw new Error("Não encontrei a imagem original.");
  const { removeBackground } = await import("@/components/remove-fundo/engine");
  const result = await removeBackground(blob, onProgress);
  return addAssetFromBlob(result.blob, `${name} (sem fundo)`);
}
