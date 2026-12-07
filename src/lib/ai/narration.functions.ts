import { sessionTokenHeaders } from "../space-client";
export type GenerateNarrationInput = {
  data: {
    text: string;
    voice: "Kore" | "Puck";
    tone: "alegre" | "suave" | "comercial";
  };
};

export type GenerateNarrationResult =
  | { ok: true; audioBase64: string }
  | { ok: false; message: string };

export async function generateNarration({ data }: GenerateNarrationInput): Promise<GenerateNarrationResult> {
  try {
    const res = await fetch("/api/ai/narration", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...sessionTokenHeaders() },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        ok: false,
        message: err.message || "Configure a chave GEMINI_API_KEY nos segredos do projeto para baixar narrações com IA.",
      };
    }
    return (await res.json()) as GenerateNarrationResult;
  } catch {
    return {
      ok: false,
      message: "Falha ao conectar com o servidor. Use a opção de prévia no navegador.",
    };
  }
}
