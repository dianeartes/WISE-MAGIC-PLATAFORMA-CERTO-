import "./theme.css";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Eye, EyeOff } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, type ApiResponse } from "./api";
import { actionFields } from "../lib/space-fields";
import {
  ACCOUNT_EMAIL_KEY,
  SESSION_TOKEN_KEY,
} from "../lib/space-client";
import type { Actions } from "../../server/apps/login/actions";

// ---------------------------------------------------------------------------
// Estado da conta logada + helpers compartilhados das telas de login.
// O token da sessão fica no localStorage (chave "wisemesk_session") e é
// enviado em cada chamada como api.<acao>({ token }); "Sair" apaga a sessão
// no servidor (api.logout) e limpa o token local — não só fecha a tela.
// ---------------------------------------------------------------------------

export const FIELDS = actionFields<typeof Actions>();
const TOKEN_KEY = SESSION_TOKEN_KEY;

// localStorage can throw or be unavailable inside some webviews; a storage
// failure must never take the whole login screen down with it.
function readStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function storeAccountEmail(email: string | null | undefined) {
  // O Meu Ateliê usa este e-mail para saber de quem são os dados (nunca um
  // id fixo). Só o e-mail — nunca senha ou token — fica guardado aqui.
  try {
    if (email) localStorage.setItem(ACCOUNT_EMAIL_KEY, email);
    else localStorage.removeItem(ACCOUNT_EMAIL_KEY);
  } catch {
    // sem localStorage, o servidor continua sabendo quem é pelo token
  }
}

export function storeToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // session still works in memory for this visit
  }
}

function clearStoredToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // nothing to clear
  }
}

export type User = ApiResponse<typeof api, "me">["user"];
export type Account = ApiResponse<typeof api, "listAccounts">["accounts"][number];

export function PasswordField(props: ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={visible ? "text" : "password"}
        className="field pr-12"
      />
      <button
        type="button"
        aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={visible}
        className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--dim)]"
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
      </button>
    </div>
  );
}

export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : "Algo deu errado. Tente de novo.";
}

export function fmtDate(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

// Dias inteiros até a data (0 = hoje, negativo = já passou). A data é lida
// como dia corrido, para o alerta de vencimento não depender da hora em que
// a cliente abre o aplicativo. Retorna null quando não há data válida.
export function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.slice(0, 10));
  if (!m) return null;
  const target = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function statusLabel(status: string): string {
  switch (status) {
    case "active":
      return "Premium ativo";
    case "pending":
      return "Pagamento aguardando confirmação";
    case "expired":
      return "Assinatura vencida";
    default:
      return "Sem assinatura";
  }
}

type GoogleIdApi = {
  accounts: {
    id: {
      initialize: (cfg: {
        client_id: string;
        callback: (resp: { credential: string }) => void;
      }) => void;
      renderButton: (el: HTMLElement, opts: Record<string, string>) => void;
    };
  };
};

export function GoogleButton({
  clientId,
  onCredential,
}: {
  clientId: string;
  onCredential: (idToken: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const cbRef = useRef(onCredential);
  cbRef.current = onCredential;
  // The Google script is an external nice-to-have: if it cannot load or
  // refuses to render on this device/domain, the e-mail form must keep
  // working and the screen must never go blank because of it.
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    const render = () => {
      if (cancelled) return;
      try {
        const w = window as unknown as { google?: GoogleIdApi };
        if (!w.google || !ref.current) {
          setUnavailable(true);
          return;
        }
        w.google.accounts.id.initialize({
          client_id: clientId,
          callback: (resp) => cbRef.current(resp.credential),
        });
        ref.current.innerHTML = "";
        w.google.accounts.id.renderButton(ref.current, {
          theme: "filled_black",
          size: "large",
          text: "continue_with",
          shape: "pill",
          width: "320",
        });
      } catch {
        if (!cancelled) setUnavailable(true);
      }
    };
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      render();
      return () => {
        cancelled = true;
      };
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = render;
    script.onerror = () => {
      if (!cancelled) setUnavailable(true);
    };
    document.head.appendChild(script);
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (!clientId) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-3 text-center text-sm text-[var(--dim)]">
        Entrada com Google: a ativação é feita pelo dono da plataforma nas
        Configurações da conta dele.
      </div>
    );
  }
  if (unavailable) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border)] px-4 py-3 text-center text-sm text-[var(--dim)]">
        O botão do Google não carregou neste aparelho. Entre com seu e-mail e
        senha aqui em cima — funciona do mesmo jeito.
      </div>
    );
  }
  return <div ref={ref} className="flex min-h-[44px] justify-center" aria-label="Continuar com Google" />;
}


// --- Contexto ---------------------------------------------------------------

export type AuthState = {
  token: string | null;
  user: User | null;
  isPending: boolean;
  signIn: (token: string) => void;
  logout: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [token, setTokenState] = useState<string | null>(() =>
    typeof window !== "undefined" ? readStoredToken() : null,
  );

  const me = useQuery({
    queryKey: ["me", token],
    queryFn: () => api.me({ token: token ?? "" }),
    enabled: !!token,
    retry: false,
  });

  useEffect(() => {
    if (token && me.isError) {
      clearStoredToken();
      setTokenState(null);
    }
  }, [token, me.isError]);

  // Guarda o e-mail da conta logada para o Meu Ateliê (e limpa ao sair).
  useEffect(() => {
    storeAccountEmail(me.data?.user?.email ?? null);
  }, [me.data?.user?.email]);

  const signIn = useCallback((t: string) => {
    storeToken(t);
    setTokenState(t);
  }, []);

  const logout = useCallback(() => {
    const current = token;
    // Encerra a sessão no servidor de verdade; se a rede falhar, a sessão
    // local é limpa do mesmo jeito e o token expira sozinho em 30 dias.
    if (current) void api.logout({ token: current }).catch(() => undefined);
    clearStoredToken();
    setTokenState(null);
    queryClient.removeQueries({ queryKey: ["me"] });
  }, [token, queryClient]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user: me.data?.user ?? null,
        isPending: !!token && me.isPending,
        signIn,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth precisa estar dentro de <AuthProvider>.");
  return ctx;
}
