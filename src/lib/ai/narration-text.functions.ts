import { sessionTokenHeaders } from "../space-client";

export type GenerateSalesNarrationTextInput = {
  data: {
    /** Data URL da arte aplicada na caneca (a textura que o editor compõe). */
    imageDataUrl: string;
    /** Nome do produto, ex.: "Caneca de porcelana". */
    productLabel: string;
    tone: "alegre" | "suave" | "comercial";
  };
};

export type GenerateSalesNarrationTextResult =
  | { ok: true; text: string }
  | { ok: false; message: string };

const MAX_CHARS = 600;

/** Reduz a arte para caber no envio (no máximo 768 px de lado, JPEG). */
function downscaleArt(imageDataUrl: string): Promise<{ mimeType: string; data: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 768;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        const width = Math.max(1, Math.round(img.naturalWidth * scale));
        const height = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("Canvas indisponível.");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
        const comma = dataUrl.indexOf(",");
        resolve({ mimeType: "image/jpeg", data: dataUrl.slice(comma + 1) });
      } catch (err) {
        reject(err);
      }
    };
    img.onerror = () => reject(new Error("Não consegui ler a imagem da arte."));
    img.src = imageDataUrl;
  });
}

function fitToLimit(text: string): string {
  const clean = text.trim().replace(/^["“]+|["”]+$/g, "").trim();
  if (clean.length <= MAX_CHARS) return clean;
  const cut = clean.slice(0, MAX_CHARS);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 200 ? cut.slice(0, lastSpace) : cut).trim();
}

/**
 * Pede para a IA OLHAR a arte da caneca e escrever o texto da narração de
 * venda a partir do que ela vê nela (tema, desenho, cores). Usa o endpoint
 * genérico de texto com visão do servidor (/api/gemini/generate-content),
 * com a chave do Gemini já salva no Admin API — nunca no cliente.
 */
export async function generateSalesNarrationText({
  data,
}: GenerateSalesNarrationTextInput): Promise<GenerateSalesNarrationTextResult> {
  try {
    const image = await downscaleArt(data.imageDataUrl);
    const toneText =
      data.tone === "alegre"
        ? "alegre e espontânea"
        : data.tone === "suave"
          ? "suave e carinhosa"
          : "comercial animada e empolgante";
    const prompt = [
      `Olhe com atenção a imagem da arte que vai estampada numa ${data.productLabel} personalizada.`,
      "Escreva um texto de narração de venda em português brasileiro, para um vídeo curto de divulgação, falando do que você VÊ na arte: o tema, os desenhos, as cores e o sentimento que ela passa.",
      "Se a arte for de cactos, fale de cactos, sertão e nordeste. Se for de flores, fale de flores. Descreva a arte de verdade, não invente outro tema.",
      `O tom é ${toneText}, como uma artesã falando com carinho para as clientes.`,
      "No máximo 600 caracteres. Escreva somente o texto da narração, sem aspas, sem título, sem explicações e sem hashtags.",
    ].join(" ");
    const res = await fetch("/api/gemini/generate-content", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...sessionTokenHeaders() },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: image.mimeType, data: image.data } }] }],
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        ok: false,
        message:
          err.error?.message ||
          err.message ||
          "A IA não conseguiu criar o texto agora. Confira a chave do Gemini no Admin API e tente de novo.",
      };
    }
    const result = await res.json();
    const rawText =
      result.text ||
      result.candidates?.[0]?.content?.parts?.map((part: any) => part.text || "").join("") ||
      "";
    const text = fitToLimit(String(rawText || ""));
    if (!text) {
      return { ok: false, message: "A IA não retornou um texto. Tente de novo." };
    }
    return { ok: true, text };
  } catch {
    return {
      ok: false,
      message: "Não foi possível conectar com a IA agora. Confira a conexão e tente novamente.",
    };
  }
}
