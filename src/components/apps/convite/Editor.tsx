import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionFields } from "../../../lib/space-fields";
import type { Actions } from "../../../../server/apps/convite/actions";
import { api, type ApiResponse } from "./api";
import { CanvasArt } from "./CanvasArt";
import { FontPicker } from "./FontPicker";
import { exportArtPng } from "./fx";
import { copyText, inviteRouteFor } from "./invite-link";
import { exportClickablePdf, whatsappPdfShareText } from "./pdf";
import {
CATEGORIES,
DRESS_OPTIONS,
EFFECTS,
HOTSPOT_KINDS,
IMAGE_KINDS,
parseDesign,
parseDetails,
slugify,
uid,
type ConviteElement,
type Design,
type Details,
type GiftItem,
type Hotspot,
} from "./types";
import {
Field,
Modal,
btnDanger,
btnGhost,
btnPrimary,
formatDateTime,
inputCls,
labelCls,
readFileBase64,
} from "./ui";

type Invitation = ApiResponse<typeof api, "getInvitation">;
type LibraryImage = ApiResponse<typeof api, "listLibrary">["images"][number];

const GRADIENTS: { name: string; css: string }[] = [
  { name: "Lilás & Rosa", css: "linear-gradient(160deg,#2a1b3d 0%,#7C3AED 55%,#EC4899 130%)" },
  { name: "Noite Roxa", css: "linear-gradient(160deg,#0f0a1a 0%,#2a1b3d 60%,#4c1d95 130%)" },
  { name: "Pérola", css: "linear-gradient(160deg,#fdf4ff 0%,#fae8ff 45%,#f5d0fe 100%)" },
  { name: "Pôr do Sol", css: "linear-gradient(160deg,#fff7ed 0%,#ffedd5 50%,#fbcfe8 120%)" },
  { name: "Azul & Rosa", css: "linear-gradient(120deg,#dbeafe 0%,#fbcfe8 100%)" },
  { name: "Grafite & Ouro", css: "linear-gradient(160deg,#111827 0%,#1f2937 55%,#78350f 140%)" },
  { name: "Cor sólida", css: "" },
];

const TABS = [
  { id: "arte", label: "Arte" },
  { id: "textos", label: "Textos" },
  { id: "local", label: "Local e traje" },
  { id: "musica", label: "Música" },
  { id: "video", label: "Vídeo animado" },
  { id: "efeitos", label: "Efeitos e módulos" },
  { id: "presentes", label: "Presentes" },
  { id: "publicar", label: "Publicar" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const FIELDS = actionFields<typeof Actions>();

export function Editor({
  invitationId,
  onBack,
  onOpenGuest,
  onOpenPanel,
}: {
  invitationId: number;
  onBack: () => void;
  onOpenGuest: (slug: string) => void;
  onOpenPanel: (id: number) => void;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["invitation", invitationId],
    queryFn: () => api.getInvitation({ id: invitationId }),
  });

  if (query.isPending) {
    return <p className="p-6 text-center text-[var(--dim)]">Carregando o convite…</p>;
  }
  if (query.error || !query.data) {
    return (
      <div className="p-6 text-center">
        <p className="text-red-300">Não foi possível abrir este convite.</p>
        <button type="button" className={`${btnGhost} mt-4`} onClick={onBack}>
          Voltar ao painel
        </button>
      </div>
    );
  }
  return (
    <EditorInner
      key={query.data.updated_at}
      invitation={query.data}
      onBack={onBack}
      onOpenGuest={onOpenGuest}
      onOpenPanel={onOpenPanel}
      invalidate={() => {
        void queryClient.invalidateQueries({ queryKey: ["invitations"] });
        void queryClient.invalidateQueries({ queryKey: ["stats"] });
      }}
    />
  );
}

function EditorInner({
  invitation,
  onBack,
  onOpenGuest,
  onOpenPanel,
  invalidate,
}: {
  invitation: Invitation;
  onBack: () => void;
  onOpenGuest: (slug: string) => void;
  onOpenPanel: (id: number) => void;
  invalidate: () => void;
}) {
  const [name, setName] = useState(invitation.name);
  const queryClient = useQueryClient();
  const [category, setCategory] = useState(invitation.category);
  const [design, setDesign] = useState<Design>(() => parseDesign(invitation.design));
  const [details, setDetails] = useState<Details>(() => parseDetails(invitation.details));
  const [status, setStatus] = useState(invitation.status);
  const [slug, setSlug] = useState<string | null>(invitation.slug);
  const [tab, setTab] = useState<TabId>("arte");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [saveState, setSaveState] = useState<"salvo" | "salvando" | "erro">("salvo");
  const [picker, setPicker] = useState<
    | { mode: "element" }
    | { mode: "background" }
    | { mode: "gift"; giftId: string }
    | null
  >(null);
  const [notice, setNotice] = useState("");

  const pastRef = useRef<string[]>([]);
  const futureRef = useRef<string[]>([]);
  const [, setHistTick] = useState(0);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  const selected = design.elements.find((e) => e.id === selectedId) ?? null;

  const blobKeys = useMemo(() => {
    const keys = new Set<string>();
    if (design.bgBlobKey) keys.add(design.bgBlobKey);
    for (const el of design.elements) if (el.blobKey) keys.add(el.blobKey);
    if (details.musicBlobKey) keys.add(details.musicBlobKey);
    if (details.videoBlobKey) keys.add(details.videoBlobKey);
    for (const g of details.gifts) if (g.blobKey) keys.add(g.blobKey);
    return [...keys];
  }, [design, details]);

  const urlsQuery = useQuery({
    queryKey: ["blobUrls", blobKeys.join(",")],
    queryFn: () => api.getBlobUrls({ keys: blobKeys }),
    enabled: blobKeys.length > 0,
  });
  const urls = urlsQuery.data?.urls ?? {};

  const saveMutation = useMutation({
    mutationFn: async (payload: {
      name: string;
      category: string;
      design: Design;
      details: Details;
    }) => {
      const cover =
        payload.design.bgBlobKey ??
        payload.design.elements.find((e) => e.type === "image" && e.blobKey)?.blobKey ??
        null;
      return await api.updateInvitation({
        id: invitation.id,
        name: payload.name,
        category: payload.category,
        design: JSON.stringify(payload.design),
        details: JSON.stringify(payload.details),
        cover_blob_key: cover,
      });
    },
    onSuccess: () => setSaveState("salvo"),
    onError: () => setSaveState("erro"),
  });
  const saveRef = useRef(saveMutation.mutate);
  saveRef.current = saveMutation.mutate;

  // Autosave (debounced) whenever something changes after the first render.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setSaveState("salvando");
    const t = setTimeout(() => {
      saveRef.current({ name, category, design, details });
    }, 1100);
    return () => clearTimeout(t);
  }, [name, category, design, details]);

  function commitDesign(next: Design, record = true) {
    if (record) {
      pastRef.current = [...pastRef.current.slice(-59), JSON.stringify(design)];
      futureRef.current = [];
      setHistTick((v) => v + 1);
    }
    setDesign(next);
  }

  function undo() {
    const prev = pastRef.current[pastRef.current.length - 1];
    if (!prev) return;
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [...futureRef.current, JSON.stringify(design)];
    setDesign(parseDesign(prev));
    setHistTick((v) => v + 1);
  }

  function redo() {
    const next = futureRef.current[futureRef.current.length - 1];
    if (!next) return;
    futureRef.current = futureRef.current.slice(0, -1);
    pastRef.current = [...pastRef.current, JSON.stringify(design)];
    setDesign(parseDesign(next));
    setHistTick((v) => v + 1);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      if (typing) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        deleteElement(selectedId);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function updateElement(id: string, patch: Partial<ConviteElement>, record = true) {
    commitDesign(
      {
        ...design,
        elements: design.elements.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      },
      record,
    );
  }

  function addText() {
    const el: ConviteElement = {
      id: uid(),
      type: "text",
      text: "Novo texto",
      fontFamily: "Playfair Display",
      fontSize: 26,
      color: "#ffffff",
      align: "center",
      bold: false,
      italic: false,
      x: 10,
      y: 40,
      w: 80,
      rotation: 0,
      opacity: 1,
      shadow: true,
      locked: false,
      z: design.elements.length + 1,
    };
    commitDesign({ ...design, elements: [...design.elements, el] });
    setSelectedId(el.id);
  }

  function addImageElement(image: LibraryImage) {
    const el: ConviteElement = {
      id: uid(),
      type: "image",
      blobKey: image.blob_key,
      x: 25,
      y: 30,
      w: 50,
      rotation: 0,
      opacity: 1,
      shadow: true,
      locked: false,
      z: design.elements.length + 1,
    };
    commitDesign({ ...design, elements: [...design.elements, el] });
    setSelectedId(el.id);
  }

  function deleteElement(id: string) {
    commitDesign({ ...design, elements: design.elements.filter((e) => e.id !== id) });
    if (selectedId === id) setSelectedId(null);
  }

  function moveLayer(id: string, dir: 1 | -1) {
    const sorted = [...design.elements].sort((a, b) => a.z - b.z);
    const idx = sorted.findIndex((e) => e.id === id);
    const swap = sorted[idx + dir];
    const current = sorted[idx];
    if (!swap || !current) return;
    const zCurrent = current.z;
    current.z = swap.z;
    swap.z = zCurrent;
    commitDesign({ ...design, elements: sorted });
  }

  // Drag handling on the canvas.
  function handleDragStart(e: React.PointerEvent, el: ConviteElement) {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = el.x;
    const origY = el.y;
    function onMove(ev: PointerEvent) {
      const dx = ((ev.clientX - startX) / rect.width) * 100;
      const dy = ((ev.clientY - startY) / rect.height) * 100;
      updateElement(
        el.id,
        {
          x: Math.min(95, Math.max(-20, origX + dx)),
          y: Math.min(98, Math.max(-10, origY + dy)),
        },
        false,
      );
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      pastRef.current = [...pastRef.current.slice(-59), JSON.stringify(design)];
      setHistTick((v) => v + 1);
      setDesign((current) => current);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  function handleResizeStart(e: React.PointerEvent, el: ConviteElement) {
    e.stopPropagation();
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const startX = e.clientX;
    const origW = el.w;
    function onMove(ev: PointerEvent) {
      const dw = ((ev.clientX - startX) / rect.width) * 100;
      updateElement(el.id, { w: Math.min(100, Math.max(8, origW + dw)) }, false);
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  const publishMutation = useMutation({
    mutationFn: async () => await api.publishInvitation({ id: invitation.id, slug_base: slugify(name) }),
    onSuccess: (data) => {
      setSlug(data.slug);
      setStatus("publicado");
      setNotice("Convite publicado! O link já está valendo e continua o mesmo nas próximas atualizações.");
      invalidate();
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Erro ao publicar."),
  });

  // Publishes from anywhere in the editor: saves the latest edits first so
  // the published snapshot is never behind, then opens the Publicar tab,
  // where the link, the QR Code and the guest page button live.
  async function publishNow() {
    try {
      await saveMutation.mutateAsync({ name, category, design, details });
    } catch {
      setNotice("Não foi possível salvar as últimas alterações antes de publicar. Tente de novo.");
      return;
    }
    publishMutation.mutate();
    setTab("publicar");
  }

  const versionsQuery = useQuery({
    queryKey: ["versions", invitation.id],
    queryFn: () => api.listVersions({ id: invitation.id }),
    enabled: tab === "publicar",
  });

  const restoreMutation = useMutation({
    mutationFn: async (versionId: number) =>
      await api.restoreVersion({ id: invitation.id, version_id: versionId }),
    onSuccess: () => {
      setNotice("Versão restaurada. Abra a aba Arte para conferir e publique a atualização quando quiser.");
      void queryClient.invalidateQueries({ queryKey: ["invitation", invitation.id] });
    },
    onError: (err) => setNotice(err instanceof Error ? err.message : "Erro ao restaurar."),
  });

  const inviteRoute = slug ? inviteRouteFor(slug) : "";

  async function copyRoute() {
    if (await copyText(inviteRoute)) {
      setNotice(
        "Final do endereço copiado! Junte ele ao endereço do Magic Convite compartilhado pelo Muse que a página deste convite abre direto.",
      );
    } else {
      setNotice(`Copie o final do endereço: ${inviteRoute}`);
    }
  }

  const [pdfBusy, setPdfBusy] = useState(false);

  async function downloadPdf(): Promise<boolean> {
    setPdfBusy(true);
    try {
      await exportClickablePdf({
        design,
        details,
        urls,
        name,
        filename: `${slugify(name) || "convite"}.pdf`,
      });
      setNotice(
        "PDF clicável baixado! Para enviar no WhatsApp, abra a conversa, toque no clipe 📎 > Documento e anexe o arquivo — os botões dentro dele funcionam.",
      );
      return true;
    } catch {
      setNotice("Não foi possível gerar o PDF neste aparelho.");
      return false;
    } finally {
      setPdfBusy(false);
    }
  }

  async function sendPdfWhatsApp() {
    const ok = await downloadPdf();
    if (!ok) return;
    const text = encodeURIComponent(whatsappPdfShareText(name));
    window.open(`https://wa.me/?text=${text}`, "_blank", "noreferrer");
    setNotice(
      "PDF baixado e WhatsApp aberto: é só anexar o arquivo na conversa (clipe 📎 > Documento) e enviar junto com a mensagem.",
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-3 pb-10 sm:px-4 lg:max-w-[1600px]">
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2 pt-4">
        <button type="button" className={btnGhost} onClick={onBack} aria-label="Voltar ao painel">
          ← Painel
        </button>
        <input
          {...FIELDS.updateInvitation.name}
          aria-label="Nome do evento"
          className="min-w-40 flex-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 font-[family-name:var(--font-display)] text-lg font-bold"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            status === "publicado"
              ? "bg-emerald-950 text-emerald-300"
              : status === "arquivado"
                ? "bg-zinc-800 text-zinc-300"
                : "bg-amber-950 text-amber-300"
          }`}
        >
          {status === "publicado" ? "Publicado" : status === "arquivado" ? "Arquivado" : "Rascunho"}
        </span>
        <span className="text-xs text-[var(--dim)]" role="status">
          {saveState === "salvando"
            ? "Salvando…"
            : saveState === "erro"
              ? "Erro ao salvar — toque numa aba para tentar de novo"
              : "✓ Salvo automaticamente"}
        </span>
        {slug ? (
          <button type="button" className={`${btnGhost} ml-auto`} onClick={() => setTab("publicar")}>
            🔗 Compartilhar
          </button>
        ) : (
          <button
            type="button"
            className={`${btnPrimary} ml-auto`}
            disabled={publishMutation.isPending || saveMutation.isPending}
            onClick={() => void publishNow()}
          >
            {publishMutation.isPending ? "Publicando…" : "🚀 Publicar convite"}
          </button>
        )}
      </div>

      {notice ? (
        <p className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-sm" role="status">
          {notice}
        </p>
      ) : null}

      {/* Tabs */}
      <div className="mt-4 flex flex-wrap gap-2 pb-1" role="tablist" aria-label="Seções do editor">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap ${
              tab === t.id
                ? "magic-gradient text-white"
                : "border border-[var(--border)] bg-[var(--surface)] text-[var(--dim)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,430px)_1fr]">
        {/* Canvas column */}
        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <button type="button" className={btnGhost} onClick={undo} disabled={pastRef.current.length === 0} aria-label="Desfazer">
              ↩ Desfazer
            </button>
            <button type="button" className={btnGhost} onClick={redo} disabled={futureRef.current.length === 0} aria-label="Refazer">
              ↪ Refazer
            </button>
            <div className="ml-auto flex items-center gap-1">
              <button type="button" className={`${btnGhost} min-w-11 px-0`} aria-label="Diminuir zoom" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>
                −
              </button>
              <span className="w-12 text-center text-xs text-[var(--dim)]">{Math.round(zoom * 100)}%</span>
              <button type="button" className={`${btnGhost} min-w-11 px-0`} aria-label="Aumentar zoom" onClick={() => setZoom((z) => Math.min(1.75, z + 0.25))}>
                +
              </button>
            </div>
          </div>
          <div className="overflow-auto rounded-2xl border border-[var(--border)] bg-black/30 p-3">
            <div
              ref={canvasWrapRef}
              className="relative mx-auto"
              style={{ width: `${zoom * 100}%`, maxWidth: 430 }}
            >
              <CanvasArt
                design={design}
                urls={urls}
                interactive
                selectedId={selectedId}
                onSelect={setSelectedId}
                onDragStart={handleDragStart}
              />
              {selected && !selected.locked ? (
                <button
                  type="button"
                  aria-label="Redimensionar elemento"
                  className="absolute z-50 flex h-11 w-11 items-center justify-center"
                  style={{
                    left: `calc(${selected.x + selected.w}% - 22px)`,
                    top: `calc(${selected.y}% - 22px)`,
                    touchAction: "none",
                  }}
                  onPointerDown={(e) => handleResizeStart(e, selected)}
                >
                  <span className="block h-6 w-6 rounded-full border-2 border-white bg-[var(--pink)] shadow" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-[var(--dim)]">
            Toque num elemento para selecionar. Arraste para mover; use a bolinha rosa para redimensionar.
          </p>
          {slug ? (
            <button type="button" className={`${btnPrimary} mt-3 w-full`} onClick={() => onOpenGuest(slug)}>
              👁 Ver como o convidado vê
            </button>
          ) : null}
        </div>

        {/* Panel column */}
        <div className="min-w-0">
          {tab === "arte" && (
            <ArtePanel
              design={design}
              selected={selected}
              onDesign={commitDesign}
              onUpdateElement={updateElement}
              onAddText={addText}
              onDeleteElement={deleteElement}
              onMoveLayer={moveLayer}
              onSelect={setSelectedId}
              onOpenPicker={(mode) => setPicker({ mode })}
              onDuplicate={(el) => {
                const copy: ConviteElement = {
                  ...el,
                  id: uid(),
                  x: Math.min(90, el.x + 4),
                  y: Math.min(90, el.y + 4),
                  z: design.elements.length + 1,
                };
                commitDesign({ ...design, elements: [...design.elements, copy] });
                setSelectedId(copy.id);
              }}
            />
          )}
          {tab === "textos" && (
            <TextosPanel details={details} onChange={setDetails} category={category} onCategory={setCategory} />
          )}
          {tab === "local" && <LocalPanel details={details} onChange={setDetails} />}
          {tab === "musica" && (
            <MusicaPanel
              details={details}
              onChange={setDetails}
              musicUrl={details.musicBlobKey ? urls[details.musicBlobKey] : undefined}
            />
          )}
          {tab === "video" && (
            <VideoPanel
              details={details}
              onChange={setDetails}
              videoUrl={details.videoBlobKey ? urls[details.videoBlobKey] : undefined}
            />
          )}
          {tab === "efeitos" && <EfeitosPanel details={details} onChange={setDetails} />}
          {tab === "presentes" && (
            <PresentesPanel
              details={details}
              onChange={setDetails}
              urls={urls}
              onPickPhoto={(giftId) => setPicker({ mode: "gift", giftId })}
            />
          )}
          {tab === "publicar" && (
            <div className="space-y-4">
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h3 className="font-[family-name:var(--font-display)] text-lg font-bold">Publicação</h3>
                {slug ? (
                  <>
                    <p className="mt-2 text-sm text-[var(--dim)]">
                      Para o convidado, envie o PDF clicável ou a imagem do convite: eles abrem em qualquer
                      celular. Dentro do PDF, os botões de localização, confirmar presença no WhatsApp e a
                      chave Pix funcionam de verdade.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" className={btnPrimary} onClick={() => publishMutation.mutate()} disabled={publishMutation.isPending}>
                        ⤴ Publicar atualização
                      </button>
                      <button type="button" className={btnGhost} disabled={pdfBusy} onClick={() => void downloadPdf()}>
                        {pdfBusy ? "Gerando PDF…" : "📄 Baixar PDF clicável"}
                      </button>
                      <button type="button" className={btnGhost} disabled={pdfBusy} onClick={() => void sendPdfWhatsApp()}>
                        💬 Enviar PDF no WhatsApp
                      </button>
                      <button type="button" className={btnGhost} onClick={() => onOpenPanel(invitation.id)}>
                        📊 Painel do convite
                      </button>
                      <button type="button" className={btnGhost} onClick={() => slug && onOpenGuest(slug)}>
                        👁 Ver página do convidado
                      </button>
                    </div>
                    <p className="mt-4 text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">
                      Página online do convite
                    </p>
                    <p className="mt-1 text-sm text-[var(--dim)]">
                      A página online deste convite mora dentro do Magic Convite, neste final de endereço,
                      que nunca muda quando você atualiza:
                    </p>
                    <p className="mt-1 rounded-xl bg-[var(--bg-soft)] px-3 py-2 font-mono text-sm break-all">
                      {inviteRoute}
                    </p>
                    <button type="button" className={`${btnGhost} mt-2`} onClick={() => void copyRoute()}>
                      🔗 Copiar final do endereço
                    </button>
                    <p className="mt-2 text-xs text-[var(--dim)]">
                      Para um convidado abrir a página online: compartilhe o Magic Convite pelo botão
                      Compartilhar do próprio Muse e junte esse final ao endereço compartilhado — a página
                      deste convite abre direto. Endereço de aplicativo quem fornece é o Muse; o endereço
                      interno que o aplicativo mostrava antes era endereço de sessão e por isso respondia
                      que não era possível abrir.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-sm text-[var(--dim)]">
                      Ao publicar, o convite ganha a página online dele dentro do aplicativo, com um final
                      de endereço que nunca muda. Você pode editar e publicar atualizações depois — o final
                      continua o mesmo.
                    </p>
                    <button
                      type="button"
                      className={`${btnPrimary} mt-3`}
                      onClick={() => publishMutation.mutate()}
                      disabled={publishMutation.isPending}
                    >
                      ✨ Publicar convite
                    </button>
                  </>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={btnGhost}
                    onClick={() => {
                      void exportArtPng(design, urls, `${slugify(name) || "convite"}.png`).catch(() =>
                        setNotice("Não foi possível gerar a imagem neste aparelho."),
                      );
                    }}
                  >
                    🖼 Baixar imagem (PNG)
                  </button>
                  <button type="button" className={btnGhost} disabled={pdfBusy} onClick={() => void downloadPdf()}>
                    {pdfBusy ? "Gerando PDF…" : "📄 Baixar PDF clicável"}
                  </button>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <Field label="Título para compartilhamento">
                    <input
                      className={inputCls}
                      value={details.shareTitle}
                      placeholder={name}
                      onChange={(e) => setDetails({ ...details, shareTitle: e.target.value })}
                    />
                  </Field>
                  <Field label="Descrição para compartilhamento">
                    <input
                      className={inputCls}
                      value={details.shareDescription}
                      onChange={(e) => setDetails({ ...details, shareDescription: e.target.value })}
                    />
                  </Field>
                </div>
              </section>

              <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                <h3 className="font-[family-name:var(--font-display)] text-lg font-bold">Versões anteriores</h3>
                {versionsQuery.isPending ? (
                  <p className="mt-2 text-sm text-[var(--dim)]">Carregando…</p>
                ) : (versionsQuery.data?.versions.length ?? 0) === 0 ? (
                  <p className="mt-2 text-sm text-[var(--dim)]">
                    Nenhuma versão ainda. Cada publicação guarda uma cópia restaurável do convite.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {versionsQuery.data?.versions.map((v) => (
                      <li
                        key={v.id}
                        className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--bg-soft)] px-3 py-2"
                      >
                        <span className="flex-1 text-sm">
                          {v.note || "Versão"} · {formatDateTime(v.created_at)}
                        </span>
                        <button
                          type="button"
                          className={btnGhost}
                          disabled={restoreMutation.isPending}
                          onClick={() => restoreMutation.mutate(v.id)}
                        >
                          Restaurar
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </div>
      </div>

      {picker ? (
        <LibraryPicker
          onClose={() => setPicker(null)}
          onPick={(image) => {
            if (picker.mode === "element") addImageElement(image);
            else if (picker.mode === "background")
              commitDesign({ ...design, bgBlobKey: image.blob_key, bgGradient: design.bgGradient, bgArt: "" });
            else if (picker.mode === "gift")
              setDetails({
                ...details,
                gifts: details.gifts.map((g) =>
                  g.id === picker.giftId ? { ...g, blobKey: image.blob_key } : g,
                ),
              });
            setPicker(null);
          }}
        />
      ) : null}
    </div>
  );
}

// ---------- Panels ----------

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
      <h3 className="mb-3 font-[family-name:var(--font-display)] text-lg font-bold">{title}</h3>
      {children}
    </section>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl bg-[var(--bg-soft)] px-3 py-2">
      <span className="text-sm font-semibold">{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-5 w-5 accent-fuchsia-500"
      />
    </label>
  );
}

function ArtePanel({
  design,
  selected,
  onDesign,
  onUpdateElement,
  onAddText,
  onDeleteElement,
  onMoveLayer,
  onSelect,
  onOpenPicker,
  onDuplicate,
}: {
  design: Design;
  selected: ConviteElement | null;
  onDesign: (d: Design) => void;
  onUpdateElement: (id: string, patch: Partial<ConviteElement>) => void;
  onAddText: () => void;
  onDeleteElement: (id: string) => void;
  onMoveLayer: (id: string, dir: 1 | -1) => void;
  onSelect: (id: string | null) => void;
  onOpenPicker: (mode: "element" | "background") => void;
  onDuplicate: (el: ConviteElement) => void;
}) {
  const layers = [...design.elements].sort((a, b) => b.z - a.z);
  return (
    <div className="space-y-4">
      <Section title="Fundo do convite">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Estilo de fundo">
            <select
              className={inputCls}
              aria-label="Estilo de fundo"
              value={design.bgGradient}
              onChange={(e) => onDesign({ ...design, bgGradient: e.target.value, bgArt: "" })}
            >
              {GRADIENTS.map((g) => (
                <option key={g.name} value={g.css}>
                  {g.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Cor de fundo">
            <input
              type="color"
              aria-label="Cor de fundo"
              value={design.bgColor}
              onChange={(e) => onDesign({ ...design, bgColor: e.target.value, bgGradient: "", bgArt: "" })}
              className="h-11 w-full cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)]"
            />
          </Field>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={btnGhost} onClick={() => onOpenPicker("background")}>
            🖼 Escolher imagem de fundo
          </button>
          {design.bgBlobKey ? (
            <button
              type="button"
              className={btnGhost}
              onClick={() => onDesign({ ...design, bgBlobKey: null })}
            >
              Remover imagem de fundo
            </button>
          ) : null}
          {design.bgArt ? (
            <button
              type="button"
              className={btnGhost}
              onClick={() => onDesign({ ...design, bgArt: "" })}
            >
              Remover arte do modelo
            </button>
          ) : null}
        </div>
        <p className="mt-2 text-xs text-[var(--dim)]">
          As imagens enviadas são guardadas do jeitinho que você mandou — personagens e fotos não são
          alterados.
        </p>
      </Section>

      <Section title="Elementos">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnPrimary} onClick={onAddText}>
            ＋ Adicionar texto
          </button>
          <button type="button" className={btnGhost} onClick={() => onOpenPicker("element")}>
            🖼 Adicionar imagem / personagem
          </button>
        </div>
        {selected ? (
          <div className="mt-4 space-y-3 rounded-2xl bg-[var(--bg-soft)] p-3">
            <p className="text-sm font-bold">
              {selected.type === "text" ? "Texto selecionado" : "Imagem selecionada"}
            </p>
            {selected.type === "text" ? (
              <>
                <Field label="Texto">
                  <textarea
                    className={inputCls}
                    rows={2}
                    value={selected.text ?? ""}
                    onChange={(e) => onUpdateElement(selected.id, { text: e.target.value })}
                  />
                </Field>
                <Field label="Fonte">
                  <FontPicker
                    value={selected.fontFamily ?? "Outfit"}
                    sampleText={selected.text ?? ""}
                    onChange={(family) => onUpdateElement(selected.id, { fontFamily: family })}
                  />
                </Field>
                <Field label="Cor do texto">
                  <input
                    type="color"
                    aria-label="Cor do texto"
                    value={selected.color ?? "#ffffff"}
                    onChange={(e) => onUpdateElement(selected.id, { color: e.target.value })}
                    className="h-11 w-full cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface)]"
                  />
                </Field>
                <div className="grid grid-cols-3 gap-2">
                  {(["left", "center", "right"] as const).map((a) => (
                    <button
                      key={a}
                      type="button"
                      aria-label={`Alinhar ${a === "left" ? "à esquerda" : a === "center" ? "ao centro" : "à direita"}`}
                      className={selected.align === a ? btnPrimary : btnGhost}
                      onClick={() => onUpdateElement(selected.id, { align: a })}
                    >
                      {a === "left" ? "⬅" : a === "center" ? "↔" : "➡"}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={selected.bold ? btnPrimary : btnGhost}
                    aria-label="Negrito"
                    onClick={() => onUpdateElement(selected.id, { bold: !selected.bold })}
                  >
                    <b>B</b>
                  </button>
                  <button
                    type="button"
                    className={selected.italic ? btnPrimary : btnGhost}
                    aria-label="Itálico"
                    onClick={() => onUpdateElement(selected.id, { italic: !selected.italic })}
                  >
                    <i>I</i>
                  </button>
                </div>
              </>
            ) : null}
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className={labelCls}>Tamanho {selected.type === "text" ? `(fonte ${selected.fontSize ?? 24})` : ""}</span>
                <input
                  type="range"
                  aria-label="Tamanho do elemento"
                  min={selected.type === "text" ? 10 : 8}
                  max={selected.type === "text" ? 90 : 100}
                  value={selected.type === "text" ? (selected.fontSize ?? 24) : selected.w}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (selected.type === "text") onUpdateElement(selected.id, { fontSize: v });
                    else onUpdateElement(selected.id, { w: v });
                  }}
                  className="w-full accent-fuchsia-500"
                />
              </label>
              <label className="block">
                <span className={labelCls}>Girar ({selected.rotation}°)</span>
                <input
                  type="range"
                  aria-label="Rotação do elemento"
                  min={-180}
                  max={180}
                  value={selected.rotation}
                  onChange={(e) => onUpdateElement(selected.id, { rotation: Number(e.target.value) })}
                  className="w-full accent-fuchsia-500"
                />
              </label>
              <label className="block">
                <span className={labelCls}>Transparência ({Math.round(selected.opacity * 100)}%)</span>
                <input
                  type="range"
                  aria-label="Transparência do elemento"
                  min={10}
                  max={100}
                  value={Math.round(selected.opacity * 100)}
                  onChange={(e) => onUpdateElement(selected.id, { opacity: Number(e.target.value) / 100 })}
                  className="w-full accent-fuchsia-500"
                />
              </label>
              <label className="block">
                <span className={labelCls}>Largura ({Math.round(selected.w)}%)</span>
                <input
                  type="range"
                  aria-label="Largura do elemento"
                  min={8}
                  max={100}
                  value={selected.w}
                  onChange={(e) => onUpdateElement(selected.id, { w: Number(e.target.value) })}
                  className="w-full accent-fuchsia-500"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Toggle
                label="Sombra"
                checked={selected.shadow}
                onChange={(v) => onUpdateElement(selected.id, { shadow: v })}
              />
              <Toggle
                label="Bloqueado"
                checked={selected.locked}
                onChange={(v) => onUpdateElement(selected.id, { locked: v })}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnGhost} onClick={() => onMoveLayer(selected.id, 1)}>
                ⬆ Trazer pra frente
              </button>
              <button type="button" className={btnGhost} onClick={() => onMoveLayer(selected.id, -1)}>
                ⬇ Mandar pra trás
              </button>
              <button type="button" className={btnGhost} onClick={() => onDuplicate(selected)}>
                ⧉ Duplicar
              </button>
              <button type="button" className={btnDanger} onClick={() => onDeleteElement(selected.id)}>
                🗑 Excluir elemento
              </button>
            </div>
          </div>
        ) : (
          <p className="mt-3 text-sm text-[var(--dim)]">
            Toque num elemento da arte (ou numa camada abaixo) para editar tamanho, giro, cor e posição.
          </p>
        )}
      </Section>

      <Section title="Camadas">
        {layers.length === 0 ? (
          <p className="text-sm text-[var(--dim)]">Nenhum elemento ainda.</p>
        ) : (
          <ul className="space-y-1">
            {layers.map((el) => (
              <li key={el.id}>
                <button
                  type="button"
                  onClick={() => onSelect(el.id)}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm ${
                    selected?.id === el.id
                      ? "magic-gradient font-bold text-white"
                      : "bg-[var(--bg-soft)]"
                  }`}
                >
                  <span>{el.type === "text" ? "T" : "🖼"}</span>
                  <span className="flex-1 truncate">
                    {el.type === "text" ? (el.text?.split("\n")[0] || "Texto") : "Imagem / personagem"}
                  </span>
                  {el.locked ? <span aria-label="Bloqueado">🔒</span> : null}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

function TextosPanel({
  details,
  onChange,
  category,
  onCategory,
}: {
  details: Details;
  onChange: (d: Details) => void;
  category: string;
  onCategory: (c: string) => void;
}) {
  const set = (patch: Partial<Details>) => onChange({ ...details, ...patch });
  return (
    <Section title="Informações do evento">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Categoria">
          <select className={inputCls} aria-label="Categoria do convite" value={category} onChange={(e) => onCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Nome do(a) homenageado(a)">
          <input className={inputCls} value={details.celebrantName} onChange={(e) => set({ celebrantName: e.target.value })} />
        </Field>
        <Field label="Idade (se fizer aniversário)">
          <input className={inputCls} value={details.age} placeholder="Ex.: 5 anos" onChange={(e) => set({ age: e.target.value })} />
        </Field>
        <Field label="Data do evento">
          <input type="date" className={inputCls} aria-label="Data do evento" value={details.eventDate} onChange={(e) => set({ eventDate: e.target.value })} />
        </Field>
        <Field label="Horário">
          <input type="time" className={inputCls} aria-label="Horário do evento" value={details.eventTime} onChange={(e) => set({ eventTime: e.target.value })} />
        </Field>
        <Field label="Frase principal">
          <input className={inputCls} value={details.headline} onChange={(e) => set({ headline: e.target.value })} />
        </Field>
        <Field label="Nome dos pais / organizadores">
          <input className={inputCls} value={details.parentsNames} onChange={(e) => set({ parentsNames: e.target.value })} />
        </Field>
        <Field label="Texto de abertura">
          <input className={inputCls} value={details.envelopeText} onChange={(e) => set({ envelopeText: e.target.value })} />
        </Field>
        <Field label="Nome do destinatário (opcional)">
          <input className={inputCls} value={details.recipientName} placeholder="Ex.: Família Silva" onChange={(e) => set({ recipientName: e.target.value })} />
        </Field>
      </div>
      <div className="mt-3 grid gap-3">
        <Field label="Mensagem do convite">
          <textarea className={inputCls} rows={3} value={details.messageText} onChange={(e) => set({ messageText: e.target.value })} />
        </Field>
        <Field label="Informações adicionais">
          <textarea className={inputCls} rows={2} value={details.extraInfo} onChange={(e) => set({ extraInfo: e.target.value })} />
        </Field>
      </div>
      <p className="mt-2 text-xs text-[var(--dim)]">
        Estes textos aparecem nas seções do convite interativo. Os textos da arte ficam separados do fundo
        e podem ser trocados a qualquer momento na aba Arte.
      </p>
    </Section>
  );
}

function LocalPanel({
  details,
  onChange,
}: {
  details: Details;
  onChange: (d: Details) => void;
}) {
  const set = (patch: Partial<Details>) => onChange({ ...details, ...patch });
  return (
    <div className="space-y-4">
      <Section title="Localização">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome do local">
            <input className={inputCls} value={details.venueName} onChange={(e) => set({ venueName: e.target.value })} />
          </Field>
          <Field label="Rua">
            <input className={inputCls} value={details.street} onChange={(e) => set({ street: e.target.value })} />
          </Field>
          <Field label="Número">
            <input className={inputCls} value={details.number} onChange={(e) => set({ number: e.target.value })} />
          </Field>
          <Field label="Bairro">
            <input className={inputCls} value={details.district} onChange={(e) => set({ district: e.target.value })} />
          </Field>
          <Field label="Cidade">
            <input className={inputCls} value={details.city} onChange={(e) => set({ city: e.target.value })} />
          </Field>
          <Field label="Estado">
            <input className={inputCls} value={details.state} onChange={(e) => set({ state: e.target.value })} />
          </Field>
          <Field label="CEP">
            <input className={inputCls} value={details.zip} onChange={(e) => set({ zip: e.target.value })} />
          </Field>
          <Field label="Link do Google Maps (opcional)">
            <input className={inputCls} value={details.mapsUrl} placeholder="Cole o link, se tiver" onChange={(e) => set({ mapsUrl: e.target.value })} />
          </Field>
        </div>
        <p className="mt-2 text-xs text-[var(--dim)]">
          Sem link colado, o botão ABRIR LOCALIZAÇÃO do convite monta a busca no Google Maps a partir do
          endereço preenchido.
        </p>
      </Section>
      <Section title="Como se vestir">
        <div className="grid gap-3">
          <Field label="Traje recomendado">
            <select className={inputCls} aria-label="Traje recomendado" value={details.dressCode} onChange={(e) => set({ dressCode: e.target.value })}>
              {DRESS_OPTIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Orientações sobre o traje">
            <textarea className={inputCls} rows={2} value={details.dressNote} onChange={(e) => set({ dressNote: e.target.value })} />
          </Field>
        </div>
      </Section>
    </div>
  );
}

function MusicaPanel({
  details,
  onChange,
  musicUrl,
}: {
  details: Details;
  onChange: (d: Details) => void;
  musicUrl?: string;
}) {
  const set = (patch: Partial<Details>) => onChange({ ...details, ...patch });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const parsed = await readFileBase64(file);
      return await api.uploadAudio({
        name: parsed.name,
        data_base64: parsed.dataBase64,
        mime_type: parsed.mimeType,
      });
    },
    onSuccess: (data, file) => {
      set({ musicBlobKey: data.blob_key, musicName: file.name, musicEnabled: true });
      setUploading(false);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Erro ao enviar o áudio.");
      setUploading(false);
    },
  });
  return (
    <Section title="Música de fundo">
      <div className="space-y-3">
        <Toggle label="Música ativada" checked={details.musicEnabled} onChange={(v) => set({ musicEnabled: v })} />
        {details.musicName ? (
          <p className="text-sm">
            🎵 {details.musicName}
          </p>
        ) : (
          <p className="text-sm text-[var(--dim)]">Nenhuma música enviada ainda.</p>
        )}
        {musicUrl ? (
          <audio controls src={musicUrl} className="w-full" aria-label="Prévia da música do convite" />
        ) : null}
        <label className={`${btnGhost} cursor-pointer`}>
          {uploading ? "Enviando…" : "⬆ Enviar música (MP3)"}
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            aria-label="Enviar arquivo de música"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                setUploading(true);
                setError("");
                uploadMutation.mutate(file);
              }
              e.target.value = "";
            }}
          />
        </label>
        {details.musicBlobKey ? (
          <button type="button" className={btnGhost} onClick={() => set({ musicBlobKey: null, musicName: "" })}>
            Remover música
          </button>
        ) : null}
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <label className="block">
          <span className={labelCls}>Volume ({Math.round(details.musicVolume * 100)}%)</span>
          <input
            type="range"
            aria-label="Volume da música"
            min={0}
            max={100}
            value={Math.round(details.musicVolume * 100)}
            onChange={(e) => set({ musicVolume: Number(e.target.value) / 100 })}
            className="w-full accent-fuchsia-500"
          />
        </label>
        <p className="text-xs text-[var(--dim)]">
          A música começa quando o convidado toca no botão de música na página do convite, como os
          navegadores exigem. Envie apenas músicas que você tem direito de usar.
        </p>
      </div>
    </Section>
  );
}

function EfeitosPanel({
  details,
  onChange,
}: {
  details: Details;
  onChange: (d: Details) => void;
}) {
  const set = (patch: Partial<Details>) => onChange({ ...details, ...patch });
  return (
    <div className="space-y-4">
      <Section title="Animações do convite">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Efeito">
            <select className={inputCls} aria-label="Efeito de animação" value={details.effect} onChange={(e) => set({ effect: e.target.value })}>
              {EFFECTS.map((fx) => (
                <option key={fx.id} value={fx.id}>
                  {fx.label}
                </option>
              ))}
            </select>
          </Field>
          <label className="block">
            <span className={labelCls}>Velocidade ({details.effectSpeed.toFixed(1)}x)</span>
            <input
              type="range"
              aria-label="Velocidade do efeito"
              min={5}
              max={20}
              value={Math.round(details.effectSpeed * 10)}
              onChange={(e) => set({ effectSpeed: Number(e.target.value) / 10 })}
              className="w-full accent-fuchsia-500"
            />
          </label>
        </div>
      </Section>
      <Section title="Módulos do convite interativo">
        <div className="space-y-2">
          <Toggle label="Contagem regressiva" checked={details.countdownEnabled} onChange={(v) => set({ countdownEnabled: v })} />
          <Toggle label="Confirmação de presença (RSVP)" checked={details.rsvpEnabled} onChange={(v) => set({ rsvpEnabled: v })} />
          <Toggle label="Lista de presentes" checked={details.giftsEnabled} onChange={(v) => set({ giftsEnabled: v })} />
          <Toggle label="Livro de mensagens" checked={details.guestbookEnabled} onChange={(v) => set({ guestbookEnabled: v })} />
        </div>
        {details.rsvpEnabled ? (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Confirmações até">
              <input type="date" className={inputCls} aria-label="Data limite das confirmações" value={details.rsvpDeadline} onChange={(e) => set({ rsvpDeadline: e.target.value })} />
            </Field>
            <Field label="Máximo de acompanhantes por convidado">
              <input
                type="number"
                className={inputCls}
                aria-label="Máximo de acompanhantes"
                min={0}
                max={20}
                value={details.maxCompanions}
                onChange={(e) => set({ maxCompanions: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })}
              />
            </Field>
          </div>
        ) : null}
      </Section>
    </div>
  );
}

function VideoPanel({
  details,
  onChange,
  videoUrl,
}: {
  details: Details;
  onChange: (d: Details) => void;
  videoUrl?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = details.hotspots.find((h) => h.id === selectedId) ?? null;

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const parsed = await readFileBase64(file);
      return await api.uploadVideo({
        name: parsed.name,
        data_base64: parsed.dataBase64,
        mime_type: parsed.mimeType,
      });
    },
    onSuccess: (data) => {
      setUploading(false);
      onChange({ ...details, videoBlobKey: data.blob_key, videoName: data.blob_key, videoMode: true });
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Erro ao enviar o vídeo.");
      setUploading(false);
    },
  });

  function addHotspot(kind: string) {
    const meta = HOTSPOT_KINDS.find((k) => k.id === kind) ?? HOTSPOT_KINDS[0];
    const hotspot: Hotspot = {
      id: uid(),
      kind,
      label: meta?.label ?? "Ponto",
      info:
        kind === "roupa"
          ? "Veste tamanho "
          : kind === "calcado"
            ? "Calça número "
            : "",
      url: "",
      x: 50,
      y: 50,
    };
    onChange({ ...details, hotspots: [...details.hotspots, hotspot] });
    setSelectedId(hotspot.id);
    setPlacing(true);
  }

  function updateHotspot(id: string, patch: Partial<Hotspot>) {
    onChange({
      ...details,
      hotspots: details.hotspots.map((h) => (h.id === id ? { ...h, ...patch } : h)),
    });
  }

  function handleVideoClick(e: React.MouseEvent<HTMLDivElement>) {
    if (!placing || !selected) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.min(97, Math.max(3, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.min(95, Math.max(5, ((e.clientY - rect.top) / rect.height) * 100));
    updateHotspot(selected.id, { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    setPlacing(false);
  }

  return (
    <Section title="Convite em vídeo animado">
      <div className="space-y-4">
        <Toggle
          label="Ativar modo vídeo animado"
          checked={details.videoMode}
          onChange={(v) => onChange({ ...details, videoMode: v })}
        />
        <p className="-mt-2 text-xs text-[var(--dim)]">
          No modelo do convite em vídeo, a página do convidado abre direto no vídeo em tela cheia;
          logo depois do vídeo aparecem os botões 📍 Localização e 💬 Confirmar
          presença no WhatsApp, e os pontos clicáveis ficam sobre o vídeo.
        </p>
        <div>
          <label className={`${btnPrimary} cursor-pointer`}>
            {uploading ? "Enviando…" : details.videoBlobKey ? "🎬 Trocar o vídeo" : "🎬 Enviar vídeo animado"}
            <input
              type="file"
              accept="video/mp4,video/webm,video/quicktime"
              className="hidden"
              aria-label="Enviar vídeo animado do convite"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setUploading(true);
                  setError("");
                  uploadMutation.mutate(file);
                }
                e.target.value = "";
              }}
            />
          </label>
          <p className="mt-1 text-xs text-[var(--dim)]">MP4, WebM ou MOV, até 48 MB. O vídeo é seu — envie o convite animado já pronto.</p>
          {error ? <p className="mt-1 text-sm text-red-300">{error}</p> : null}
        </div>

        {videoUrl ? (
          <div
            className={`relative mx-auto w-full max-w-sm overflow-hidden rounded-2xl bg-black ${placing ? "cursor-crosshair outline-2 outline-[var(--accent)]" : ""}`}
            onClick={handleVideoClick}
          >
            <video src={videoUrl} controls={!placing} loop playsInline className="block aspect-[4/5] w-full object-contain" />
            {details.hotspots.map((h) => {
              const meta = HOTSPOT_KINDS.find((k) => k.id === h.kind);
              return (
                <span
                  key={h.id}
                  className={`absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-base shadow-lg ${
                    selectedId === h.id ? "bg-[var(--pink)] ring-2 ring-white" : "bg-black/70 ring-1 ring-white/70"
                  }`}
                  style={{ left: `${h.x}%`, top: `${h.y}%` }}
                  aria-hidden="true"
                >
                  {meta?.icon ?? "🔗"}
                </span>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-[var(--dim)]">Envie o vídeo para posicionar os pontos clicáveis sobre ele.</p>
        )}
        {placing && selected ? (
          <p className="rounded-xl bg-[var(--surface-2)] px-3 py-2 text-sm" role="status">
            Toque no vídeo onde o ponto “{selected.label}” deve ficar — por exemplo, sobre a roupinha, o
            sapatinho, a placa do local…
          </p>
        ) : null}

        <Field label="WhatsApp para confirmação (com DDD)">
          <input
            className={inputCls}
            inputMode="tel"
            placeholder="Ex.: 11 99999-9999"
            value={details.whatsappNumber}
            onChange={(e) => onChange({ ...details, whatsappNumber: e.target.value })}
          />
        </Field>
        <p className="-mt-2 text-xs text-[var(--dim)]">
          O ponto de WhatsApp abre a conversa já com a mensagem de confirmação preenchida.
        </p>

        <div>
          <p className={labelCls}>Adicionar ponto clicável</p>
          <div className="flex flex-wrap gap-2">
            {HOTSPOT_KINDS.map((k) => (
              <button key={k.id} type="button" className={btnGhost} onClick={() => addHotspot(k.id)}>
                {k.icon} {k.label}
              </button>
            ))}
          </div>
        </div>

        {details.hotspots.length > 0 ? (
          <div className="space-y-3">
            {details.hotspots.map((h) => {
              const meta = HOTSPOT_KINDS.find((k) => k.id === h.kind);
              const isSel = selectedId === h.id;
              return (
                <div key={h.id} className={`space-y-2 rounded-2xl p-3 ${isSel ? "bg-[var(--surface-2)]" : "bg-[var(--bg-soft)]"}`}>
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{meta?.icon ?? "🔗"}</span>
                    <input
                      className={`${inputCls} flex-1`}
                      aria-label="Texto do ponto"
                      value={h.label}
                      onChange={(e) => updateHotspot(h.id, { label: e.target.value })}
                    />
                    <button
                      type="button"
                      className={btnGhost}
                      onClick={() => {
                        setSelectedId(h.id);
                        setPlacing(true);
                      }}
                    >
                      📍 Posicionar
                    </button>
                    <button
                      type="button"
                      className={btnDanger}
                      aria-label={`Remover ponto ${h.label}`}
                      onClick={() => onChange({ ...details, hotspots: details.hotspots.filter((x) => x.id !== h.id) })}
                    >
                      🗑
                    </button>
                  </div>
                  {(h.kind === "roupa" || h.kind === "calcado" || h.kind === "presente") && (
                    <input
                      className={inputCls}
                      aria-label="Informação mostrada ao tocar no ponto"
                      placeholder={h.kind === "roupa" ? "Ex.: Veste tamanho 2" : h.kind === "calcado" ? "Ex.: Calça número 22" : "Ex.: Sugestão de presente"}
                      value={h.info}
                      onChange={(e) => updateHotspot(h.id, { info: e.target.value })}
                    />
                  )}
                  {(h.kind === "link" || h.kind === "presente") && (
                    <input
                      className={inputCls}
                      aria-label="Link do ponto (opcional)"
                      placeholder="Link (opcional)"
                      value={h.url}
                      onChange={(e) => updateHotspot(h.id, { url: e.target.value })}
                    />
                  )}
                  <p className="text-xs text-[var(--dim)]">
                    Posição: {h.x.toFixed(0)}% × {h.y.toFixed(0)}%
                    {h.kind === "localizacao" ? " · Abre o endereço do evento no mapa." : ""}
                    {h.kind === "whatsapp" ? " · Abre o WhatsApp de confirmação." : ""}
                  </p>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>
    </Section>
  );
}

function PresentesPanel({
  details,
  onChange,
  urls,
  onPickPhoto,
}: {
  details: Details;
  onChange: (d: Details) => void;
  urls: Record<string, string>;
  onPickPhoto: (giftId: string) => void;
}) {
  function addGift() {
    const gift: GiftItem = { id: uid(), name: "", category: "", note: "", url: "", blobKey: null };
    onChange({ ...details, gifts: [...details.gifts, gift], giftsEnabled: true });
  }
  function updateGift(id: string, patch: Partial<GiftItem>) {
    onChange({
      ...details,
      gifts: details.gifts.map((g) => (g.id === id ? { ...g, ...patch } : g)),
    });
  }
  return (
    <div className="space-y-4">
    <Section title="Presente em dinheiro — Pix">
      <div className="space-y-3">
        <Toggle
          label="Aceitar presentes em Pix"
          checked={details.pixEnabled}
          onChange={(v) => onChange({ ...details, pixEnabled: v })}
        />
        <p className="text-xs text-[var(--dim)]">
          O convidado vê a chave Pix, o botão de copiar e o QR Code Pix para presentear em dinheiro.
        </p>
        {details.pixEnabled ? (
          <>
            <Field label="Chave Pix">
              <input
                className={inputCls}
                placeholder="E-mail, celular, CPF ou chave aleatória"
                value={details.pixKey}
                onChange={(e) => onChange({ ...details, pixKey: e.target.value })}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome de quem recebe">
                <input
                  className={inputCls}
                  placeholder="Nome do beneficiário"
                  value={details.pixName}
                  onChange={(e) => onChange({ ...details, pixName: e.target.value })}
                />
              </Field>
              <Field label="Cidade">
                <input
                  className={inputCls}
                  placeholder="Cidade do beneficiário"
                  value={details.pixCity}
                  onChange={(e) => onChange({ ...details, pixCity: e.target.value })}
                />
              </Field>
            </div>
            <Field label="Valor sugerido (opcional)">
              <input
                className={inputCls}
                inputMode="decimal"
                placeholder="Ex.: 50,00 — deixe vazio para valor livre"
                value={details.pixAmount}
                onChange={(e) => onChange({ ...details, pixAmount: e.target.value })}
              />
            </Field>
            <p className="text-xs text-[var(--dim)]">
              O QR Code Pix é gerado na hora, no padrão do Banco Central, a partir da sua chave.
            </p>
          </>
        ) : null}
      </div>
    </Section>
    <Section title="Lista de presentes">
      <div className="space-y-3">
        {details.gifts.length === 0 ? (
          <p className="text-sm text-[var(--dim)]">
            Nenhuma sugestão ainda. Adicione presentes com foto, observação e link da loja.
          </p>
        ) : (
          details.gifts.map((gift) => (
            <div key={gift.id} className="space-y-2 rounded-2xl bg-[var(--bg-soft)] p-3">
              <div className="flex items-start gap-3">
                {gift.blobKey && urls[gift.blobKey] ? (
                  <img src={urls[gift.blobKey]} alt="" className="h-16 w-16 rounded-xl object-cover" />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-[var(--surface-2)] text-xl">
                    🎁
                  </div>
                )}
                <div className="grid flex-1 gap-2 sm:grid-cols-2">
                  <input className={inputCls} aria-label="Nome do presente" placeholder="Nome do presente" value={gift.name} onChange={(e) => updateGift(gift.id, { name: e.target.value })} />
                  <input className={inputCls} aria-label="Categoria do presente" placeholder="Categoria (ex.: Cozinha)" value={gift.category} onChange={(e) => updateGift(gift.id, { category: e.target.value })} />
                  <input className={inputCls} aria-label="Link do produto" placeholder="Link da loja" value={gift.url} onChange={(e) => updateGift(gift.id, { url: e.target.value })} />
                  <input className={inputCls} aria-label="Observação do presente" placeholder="Observação" value={gift.note} onChange={(e) => updateGift(gift.id, { note: e.target.value })} />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btnGhost} onClick={() => onPickPhoto(gift.id)}>
                  🖼 Foto do presente
                </button>
                <button
                  type="button"
                  className={btnDanger}
                  onClick={() => onChange({ ...details, gifts: details.gifts.filter((g) => g.id !== gift.id) })}
                >
                  Remover
                </button>
              </div>
            </div>
          ))
        )}
        <button type="button" className={btnPrimary} onClick={addGift}>
          ＋ Adicionar presente
        </button>
      </div>
    </Section>
    </div>
  );
}

export function LibraryPicker({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (image: LibraryImage) => void;
}) {
  const queryClient = useQueryClient();
  const library = useQuery({ queryKey: ["library"], queryFn: () => api.listLibrary({}) });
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
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : "Erro ao enviar a imagem.");
      setUploading(false);
    },
  });
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => await api.deleteLibraryImage({ id }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["library"] }),
  });
  return (
    <Modal title="Biblioteca de imagens" onClose={onClose} wide>
      <div className="mb-3 flex flex-wrap items-end gap-2">
        <label className="block flex-1">
          <span className={labelCls}>Tipo da imagem nova</span>
          <select className={inputCls} aria-label="Tipo da imagem" value={kind} onChange={(e) => setKind(e.target.value)}>
            {IMAGE_KINDS.map((k) => (
              <option key={k.id} value={k.id}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className={`${btnPrimary} cursor-pointer`}>
          {uploading ? "Enviando…" : "⬆ Enviar do aparelho"}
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
      {error ? <p className="mb-2 text-sm text-red-300">{error}</p> : null}
      {library.isPending ? (
        <p className="text-sm text-[var(--dim)]">Carregando a biblioteca…</p>
      ) : (library.data?.images.length ?? 0) === 0 ? (
        <p className="text-sm text-[var(--dim)]">
          A biblioteca está vazia. Envie fundos, personagens, fotos e elementos — eles ficam guardados
          para reutilizar em qualquer convite, sem perder qualidade.
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {library.data?.images.map((image) => (
            <div key={image.id} className="group relative overflow-hidden rounded-xl border border-[var(--border)]">
              <button
                type="button"
                onClick={() => onPick(image)}
                aria-label={`Usar imagem ${image.name}`}
                className="block w-full"
              >
                <img src={image.url} alt={image.name} className="aspect-square w-full object-cover" />
                <span className="block truncate bg-[var(--bg-soft)] px-2 py-1 text-left text-xs">
                  {image.name}
                </span>
              </button>
              <button
                type="button"
                aria-label={`Excluir imagem ${image.name}`}
                className="absolute top-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-sm text-white"
                onClick={() => deleteMutation.mutate(image.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
