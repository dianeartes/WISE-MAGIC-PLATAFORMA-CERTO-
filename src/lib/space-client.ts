// ---------------------------------------------------------------------------
// Camada cliente da portagem (substitui o @hatch/space-sdk/client).
//
// No espaço, `createActionClient<typeof Actions>` devolvia um objeto cujas
// chaves são as ações do servidor: `api.listPieces()` fazia POST para
// ./actions e devolvia o resultado da ação direto (ou rejeitava com Error).
// Aqui cada ação vira POST /api/<modulo>/<acao> e o proxy desempacota o
// envelope { success, data, invalidated } do servidor, mantendo a mesma
// forma de uso no código portado.
// ---------------------------------------------------------------------------
import { QueryClient } from "@tanstack/react-query";
import type { z } from "zod";

/** Um único QueryClient para todos os aplicativos portados. */
export const queryClient = new QueryClient();

export type ActionClient<TActions> = {
  [K in keyof TActions]: TActions[K] extends {
    request: infer R;
    response: infer S;
  }
    ? R extends z.ZodTypeAny
      ? S extends z.ZodTypeAny
        ? (input?: z.infer<R>) => Promise<z.infer<S>>
        : never
      : never
    : never;
};

/** Tipo do resultado de uma ação: ApiResponse<typeof api, "listPieces">. */
export type ApiResponse<TClient, K extends keyof TClient> =
  TClient[K] extends (...args: never[]) => Promise<infer R> ? R : never;

/** Tipo do argumento de uma ação: ApiRequest<typeof api, "createPiece">. */
export type ApiRequest<TClient, K extends keyof TClient> =
  TClient[K] extends (input: infer I, ...args: never[]) => unknown ? I : never;

type FailureHandler = (error: Error) => void;
let failureHandler: FailureHandler | null = null;

/**
 * Chave do token da sessão no localStorage (a mesma que AuthContext lê e
 * escreve). O servidor confere o token em toda ação (server/session.ts).
 */
export const SESSION_TOKEN_KEY = "wisemesk_session";

/** E-mail da conta logada, guardado para o Meu Ateliê saber de quem são os
 * dados sem depender de um id fixo (veja src/meu-atelie/api.ts). */
export const ACCOUNT_EMAIL_KEY = "wisemagic_account_email";

export function readSessionToken(): string | null {
  try {
    return localStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Cabeçalho de sessão para os fetch diretos (fora das actions). */
export function sessionTokenHeaders(): Record<string, string> {
  const token = readSessionToken();
  return token ? { "x-session-token": token } : {};
}

/**
 * No espaço, registr ava um aviso global para falhas de ações (ex.: um
 * toast "não foi possível salvar"). Aqui o proxy chama o handler registrado
 * antes de rejeitar a promise, com o mesmo efeito.
 */
export function setFailureNoticeText(handler: FailureHandler): void {
  failureHandler = handler;
}

/** Lê um arquivo do usuário e devolve base64 + mime (upload via JSON). */
export async function fileToBase64(file: File): Promise<{
  dataBase64: string;
  mimeType: string;
}> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
    reader.readAsDataURL(file);
  });
  const dataBase64 = dataUrl.split(",", 2)[1] ?? "";
  return { dataBase64, mimeType: file.type || "application/octet-stream" };
}

export function createActionClient<TActions extends Record<string, unknown>>(
  basePath: string,
): ActionClient<TActions> {
  const handler: ProxyHandler<Record<string, unknown>> = {
    get(_target, action) {
      if (typeof action !== "string") return undefined;
      return async (input?: unknown) => {
        let body: unknown;
        let res: Response;
        try {
          // A sessão vai em toda chamada: o servidor confere o token e a
          // assinatura antes de rodar a ação (server/session.ts). Sem ele,
          // as ferramentas recusam com 401/403.
          res = await fetch(`${basePath}/${action}`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...sessionTokenHeaders(),
            },
            body: JSON.stringify(input ?? {}),
          });
          body = await res.json().catch(() => null);
        } catch (e) {
          const err =
            e instanceof Error
              ? e
              : new Error("Não foi possível falar com o servidor.");
          failureHandler?.(err);
          throw err;
        }
        const parsed = body as
          | { success: true; data: unknown; invalidated?: boolean }
          | { success: false; error?: string }
          | null;
        if (!res.ok || !parsed || parsed.success === false) {
          const message =
            (parsed && "error" in parsed && parsed.error) ||
            "Algo deu errado. Tente de novo.";
          const err = new Error(message);
          failureHandler?.(err);
          throw err;
        }
        if (parsed.invalidated) {
          // A ação pediu para refazer as consultas ativas (mesma semântica
          // do invalidateQueries() do espaço).
          void queryClient.invalidateQueries();
        }
        return parsed.data;
      };
    },
  };
  return new Proxy({}, handler) as ActionClient<TActions>;
}

export function SafeAreaTopScrim({
  backgroundColor: _backgroundColor,
}: {
  backgroundColor?: string;
} = {}) {
  // No espaço, um scrim fixo no topo para a safe-area do celular. No
  // navegador ele só reservava a altura da safe-area com a cor de fundo;
  // aqui o layout da página já cobre isso, então não renderiza nada.
  return null;
}
