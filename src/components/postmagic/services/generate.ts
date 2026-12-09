// Geração pelo SERVIDOR com a chave do Gemini já salva no Admin API.
// Nada de chave no cliente: as chamadas vão para /api/gemini/*, no mesmo
// padrão do Impulso Criativo, da Fábrica de Criativo e do Thumbnail.
// (Portado do POSTMAGIC AI do Google Flow: lá tudo usava o SDK do Flow,
// que não existe na WiseMagic.)
import { sessionTokenHeaders } from '../../../lib/space-client.ts';
import type { Product } from '../types.ts';

export type ImagePart = {
  inlineData: { mimeType: string; data: string };
};

/** Partes de imagem de referência do produto (foto principal + ângulos extras). */
export function productReferenceParts(product: Product): ImagePart[] {
  const parts: ImagePart[] = [
    { inlineData: { mimeType: product.originalMimeType, data: product.originalBase64 } },
  ];
  if (product.additionalReferences && product.additionalReferences.length > 0) {
    for (const ref of product.additionalReferences) {
      if (ref.base64) {
        parts.push({ inlineData: { mimeType: ref.mimeType, data: ref.base64 } });
      }
    }
  }
  return parts;
}

/** Separa uma data URL em base64 + mimeType. */
export function splitDataUrl(dataUrl: string): { base64: string; mimeType: string } {
  const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
  if (match) return { mimeType: match[1], base64: match[2] };
  return { mimeType: 'image/png', base64: dataUrl };
}

// Extrai a mensagem de erro do servidor em pt-BR (o erro vem como string).
export async function readServerError(response: Response): Promise<string> {
  let message = response.statusText || `Erro ${response.status}`;
  try {
    const data = await response.json();
    if (typeof data.error === 'string' && data.error) message = data.error;
    else if (data.error && data.error.message) message = data.error.message;
    else if (data.message) message = data.message;
  } catch {
    /* mantém a mensagem padrão */
  }
  return message;
}

/** Extrai base64 + mimeType de uma resposta do /api/gemini/generate-image. */
function extractImageFromResponse(result: any): { base64: string; mimeType: string } | null {
  if (result.imageUrl) {
    return splitDataUrl(result.imageUrl);
  }
  if (result.predictions && result.predictions[0]?.bytesBase64Encoded) {
    return {
      base64: result.predictions[0].bytesBase64Encoded,
      mimeType: result.predictions[0].mimeType || 'image/jpeg',
    };
  }
  const imagePart = result?.candidates?.[0]?.content?.parts?.find((part: any) => part.inlineData);
  if (imagePart) {
    return {
      base64: imagePart.inlineData.data,
      mimeType: imagePart.inlineData.mimeType || 'image/jpeg',
    };
  }
  return null;
}

/**
 * Geração de 1 imagem via servidor (login + Premium, chave só no servidor).
 * Devolve base64 + mimeType. Nunca devolve a foto enviada como se fosse
 * gerada: se a IA não retornar imagem, lança erro em pt-BR.
 */
export async function generateImageViaServer(
  prompt: string,
  imageParts: ImagePart[],
  aspectRatio: string,
  retries = 1,
): Promise<{ base64: string; mimeType: string }> {
  const payload = { prompt, imageParts, aspectRatio };
  let lastError = '';
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch('/api/gemini/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const message = await readServerError(response);
        if (response.status === 429 || response.status >= 500) {
          lastError = message;
          await new Promise((r) => setTimeout(r, 2000));
          continue;
        }
        throw new Error(message);
      }
      const result = await response.json();
      const image = extractImageFromResponse(result);
      if (image) return image;
      throw new Error('A IA não retornou a imagem. Tente gerar novamente.');
    } catch (err: any) {
      lastError = err?.message || 'Falha na geração.';
      if (attempt === retries) throw new Error(lastError);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error(lastError || 'Falha na geração.');
}

/** Texto via servidor (análise de produto, roteiros, legendas). */
export async function generateTextViaServer(
  prompt: string,
  opts: { image?: { data: string; mimeType: string }; systemInstruction?: string; asJson?: boolean } = {},
): Promise<string> {
  const body: any = { prompt, systemInstruction: opts.systemInstruction };
  if (opts.image) body.image = opts.image;
  if (opts.asJson) body.generationConfig = { responseMimeType: 'application/json' };
  const response = await fetch('/api/gemini/generate-content', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await readServerError(response));
  const data = await response.json();
  const text =
    (typeof data?.text === 'string' && data.text) ||
    data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') ||
    '';
  if (!text) throw new Error('A IA não retornou o texto. Tente gerar novamente.');
  return text;
}

/** Baixa um base64 no navegador (substitui o Flow.download do Flow). */
export function downloadBase64(base64: string, mimeType: string, filename: string): void {
  const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Comprime uma imagem base64 para caber no localStorage (mesmo padrão do
 * Precifiq Artes, PR #60): no máximo 1024 px, JPEG 0.82. Se a compressão
 * falhar ou ficar maior que o original, devolve o original.
 */
export async function compressImageBase64(base64: string, mimeType: string): Promise<string> {
  try {
    const dataUrl = `data:${mimeType};base64,${base64}`;
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
      image.src = dataUrl;
    });
    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    if (scale >= 1 && mimeType === 'image/jpeg') return base64;
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return base64;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const compressed = canvas.toDataURL('image/jpeg', 0.82).split(',')[1];
    return compressed.length < base64.length ? compressed : base64;
  } catch {
    return base64;
  }
}
