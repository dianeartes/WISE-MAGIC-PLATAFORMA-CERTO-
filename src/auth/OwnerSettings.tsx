import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { api } from "./api";
import {
  FIELDS,
  PasswordField,
  errMsg,
  fmtDate,
  statusLabel,
  type Account,
} from "./AuthContext";

export function OwnerPanel({
  token,
  adminToken,
  onAdminPasswordChanged,
}: {
  token: string;
  adminToken?: string;
  onAdminPasswordChanged?: () => void;
}) {
  const queryClient = useQueryClient();
  const settings = useQuery({
    queryKey: ["settings", token],
    queryFn: () => api.getSettings({ token, adminToken }),
  });
  const accounts = useQuery({
    queryKey: ["accounts", token],
    queryFn: () => api.listAccounts({ token, adminToken }),
  });
  const adminPasswordStatus = useQuery({
    queryKey: ["admin-password-status", token],
    queryFn: () => api.getAdminPasswordStatus({ token }),
  });
  const [googleClientId, setGoogleClientId] = useState("");
  const [mpLink, setMpLink] = useState("");
  const [mpToken, setMpToken] = useState("");
  const [emailApiKey, setEmailApiKey] = useState("");
  const [emailFrom, setEmailFrom] = useState("");
  const [settingsMsg, setSettingsMsg] = useState("");
  const [settingsErr, setSettingsErr] = useState("");

  // Excluir conta de teste: só a dona vê esse painel, e a conta da dona
  // nunca tem lixeira. A exclusão pede confirmação e apaga a conta, a
  // assinatura, as sessões e os arquivos por conta dela; o histórico do
  // Financeiro não é apagado.
  const [deleteMsg, setDeleteMsg] = useState("");
  const [deleteErr, setDeleteErr] = useState("");
  const deleteAccount = useMutation({
    mutationFn: async (accountId: number) =>
      await api.deleteAccount({ token, adminToken, accountId }),
    onSuccess: () => {
      setDeleteErr("");
      setDeleteMsg("Conta excluída.");
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
    },
    onError: (e) => setDeleteErr(errMsg(e)),
  });

  useEffect(() => {
    if (settings.data) {
      setGoogleClientId(settings.data.googleClientId);
      setMpLink(settings.data.mercadoPagoLink);
      setEmailFrom(settings.data.emailFrom);
    }
  }, [settings.data]);

  const saveSettings = useMutation({
    mutationFn: async () =>
      await api.updateSettings({
        token,
        adminToken,
        googleClientId: googleClientId.trim(),
        mercadoPagoLink: mpLink.trim(),
        mercadoPagoAccessToken: mpToken.trim(),
        emailApiKey: emailApiKey.trim(),
        emailFrom: emailFrom.trim(),
      }),
    onSuccess: () => {
      setSettingsErr("");
      setSettingsMsg("Configurações salvas.");
      setMpToken("");
      setEmailApiKey("");
      queryClient.invalidateQueries({ queryKey: ["settings"] });
      queryClient.invalidateQueries({ queryKey: ["public-config"] });
    },
    onError: (e) => setSettingsErr(errMsg(e)),
  });

  // Troca da senha do admin (diferente da senha de entrar na plataforma).
  // Trocar a senha tranca o admin em todo lugar: depois da troca, é
  // preciso digitar a senha nova para entrar no painel do dono de novo.
  const [adminCurrentPassword, setAdminCurrentPassword] = useState("");
  const [adminNewPassword, setAdminNewPassword] = useState("");
  const [adminNewPasswordConfirm, setAdminNewPasswordConfirm] = useState("");
  const [adminPasswordMsg, setAdminPasswordMsg] = useState("");
  const [adminPasswordErr, setAdminPasswordErr] = useState("");

  const changeAdminPassword = useMutation({
    mutationFn: async () =>
      await api.changeAdminPassword({
        token,
        currentPassword: adminCurrentPassword,
        newPassword: adminNewPassword,
      }),
    onSuccess: () => {
      setAdminPasswordErr("");
      setAdminPasswordMsg("Senha do admin trocada. Digite a senha nova para entrar no admin de novo.");
      setAdminCurrentPassword("");
      setAdminNewPassword("");
      setAdminNewPasswordConfirm("");
      queryClient.invalidateQueries({ queryKey: ["admin-password-status"] });
      onAdminPasswordChanged?.();
    },
    onError: (e) => setAdminPasswordErr(errMsg(e)),
  });

  return (
    <section aria-label="Área do dono" className="owner-panel mt-8 space-y-6">
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h2 className="font-display text-lg font-bold lg:text-xl">Senha do admin</h2>
        <p className="mt-1 text-sm lg:text-base text-[var(--dim)]">
          A senha do admin é diferente da senha com que você entra na
          plataforma: ela só abre o painel do dono. Ela fica guardada só no
          servidor, com hash, e nunca aparece aqui.
        </p>
        {adminPasswordStatus.data?.configured === false && (
          <p className="mt-3 rounded-xl bg-[var(--good)]/15 px-3 py-2 text-sm lg:text-base text-[var(--good)]">
            A senha do admin ainda não foi definida. Ela é criada na primeira
            vez que você abre o painel do dono.
          </p>
        )}
        {adminPasswordStatus.data?.configured && (
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setAdminPasswordMsg("");
              setAdminPasswordErr("");
              if (adminNewPassword.trim().length < 6) {
                setAdminPasswordErr("A senha nova do admin precisa de pelo menos 6 caracteres.");
                return;
              }
              if (adminNewPassword !== adminNewPasswordConfirm) {
                setAdminPasswordErr("As duas senhas novas não são iguais. Digite a mesma senha nos dois campos.");
                return;
              }
              changeAdminPassword.mutate();
            }}
          >
            <div>
              <label htmlFor="cfg-admin-current" className="mb-1 block text-sm lg:text-base font-semibold">
                Senha atual do admin
              </label>
              <PasswordField
                id="cfg-admin-current"
                placeholder="Digite a senha atual do admin"
                autoComplete="current-password"
                value={adminCurrentPassword}
                onChange={(e) => setAdminCurrentPassword(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="cfg-admin-new" className="mb-1 block text-sm lg:text-base font-semibold">
                Senha nova do admin
              </label>
              <PasswordField
                id="cfg-admin-new"
                placeholder="Pelo menos 6 caracteres"
                autoComplete="new-password"
                value={adminNewPassword}
                onChange={(e) => setAdminNewPassword(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="cfg-admin-new-confirm" className="mb-1 block text-sm lg:text-base font-semibold">
                Repita a senha nova do admin
              </label>
              <PasswordField
                id="cfg-admin-new-confirm"
                placeholder="Digite a mesma senha nova de novo"
                autoComplete="new-password"
                value={adminNewPasswordConfirm}
                onChange={(e) => setAdminNewPasswordConfirm(e.target.value)}
              />
            </div>
            {adminPasswordErr && (
              <p role="alert" className="rounded-xl bg-[var(--bad)]/15 px-3 py-2 text-sm lg:text-base text-[var(--bad)]">
                {adminPasswordErr}
              </p>
            )}
            {adminPasswordMsg && (
              <p className="rounded-xl bg-[var(--good)]/15 px-3 py-2 text-sm lg:text-base text-[var(--good)]">
                {adminPasswordMsg}
              </p>
            )}
            <button
              type="submit"
              disabled={changeAdminPassword.isPending}
              className="magic-gradient w-full rounded-xl py-3 font-bold text-white disabled:opacity-60"
            >
              {changeAdminPassword.isPending ? "Trocando…" : "Trocar senha do admin"}
            </button>
          </form>
        )}
      </div>

      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h2 className="font-display text-lg font-bold lg:text-xl">Contas e assinaturas</h2>
        <p className="mt-1 text-sm lg:text-base text-[var(--dim)]">
          A liberação do Premium é automática: quando o pagamento da assinante
          cai no Mercado Pago, a conta dela confere sozinha e ativa — você não
          precisa confirmar nada aqui.
        </p>
        <p className="mt-2 text-sm lg:text-base text-[var(--dim)]">
          Limpeza automática: quem fica 3 meses sem pagar recebe avisos por
          e-mail (no vencimento, com 1 mês e 7 dias antes) e depois a conta,
          a loja e os dados dela são apagados para não pesarem no sistema. A
          sua conta de dona nunca é apagada, quem paga de novo sai da limpeza
          e o histórico do Financeiro fica guardado.
        </p>
        <div className="mt-4 space-y-3">
          {accounts.isPending && <p className="text-sm lg:text-base text-[var(--dim)]">Carregando contas…</p>}
          {accounts.data?.accounts.map((a: Account) => (
            <div
              key={a.id}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">
                  {a.name}
                  {a.role === "owner" && (
                    <span className="ml-2 rounded-full bg-[var(--accent)]/20 px-2 py-0.5 text-xs lg:text-sm font-bold text-[var(--accent)]">
                      DONO
                    </span>
                  )}
                </p>
                {a.role !== "owner" && (
                  <button
                    type="button"
                    title="Excluir conta"
                    aria-label={`Excluir conta de ${a.name}`}
                    disabled={deleteAccount.isPending}
                    onClick={() => {
                      setDeleteMsg("");
                      setDeleteErr("");
                      if (
                        !window.confirm(
                          `Excluir a conta de ${a.name} (${a.email})? Esta ação não pode ser desfeita.`,
                        )
                      )
                        return;
                      deleteAccount.mutate(a.id);
                    }}
                    className="shrink-0 rounded-lg p-2 text-[var(--bad)] hover:bg-[var(--bad)]/10 disabled:opacity-60"
                  >
                    <Trash2 className="h-5 w-5" aria-hidden />
                  </button>
                )}
              </div>
              <p className="text-sm lg:text-base text-[var(--dim)]">
                {a.email}
                {a.hasGoogle ? " · Google ligado" : ""}
              </p>
              <p className="mt-1 text-sm lg:text-base">
                Assinatura: <strong>{statusLabel(a.subscriptionStatus)}</strong>
                {a.subscriptionStatus === "active" && a.currentPeriodEnd
                  ? ` até ${fmtDate(a.currentPeriodEnd)}`
                  : ""}
              </p>
              {a.cleanup && (
                <p className="mt-2 rounded-xl bg-[var(--bad)]/10 px-3 py-2 text-sm lg:text-base text-[var(--bad)]">
                  Limpeza automática: venceu em {fmtDate(a.cleanup.expiredAt)}.{" "}
                  {a.cleanup.deletionAt
                    ? a.cleanup.daysUntilDeletion === 0
                      ? `Se não pagar, a conta e os dados serão apagados hoje (${fmtDate(a.cleanup.deletionAt)}).`
                      : `Se não pagar, a conta e os dados serão apagados em ${fmtDate(a.cleanup.deletionAt)} (faltam ${a.cleanup.daysUntilDeletion} dia${a.cleanup.daysUntilDeletion === 1 ? "" : "s"}).`
                    : "Aguardando o aviso final por e-mail; depois dele, ela ainda tem 7 dias para pagar antes de apagar."}
                </p>
              )}
            </div>
          ))}
          {accounts.data && accounts.data.accounts.length === 0 && (
            <p className="text-sm lg:text-base text-[var(--dim)]">Nenhuma conta ainda.</p>
          )}
          {deleteErr && (
            <p role="alert" className="rounded-xl bg-[var(--bad)]/15 px-3 py-2 text-sm lg:text-base text-[var(--bad)]">
              {deleteErr}
            </p>
          )}
          {deleteMsg && (
            <p className="rounded-xl bg-[var(--good)]/15 px-3 py-2 text-sm lg:text-base text-[var(--good)]">
              {deleteMsg}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-6">
        <h2 className="font-display text-lg font-bold lg:text-xl">Configurações de entrada</h2>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setSettingsMsg("");
            setSettingsErr("");
            saveSettings.mutate();
          }}
        >
          <div>
            <label htmlFor="cfg-google" className="mb-1 block text-sm lg:text-base font-semibold">
              Google — Client ID
            </label>
            <input
              id="cfg-google"
              className="field"
              placeholder="Cole o Client ID do Google Cloud"
              autoComplete="off"
              {...FIELDS.updateSettings.googleClientId}
              value={googleClientId}
              onChange={(e) => setGoogleClientId(e.target.value)}
            />
            <p className="mt-1 text-xs lg:text-sm text-[var(--dim)]">
              Criado no Google Cloud para o domínio www.wisemagic.com.br. Com
              ele salvo, o botão “Continuar com Google” passa a entrar e
              cadastrar de verdade.
            </p>
          </div>
          <div>
            <label htmlFor="cfg-mp" className="mb-1 block text-sm lg:text-base font-semibold">
              Mercado Pago — link da assinatura mensal
            </label>
            <input
              id="cfg-mp"
              className="field"
              placeholder="https://www.mercadopago.com.br/…"
              autoComplete="off"
              inputMode="url"
              {...FIELDS.updateSettings.mercadoPagoLink}
              value={mpLink}
              onChange={(e) => setMpLink(e.target.value)}
            />
            <p className="mt-1 text-xs lg:text-sm text-[var(--dim)]">
              O link da assinatura mensal que você já registrou no Mercado
              Pago. O botão Assinar da assinante abre esse link.
            </p>
          </div>
          <div>
            <label htmlFor="cfg-mp-token" className="mb-1 block text-sm lg:text-base font-semibold">
              Mercado Pago — Access Token (liberação automática do Premium)
            </label>
            <PasswordField
              id="cfg-mp-token"
              placeholder={
                settings.data?.mercadoPagoConnected
                  ? "Conectado ✓ — deixe em branco para manter"
                  : "Cole o Access Token do Mercado Pago"
              }
              autoComplete="off"
              {...FIELDS.updateSettings.mercadoPagoAccessToken}
              value={mpToken}
              onChange={(e) => setMpToken(e.target.value)}
            />
            <p className="mt-1 text-xs lg:text-sm text-[var(--dim)]">
              Fica guardado só no servidor, nunca aparece na tela. Com ele, a
              plataforma confere o pagamento direto no Mercado Pago e libera o
              Premium da assinante sozinha, sem confirmação manual. Você pega
              o token no painel do Mercado Pago, em Suas integrações →
              Credenciais.
            </p>
          </div>
          <div>
            <label htmlFor="cfg-email-key" className="mb-1 block text-sm lg:text-base font-semibold">
              E-mail automático — chave do Resend (recuperação de senha)
            </label>
            <PasswordField
              id="cfg-email-key"
              placeholder={
                settings.data?.emailConnected
                  ? "Conectado ✓ — deixe em branco para manter"
                  : "Cole a chave de API do Resend"
              }
              autoComplete="off"
              {...FIELDS.updateSettings.emailApiKey}
              value={emailApiKey}
              onChange={(e) => setEmailApiKey(e.target.value)}
            />
            <p className="mt-1 text-xs lg:text-sm text-[var(--dim)]">
              Com a chave salva, o código de recuperação de senha vai
              automaticamente para o e-mail da assinante quando ela pede. A
              chave fica só no servidor. Crie em resend.com, em API Keys.
            </p>
          </div>
          <div>
            <label htmlFor="cfg-email-from" className="mb-1 block text-sm lg:text-base font-semibold">
              E-mail automático — remetente
            </label>
            <input
              id="cfg-email-from"
              className="field"
              placeholder="naoresponda@wisemagic.com.br"
              autoComplete="off"
              inputMode="email"
              {...FIELDS.updateSettings.emailFrom}
              value={emailFrom}
              onChange={(e) => setEmailFrom(e.target.value)}
            />
            <p className="mt-1 text-xs lg:text-sm text-[var(--dim)]">
              O e-mail que assina o envio do código. Precisa ser de um domínio
              verificado na sua conta do Resend.
            </p>
          </div>
          {settingsErr && (
            <p role="alert" className="rounded-xl bg-[var(--bad)]/15 px-3 py-2 text-sm lg:text-base text-[var(--bad)]">
              {settingsErr}
            </p>
          )}
          {settingsMsg && (
            <p className="rounded-xl bg-[var(--good)]/15 px-3 py-2 text-sm lg:text-base text-[var(--good)]">
              {settingsMsg}
            </p>
          )}
          <button
            type="submit"
            disabled={saveSettings.isPending}
            className="magic-gradient w-full rounded-xl py-3 font-bold text-white disabled:opacity-60"
          >
            {saveSettings.isPending ? "Salvando…" : "Salvar configurações"}
          </button>
        </form>
      </div>
    </section>
  );
}
