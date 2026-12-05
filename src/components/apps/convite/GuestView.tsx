import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { actionFields } from "../../../lib/space-fields";
import type { Actions } from "../../../../server/apps/convite/actions";
import QRCode from "qrcode";
import { api } from "./api";
import { CanvasArt } from "./CanvasArt";
import { EffectsOverlay } from "./fx";
import { buildPixPayload } from "./pix";
import {
HOTSPOT_KINDS,
formatDateBR,
mapsLink,
parseDesign,
parseDetails,
type Details,
type Hotspot,
} from "./types";
import { btnGhost, btnPrimary, inputCls } from "./ui";

const FIELDS = actionFields<typeof Actions>();

function useCountdown(details: Details) {
  const target = useMemo(() => {
    if (!details.eventDate) return null;
    const t = new Date(`${details.eventDate}T${details.eventTime || "00:00"}:00`);
    return Number.isNaN(t.getTime()) ? null : t;
  }, [details.eventDate, details.eventTime]);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [target]);
  if (!target) return null;
  const diff = Math.max(0, target.getTime() - now);
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor(diff / 3_600_000) % 24,
    minutes: Math.floor(diff / 60_000) % 60,
    seconds: Math.floor(diff / 1000) % 60,
    passed: diff === 0,
  };
}

export function GuestView({
  slug,
  preview,
  onBack,
}: {
  slug: string;
  preview?: boolean;
  onBack: () => void;
}) {
  const query = useQuery({
    queryKey: ["public", slug],
    queryFn: () => api.getPublicInvitation({ slug, count_view: !preview }),
  });

  if (query.isPending) {
    return <p className="p-8 text-center text-[var(--dim)]">Abrindo seu convite…</p>;
  }
  if (query.error || !query.data?.found) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="text-4xl">💌</p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-2xl font-bold">
          Convite não encontrado
        </h1>
        <p className="mt-2 text-sm text-[var(--dim)]">
          Este link pode ter sido alterado ou o convite ainda não foi publicado.
        </p>
        <button type="button" className={`${btnGhost} mt-5`} onClick={onBack}>
          Voltar
        </button>
      </div>
    );
  }

  const design = parseDesign(query.data.design);
  const details = parseDetails(query.data.details);
  const keys = new Set<string>();
  if (design.bgBlobKey) keys.add(design.bgBlobKey);
  for (const el of design.elements) if (el.blobKey) keys.add(el.blobKey);
  if (details.musicBlobKey) keys.add(details.musicBlobKey);
  if (details.videoBlobKey) keys.add(details.videoBlobKey);
  for (const g of details.gifts) if (g.blobKey) keys.add(g.blobKey);

  return (
    <GuestInner
      slug={slug}
      name={query.data.name}
      design={design}
      details={details}
      blobKeys={[...keys]}
      onBack={onBack}
    />
  );
}

function GuestInner({
  slug,
  name,
  design,
  details,
  blobKeys,
  onBack,
}: {
  slug: string;
  name: string;
  design: ReturnType<typeof parseDesign>;
  details: Details;
  blobKeys: string[];
  onBack: () => void;
}) {
  const urlsQuery = useQuery({
    queryKey: ["publicUrls", slug, blobKeys.join(",")],
    queryFn: () => api.getBlobUrls({ keys: blobKeys }),
    enabled: blobKeys.length > 0,
  });
  const urls = urlsQuery.data?.urls ?? {};
  // O convite abre direto na arte, sem envelope; os links (localização,
  // confirmação, presentes, Pix…) só aparecem quando o convidado toca no
  // botão "Ver os links do convite".
  const [linksOpen, setLinksOpen] = useState(false);
  const linksRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (linksOpen) linksRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [linksOpen]);
  const [musicOn, setMusicOn] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);
  const countdown = useCountdown(details);
  const link = mapsLink(details);

  const trackMap = useMutation({
    mutationFn: async () => await api.trackMapClick({ slug }),
  });

  const musicUrl = details.musicBlobKey ? urls[details.musicBlobKey] : undefined;
  const videoUrl = details.videoBlobKey ? urls[details.videoBlobKey] : undefined;
  const [activeHotspot, setActiveHotspot] = useState<Hotspot | null>(null);
  // Modo vídeo animado (modelo Aurora Maitê): o vídeo abre em tela cheia,
  // sem envelope por cima, e depois dele vêm os botões de Localização e
  // Confirmar presença no WhatsApp.
  const isVideo = details.videoMode && !!videoUrl;
  const whatsDigits = details.whatsappNumber.replace(/\D/g, "");
  const whatsLink = whatsDigits
    ? `https://wa.me/${whatsDigits}?text=${encodeURIComponent(`Olá! Confirmo minha presença: ${name}. 🎉`)}`
    : "";
  const actionsRef = useRef<HTMLDivElement>(null);

  function handleHotspot(h: Hotspot) {
    if (h.kind === "localizacao") {
      if (link) {
        trackMap.mutate();
        window.open(link, "_blank", "noreferrer");
      }
      return;
    }
    if (h.kind === "whatsapp") {
      const digits = details.whatsappNumber.replace(/\D/g, "");
      if (digits) {
        const text = encodeURIComponent(`Olá! Confirmo minha presença: ${name}. 🎉`);
        window.open(`https://wa.me/${digits}?text=${text}`, "_blank", "noreferrer");
        return;
      }
    }
    setActiveHotspot(h);
  }

  function toggleMusic() {
    const audio = audioRef.current;
    if (!audio) return;
    if (musicOn) {
      audio.pause();
      setMusicOn(false);
    } else {
      audio.volume = details.musicVolume;
      void audio.play().then(() => setMusicOn(true)).catch(() => undefined);
    }
  }

  // Sem envelope: o convidado cai direto na arte do convite (ou no vídeo
  // em tela cheia, no modo vídeo animado).

  const addressLine = [details.street, details.number, details.district, details.city, details.state]
    .filter((s) => s.trim())
    .join(", ");

  return (
    <div className="relative min-h-screen">
      <EffectsOverlay effect={details.effect} speed={details.effectSpeed} />
      {musicUrl && details.musicEnabled ? (
        <>
          <audio ref={audioRef} src={musicUrl} loop preload="none" />
          <button
            type="button"
            onClick={toggleMusic}
            aria-label={musicOn ? "Pausar música" : "Tocar música"}
            className="fixed right-4 bottom-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-2)] text-xl shadow-lg ring-1 ring-[var(--border)]"
          >
            {musicOn ? "🔊" : "🔇"}
          </button>
        </>
      ) : null}

      {isVideo ? (
        <section aria-label="Convite em vídeo animado" className="relative h-[100dvh] w-full overflow-hidden bg-black">
          <video
            src={videoUrl}
            autoPlay
            muted
            loop
            playsInline
            controls
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0">
            {details.hotspots.map((h) => {
              const meta = HOTSPOT_KINDS.find((k) => k.id === h.kind);
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleHotspot(h)}
                  aria-label={h.label}
                  className="pointer-events-auto absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-black/70 text-lg shadow-lg ring-2 ring-white/80"
                  style={{ left: `${h.x}%`, top: `${h.y}%`, animation: "sparklePulse 1.8s ease-in-out infinite" }}
                >
                  {meta?.icon ?? "🔗"}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => actionsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
            className="absolute inset-x-0 bottom-16 mx-auto w-fit rounded-full bg-black/60 px-4 py-2 text-xs font-semibold text-white ring-1 ring-white/40"
          >
            ⬇ Desça para confirmar presença e ver a localização
          </button>
        </section>
      ) : null}

      <main className="fade-slide-in mx-auto w-full max-w-md px-4 pt-6 pb-16">
        <button type="button" onClick={onBack} className="mb-4 text-sm text-[var(--dim)] underline">
          ← Voltar
        </button>

        {!isVideo && details.envelopeText ? (
          <p className="text-center text-sm tracking-[0.3em] text-[var(--dim)] uppercase">
            {details.envelopeText}
          </p>
        ) : null}
        {!isVideo && details.recipientName ? (
          <p className="mt-2 text-center font-[family-name:var(--font-script)] text-3xl text-[var(--accent-2)]">
            Para {details.recipientName}
          </p>
        ) : null}

        {isVideo ? (
          <div ref={actionsRef} className="fade-slide-in scroll-mt-4">
            <div className="grid gap-2">
              {link ? (
                <a
                  href={link}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => trackMap.mutate()}
                  className={`${btnPrimary} magic-glow w-full`}
                >
                  📍 Localização
                </a>
              ) : null}
              {whatsLink ? (
                <a href={whatsLink} target="_blank" rel="noreferrer" className={`${btnPrimary} magic-glow w-full`}>
                  💬 Confirmar presença no WhatsApp
                </a>
              ) : null}
            </div>
            <p className="mt-2 text-center text-xs text-[var(--dim)]">
              Toque nos botões sobre o vídeo para tamanhos, presentes e outros atalhos.
            </p>
            {activeHotspot ? (
              <div className="fade-slide-in mt-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4" role="status">
                <div className="flex items-start gap-3">
                  <span className="text-2xl">
                    {HOTSPOT_KINDS.find((k) => k.id === activeHotspot.kind)?.icon ?? "🔗"}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-[family-name:var(--font-display)] font-bold">{activeHotspot.label}</p>
                    {activeHotspot.info ? <p className="mt-1 text-sm">{activeHotspot.info}</p> : null}
                    {activeHotspot.url ? (
                      <a
                        href={activeHotspot.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-sm font-semibold text-[var(--accent-2)] underline"
                      >
                        Abrir link →
                      </a>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    className={btnGhost}
                    aria-label="Fechar informação"
                    onClick={() => setActiveHotspot(null)}
                  >
                    ✕
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl shadow-2xl ring-1 ring-white/10">
            <CanvasArt design={design} urls={urls} />
          </div>
        )}

        {!linksOpen ? (
          <div className="fade-slide-in">
            <button
              type="button"
              onClick={() => setLinksOpen(true)}
              className={`${btnPrimary} magic-glow mt-6 w-full px-8`}
            >
              🔗 Ver os links do convite
            </button>
            <p className="mt-2 text-center text-xs text-[var(--dim)]">
              {isVideo
                ? "Presentes, Pix, traje e todos os detalhes — toque para abrir"
                : "Localização, confirmar presença, presentes e Pix — toque para abrir"}
            </p>
          </div>
        ) : null}

        {linksOpen ? (
          <div ref={linksRef} className="fade-slide-in scroll-mt-4">
        {details.headline ? (
          <h1 className="mt-6 text-center font-[family-name:var(--font-display)] text-2xl font-bold">
            {details.headline}
          </h1>
        ) : null}
        {details.messageText ? (
          <p className="mt-2 text-center text-[var(--dim)]">{details.messageText}</p>
        ) : null}
        {details.parentsNames ? (
          <p className="mt-2 text-center font-[family-name:var(--font-script)] text-2xl text-[var(--accent-2)]">
            {details.parentsNames}
          </p>
        ) : null}

        {details.countdownEnabled && countdown && !countdown.passed ? (
          <section aria-label="Contagem regressiva" className="mt-6">
            <p className="mb-2 text-center text-xs font-bold tracking-[0.25em] text-[var(--dim)] uppercase">
              Contagem regressiva
            </p>
            <div className="grid grid-cols-4 gap-2">
              {[
                { v: countdown.days, l: "dias" },
                { v: countdown.hours, l: "horas" },
                { v: countdown.minutes, l: "min" },
                { v: countdown.seconds, l: "seg" },
              ].map((item) => (
                <div
                  key={item.l}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] py-3 text-center"
                >
                  <p className="text-2xl font-bold tabular-nums">{String(item.v).padStart(2, "0")}</p>
                  <p className="text-xs text-[var(--dim)] uppercase">{item.l}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {(details.eventDate || details.venueName || addressLine) && (
          <section className="mt-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-[family-name:var(--font-display)] text-lg font-bold">📍 Quando e onde</h2>
            {details.eventDate ? (
              <p className="mt-2 text-sm">
                🗓 {formatDateBR(details.eventDate)}
                {details.eventTime ? ` · às ${details.eventTime}` : ""}
              </p>
            ) : null}
            {details.venueName ? <p className="mt-1 text-sm font-semibold">{details.venueName}</p> : null}
            {addressLine ? <p className="text-sm text-[var(--dim)]">{addressLine}</p> : null}
            {details.zip ? <p className="text-sm text-[var(--dim)]">CEP {details.zip}</p> : null}
            {link ? (
              <a
                href={link}
                target="_blank"
                rel="noreferrer"
                onClick={() => trackMap.mutate()}
                className={`${btnPrimary} mt-4 w-full`}
              >
                🗺 Abrir localização
              </a>
            ) : null}
          </section>
        )}

        <section className="mt-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-bold">👗 Como se vestir</h2>
          <p className="mt-2 text-sm">
            Traje: <strong>{details.dressCode}</strong>
          </p>
          {details.dressNote ? <p className="mt-1 text-sm text-[var(--dim)]">{details.dressNote}</p> : null}
          {details.extraInfo ? (
            <p className="mt-3 border-t border-[var(--border)] pt-3 text-sm text-[var(--dim)]">
              {details.extraInfo}
            </p>
          ) : null}
        </section>

        {details.rsvpEnabled ? <RsvpForm slug={slug} maxCompanions={details.maxCompanions} /> : null}

        {details.giftsEnabled && details.gifts.length > 0 ? (
          <section className="mt-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
            <h2 className="font-[family-name:var(--font-display)] text-lg font-bold">🎁 Lista de presentes</h2>
            <div className="mt-3 space-y-3">
              {details.gifts.map((gift) => (
                <div key={gift.id} className="flex gap-3 rounded-2xl bg-[var(--bg-soft)] p-3">
                  {gift.blobKey && urls[gift.blobKey] ? (
                    <img src={urls[gift.blobKey]} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-2)] text-xl">
                      🎁
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{gift.name || "Presente"}</p>
                    {gift.category ? <p className="text-xs text-[var(--dim)]">{gift.category}</p> : null}
                    {gift.note ? <p className="text-sm text-[var(--dim)]">{gift.note}</p> : null}
                    {gift.url ? (
                      <a
                        href={gift.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-block text-sm font-semibold text-[var(--accent-2)] underline"
                      >
                        Ver na loja →
                      </a>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {details.pixEnabled && details.pixKey ? <PixSection details={details} /> : null}

        {details.guestbookEnabled ? <GuestbookForm slug={slug} /> : null}
          </div>
        ) : null}

        <p className="mt-8 text-center font-[family-name:var(--font-script)] text-2xl text-[var(--dim)]">
          Seu convite, sua história, sua magia.
        </p>
      </main>
    </div>
  );
}

function PixSection({ details }: { details: Details }) {
  const [qr, setQr] = useState("");
  const [notice, setNotice] = useState("");
  const payload = useMemo(
    () =>
      buildPixPayload({
        key: details.pixKey,
        name: details.pixName,
        city: details.pixCity,
        amount: details.pixAmount,
      }),
    [details.pixKey, details.pixName, details.pixCity, details.pixAmount],
  );
  useEffect(() => {
    if (!payload) return;
    let alive = true;
    QRCode.toDataURL(payload, { width: 480, margin: 2, color: { dark: "#2a1b3d", light: "#ffffff" } })
      .then((url) => {
        if (alive) setQr(url);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [payload]);

  async function copy(text: string, message: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(message);
    } catch {
      setNotice(`Copie manualmente: ${text}`);
    }
  }

  return (
    <section className="mt-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="font-[family-name:var(--font-display)] text-lg font-bold">💚 Presentear com Pix</h2>
      <p className="mt-1 text-sm text-[var(--dim)]">
        Prefere presentear em dinheiro? Envie um Pix de qualquer valor
        {details.pixAmount ? ` (sugestão: R$ ${details.pixAmount})` : ""} para:
      </p>
      {qr ? (
        <div className="mt-3 flex justify-center">
          <div className="rounded-2xl bg-white p-2">
            <img src={qr} alt="QR Code Pix para presentear" className="h-44 w-44" />
          </div>
        </div>
      ) : null}
      {details.pixName ? (
        <p className="mt-2 text-center text-sm">
          Beneficiário: <strong>{details.pixName}</strong>
        </p>
      ) : null}
      <p className="mt-2 rounded-xl bg-[var(--bg-soft)] px-3 py-2 text-center font-mono text-sm break-all">
        {details.pixKey}
      </p>
      {notice ? (
        <p className="mt-2 text-center text-sm text-emerald-300" role="status">
          {notice}
        </p>
      ) : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" className={btnPrimary} onClick={() => void copy(details.pixKey, "Chave Pix copiada!")}>
          📋 Copiar chave Pix
        </button>
        <button type="button" className={btnGhost} onClick={() => void copy(payload, "Código Pix copiado!")}>
          💚 Copiar código Pix
        </button>
      </div>
      <p className="mt-2 text-center text-xs text-[var(--dim)]">
        Aponte a câmera para o QR Code ou use o Pix copia e cola no app do seu banco.
      </p>
    </section>
  );
}

function RsvpForm({ slug, maxCompanions }: { slug: string; maxCompanions: number }) {
  const [guestName, setGuestName] = useState("");
  const [attending, setAttending] = useState<"sim" | "nao">("sim");
  const [companions, setCompanions] = useState(0);
  const [note, setNote] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: async () =>
      await api.submitRsvp({
        slug,
        guest_name: guestName.trim(),
        attending,
        companions: attending === "sim" ? companions : 0,
        note: note.trim(),
      }),
    onSuccess: () => setDone(true),
    onError: (err) => setError(err instanceof Error ? err.message : "Não foi possível enviar."),
  });
  return (
    <section className="mt-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="font-[family-name:var(--font-display)] text-lg font-bold">✅ Confirmar presença</h2>
      {done ? (
        <p className="mt-3 rounded-xl bg-emerald-950/60 px-3 py-2 text-sm text-emerald-200" role="status">
          Obrigado! Sua resposta foi registrada. 💜
        </p>
      ) : (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!guestName.trim()) {
              setError("Escreva seu nome para confirmar.");
              return;
            }
            setError("");
            mutation.mutate();
          }}
        >
          <input
            {...FIELDS.submitRsvp.guest_name}
            className={inputCls}
            aria-label="Seu nome"
            placeholder="Seu nome"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Você vai comparecer?">
            <button
              type="button"
              role="radio"
              aria-checked={attending === "sim"}
              className={attending === "sim" ? btnPrimary : btnGhost}
              onClick={() => setAttending("sim")}
            >
              🎉 Eu vou!
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={attending === "nao"}
              className={attending === "nao" ? btnPrimary : btnGhost}
              onClick={() => setAttending("nao")}
            >
              😢 Não vou poder
            </button>
          </div>
          {attending === "sim" && maxCompanions > 0 ? (
            <label className="block">
              <span className="mb-1 block text-xs font-semibold tracking-wide text-[var(--dim)] uppercase">
                Acompanhantes (até {maxCompanions})
              </span>
              <select
                className={inputCls}
                aria-label="Quantidade de acompanhantes"
                value={companions}
                onChange={(e) => setCompanions(Number(e.target.value))}
              >
                {Array.from({ length: maxCompanions + 1 }, (_, i) => (
                  <option key={i} value={i}>
                    {i === 0 ? "Só eu" : `${i} acompanhante${i > 1 ? "s" : ""}`}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <input
            {...FIELDS.submitRsvp.note}
            className={inputCls}
            aria-label="Observação (opcional)"
            placeholder="Observação (opcional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <button type="submit" className={`${btnPrimary} w-full`} disabled={mutation.isPending}>
            Enviar confirmação
          </button>
        </form>
      )}
    </section>
  );
}

function GuestbookForm({ slug }: { slug: string }) {
  const [guestName, setGuestName] = useState("");
  const [message, setMessage] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: async () =>
      await api.submitMessage({ slug, guest_name: guestName.trim(), message: message.trim() }),
    onSuccess: () => setDone(true),
    onError: (err) => setError(err instanceof Error ? err.message : "Não foi possível enviar."),
  });
  return (
    <section className="mt-4 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <h2 className="font-[family-name:var(--font-display)] text-lg font-bold">💌 Deixe uma mensagem</h2>
      {done ? (
        <p className="mt-3 rounded-xl bg-emerald-950/60 px-3 py-2 text-sm text-emerald-200" role="status">
          Mensagem enviada! Ela aparece depois da aprovação de quem organizou a festa. ✨
        </p>
      ) : (
        <form
          className="mt-3 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!guestName.trim() || !message.trim()) {
              setError("Escreva seu nome e a mensagem.");
              return;
            }
            setError("");
            mutation.mutate();
          }}
        >
          <input
            {...FIELDS.submitMessage.guest_name}
            className={inputCls}
            aria-label="Seu nome"
            placeholder="Seu nome"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
          />
          <textarea
            {...FIELDS.submitMessage.message}
            className={inputCls}
            aria-label="Sua mensagem"
            placeholder="Feliz aniversário! Que sua vida seja cheia de alegria…"
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <button type="submit" className={`${btnGhost} w-full`} disabled={mutation.isPending}>
            Enviar mensagem
          </button>
        </form>
      )}
    </section>
  );
}
