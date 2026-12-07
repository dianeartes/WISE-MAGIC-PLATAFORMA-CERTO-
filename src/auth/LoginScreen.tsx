import "./theme.css";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SafeAreaTopScrim } from "../lib/space-client";
import { isValidPhone } from "../meu-atelie/utils/phoneMask";
import { api } from "./api";
import {
  FIELDS,
  GoogleButton,
  PasswordField,
  daysUntil,
  errMsg,
  fmtDate,
  statusLabel,
  storeToken,
  useAuth,
  type User,
} from "./AuthContext";
import { OwnerPanel } from "./OwnerSettings";

// Imagem do topo do login: usa o banner que já existe no repo. O mascote
// original do espaço (PNG, ~1 MB) não pode ir pelo push de arquivos do
// conector GitHub; subir public/images/mascote-wisemagic.png depois e
// trocar este caminho.
const mascoteWiseMagic = "/images/banner_1.png";

function AuthScreen({
  onSignedIn,
}: {
  onSignedIn: (token: string) => void;
}) {
  const queryClient = useQueryClient();
  const config = useQuery({
    queryKey: ["public-config"],
    queryFn: () => api.getPublicConfig({}),
  });
  const [tab, setTab] = useState<"login" | "register">("login");
  const [mode, setMode] = useState<"auth" | "forgot">("auth");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [telefone, setTelefone] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resetCode, setResetCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");

  const finish = (token: string) => {
    storeToken(token);
    queryClient.invalidateQueries({ queryKey: ["me"] });
    onSignedIn(token);
  };

  const register = useMutation({
    mutationFn: async () =>
      await api.register({
        name: name.trim(),
        email: email.trim(),
        password,
        telefone: telefone.trim(),
      }),
    onSuccess: (r) => finish(r.token),
    onError: (e) => setError(errMsg(e)),
  });
  const login = useMutation({
    mutationFn: async () => await api.login({ email: email.trim(), password }),
    onSuccess: (r) => finish(r.token),
    onError: (e) => setError(errMsg(e)),
  });
  const google = useMutation({
    mutationFn: async (idToken: string) => await api.loginWithGoogle({ idToken }),
    onSuccess: (r) => finish(r.token),
    onError: (e) => setError(errMsg(e)),
  });
  const requestReset = useMutation({
    mutationFn: async () => await api.requestPasswordReset({ email: email.trim() }),
    onSuccess: (r) => {
      setResetCode(r.code);
      setError("");
      setNotice(
        r.sentByEmail
          ? "Código enviado para o seu e-mail! Digite o código que chegou e escolha a senha nova."
          : r.code
            ? "Código gerado! Digite o código abaixo e escolha a senha nova."
            : "Se existir uma conta com esse e-mail, o código de recuperação foi enviado.",
      );
    },
    onError: (e) => setError(errMsg(e)),
  });
  const resetWithCode = useMutation({
    mutationFn: async () =>
      await api.resetPasswordWithCode({ email: email.trim(), code: code.trim(), newPassword }),
    onSuccess: () => {
      setMode("auth");
      setTab("login");
      setPassword("");
      setCode("");
      setNewPassword("");
      setResetCode(null);
      setError("");
      setNotice("Senha nova criada! Agora é só entrar com ela.");
    },
    onError: (e) => setError(errMsg(e)),
  });
  const busy = register.isPending || login.isPending || google.isPending;

  return (
    <div>
      <img
        src={mascoteWiseMagic}
        alt="Mascote da WiseMagic: menina mágica de óculos com varinha, ao lado do nome WiseMagic — Plataforma Mágica"
        className="mb-6 w-full rounded-3xl border border-[var(--border)] object-cover"
      />
      <div className="magic-card rounded-3xl p-6">
        {mode === "auth" && (
          <>
            <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[var(--surface-2)] p-1">
              <button
                type="button"
                aria-pressed={tab === "login"}
                className={`rounded-xl py-2.5 font-semibold ${tab === "login" ? "magic-gradient text-white" : "text-[var(--dim)]"}`}
                onClick={() => {
                  setTab("login");
                  setError("");
                }}
              >
                Entrar
              </button>
              <button
                type="button"
                aria-pressed={tab === "register"}
                className={`rounded-xl py-2.5 font-semibold ${tab === "register" ? "magic-gradient text-white" : "text-[var(--dim)]"}`}
                onClick={() => {
                  setTab("register");
                  setError("");
                }}
              >
                Criar conta
              </button>
            </div>

            <form
              className="mt-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                setError("");
                setNotice("");
                if (tab === "register") {
                  if (name.trim().length < 2) {
                    setError("Informe seu nome para criar a conta.");
                    return;
                  }
                  if (!isValidPhone(telefone)) {
                    setError("Informe seu WhatsApp com DDD, só números.");
                    return;
                  }
                  register.mutate();
                } else {
                  login.mutate();
                }
              }}
            >
              {tab === "register" && (
                <div>
                  <label htmlFor="reg-name" className="mb-1 block text-sm font-semibold">
                    Seu nome
                  </label>
                  <input
                    id="reg-name"
                    className="field"
                    placeholder="Como você quer ser chamada?"
                    autoComplete="name"
                    {...FIELDS.register.name}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              )}
              {tab === "register" && (
                <div>
                  <label htmlFor="reg-telefone" className="mb-1 block text-sm font-semibold">
                    WhatsApp
                  </label>
                  <input
                    id="reg-telefone"
                    className="field"
                    placeholder="(00) 00000-0000"
                    autoComplete="tel"
                    inputMode="tel"
                    {...FIELDS.register.telefone}
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                  />
                  <p className="mt-1 text-xs text-[var(--dim)]">
                    Obrigatório. É por aqui que a dona da plataforma fala com
                    você sobre a assinatura.
                  </p>
                </div>
              )}
              <div>
                <label htmlFor="auth-email" className="mb-1 block text-sm font-semibold">
                  E-mail
                </label>
                {tab === "register" ? (
                  <input
                    id="auth-email"
                    className="field"
                    placeholder="voce@exemplo.com"
                    autoComplete="email"
                    inputMode="email"
                    {...FIELDS.register.email}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                ) : (
                  <input
                    id="auth-email"
                    className="field"
                    placeholder="voce@exemplo.com"
                    autoComplete="email"
                    inputMode="email"
                    {...FIELDS.login.email}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                )}
              </div>
              <div>
                <label htmlFor="auth-password" className="mb-1 block text-sm font-semibold">
                  Senha
                </label>
                {tab === "register" ? (
                  <PasswordField
                    id="auth-password"
                    placeholder="Pelo menos 6 caracteres"
                    autoComplete="new-password"
                    {...FIELDS.register.password}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                ) : (
                  <PasswordField
                    id="auth-password"
                    placeholder="Sua senha"
                    autoComplete="current-password"
                    {...FIELDS.login.password}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                )}
              </div>
              {error && (
                <p role="alert" className="rounded-xl bg-[var(--bad)]/15 px-3 py-2 text-sm text-[var(--bad)]">
                  {error}
                </p>
              )}
              {notice && (
                <p className="rounded-xl bg-[var(--good)]/15 px-3 py-2 text-sm text-[var(--good)]">
                  {notice}
                </p>
              )}
              <button
                type="submit"
                disabled={busy}
                className="magic-gradient w-full rounded-xl py-3.5 text-lg font-bold text-white disabled:opacity-60"
              >
                {busy
                  ? "Um momento…"
                  : tab === "register"
                    ? "Criar minha conta"
                    : "Entrar na plataforma"}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-xs text-[var(--dim)]">
              <span className="h-px flex-1 bg-[var(--border)]" />
              ou
              <span className="h-px flex-1 bg-[var(--border)]" />
            </div>

            <GoogleButton
              clientId={config.data?.googleClientId ?? ""}
              onCredential={(t) => {
                setError("");
                google.mutate(t);
              }}
            />
            {google.isPending && (
              <p className="mt-2 text-center text-sm text-[var(--dim)]">Confirmando sua conta Google…</p>
            )}

            <div className="mt-6 space-y-2 text-center">
              <button
                type="button"
                className="block w-full py-1 font-semibold text-[var(--accent)]"
                onClick={() => {
                  setMode("forgot");
                  setError("");
                  setNotice("");
                  setResetCode(null);
                }}
              >
                Esqueci minha senha
              </button>
            </div>
          </>
        )}

        {mode === "forgot" && (
          <div>
            <h2 className="font-display text-xl font-bold">Recuperar a senha</h2>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Digite o e-mail da sua conta: o código de recuperação vai direto
              para o seu e-mail e vale por 30 minutos.
            </p>
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                setError("");
                requestReset.mutate();
              }}
            >
              <div>
                <label htmlFor="reset-email" className="mb-1 block text-sm font-semibold">
                  E-mail da conta
                </label>
                <input
                  id="reset-email"
                  className="field"
                  placeholder="voce@exemplo.com"
                  inputMode="email"
                  autoComplete="email"
                  {...FIELDS.requestPasswordReset.email}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={requestReset.isPending}
                className="magic-gradient w-full rounded-xl py-3 font-bold text-white disabled:opacity-60"
              >
                {requestReset.isPending ? "Enviando…" : "Enviar código para meu e-mail"}
              </button>
            </form>

            {resetCode && (
              <div className="mt-4 rounded-2xl border border-[var(--accent)]/50 bg-[var(--surface-2)] p-4 text-center">
                <p className="text-sm text-[var(--dim)]">Seu código de recuperação</p>
                <p className="font-display mt-1 text-4xl font-extrabold tracking-[0.3em]">
                  {resetCode}
                </p>
              </div>
            )}
            {notice && (
              <p className="mt-3 rounded-xl bg-[var(--good)]/15 px-3 py-2 text-sm text-[var(--good)]">
                {notice}
              </p>
            )}
            {error && (
              <p role="alert" className="mt-3 rounded-xl bg-[var(--bad)]/15 px-3 py-2 text-sm text-[var(--bad)]">
                {error}
              </p>
            )}

            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                setError("");
                resetWithCode.mutate();
              }}
            >
              <div>
                <label htmlFor="reset-code" className="mb-1 block text-sm font-semibold">
                  Código de 6 dígitos
                </label>
                <input
                  id="reset-code"
                  className="field text-center font-mono text-xl tracking-[0.3em]"
                  placeholder="000000"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  {...FIELDS.resetPasswordWithCode.code}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="reset-newpass" className="mb-1 block text-sm font-semibold">
                  Senha nova
                </label>
                <PasswordField
                  id="reset-newpass"
                  placeholder="Pelo menos 6 caracteres"
                  autoComplete="new-password"
                  {...FIELDS.resetPasswordWithCode.newPassword}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={resetWithCode.isPending}
                className="w-full rounded-xl border border-[var(--accent)] py-3 font-bold text-[var(--accent)] disabled:opacity-60"
              >
                {resetWithCode.isPending ? "Salvando…" : "Criar senha nova"}
              </button>
            </form>
            <button
              type="button"
              className="mt-4 w-full py-1 text-sm text-[var(--dim)] underline"
              onClick={() => setMode("auth")}
            >
              Voltar para entrar
            </button>
          </div>
        )}

      </div>
    </div>
  );
}


// Tela obrigatória do WhatsApp: quem entra pelo Google (que não traz
// telefone) ou tem conta antiga sem WhatsApp precisa informar o número
// antes de entrar na plataforma. Não tem como pular — só Sair.
export function TelefoneGateScreen({
  token,
  user,
  onLogout,
}: {
  token: string;
  user: User;
  onLogout: () => void;
}) {
  const queryClient = useQueryClient();
  const [telefone, setTelefone] = useState("");
  const [error, setError] = useState("");
  const logoutMut = useMutation({
    mutationFn: async () => await api.logout({ token }),
    onSuccess: onLogout,
    onError: onLogout,
  });
  const saveMut = useMutation({
    mutationFn: async () =>
      await api.updateTelefone({ token, telefone: telefone.trim() }),
    onSuccess: () => {
      setError("");
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => setError(errMsg(e)),
  });

  return (
    <div className="min-h-screen bg-[var(--bg,#100420)] text-[var(--text,#fff)]">
      <main className="mx-auto w-full max-w-xl px-4 pb-10 pt-6">
        <div className="magic-card rounded-3xl p-6">
          <p className="text-sm text-[var(--dim)]">Falta só um passo</p>
          <h1 className="font-display mt-1 text-2xl font-extrabold">
            Olá, {user.name.split(" ")[0]}! Qual é o seu WhatsApp?
          </h1>
          <p className="mt-2 text-sm text-[var(--dim)]">
            O WhatsApp é obrigatório para entrar na WiseMagic: é por ele que
            a dona da plataforma fala com você sobre a assinatura. Informe
            com DDD, só números.
          </p>
          <form
            className="mt-5 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              setError("");
              if (!isValidPhone(telefone)) {
                setError("Informe seu WhatsApp com DDD, só números.");
                return;
              }
              saveMut.mutate();
            }}
          >
            <div>
              <label htmlFor="gate-telefone" className="mb-1 block text-sm font-semibold">
                WhatsApp
              </label>
              <input
                id="gate-telefone"
                className="field"
                placeholder="(00) 00000-0000"
                autoComplete="tel"
                inputMode="tel"
                {...FIELDS.updateTelefone.telefone}
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-[var(--bad)]/15 px-3 py-2 text-sm text-[var(--bad)]">
                {error}
              </p>
            )}
            <button
              type="submit"
              disabled={saveMut.isPending}
              className="magic-gradient w-full rounded-xl py-3 font-bold text-white disabled:opacity-60"
            >
              {saveMut.isPending ? "Salvando…" : "Salvar meu WhatsApp e entrar"}
            </button>
          </form>
          <button
            type="button"
            className="mt-4 w-full py-1 text-sm text-[var(--dim)] underline"
            onClick={() => logoutMut.mutate()}
          >
            Sair
          </button>
        </div>
      </main>
    </div>
  );
}

export function AccountScreen({
  token,
  user,
  onLogout,
}: {
  token: string;
  user: User;
  onLogout: () => void;
}) {
  const queryClient = useQueryClient();
  const premium = user.subscription.status === "active";
  // Dias até o fim do período pago (só vale quando há Premium ativo).
  const diasParaVencer = premium ? daysUntil(user.subscription.currentPeriodEnd) : null;
  const [subMsg, setSubMsg] = useState("");
  const [acctErr, setAcctErr] = useState("");
  const [acctMsg, setAcctMsg] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [proof, setProof] = useState("");
  const [telefone, setTelefone] = useState(user.telefone ?? "");
  useEffect(() => {
    setTelefone(user.telefone ?? "");
  }, [user.telefone]);

  const startSub = useMutation({
    mutationFn: async () => await api.startSubscription({ token }),
    onSuccess: (r) => {
      setAcctErr("");
      if (r.mercadoPagoLink) {
        window.open(r.mercadoPagoLink, "_blank", "noopener");
        setSubMsg(
          "Abrimos a página do Mercado Pago. Assim que o pagamento cair lá, seu Premium libera sozinho aqui — sem esperar ninguém confirmar.",
        );
      } else {
        setSubMsg(
          "Sua assinatura ficou como aguardando pagamento. O link do Mercado Pago ainda não foi ligado pelo dono da plataforma nas Configurações.",
        );
      }
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => setAcctErr(errMsg(e)),
  });
  const syncSub = useMutation({
    mutationFn: async () => await api.syncSubscription({ token }),
    onSuccess: (r) => {
      if (r.status === "active") {
        setSubMsg("Pagamento confirmado no Mercado Pago. Seu Premium está liberado!");
      } else if (!r.mercadoPagoConnected) {
        setSubMsg(
          "A conferência automática com o Mercado Pago ainda não foi ligada pelo dono da plataforma nas Configurações.",
        );
      } else if (!r.mercadoPagoReachable) {
        setSubMsg(
          "A chave do Mercado Pago está salva e a conferência foi feita, mas o Mercado Pago não respondeu agora. Nada foi cobrado — tente de novo em alguns minutos.",
        );
      } else {
        setSubMsg(
          "Ainda não encontramos seu pagamento no Mercado Pago. Se você acabou de pagar, aguarde alguns minutos e verifique de novo.",
        );
      }
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => setAcctErr(errMsg(e)),
  });
  const autoChecked = useRef(false);
  useEffect(() => {
    if (autoChecked.current) return;
    if (user.subscription.status === "pending" || user.subscription.status === "expired") {
      autoChecked.current = true;
      syncSub.mutate();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.subscription.status]);
  const changeEmailMut = useMutation({
    mutationFn: async () =>
      await api.changeEmail({ token, newEmail: newEmail.trim(), proof }),
    onSuccess: () => {
      setAcctErr("");
      setAcctMsg("E-mail da conta trocado com sucesso.");
      setNewEmail("");
      setProof("");
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => setAcctErr(errMsg(e)),
  });
  const updateTelefoneMut = useMutation({
    mutationFn: async () =>
      await api.updateTelefone({ token, telefone: telefone.trim() }),
    onSuccess: () => {
      setAcctErr("");
      setAcctMsg("WhatsApp salvo.");
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => setAcctErr(errMsg(e)),
  });
  const logoutMut = useMutation({
    mutationFn: async () => await api.logout({ token }),
    onSuccess: onLogout,
    onError: onLogout,
  });

  return (
    <div>
      <div className="magic-card rounded-3xl p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-[var(--dim)]">Minha conta</p>
            <h1 className="font-display mt-1 text-2xl font-extrabold">
              Olá, {user.name.split(" ")[0]}!
            </h1>
            <p className="mt-1 text-sm text-[var(--dim)]">
              {user.email}
              {user.hasGoogle ? " · Google ligado à conta" : ""}
            </p>
          </div>
          <button
            type="button"
            className="rounded-xl border border-[var(--border)] px-4 py-2 font-semibold"
            onClick={() => logoutMut.mutate()}
          >
            Sair
          </button>
        </div>

        <div
          className={`mt-5 rounded-2xl border p-4 ${premium ? "border-[var(--good)]/50 bg-[var(--good)]/10" : "border-[var(--border)] bg-[var(--surface-2)]"}`}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="font-display text-lg font-bold">Plano Mensal</p>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${premium ? "bg-[var(--good)] text-black" : "bg-[var(--surface)] text-[var(--dim)]"}`}
            >
              {statusLabel(user.subscription.status).toUpperCase()}
            </span>
          </div>
          {premium && user.subscription.currentPeriodEnd && (
            <p className="mt-1 text-sm text-[var(--dim)]">
              Premium liberado até {fmtDate(user.subscription.currentPeriodEnd)}.
            </p>
          )}
          {premium && diasParaVencer !== null && diasParaVencer >= 0 && diasParaVencer <= 2 && (
            <div className="mt-3 rounded-xl border border-[#fbbf24]/50 bg-[#fbbf24]/10 p-3">
              <p className="text-sm font-bold">
                Sua assinatura vence {diasParaVencer === 0 ? "hoje" : diasParaVencer === 1 ? "em 1 dia" : `em ${diasParaVencer} dias`} — pague para não perder o acesso.
              </p>
              <button
                type="button"
                disabled={startSub.isPending}
                className="magic-gradient mt-3 w-full rounded-xl py-3 font-bold text-white disabled:opacity-60"
                onClick={() => {
                  setSubMsg("");
                  startSub.mutate();
                }}
              >
                {startSub.isPending ? "Um momento…" : "Renovar agora no Mercado Pago"}
              </button>
            </div>
          )}
          {user.subscription.status === "pending" && (
            <p className="mt-1 text-sm text-[var(--dim)]">
              Conferimos seu pagamento no Mercado Pago sozinhos: assim que ele
              cair lá, o Premium libera aqui automaticamente.
            </p>
          )}
          {user.subscription.status === "expired" && (
            <p className="mt-1 text-sm text-[var(--dim)]">
              Sua assinatura venceu — renove para voltar a usar.
            </p>
          )}
          {!premium && (
            <button
              type="button"
              disabled={startSub.isPending}
              className="magic-gradient mt-4 w-full rounded-xl py-3.5 text-lg font-bold text-white disabled:opacity-60"
              onClick={() => {
                setSubMsg("");
                startSub.mutate();
              }}
            >
              {startSub.isPending
                ? "Um momento…"
                : user.subscription.status === "pending"
                  ? "Ir para o Mercado Pago"
                  : "Assinar com Mercado Pago"}
            </button>
          )}
          {!premium && (
            <p className="mt-2 text-xs text-[var(--dim)]">
              Pague com o mesmo e-mail desta conta ({user.email}): é ele que liga o
              pagamento à sua assinatura e libera o Premium sozinho.
            </p>
          )}
          {!premium && user.subscription.status !== "none" && (
            <button
              type="button"
              disabled={syncSub.isPending}
              className="mt-3 w-full rounded-xl border border-[var(--border)] py-3 font-semibold disabled:opacity-60"
              onClick={() => {
                setSubMsg("");
                syncSub.mutate();
              }}
            >
              {syncSub.isPending ? "Conferindo no Mercado Pago…" : "Já paguei — verificar agora"}
            </button>
          )}
          {subMsg && (
            <p className="mt-3 rounded-xl bg-[var(--surface)] px-3 py-2 text-sm">{subMsg}</p>
          )}
        </div>

        {acctErr && (
          <p role="alert" className="mt-4 rounded-xl bg-[var(--bad)]/15 px-3 py-2 text-sm text-[var(--bad)]">
            {acctErr}
          </p>
        )}
        {acctMsg && (
          <p className="mt-4 rounded-xl bg-[var(--good)]/15 px-3 py-2 text-sm text-[var(--good)]">
            {acctMsg}
          </p>
        )}

        <div className="mt-6 space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAcctErr("");
              setAcctMsg("");
              updateTelefoneMut.mutate();
            }}
          >
            <h2 className="font-display font-bold">Meu WhatsApp</h2>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Cadastrado na sua conta. É por aqui que a dona da plataforma
              fala com você sobre a assinatura. Precisa trocar o número?
              Coloque o novo aqui e salve.
            </p>
            <div className="mt-3">
              <label htmlFor="meu-telefone" className="mb-1 block text-sm font-semibold">
                WhatsApp
              </label>
              <input
                id="meu-telefone"
                className="field"
                placeholder="(00) 00000-0000"
                autoComplete="tel"
                inputMode="tel"
                {...FIELDS.updateTelefone.telefone}
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
              />
            </div>
            <button
              type="submit"
              disabled={updateTelefoneMut.isPending}
              className="mt-3 w-full rounded-xl border border-[var(--border)] py-3 font-semibold disabled:opacity-60"
            >
              {updateTelefoneMut.isPending ? "Salvando…" : "Salvar meu WhatsApp"}
            </button>
          </form>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setAcctErr("");
              setAcctMsg("");
              if (newEmail.trim().length < 3) {
                setAcctErr("Informe o e-mail novo.");
                return;
              }
              if (!proof) {
                setAcctErr("Informe sua senha atual.");
                return;
              }
              changeEmailMut.mutate();
            }}
          >
            <h2 className="font-display font-bold">Trocar o e-mail da conta</h2>
            <p className="mt-1 text-sm text-[var(--dim)]">
              Perdeu o e-mail antigo? Troque aqui usando sua senha atual.
            </p>
            <div className="mt-3 space-y-3">
              <div>
                <label htmlFor="new-email" className="mb-1 block text-sm font-semibold">
                  E-mail novo
                </label>
                <input
                  id="new-email"
                  className="field"
                  placeholder="novo@exemplo.com"
                  inputMode="email"
                  autoComplete="email"
                  {...FIELDS.changeEmail.newEmail}
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="email-proof" className="mb-1 block text-sm font-semibold">
                  Senha atual
                </label>
                <PasswordField
                  id="email-proof"
                  autoComplete="off"
                  {...FIELDS.changeEmail.proof}
                  value={proof}
                  onChange={(e) => setProof(e.target.value)}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={changeEmailMut.isPending}
              className="mt-3 w-full rounded-xl border border-[var(--border)] py-3 font-semibold disabled:opacity-60"
            >
              {changeEmailMut.isPending ? "Trocando…" : "Trocar meu e-mail"}
            </button>
          </form>
        </div>
      </div>

      {user.role === "owner" && <OwnerPanel token={token} />}
    </div>
  );
}


// --- Tela de login (portão) -------------------------------------------------
// Se não há sessão, mostra entrar/criar conta; se há, mostra Minha Conta.
// É este componente que o App da plataforma renderiza quando ninguém está
// logado (veja src/App.tsx).

export function LoginScreen() {
  const { token, user, isPending, signIn, logout } = useAuth();
  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      <main className="mx-auto w-full max-w-xl px-4 pb-10 pt-6">
        {token && user ? (
          <AccountScreen token={token} user={user} onLogout={logout} />
        ) : token && isPending ? (
          <div className="py-16 text-center">
            <p className="text-[var(--dim)]">Abrindo sua conta…</p>
            <p className="mx-auto mt-3 max-w-sm text-sm text-[var(--dim)]">
              Se demorar demais, a sessão salva neste aparelho pode ter
              travado. Limpe a sessão e entre de novo com seu e-mail e senha.
            </p>
            <button
              type="button"
              className="mt-5 rounded-xl border border-[var(--border)] px-5 py-3 font-semibold"
              onClick={logout}
            >
              Limpar a sessão e entrar de novo
            </button>
          </div>
        ) : (
          <AuthScreen onSignedIn={signIn} />
        )}
      </main>
    </div>
  );
}
