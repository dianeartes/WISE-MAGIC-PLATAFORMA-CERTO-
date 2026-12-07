import { sessionTokenHeaders } from "../space-client";
export type GenerateSceneInput = {
  data: {
    style: "cozinha" | "madeira" | "natal" | "atelie" | "luxo";
    format: "feed" | "story";
    detail?: string;
  };
};

export type GenerateSceneResult =
  | { ok: true; dataUrl: string }
  | { ok: false; message: string };

export async function generateSceneBackground({ data }: GenerateSceneInput): Promise<GenerateSceneResult> {
  try {
    const res = await fetch("/api/ai/scene", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...sessionTokenHeaders() },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return {
        ok: false,
        message:
          err.message ||
          "A IA de cenários ainda não foi ativada. Você pode escolher um fundo pronto ou enviar uma foto do seu computador.",
      };
    }
    return (await res.json()) as GenerateSceneResult;
  } catch {
    return {
      ok: false,
      message: "Não foi possível conectar à IA agora. Confira a conexão e tente novamente.",
    };
  }
}
