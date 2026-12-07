// ---------------------------------------------------------------------------
// Proteção da API de imagens (Gemini) — WiseMagic.
//
// A chave do Gemini é um alvo: uma vez vazada ou usada sem freio, alguém
// pode gastar a cota da dona em minutos (já aconteceu antes e ela teve que
// bloquear a chave). Por isso TODA chamada de IA passa por aqui:
//
// 1. Limite por usuário e por dia: no máximo 30 gerações de imagem e 60
//    chamadas de texto por conta, por dia. Passou disso, 429 em português.
//    O limite é por usuário logado (não por IP), em memória — reiniciar o
//    servidor zera a contagem do dia. Uso normal de artesã nunca chega
//    perto disso; um robô ou uma sessão roubada é barrado rápido.
// 2. Limite de tamanho do que é enviado: prompt e imagens com teto, para
//    ninguém mandar um corpo gigante e travar o servidor.
// 3. Registro de uso: cada chamada anota quem, qual rota, quando e se deu
//    certo — SEM anotar a chave, o prompt e nem o conteúdo da imagem.
//
// O guarda de sessão + assinatura (requirePremium) já roda antes, no
// apiRouter: aqui req.user já está preenchido. Sem usuário, 401.
// ---------------------------------------------------------------------------
import type { NextFunction, Request, Response } from "express";
import type { AuthedRequest } from "./session";

export type GeminiKind = "image" | "text";

/** Gerações de imagem por usuário, por dia. */
export const GEMINI_IMAGE_LIMIT_PER_DAY = 30;
/** Chamadas de texto por usuário, por dia. */
export const GEMINI_TEXT_LIMIT_PER_DAY = 60;

/** Teto do corpo (JSON) enviado numa chamada de IA com imagem. */
const MAX_IMAGE_BODY_CHARS = 15_000_000; // ~15 MB (foto base64)
/** Teto do corpo (JSON) enviado numa chamada de IA só de texto. */
const MAX_TEXT_BODY_CHARS = 200_000;
/** Teto do texto do prompt somado em uma chamada. */
const MAX_PROMPT_CHARS = 20_000;

interface Counter {
  count: number;
  resetAt: number; // fim do dia (UTC)
}

const counters = new Map<string, Counter>();

function endOfTodayUtc(): number {
  const now = new Date();
  const end = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
  );
  return end;
}

function todayKey(email: string, kind: GeminiKind): string {
  const d = new Date().toISOString().slice(0, 10); // AAAA-MM-DD (UTC)
  return `${email.toLowerCase()}|${kind}|${d}`;
}

function limitFor(kind: GeminiKind): number {
  return kind === "image"
    ? GEMINI_IMAGE_LIMIT_PER_DAY
    : GEMINI_TEXT_LIMIT_PER_DAY;
}

/**
 * Freio de uso da IA: exige usuário logado, conta as chamadas do dia e
 * barra com 429 quando passa do limite. Também registra cada chamada
 * (usuário, rota, resultado) sem guardar chave, prompt ou imagem.
 */
export function geminiRateLimit(kind: GeminiKind) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      res.status(401).json({
        ok: false,
        error: "Entre na sua conta para continuar.",
      });
      return;
    }

    const key = todayKey(user.email, kind);
    const now = Date.now();
    if (counters.size > 5000) {
      for (const [k, v] of counters) if (now > v.resetAt) counters.delete(k);
    }
    let rec = counters.get(key);
    if (!rec || now > rec.resetAt) {
      rec = { count: 0, resetAt: endOfTodayUtc() };
      counters.set(key, rec);
    }
    rec.count += 1;

    // Registra o uso quando a resposta termina (com o status final).
    res.on("finish", () => {
      const ok = res.statusCode >= 200 && res.statusCode < 300;
      console.log(
        `[IA] ${new Date().toISOString()} ${user.email} ${req.method} ${req.path} ${kind} ${rec.count}/${limitFor(kind)} ${ok ? "ok" : `erro ${res.statusCode}`}`,
      );
    });

    if (rec.count > limitFor(kind)) {
      const what =
        kind === "image"
          ? "gerações de imagem"
          : "chamadas de texto com IA";
      res.status(429).json({
        ok: false,
        error: `Você atingiu o limite de hoje (${limitFor(kind)} ${what} por dia). Tente de novo amanhã.`,
      });
      return;
    }
    next();
  };
}

/** Soma o tamanho de todos os textos ("text") dentro de um corpo JSON. */
function totalTextChars(value: unknown, acc = 0): number {
  if (typeof value === "string") return acc + value.length;
  if (Array.isArray(value)) {
    return value.reduce((n, v) => totalTextChars(v, n), acc);
  }
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).reduce(
      (n, [k, v]) =>
        k === "text" || k === "prompt" ? totalTextChars(v, n) : n,
      acc,
    );
  }
  return acc;
}

/**
 * Teto do que pode ser enviado numa chamada de IA: corpo JSON e prompt
 * com tamanho máximo. Imagem em base64 muito grande é recusada com 400,
 * antes de chegar no Google.
 */
export function geminiPayloadLimit(kind: GeminiKind) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const body = (req as { body?: unknown }).body;
    const maxBody =
      kind === "image" ? MAX_IMAGE_BODY_CHARS : MAX_TEXT_BODY_CHARS;
    let size = 0;
    try {
      size = JSON.stringify(body ?? null).length;
    } catch {
      size = maxBody + 1;
    }
    if (size > maxBody) {
      res.status(400).json({
        ok: false,
        error:
          "O que foi enviado é grande demais para a IA. Use uma foto menor e tente de novo.",
      });
      return;
    }
    if (totalTextChars(body) > MAX_PROMPT_CHARS) {
      res.status(400).json({
        ok: false,
        error: "O texto enviado é longo demais para a IA. Encurte e tente de novo.",
      });
      return;
    }
    next();
  };
}
