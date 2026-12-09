// Análise visual de produto pela IA do servidor (mesmo prompt do Flow,
// só trocando o Flow.generate.text pelo /api/gemini/generate-content).
import { generateTextViaServer } from './generate.ts';
import type { ProductAnalysis } from '../types.ts';

/**
 * Prompt para análise visual de produto via servidor com a imagem em base64.
 */
export async function analyzeProductImage(base64: string, mimeType: string): Promise<ProductAnalysis> {
  const systemInstruction = `Você é um especialista em fotografia publicitária e análise visual de produtos para e-commerce e marketing.
Análise a imagem do produto fornecida e retorne estritamente um JSON válido com os seguintes campos em português do Brasil:
{
  "productType": "tipo do produto (ex: Bolsa de Couro, Tênis Esportivo, Perfume, Caneca, etc)",
  "format": "formato físico ou silhueta",
  "colors": ["cor predominante 1", "cor 2"],
  "materials": ["material perceptível 1", "material 2"],
  "textures": ["textura liso, acamurçado, brilhante, fosco, etc"],
  "prints": ["estampas, padrões ou sem estampa"],
  "finishings": ["tipo de costura, borda, acabamento, metalizado, etc"],
  "details": ["zíper, fivela, rótulo, botão, alça, etc"],
  "visualFeatures": ["diferenciais visuais marcantes"],
  "usageWays": ["formas ou contextos ideais de uso"]
}
Retorne SOMENTE o JSON puro, sem marcações markdown de código.`;
  try {
    const text = await generateTextViaServer(
      'Analise detalhadamente este produto para fins de fotografia comercial.',
      { systemInstruction, image: { data: base64, mimeType } },
    );
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const data = JSON.parse(cleanText);
    return {
      productType: data.productType || 'Produto Comercial',
      format: data.format || 'Padrão',
      colors: Array.isArray(data.colors) ? data.colors : ['Multicor'],
      materials: Array.isArray(data.materials) ? data.materials : ['Material Sintético'],
      textures: Array.isArray(data.textures) ? data.textures : ['Textura Padrão'],
      prints: Array.isArray(data.prints) ? data.prints : ['Sem Estampa'],
      finishings: Array.isArray(data.finishings) ? data.finishings : ['Acabamento Fino'],
      details: Array.isArray(data.details) ? data.details : ['Detalhes Originais'],
      visualFeatures: Array.isArray(data.visualFeatures) ? data.visualFeatures : ['Design Exclusivo'],
      usageWays: Array.isArray(data.usageWays) ? data.usageWays : ['Uso Geral'],
    };
  } catch (err) {
    console.warn('Falha na análise automática de IA, utilizando análise estimada:', err);
    return {
      productType: 'Produto Comercial',
      format: 'Padrão',
      colors: ['Cores Originais'],
      materials: ['Material de Qualidade'],
      textures: ['Fosco / Brilhante'],
      prints: ['Desenho Original'],
      finishings: ['Costuras e Acabamentos Finais'],
      details: ['Elementos do Produto Original'],
      visualFeatures: ['Identidade Visual Marcante'],
      usageWays: ['Uso Comercial e Publicitário'],
    };
  }
}
