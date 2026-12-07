import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { copyText, inviteRouteFor } from "./invite-link";
import { exportPdfForInvitation, whatsappPdfShareText } from "./pdf";
import { StatCard, btnDanger, btnGhost, btnPrimary, formatDateTime } from "./ui";

export function InvitationPanel({
  invitationId,
  onBack,
  onEdit,
  onOpenGuest,
}: {
  invitationId: number;
  onBack: () => void;
  onEdit: (id: number) => void;
  onOpenGuest: (slug: string) => void;
}) {
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const panel = useQuery({
    queryKey: ["panel", invitationId],
    queryFn: () => api.getPanel({ id: invitationId }),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["panel", invitationId] });
    void queryClient.invalidateQueries({ queryKey: ["invitations"] });
    void queryClient.invalidateQueries({ queryKey: ["stats"] });
  };

  const messageMutation = useMutation({
    mutationFn: async (args: { id: number; status: "pendente" | "aprovada" | "oculta" }) =>
      await api.setMessageStatus(args),
    onSuccess: refresh,
    onError: (err) => setNotice(err instanceof Error ? err.message : "Erro ao atualizar a mensagem."),
  });
  const deleteMessageMutation = useMutation({
    mutationFn: async (id: number) => await api.deleteMessage({ id }),
    onSuccess: refresh,
  });
  const deleteRsvpMutation = useMutation({
    mutationFn: async (id: number) => await api.deleteRsvp({ id }),
    onSuccess: refresh,
  });

  if (panel.isPending) {
    return <p className="p-6 text-center text-[var(--dim)]">Carregando o painel…</p>;
  }
  if (panel.error || !panel.data) {
    return (
      <div className="p-6 text-center">
        <p className="text-red-300">Não foi possível carregar o painel deste convite.</p>
        <button type="button" className={`${btnGhost} mt-4`} onClick={onBack}>
          Voltar
        </button>
      </div>
    );
  }
  const data = panel.data;
  const route = data.slug ? inviteRouteFor(data.slug) : null;

  async function copyRoute() {
    if (!route) return;
    if (await copyText(route)) {
      setNotice(
        "Final do endereço copiado! Junte ele ao endereço do Magic Convite compartilhado pelo Muse que a página deste convite abre direto.",
      );
    } else {
      setNotice(`Copie o final do endereço: ${route}`);
    }
  }

  async function downloadPdf(): Promise<boolean> {
    if (!route) return false;
    setPdfBusy(true);
    try {
      await exportPdfForInvitation(invitationId);
      setNotice(
        "PDF clicável baixado! Para enviar no WhatsApp, abra a conversa, toque no clipe 📎 > Documento e anexe o arquivo — os botões dentro dele funcionam.",
      );
      return true;
    } catch {
      setNotice("Não foi possível gerar o PDF neste aparelho. Tente de novo.");
      return false;
    } finally {
      setPdfBusy(false);
    }
  }

  async function sendPdfWhatsApp() {
    if (!route) return;
    const ok = await downloadPdf();
    if (!ok) return;
    const text = encodeURIComponent(whatsappPdfShareText(data.name));
    window.open(`https://wa.me/?text=${text}`, "_blank", "noreferrer");
    setNotice(
      "PDF baixado e WhatsApp aberto: é só anexar o arquivo na conversa (clipe 📎 > Documento) e enviar junto com a mensagem.",
    );
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-3 pb-10 sm:px-4 md:max-w-5xl lg:max-w-[1600px]">
      <div className="flex flex-wrap items-center gap-2 pt-4">
        <button type="button" className={btnGhost} onClick={onBack} aria-label="Voltar ao painel principal">
          ← Painel
        </button>
        <h1 className="flex-1 font-[family-name:var(--font-display)] text-xl lg:text-2xl font-bold">{data.name}</h1>
        <button type="button" className={btnGhost} onClick={() => onEdit(invitationId)}>
          ✏ Editar convite
        </button>
        {data.slug ? (
          <button type="button" className={btnPrimary} onClick={() => onOpenGuest(data.slug ?? "")}>
            👁 Ver convite
          </button>
        ) : null}
      </div>

      {notice ? (
        <p className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm lg:text-base" role="status">
          {notice}
        </p>
      ) : null}

      {route ? (
        <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-xs lg:text-sm font-semibold tracking-wide text-[var(--dim)] uppercase">
            Página online do convite
          </p>
          <p className="mt-1 text-sm lg:text-base text-[var(--dim)]">
            A página online deste convite mora dentro do Magic Convite, neste final de endereço, que nunca
            muda:
          </p>
          <p className="mt-1 font-mono text-sm lg:text-base break-all">{route}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btnGhost} onClick={() => void copyRoute()}>
              🔗 Copiar final do endereço
            </button>
            <button type="button" className={btnGhost} disabled={pdfBusy} onClick={() => void downloadPdf()}>
              {pdfBusy ? "Gerando PDF…" : "📄 Baixar PDF clicável"}
            </button>
            <button type="button" className={btnGhost} disabled={pdfBusy} onClick={() => void sendPdfWhatsApp()}>
              💬 Enviar PDF no WhatsApp
            </button>
          </div>
          <p className="mt-2 text-xs lg:text-sm lg:text-base text-[var(--dim)]">
            Para um convidado abrir a página online: compartilhe o Magic Convite pelo botão Compartilhar do
            próprio Muse e junte esse final ao endereço compartilhado — a página deste convite abre direto.
            Para mandar ao convidado sem aplicativo, envie o PDF clicável: baixe o arquivo e anexe na
            conversa (clipe 📎 &gt; Documento). Dentro dele, os botões de localização, confirmar presença e
            a chave Pix funcionam de verdade.
          </p>
          <p className="mt-2 text-xs lg:text-sm lg:text-base text-[var(--dim)]">
            Publicado em {formatDateTime(data.published_at)} · Última atualização {formatDateTime(data.updated_at)}
          </p>
        </div>
      ) : (
        <p className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm lg:text-base text-[var(--dim)]">
          Este convite ainda não foi publicado. Abra o editor e toque em Publicar para gerar a página online
          dele.
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Visualizações" value={data.views} />
        <StatCard label="Confirmados" value={data.rsvp_yes} sub={`+ ${data.total_companions} acompanhantes`} />
        <StatCard label="Não vão" value={data.rsvp_no} />
        <StatCard label="Cliques no mapa" value={data.map_clicks} />
      </div>

      <section className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="font-[family-name:var(--font-display)] text-lg lg:text-xl font-bold">
          Confirmações de presença ({data.rsvps.length})
        </h2>
        {data.rsvps.length === 0 ? (
          <p className="mt-2 text-sm lg:text-base text-[var(--dim)]">
            Nenhuma confirmação ainda. Elas aparecem aqui assim que os convidados responderem pelo link do
            convite.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.rsvps.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--bg-soft)] px-3 py-2">
                <span
                  className={`rounded-full px-2 py-0.5 text-xs lg:text-sm font-bold ${
                    r.attending === "sim" ? "bg-emerald-950 text-emerald-300" : "bg-red-950 text-red-300"
                  }`}
                >
                  {r.attending === "sim" ? "Vai 🎉" : "Não vai"}
                </span>
                <span className="font-semibold">{r.guest_name}</span>
                {r.attending === "sim" && r.companions > 0 ? (
                  <span className="text-sm lg:text-base text-[var(--dim)]">+ {r.companions} acompanhante(s)</span>
                ) : null}
                {r.note ? <span className="w-full text-sm lg:text-base text-[var(--dim)]">“{r.note}”</span> : null}
                <span className="ml-auto text-xs lg:text-sm lg:text-base text-[var(--dim)]">{formatDateTime(r.created_at)}</span>
                <button
                  type="button"
                  className={btnDanger}
                  aria-label={`Excluir confirmação de ${r.guest_name}`}
                  onClick={() => deleteRsvpMutation.mutate(r.id)}
                >
                  Excluir
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <h2 className="font-[family-name:var(--font-display)] text-lg lg:text-xl font-bold">
          Livro de mensagens ({data.messages.length})
        </h2>
        <p className="mt-1 text-xs text-[var(--dim)] lg:text-sm">
          Mensagens novas chegam como pendentes e só aparecem para outros convidados depois que você
          aprovar.
        </p>
        {data.messages.length === 0 ? (
          <p className="mt-2 text-sm lg:text-base text-[var(--dim)]">Nenhuma mensagem recebida ainda.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {data.messages.map((m) => (
              <li key={m.id} className="rounded-xl bg-[var(--bg-soft)] px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{m.guest_name}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs lg:text-sm font-bold ${
                      m.status === "aprovada"
                        ? "bg-emerald-950 text-emerald-300"
                        : m.status === "oculta"
                          ? "bg-zinc-800 text-zinc-300"
                          : "bg-amber-950 text-amber-300"
                    }`}
                  >
                    {m.status === "aprovada" ? "Aprovada" : m.status === "oculta" ? "Oculta" : "Pendente"}
                  </span>
                  <span className="ml-auto text-xs lg:text-sm lg:text-base text-[var(--dim)]">{formatDateTime(m.created_at)}</span>
                </div>
                <p className="mt-1 text-sm lg:text-base">“{m.message}”</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {m.status !== "aprovada" ? (
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => messageMutation.mutate({ id: m.id, status: "aprovada" })}
                    >
                      ✓ Aprovar
                    </button>
                  ) : null}
                  {m.status !== "oculta" ? (
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => messageMutation.mutate({ id: m.id, status: "oculta" })}
                    >
                      🙈 Ocultar
                    </button>
                  ) : null}
                  {m.status === "oculta" ? (
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => messageMutation.mutate({ id: m.id, status: "pendente" })}
                    >
                      Voltar para pendente
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={btnDanger}
                    aria-label={`Excluir mensagem de ${m.guest_name}`}
                    onClick={() => deleteMessageMutation.mutate(m.id)}
                  >
                    Excluir
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
