import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  MoreVertical,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
  Film,
  ZoomIn,
  Maximize2,
} from 'lucide-react';
import { RATIOS } from './lib/prompts.ts';

export type Shot = {
  status: 'pending' | 'success' | 'failed';
  imageUrl?: string;
  loadingText?: string;
  isFinalFrame?: boolean;
  caption?: string;
  stories?: string[];
  captionLoading?: boolean;
  ratio: string;
  movement?: string | null;
  videoUrl?: string;
  clips?: string[];
  videoPrompts?: Record<number, string>;
  videoLoading?: boolean;
  videoProgress?: string;
  audioUrl?: string;
  audioLoading?: boolean;
};

const ratioClass: Record<string, string> = {
  '1:1': 'aspect-square',
  '4:5': 'aspect-[4/5]',
  '9:16': 'aspect-[9/16]',
  '16:9': 'aspect-video',
};

function CopyButton({
  text,
  label,
  compact,
}: {
  text: string;
  label?: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      el.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  if (compact) {
    return (
      <button
        onClick={copy}
        aria-label="Copiar"
        className="rounded-full border border-border p-1.5 text-muted-foreground transition-colors hover:border-gold/50 hover:text-gold"
      >
        {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
      </button>
    );
  }

  return (
    <button
      onClick={copy}
      className="flex items-center gap-2 rounded-full border border-border px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:border-gold/50 hover:text-gold"
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copiado' : (label ?? 'Copiar')}
    </button>
  );
}

function VideoPlayer({ src }: { src: string }) {
  const [ref, setRef] = useState<HTMLVideoElement | null>(null);
  return (
    <div className="relative">
      <div className="aspect-[9/16] overflow-hidden rounded-xl border border-border bg-black">
        <video
          ref={setRef}
          src={src}
          controls
          loop
          playsInline
          className="h-full w-full object-cover"
        />
      </div>

      <button
        onClick={() => {
          const el = ref as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
          if (!el) return;
          if (el.requestFullscreen) el.requestFullscreen();
          else el.webkitEnterFullscreen?.();
        }}
        aria-label="Tela cheia"
        className="absolute right-2 top-2 rounded-full border border-border bg-background/70 p-2 text-foreground backdrop-blur-md transition-colors hover:border-gold/60 hover:text-gold"
      >
        <Maximize2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function PhotoDisplay({
  shot,
  index,
  videoRemaining,
  videoDuration,
  onVideoDurationChange,
  onZoom,
  onDownload,
  onRegenerate,
  onCaption,
  onEdit,
  onAnimate,
  onSuggestPrompt,
  onPromptChange,
}: {
  shot: Shot;
  index: number;
  videoRemaining: number;
  videoDuration: number;
  onVideoDurationChange: (seconds: number) => void;
  onZoom: (url: string) => void;
  onDownload: (url: string, ratio?: string | null) => void;
  onRegenerate: (index: number) => void;
  onCaption: (index: number) => void;
  onEdit: (index: number, prompt: string) => void;
  onAnimate: (index: number, prompt: string, part: number) => void;
  onSuggestPrompt: (index: number, part: number) => Promise<string | null>;
  onPromptChange: (index: number, part: number, value: string) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editPrompt, setEditPrompt] = useState('');
  const [animateOpen, setAnimateOpen] = useState(false);
  const [part, setPart] = useState(1);
  const videoPrompt = shot.videoPrompts?.[part] ?? '';
  const setVideoPrompt = (value: string) => onPromptChange(index, part, value);
  const [suggesting, setSuggesting] = useState(false);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: index * 0.05 }}
      className="overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
    >
      <div className={`relative overflow-hidden bg-muted ${ratioClass[shot.ratio] ?? 'aspect-[4/5]'}`}>
        {shot.imageUrl ? (
          <img
            src={shot.imageUrl}
            alt={`Take editorial ${index + 1}`}
            onClick={() => shot.status === 'success' && onZoom(shot.imageUrl!)}
            className={`h-full w-full cursor-zoom-in object-cover transition-[filter] duration-500 ${
              shot.isFinalFrame ? 'blur-0' : 'blur-xl'
            } ${shot.movement ? `anim-${shot.movement}` : ''}`}
          />
        ) : null}

        {shot.status === 'pending' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/70 backdrop-blur-sm">
            <Loader2 className="h-6 w-6 animate-spin text-gold" />
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-muted-foreground">
              {shot.loadingText ?? 'Produzindo...'}
            </p>
          </div>
        )}

        {shot.status === 'failed' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-background/80 px-6 text-center">
            <p className="text-xs tracking-wide text-muted-foreground">Este take falhou.</p>
            <button
              onClick={() => onRegenerate(index)}
              className="rounded-full border border-gold/50 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-gold transition-colors hover:bg-gold hover:text-gold-foreground"
            >
              Repetir take
            </button>
          </div>
        )}

        {shot.status === 'success' && (
          <div className="absolute right-3 top-3 z-30 flex gap-2">
            <button
              onClick={() => {
                setEditing((v) => !v);
                setMenuOpen(false);
                setDownloadOpen(false);
              }}
              className={`rounded-full border p-2 backdrop-blur-md transition-colors ${
                editing
                  ? 'border-gold bg-gradient-gold text-gold-foreground'
                  : 'border-border bg-background/60 text-foreground hover:border-gold/60 hover:text-gold'
              }`}
              aria-label="Retoque"
            >
              <Wand2 className="h-4 w-4" />
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setDownloadOpen((v) => !v);
                  setMenuOpen(false);
                }}
                className={`rounded-full border p-2 backdrop-blur-md transition-colors ${
                  downloadOpen
                    ? 'border-gold bg-gradient-gold text-gold-foreground'
                    : 'border-border bg-background/60 text-foreground hover:border-gold/60 hover:text-gold'
                }`}
                aria-label="Baixar"
              >
                <Download className="h-4 w-4" />
              </button>
              {downloadOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-48 rounded-xl border border-border bg-popover p-1 shadow-2xl">
                  <p className="px-3 py-2 text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                    Proporção
                  </p>
                  <button
                    onClick={() => {
                      onDownload(shot.imageUrl!, null);
                      setDownloadOpen(false);
                    }}
                    className="w-full rounded-lg px-3 py-2 text-left text-[11px] tracking-wide text-foreground hover:bg-surface-2 hover:text-gold"
                  >
                    Qualidade Máxima
                  </button>
                  {RATIOS.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => {
                        onDownload(shot.imageUrl!, r.id);
                        setDownloadOpen(false);
                      }}
                      className="w-full rounded-lg px-3 py-2 text-left text-[11px] tracking-wide text-foreground hover:bg-surface-2 hover:text-gold"
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => onZoom(shot.imageUrl!)}
              className="rounded-full border border-border bg-background/60 p-2 text-foreground backdrop-blur-md transition-colors hover:border-gold/60 hover:text-gold"
              aria-label="Ampliar"
            >
              <ZoomIn className="h-4 w-4" />
            </button>

            <div className="relative">
              <button
                onClick={() => {
                  setMenuOpen((v) => !v);
                  setDownloadOpen(false);
                }}
                className="rounded-full border border-border bg-background/60 p-2 text-foreground backdrop-blur-md transition-colors hover:border-gold/60 hover:text-gold"
                aria-label="Opções"
              >
                {menuOpen ? <X className="h-4 w-4" /> : <MoreVertical className="h-4 w-4" />}
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full z-40 mt-2 w-44 rounded-xl border border-border bg-popover p-1 shadow-2xl">
                  <button
                    onClick={() => {
                      onRegenerate(index);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[11px] tracking-wide text-foreground hover:bg-surface-2 hover:text-gold"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Fazer de novo
                  </button>
                  <button
                    onClick={() => {
                      onCaption(index);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[11px] tracking-wide text-foreground hover:bg-surface-2 hover:text-gold"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {shot.captionLoading ? 'Redigindo...' : 'Gerar legenda'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {editing && shot.status === 'success' && (
          <div className="absolute inset-x-0 bottom-0 z-30 space-y-3 bg-background/85 p-4 backdrop-blur-md">
            <input
              value={editPrompt}
              onChange={(e) => setEditPrompt(e.target.value)}
              placeholder="O que deseja mudar? (Ex: Mudar cor do fundo)..."
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-xs outline-none placeholder:text-muted-foreground focus:border-gold"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setEditing(false);
                  setEditPrompt('');
                }}
                className="rounded-full px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (!editPrompt.trim()) return;
                  onEdit(index, editPrompt.trim());
                  setEditPrompt('');
                  setEditing(false);
                }}
                className="rounded-full bg-gradient-gold px-5 py-2 text-[10px] font-bold uppercase tracking-widest text-gold-foreground"
              >
                Aplicar
              </button>
            </div>
          </div>
        )}
      </div>

      {shot.status === 'success' && (
        <div className="border-t border-border bg-surface-2 p-3">
          <button
            onClick={() => setAnimateOpen((v) => !v)}
            className={`flex w-full items-center justify-center gap-2 rounded-lg py-3 text-[10px] font-bold uppercase tracking-widest transition-colors ${
              animateOpen
                ? 'bg-gradient-gold text-gold-foreground'
                : 'border border-gold/40 text-gold hover:bg-accent'
            }`}
          >
            <Film className="h-3.5 w-3.5" /> Criar vídeo
          </button>
        </div>
      )}

      <AnimatePresence initial={false}>
        {shot.caption && shot.status === 'success' && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden border-t border-border bg-surface-2"
          >
            <div className="space-y-3 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">
                Legenda do post
              </p>
              <p className="whitespace-pre-wrap text-[11px] leading-relaxed text-muted-foreground">
                {shot.caption}
              </p>
              <CopyButton text={shot.caption} label="Copiar legenda" />

              {shot.stories && shot.stories.length > 0 && (
                <div className="space-y-2 border-t border-border pt-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">
                    Stories — storytelling de vendas
                  </p>
                  {shot.stories.map((s, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3 rounded-lg border border-border bg-background/50 p-3"
                    >
                      <span className="text-[10px] font-bold text-gold">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <p className="flex-1 text-[11px] leading-relaxed text-foreground">{s}</p>
                      <CopyButton text={s} compact />
                    </div>
                  ))}
                  <CopyButton
                    text={shot.stories.map((s, i) => `${i + 1}. ${s}`).join('\n')}
                    label="Copiar os 5 stories"
                  />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {animateOpen && shot.status === 'success' && (
        <div className="space-y-3 border-t border-border bg-surface-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">
              Prompt do vídeo
            </p>
            <button
              onClick={async () => {
                setSuggesting(true);
                const p = await onSuggestPrompt(index, part);
                if (p) setVideoPrompt(p);
                setSuggesting(false);
              }}
              disabled={suggesting}
              className="flex items-center gap-1.5 rounded-full border border-gold/40 px-3 py-1.5 text-[9px] font-bold uppercase tracking-widest text-gold transition-colors hover:bg-accent disabled:opacity-50"
            >
              {suggesting ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" /> Lendo a foto...
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3" /> Sugerir prompt com IA
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { n: 1, label: 'Vídeo 1', tag: 'Gancho' },
              { n: 2, label: 'Vídeo 2', tag: 'Objeção + benefício' },
              { n: 3, label: 'Vídeo 3', tag: 'CTA' },
            ].map((p) => (
              <button
                key={p.n}
                onClick={() => setPart(p.n)}
                className={`rounded-lg border px-3 py-1.5 text-left transition-colors ${
                  part === p.n
                    ? 'border-gold bg-accent text-gold'
                    : 'border-border bg-background text-muted-foreground hover:border-gold/40'
                }`}
              >
                <span className="block text-[10px] font-bold uppercase tracking-wider">
                  {p.label}
                </span>
                <span className="block text-[9px] opacity-70">{p.tag}</span>
              </button>
            ))}
          </div>

          <textarea
            value={videoPrompt}
            onChange={(e) => setVideoPrompt(e.target.value)}
            rows={9}
            placeholder="Cole seu prompt completo aqui..."
            className="w-full resize-y rounded-lg border border-input bg-background px-3 py-2 text-xs leading-relaxed outline-none placeholder:text-muted-foreground/70 focus:border-gold"
          />

          <p className="text-[10px] leading-relaxed text-muted-foreground">
            Cada vídeo tem {videoDuration} segundos e é gerado separadamente. Você tem{' '}
            <span className="font-bold text-gold">{videoRemaining} de 10 vídeos</span> neste
            mês. Gere o 1, depois troque para o 2 e o 3 — a IA muda a fala mantendo modelo,
            produto e cenário.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Duração:
            </span>
            {[
              { sec: 8, label: '8 segundos' },
              { sec: 15, label: '15 segundos' },
            ].map((d) => (
              <button
                key={d.sec}
                onClick={() => onVideoDurationChange(d.sec)}
                className={`rounded-lg border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  videoDuration === d.sec
                    ? 'border-gold bg-accent text-gold'
                    : 'border-border bg-background text-muted-foreground hover:border-gold/40'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
          <button
            onClick={() => onAnimate(index, videoPrompt.trim(), part)}
            disabled={shot.videoLoading || !videoPrompt.trim() || videoRemaining <= 0}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-gradient-gold py-3 text-[10px] font-bold uppercase tracking-widest text-gold-foreground disabled:opacity-50"
          >
            {shot.videoLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {shot.videoProgress ?? 'Renderizando...'}
              </>
            ) : videoRemaining <= 0 ? (
              <>Você já usou seus 10 vídeos deste mês</>
            ) : (
              <>
                <Film className="h-3.5 w-3.5" /> Criar vídeo {part} ({videoDuration}s)
              </>
            )}
          </button>

          {shot.clips && shot.clips.some(Boolean) && (
            <div className="space-y-4 rounded-xl border border-border bg-background/60 p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Vídeos gerados ({shot.clips.filter(Boolean).length}/3)
              </p>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {[0, 1, 2].map((i) => {
                  const clip = shot.clips?.[i];
                  if (!clip)
                    return (
                      <div
                        key={i}
                        className="flex aspect-[9/16] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface/30"
                      >
                        <Film className="h-6 w-6 text-muted-foreground/20" />
                        <p className="px-2 text-center text-[8px] font-bold uppercase tracking-widest text-muted-foreground/40">
                          Vídeo {i + 1}
                          <br />
                          Aguardando
                        </p>
                      </div>
                    );

                  return (
                    <div key={i} className="space-y-2">
                      <p className="truncate text-center text-[9px] font-bold uppercase tracking-widest text-gold">
                        {i === 0 ? 'Gancho' : i === 1 ? 'Objeção' : 'CTA'}
                      </p>
                      <VideoPlayer src={clip} />
                      <a
                        href={clip}
                        download={`video-${index + 1}-parte-${i + 1}.mp4`}
                        className="block rounded-lg border border-border py-2 text-center text-[8px] font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:border-gold/50 hover:text-gold"
                      >
                        Baixar
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

export function ImageZoomModal({ imageUrl, onClose }: { imageUrl: string | null; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!imageUrl) return null;
  return (
    <div
      className="fixed inset-0 z-[60] flex cursor-zoom-out items-center justify-center bg-background/95 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <img
        src={imageUrl}
        alt="Ampliação"
        className="max-h-[95vh] max-w-[95vw] rounded-lg object-contain"
      />
    </div>
  );
}
