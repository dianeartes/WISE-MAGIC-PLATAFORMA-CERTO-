import "./theme.css";
import { useEffect, useMemo, useState } from "react";
import { QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryClient } from "../../../lib/space-client";
import { SafeAreaTopScrim } from "../../../lib/space-client";
import { actionFields } from "../../../lib/space-fields";
import type { Actions } from "../../../../server/apps/convite/actions";
import { api, type ApiResponse } from "./api";
import { CanvasArt } from "./CanvasArt";
import { Editor } from "./Editor";
import { useCustomFonts } from "./fonts";
import { GuestView } from "./GuestView";
import { copyText, inviteRouteFor, slugFromLocation } from "./invite-link";
import { InvitationPanel } from "./Panel";
import { TEMPLATES } from "./templates";
import { exportArtPng } from "./fx";
import { exportPdfForInvitation, whatsappPdfShareText } from "./pdf";
import {
CATEGORIES,
IMAGE_KINDS,
emptyDesign,
emptyDetails,
formatDateBR,
parseDesign,
slugify,
} from "./types";
import {
Field,
Modal,
StatCard,
btnDanger,
btnGhost,
btnPrimary,
formatDateShort,
inputCls,
labelCls,
readFileBase64,
} from "./ui";

const FIELDS = actionFields<typeof Actions>();

type View =
  | { kind: "dashboard" }
  | { kind: "templates" }
  | { kind: "library" }
  | { kind: "editor"; id: number }
  | { kind: "panel"; id: number }
  | { kind: "guest"; slug: string };

type Summary = ApiResponse<typeof api, "listInvitations">["invitations"][number];

const FILTERS = [
  { id: "todos", label: "Meus convites" },
  { id: "rascunho", label: "Rascunhos" },
  { id: "publicado", label: "Publicados" },
  { id: "arquivado", label: "Arquivados" },
  { id: "favoritos", label: "Favoritos" },
] as const;

function AppInner() {
  // Quem abre o link permanente do convite (endereço com #/convite/<slug>)
  // cai direto na página do convidado, sem passar pelo painel.
  const [view, setView] = useState<View>(() => {
    const slug = slugFromLocation();
    return slug ? { kind: "guest", slug } : { kind: "dashboard" };
  });
  // Registers the user's uploaded fonts so every screen (editor, dashboard
  // cards and the guest page) renders texts that use them.
  useCustomFonts();

  useEffect(() => {
    const onHashChange = () => {
      const slug = slugFromLocation();
      if (slug) setView({ kind: "guest", slug });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <SafeAreaTopScrim backgroundColor="var(--bg)" />
      {view.kind === "dashboard" && (
        <Dashboard
          onCreate={(id) => setView({ kind: "editor", id })}
          onTemplates={() => setView({ kind: "templates" })}
          onLibrary={() => setView({ kind: "library" })}
          onEdit={(id) => setView({ kind: "editor", id })}
          onPanel={(id) => setView({ kind: "panel", id })}
          onGuest={(slug) => setView({ kind: "guest", slug })}
        />
      )}
      {view.kind === "templates" && (
        <TemplatesPage
          onBack={() => setView({ kind: "dashboard" })}
          onCreate={(id) => setView({ kind: "editor", id })}
        />
      )}
      {view.kind === "library" && <LibraryPage onBack={() => setView({ kind: "dashboard" })} />}
      {view.kind === "editor" && (
        <Editor
          invitationId={view.id}
          onBack={() => setView({ kind: "dashboard" })}
          onOpenGuest={(slug) => setView({ kind: "guest", slug })}
          onOpenPanel={(id) => setView({ kind: "panel", id })}
        />
      )}
      {view.kind === "panel" && (
        <InvitationPanel
          invitationId={view.id}
          onBack={() => setView({ kind: "dashboard" })}
          onEdit={(id) => setView({ kind: "editor", id })}
          onOpenGuest={(slug) => setView({ kind: "guest", slug })}
        />
      )}
      {view.kind === "guest" && (
        <GuestView slug={view.slug} onBack={() => setView({ kind: "dashboard" })} />
      )}
    </div>
  );
}

function Dashboard({
  onCreate,
  onTemplates,
  onLibrary,
  onEdit,
  onPanel,
  onGuest,
}: {
  onCreate: (id: number) => void;
  onTemplates: () => void;
  onLibrary: () => void;
  onEdit: (id: number) => void;
  onPanel: (id: number) => void;
  onGuest: (slug: string) => void;
}) {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<string>("todos");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<Summary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Summary | null>(null);
  const [notice, setNotice] = useState("");

  const list = useQuery({ queryKey: ["invitations"], queryFn: () => api.listInvitations({}) });
  const stats = useQuery({ queryKey: ["stats"], queryFn: () => api.getStats({}) });

  const invitations = list.data?.invitations ?? [];
  const blobKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const inv of invitations) {
      const design = parseDesign(inv.design);
      if (design.bgBlobKey) keys.add(design.bgBlobKey);
      for (const el of design.elements) if (el.blobKey) keys.add(el.blobKey);
    }
    return [...keys].slice(0, 60);
  }, [invitations]);
  const urlsQuery = useQuery({
    queryKey: ["dashUrls", blobKeys.join(",")],
    queryFn: () => api.getBlobUrls({ keys: blobKeys }),
    enabled: blobKeys.length > 0,
  });
  const urls = urlsQuery.data?.urls ?? {};

  const filtered = invitations.filter((inv) => {
    if (filter === "favoritos" && !inv.favorite) return false;
    if (filter !== "todos" && filter !== "favoritos" && inv.status !== filter) return false;
    if (search && !inv.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["invitations"] });
    void queryClient.invalidateQueries({ queryKey: ["stats"] });
  };

  const duplicateMutation = useMutation({
    mutationFn: async (id: number) => await api.duplicateInvitation({ id }),
    onSuccess: () => {
      setNotice("Convite duplicado como rascunho.");
      refresh();
    },
  });
  const statusMutation = useMutation({
    mutationFn: async (args: { id: number; status: "rascunho" | "arquivado" }) =>
      await api.setStatus(args),
    onSuccess: refresh,
  });
  const favoriteMutation = useMutation({
    mutationFn: async (id: number) => await api.toggleFavorite({ id }),
    onSuccess: refresh,
  });
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => await api.deleteInvitation({ id }),
    onSuccess: () => {
      setDeleteTarget(null);
      refresh();
    },
  });
  const publishMutation = useMutation({
    mutationFn: async (inv: Summary) => ({
      inv,
      data: await api.publishInvitation({ id: inv.id, slug_base: slugify(inv.name) }),
    }),
    onSuccess: ({ inv, data }) => {
      refresh();
      // Opens the share box right away: link, QR Code and the guest page.
      setShareTarget({ ...inv, slug: data.slug, status: "publicado" });
    },
    onError: (err) =>
      setNotice(err instanceof Error ? err.message : "Não foi possível publicar o convite."),
  });

  const s = stats.data;

  return (
    <main className="mx-auto w-full max-w-6xl px-3 pb-12 sm:px-4 lg:max-w-[1600px]">
      {/* Brand */}
      <header className="pt-6 text-center">
        <p className="font-[family-name:var(--font-script)] text-3xl text-[var(--accent-2)]">
          ✉ Magic Convite
        </p>
        <h1 className="magic-gradient-text mt-1 font-[family-name:var(--font-display)] text-4xl font-bold tracking-wide">
          MAGIC CONVITE
        </h1>
        <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">Seu convite, sua história, sua magia.</p>
      </header>

      {/* Actions */}
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button type="button" className={btnPrimary} onClick={() => setCreateOpen(true)}>
          ✨ Criar convite
        </button>
        <button type="button" className={btnGhost} onClick={onTemplates}>
          🎨 Modelos prontos
        </button>
        <button type="button" className={btnGhost} onClick={onLibrary}>
          🖼 Galeria de imagens
        </button>
        <a href="#confirmacoes" className={btnGhost}>
          ✅ Confirmações{s ? ` (${s.total_rsvp_yes})` : ""}
        </a>
      </div>

      {/* Stats */}
      {s ? (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" id="confirmacoes">
          <StatCard label="Convites" value={s.total} />
          <StatCard label="Publicados" value={s.published} sub={`${s.drafts} rascunho(s)`} />
          <StatCard label="Visualizações" value={s.total_views} />
          <StatCard
            label="Confirmados"
            value={s.total_rsvp_yes}
            sub={`+ ${s.total_companions} acompanhantes`}
          />
          <StatCard label="Mensagens pendentes" value={s.pending_messages} />
          <StatCard label="Imagens na galeria" value={s.library_count} />
        </div>
      ) : null}

      {notice ? (
        <p className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm lg:text-base" role="status">
          {notice}
        </p>
      ) : null}

      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar convites">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap ${
                filter === f.id
                  ? "magic-gradient text-white"
                  : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          className={`${inputCls} max-w-56 flex-1`}
          aria-label="Buscar convite pelo nome"
          placeholder="🔎 Buscar convite…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {/* Cards */}
      {list.isPending ? (
        <p className="mt-8 text-center text-[var(--dim)]">Carregando seus convites…</p>
      ) : list.error ? (
        <p className="mt-8 text-center text-red-300">Não foi possível carregar os convites.</p>
      ) : filtered.length === 0 ? (
        <div className="mt-8 rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <p className="text-4xl">💌</p>
          <p className="mt-3 font-[family-name:var(--font-display)] text-xl font-bold">
            {invitations.length === 0 ? "Nenhum convite ainda" : "Nada por aqui neste filtro"}
          </p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--dim)] lg:text-base">
            {invitations.length === 0
              ? "Crie seu primeiro convite a partir de um modelo pronto ou do zero, com suas fotos e personagens."
              : "Troque o filtro ou crie um novo convite."}
          </p>
          <button type="button" className={`${btnPrimary} mt-5`} onClick={() => setCreateOpen(true)}>
            ✨ Criar convite
          </button>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((inv) => (
            <article
              key={inv.id}
              className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]"
            >
              <div className="relative">
                {inv.cover_url ? (
                  <img src={inv.cover_url} alt="" className="aspect-[4/5] w-full object-cover" />
                ) : (
                  <CanvasArt design={parseDesign(inv.design)} urls={urls} />
                )}
                <span
                  className={`absolute top-2 left-2 rounded-full px-2.5 py-1 text-xs lg:text-sm font-bold ${
                    inv.status === "publicado"
                      ? "bg-emerald-600/90 text-white"
                      : inv.status === "arquivado"
                        ? "bg-zinc-700/90 text-white"
                        : "bg-amber-500/90 text-black"
                  }`}
                >
                  {inv.status === "publicado" ? "Publicado" : inv.status === "arquivado" ? "Arquivado" : "Rascunho"}
                </span>
                <button
                  type="button"
                  aria-label={inv.favorite ? `Desfavoritar ${inv.name}` : `Favoritar ${inv.name}`}
                  onClick={() => favoriteMutation.mutate(inv.id)}
                  className="absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-lg"
                >
                  {inv.favorite ? "⭐" : "☆"}
                </button>
              </div>
              <div className="p-4">
                <h2 className="truncate font-[family-name:var(--font-display)] text-lg lg:text-xl font-bold">{inv.name}</h2>
                <p className="text-xs lg:text-sm text-[var(--dim)]">
                  {inv.category}
                  {inv.event_date ? ` · ${formatDateBR(inv.event_date)}` : ""} · editado em{" "}
                  {formatDateShort(inv.updated_at)}
                </p>
                <p className="mt-1 text-xs text-[var(--dim)] lg:text-sm">
                  👁 {inv.views} · ✅ {inv.rsvp_yes} confirmados · ❌ {inv.rsvp_no}
                  {inv.pending_messages > 0 ? ` · 💌 ${inv.pending_messages} mensagem(ns) nova(s)` : ""}
                </p>
                {!inv.slug ? (
                  <button
                    type="button"
                    className={`${btnPrimary} mt-3 w-full text-base`}
                    disabled={publishMutation.isPending}
                    onClick={() => publishMutation.mutate(inv)}
                  >
                    {publishMutation.isPending ? "Publicando…" : "🚀 Publicar convite"}
                  </button>
                ) : null}
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <button type="button" className={btnPrimary} onClick={() => onEdit(inv.id)}>
                    ✏ Editar
                  </button>
                  {inv.slug ? (
                    <button type="button" className={btnGhost} onClick={() => onGuest(inv.slug ?? "")}>
                      👁 Ver
                    </button>
                  ) : (
                    <button type="button" className={btnGhost} onClick={() => onPanel(inv.id)}>
                      📊 Painel
                    </button>
                  )}
                  {inv.slug ? (
                    <button type="button" className={btnGhost} onClick={() => setShareTarget(inv)}>
                      🔗 Enviar
                    </button>
                  ) : (
                    <button type="button" className={btnGhost} onClick={() => duplicateMutation.mutate(inv.id)}>
                      ⧉ Duplicar
                    </button>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  {inv.slug ? (
                    <>
                      <button type="button" className={btnGhost} onClick={() => onPanel(inv.id)}>
                        📊 Painel
                      </button>
                      <button type="button" className={btnGhost} onClick={() => duplicateMutation.mutate(inv.id)}>
                        ⧉ Duplicar
                      </button>
                    </>
                  ) : null}
                  {inv.status !== "arquivado" ? (
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => statusMutation.mutate({ id: inv.id, status: "arquivado" })}
                    >
                      🗄 Arquivar
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => statusMutation.mutate({ id: inv.id, status: "rascunho" })}
                    >
                      ↩ Desarquivar
                    </button>
                  )}
                  <button type="button" className={btnDanger} onClick={() => setDeleteTarget(inv)}>
                    🗑 Excluir
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {createOpen ? (
        <CreateModal
          onClose={() => setCreateOpen(false)}
          onTemplates={() => {
            setCreateOpen(false);
            onTemplates();
          }}
          onCreated={(id) => {
            setCreateOpen(false);
            onCreate(id);
          }}
        />
      ) : null}

      {shareTarget ? (
        <ShareModal
          invitation={shareTarget}
          urls={urls}
          onClose={() => setShareTarget(null)}
          onGuest={(slug) => {
            setShareTarget(null);
            onGuest(slug);
          }}
        />
      ) : null}

      {deleteTarget ? (
        <Modal title="Excluir convite" onClose={() => setDeleteTarget(null)}>
          <p className="text-sm text-[var(--dim)] lg:text-base">
            Excluir <strong className="text-[var(--text)]">{deleteTarget.name}</strong> para sempre? As
            confirmações e mensagens dele também serão apagadas.
          </p>
          <div className="mt-4 flex gap-2">
            <button type="button" className={btnGhost} onClick={() => setDeleteTarget(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className={btnDanger}
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(deleteTarget.id)}
            >
              Sim, excluir
            </button>
          </div>
        </Modal>
      ) : null}
    </main>
  );
}

function CreateModal({
  onClose,
  onTemplates,
  onCreated,
}: {
  onClose: () => void;
  onTemplates: () => void;
  onCreated: (id: number) => void;
}) {
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0]);
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: async () =>
      await api.createInvitation({
        name: name.trim(),
        category,
        design: JSON.stringify(emptyDesign()),
        details: JSON.stringify(emptyDetails()),
      }),
    onSuccess: (data) => onCreated(data.id),
    onError: (err) => setError(err instanceof Error ? err.message : "Erro ao criar."),
  });
  return (
    <Modal title="Criar novo convite" onClose={onClose}>
      <button type="button" className={`${btnPrimary} w-full`} onClick={onTemplates}>
        🎨 Começar de um modelo pronto
      </button>
      <p className="my-4 text-center text-xs font-bold tracking-widest text-[var(--dim)] lg:text-sm">OU DO ZERO</p>
      <div className="space-y-3">
        <Field label="Nome do evento">
          <input
            {...FIELDS.createInvitation.name}
            className={inputCls}
            value={name}
            placeholder="Ex.: Aniversário da Maria Clara"
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Categoria">
          <select className={inputCls} aria-label="Categoria do convite" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        {error ? <p className="text-sm text-red-300 lg:text-base">{error}</p> : null}
        <button
          type="button"
          className={`${btnGhost} w-full`}
          disabled={mutation.isPending}
          onClick={() => {
            if (!name.trim()) {
              setError("Dê um nome ao evento para começar.");
              return;
            }
            setError("");
            mutation.mutate();
          }}
        >
          🖌 Criar do zero
        </button>
      </div>
    </Modal>
  );
}

function ShareModal({
  invitation,
  urls,
  onClose,
  onGuest,
}: {
  invitation: Summary;
  urls: Record<string, string>;
  onClose: () => void;
  onGuest: (slug: string) => void;
}) {
  const [notice, setNotice] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const route = invitation.slug ? inviteRouteFor(invitation.slug) : "";

  async function downloadPdf(): Promise<boolean> {
    setPdfBusy(true);
    try {
      await exportPdfForInvitation(invitation.id);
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
    const ok = await downloadPdf();
    if (!ok) return;
    const text = encodeURIComponent(whatsappPdfShareText(invitation.name));
    window.open(`https://wa.me/?text=${text}`, "_blank", "noreferrer");
    setNotice(
      "PDF baixado e WhatsApp aberto: é só anexar o arquivo na conversa (clipe 📎 > Documento) e enviar junto com a mensagem.",
    );
  }

  async function copyRoute() {
    if (await copyText(route)) {
      setNotice(
        "Final do endereço copiado! Junte ele ao endereço do Magic Convite compartilhado pelo Muse que a página deste convite abre direto.",
      );
    } else {
      setNotice(`Copie o final do endereço: ${route}`);
    }
  }

  return (
    <Modal title={`Compartilhar — ${invitation.name}`} onClose={onClose}>
      <p className="text-sm text-[var(--dim)] lg:text-base">
        Para mandar ao convidado, envie o <strong className="text-[var(--text)]">PDF clicável</strong> ou a
        imagem do convite: eles abrem em qualquer celular, sem precisar de aplicativo. Dentro do PDF, os
        botões de localização, confirmar presença no WhatsApp e a chave Pix funcionam de verdade.
      </p>
      {notice ? (
        <p className="mt-2 text-sm text-emerald-300 lg:text-base" role="status">
          {notice}
        </p>
      ) : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className={btnPrimary} disabled={pdfBusy} onClick={() => void downloadPdf()}>
          {pdfBusy ? "Gerando PDF…" : "📄 Baixar PDF clicável"}
        </button>
        <button type="button" className={btnGhost} disabled={pdfBusy} onClick={() => void sendPdfWhatsApp()}>
          💬 Enviar PDF no WhatsApp
        </button>
        <button
          type="button"
          className={btnGhost}
          onClick={() => {
            void exportArtPng(parseDesign(invitation.design), urls, `${slugify(invitation.name) || "convite"}.png`).catch(
              () => setNotice("Não foi possível gerar a imagem neste aparelho."),
            );
          }}
        >
          🖼 Baixar imagem PNG
        </button>
        <button type="button" className={btnGhost} onClick={() => invitation.slug && onGuest(invitation.slug)}>
          👁 Abrir convite
        </button>
      </div>
      <p className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase lg:text-sm">
        Página online do convite
      </p>
      <p className="mt-1 text-sm text-[var(--dim)] lg:text-base">
        A página online deste convite mora dentro do Magic Convite, neste final de endereço, que nunca muda:
      </p>
      <p className="mt-1 rounded-xl bg-[var(--bg-soft)] px-3 py-2 font-mono text-sm break-all lg:text-base">{route}</p>
      <button type="button" className={`${btnGhost} mt-2`} onClick={() => void copyRoute()}>
        🔗 Copiar final do endereço
      </button>
      <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
        Para um convidado abrir a página online: compartilhe o Magic Convite pelo botão Compartilhar do
        próprio Muse e junte esse final ao endereço compartilhado — a página deste convite abre direto.
        Endereço de aplicativo quem fornece é o Muse; o endereço interno que o aplicativo mostrava antes
        era endereço de sessão e por isso respondia que não era possível abrir.
      </p>
    </Modal>
  );
}

function TemplatesPage({
  onBack,
  onCreate,
}: {
  onBack: () => void;
  onCreate: (id: number) => void;
}) {
  const [category, setCategory] = useState<string>("todas");
  const [chosen, setChosen] = useState<(typeof TEMPLATES)[number] | null>(null);
  const [eventName, setEventName] = useState("");
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: async () => {
      if (!chosen) throw new Error("Escolha um modelo.");
      return await api.createInvitation({
        name: eventName.trim() || chosen.name,
        category: chosen.category,
        design: JSON.stringify(chosen.design),
        details: JSON.stringify(chosen.details),
      });
    },
    onSuccess: (data) => onCreate(data.id),
    onError: (err) => setError(err instanceof Error ? err.message : "Erro ao criar."),
  });
  const visible = TEMPLATES.filter((t) => category === "todas" || t.category === category);
  return (
    <main className="mx-auto w-full max-w-6xl px-3 pb-12 sm:px-4 lg:max-w-[1600px]">
      <div className="flex items-center gap-2 pt-4">
        <button type="button" className={btnGhost} onClick={onBack} aria-label="Voltar ao painel">
          ← Painel
        </button>
        <h1 className="font-[family-name:var(--font-display)] text-xl font-bold">Modelos prontos</h1>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 pb-1" role="tablist" aria-label="Categorias de modelos">
        {["todas", ...CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            role="tab"
            aria-selected={category === c}
            onClick={() => setCategory(c)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap ${
              category === c
                ? "magic-gradient text-white"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
            }`}
          >
            {c === "todas" ? "Todas" : c}
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {visible.map((tpl) => (
          <article key={tpl.id} className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
            <CanvasArt design={tpl.design} urls={{}} />
            <div className="p-3">
              <h2 className="font-[family-name:var(--font-display)] font-bold">{tpl.name}</h2>
              <p className="text-xs lg:text-sm text-[var(--dim)]">{tpl.category}</p>
              <button
                type="button"
                className={`${btnPrimary} mt-3 w-full`}
                onClick={() => {
                  setChosen(tpl);
                  setEventName("");
                  setError("");
                }}
              >
                Usar modelo
              </button>
            </div>
          </article>
        ))}
      </div>
      {chosen ? (
        <Modal title={`Usar modelo — ${chosen.name}`} onClose={() => setChosen(null)}>
          <Field label="Nome do evento">
            <input
              {...FIELDS.createInvitation.name}
              className={inputCls}
              value={eventName}
              placeholder={chosen.name}
              onChange={(e) => setEventName(e.target.value)}
            />
          </Field>
          <p className="mt-2 text-sm text-[var(--dim)] lg:text-base">
            O convite nasce com os textos do modelo — você troca nomes, datas e fotos no editor, do seu
            jeito.
          </p>
          {error ? <p className="mt-2 text-sm text-red-300 lg:text-base">{error}</p> : null}
          <button
            type="button"
            className={`${btnPrimary} mt-4 w-full`}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            ✨ Criar e abrir o editor
          </button>
        </Modal>
      ) : null}
    </main>
  );
}

function LibraryPage({ onBack }: { onBack: () => void }) {
  const queryClient = useQueryClient();
  const library = useQuery({ queryKey: ["library"], queryFn: () => api.listLibrary({}) });
  const [kindFilter, setKindFilter] = useState("todas");
  const [kind, setKind] = useState("elemento");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const parsed = await readFileBase64(file);
      return await api.uploadImage({
        name: parsed.name.replace(/\.[^.]+$/, ""),
        kind,
        data_base64: parsed.dataBase64,
        mime_type: parsed.mimeType,
      });
    },
    onSuccess: () => {
      setUploading(false);
      void queryClient.invalidateQueries({ queryKey: ["library"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Erro ao enviar.");
      setUploading(false);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => await api.deleteLibraryImage({ id }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["library"] });
      void queryClient.invalidateQueries({ queryKey: ["stats"] });
    },
  });

  const images = (library.data?.images ?? []).filter(
    (img) => kindFilter === "todas" || img.kind === kindFilter,
  );
  const characters = (library.data?.images ?? []).filter((img) => img.kind === "personagem");

  return (
    <main className="mx-auto w-full max-w-6xl px-3 pb-12 sm:px-4 lg:max-w-[1600px]">
      <div className="flex flex-wrap items-center gap-2 pt-4">
        <button type="button" className={btnGhost} onClick={onBack} aria-label="Voltar ao painel">
          ← Painel
        </button>
        <h1 className="font-[family-name:var(--font-display)] text-xl font-bold">Galeria de imagens</h1>
        <span className="text-sm text-[var(--dim)] lg:text-base">
          {library.data ? `${library.data.images.length} arquivo(s) · ${characters.length} personagem(ns)` : ""}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-end gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
        <label className="block flex-1">
          <span className={labelCls}>Tipo das imagens novas</span>
          <select className={inputCls} aria-label="Tipo das imagens novas" value={kind} onChange={(e) => setKind(e.target.value)}>
            {IMAGE_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className={`${btnPrimary} cursor-pointer`}>
          {uploading ? "Enviando…" : "⬆ Enviar imagens"}
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            aria-label="Enviar imagens do aparelho"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) {
                setUploading(true);
                setError("");
                files.forEach((f) => uploadMutation.mutate(f));
              }
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {error ? <p className="mt-2 text-sm text-red-300 lg:text-base">{error}</p> : null}
      <p className="mt-2 text-xs text-[var(--dim)] lg:text-sm">
        Os arquivos ficam guardados com a qualidade original e podem ser reutilizados em qualquer convite.
        Personagens e fotos nunca são alterados automaticamente.
      </p>

      <div className="mt-4 flex flex-wrap gap-2 pb-1" role="tablist" aria-label="Filtrar por tipo">
        {[{ id: "todas", label: "Todas" }, ...IMAGE_KINDS].map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            aria-selected={kindFilter === k.id}
            onClick={() => setKindFilter(k.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap ${
              kindFilter === k.id
                ? "magic-gradient text-white"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      {library.isPending ? (
        <p className="mt-6 text-[var(--dim)]">Carregando a galeria…</p>
      ) : images.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center">
          <p className="text-4xl">🖼</p>
          <p className="mt-2 font-[family-name:var(--font-display)] text-lg font-bold">Galeria vazia</p>
          <p className="text-sm text-[var(--dim)] lg:text-base">
            Envie fundos, personagens, fotos e elementos para usar nos seus convites.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((image) => (
            <figure key={image.id} className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
              <img src={image.url} alt={image.name} className="aspect-square w-full object-cover" />
              <figcaption className="flex items-center gap-2 p-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold lg:text-base">{image.name}</span>
                  <span className="block text-xs text-[var(--dim)] lg:text-sm">
                    {IMAGE_KINDS.find((k) => k.id === image.kind)?.label ?? image.kind} ·{" "}
                    {(image.size / 1024).toFixed(0)} KB
                  </span>
                </span>
                <button
                  type="button"
                  className={btnDanger}
                  aria-label={`Excluir imagem ${image.name}`}
                  onClick={() => deleteMutation.mutate(image.id)}
                >
                  🗑
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}

    </main>
  );
}


export function App({ onClose }: { onClose?: () => void }) {
  // Quando o aplicativo abre a partir de um botão da WiseMagic, o App passa
  // onClose e esta barra aparece no topo para voltar à plataforma. No uso
  // isolado (sem onClose) o aplicativo abre exatamente como no espaço.
  return (
    <QueryClientProvider client={queryClient}>
      {onClose ? (
        <div className="sticky top-0 z-50 flex items-center gap-3 border-b border-white/10 bg-black/95 px-3 py-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/20 px-4 py-2 text-sm font-bold text-white hover:bg-white/10 lg:text-base"
          >
            ← Voltar
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-white/60 lg:text-sm">
            WiseMagic
          </span>
        </div>
      ) : null}
      <AppInner />
    </QueryClientProvider>
  );
}
