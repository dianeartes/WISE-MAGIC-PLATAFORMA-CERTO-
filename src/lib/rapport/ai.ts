/** Preparação da opção 4. Nenhuma chave ou chamada a IA fica no navegador. */
export const AI_GENERATION_CONNECTED = false;

export const COMPOSITION_STYLES = [
  { id: "geometrico", label: "Geométrico" },
  { id: "organico", label: "Orgânico" },
  { id: "minimalista", label: "Minimalista" },
  { id: "texturizado", label: "Texturizado" },
  { id: "dinamico", label: "Dinâmico" },
] as const;

export const PATTERN_STYLES = [
  { id: "floral", label: "Floral" },
  { id: "xadrez", label: "Xadrez" },
  { id: "listrado", label: "Listrado" },
  { id: "poa", label: "Poá" },
  { id: "minimalista", label: "Minimalista" },
  { id: "delicado", label: "Delicado" },
  { id: "aleatorio", label: "Aleatório" },
] as const;

export type CompositionStyle = (typeof COMPOSITION_STYLES)[number]["id"];
export type PatternStyle = (typeof PATTERN_STYLES)[number]["id"];
export type ElementScale = "pequeno" | "medio" | "grande";
export type PatternDensity = "baixa" | "media" | "alta";

export interface AIStampRequest {
  originalElement: File;
  compositionStyle: CompositionStyle;
  patternStyle: PatternStyle;
  elementScale: ElementScale;
  density: PatternDensity;
  quantity: 3 | 4;
  seamless: true;
  preserveOriginalElement: true;
  coordinatedPalette: true;
}

export interface AIStampResult {
  id: string;
  name: string;
  /** Preferir URL do próprio app ou data URL para permitir exportação segura. */
  src: string;
}

/**
 * Ponto de integração futuro: criar uma rota segura no servidor e conectar a
 * API particular da Diane lá, nunca colocar a chave no frontend/GitHub.
 * Até lá, não simular resultados nem enviar a arte a nenhum serviço.
 */
export async function generateAIStamps(_request: AIStampRequest): Promise<AIStampResult[]> {
  void _request;
  throw new Error("IA_NAO_CONFIGURADA");
}
