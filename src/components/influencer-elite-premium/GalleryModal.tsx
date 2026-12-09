import { useEffect, useState } from 'react';
import { Clock, Download, Trash2, X } from 'lucide-react';
import { getImage, type HistoryItem } from './lib/gallery-storage.ts';
import { RATIOS } from './lib/prompts.ts';

export function GalleryModal({
  isOpen,
  onClose,
  history,
  userKey,
  onDelete,
  onUsePrompt,
  onDownload,
}: {
  isOpen: boolean;
  onClose: () => void;
  history: HistoryItem[];
  userKey: string;
  onDelete: (id: string) => void;
  onUsePrompt: (item: HistoryItem) => void;
  onDownload: (url: string, ratio?: string | null) => void;
}) {
  const [selected, setSelected] = useState<HistoryItem | null>(null);
  const [fullRes, setFullRes] = useState<string | null>(null);

  useEffect(() => {
    if (!selected) {
      setFullRes(null);
      return;
    }
    setFullRes(selected.thumbnail);
    getImage(userKey, `inf_img_${selected.id}`).then((res) => res && setFullRes(res));
  }, [selected, userKey]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-4 backdrop-blur-md md:p-8"
      onClick={onClose}
    >
      <div
        className="flex h-full max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-8 py-6">
          <h2 className="font-display text-2xl italic tracking-wide">Galeria de Fotos</h2>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <button
                onClick={() => {
                  if (confirm(`Apagar todas as ${history.length} fotos da galeria?`)) {
                    history.forEach((item) => onDelete(item.id));
                    setSelected(null);
                  }
                }}
                className="flex items-center gap-2 rounded-lg border border-destructive/40 px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-destructive transition-colors hover:bg-destructive/10"
              >
                <Trash2 className="h-3.5 w-3.5" /> Apagar todas
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-full p-2 text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
              aria-label="Fechar galeria"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="scrollbar-slim flex-1 overflow-y-auto p-8">
          {history.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-muted-foreground">
              <Clock className="mb-4 h-14 w-14 opacity-20" />
              <p className="text-sm font-light tracking-wide">Sua galeria está vazia.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-6 md:grid-cols-4 lg:grid-cols-5">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="group relative aspect-[4/5] overflow-hidden rounded-xl border border-transparent bg-muted shadow-lg transition-all duration-500 hover:border-gold/50"
                >
                  <button
                    onClick={() => setSelected(item)}
                    className="block h-full w-full"
                    aria-label="Abrir foto"
                  >
                    <img
                      src={item.thumbnail}
                      alt={item.prompt}
                      className="h-full w-full object-cover opacity-75 transition-transform duration-700 group-hover:scale-110 group-hover:opacity-100"
                    />
                    <div className="iep-fade-overlay absolute inset-0 flex flex-col justify-end p-4 opacity-0 transition-opacity group-hover:opacity-100">
                      <p className="line-clamp-3 text-left text-[10px] font-light leading-relaxed text-muted-foreground">
                        {item.prompt}
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      if (confirm('Apagar esta foto da galeria?')) onDelete(item.id);
                    }}
                    className="absolute right-2 top-2 z-10 rounded-full border border-destructive/40 bg-background/80 p-2 text-destructive opacity-0 backdrop-blur transition-all hover:bg-destructive/20 group-hover:opacity-100"
                    aria-label="Apagar foto"
                    title="Apagar foto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {selected && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-background/95 p-4 backdrop-blur-lg"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col gap-6 overflow-y-auto rounded-3xl border border-border bg-surface p-6 md:flex-row"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={fullRes ?? selected.thumbnail}
              alt={selected.prompt}
              className="max-h-[70vh] flex-1 rounded-2xl object-contain"
            />
            <div className="w-full space-y-4 md:w-72">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">Briefing</p>
              <p className="text-xs leading-relaxed text-muted-foreground">{selected.prompt}</p>
              {selected.variation && (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Direção: {selected.variation}
                </p>
              )}
              <div className="space-y-2">
                <button
                  onClick={() => {
                    onUsePrompt(selected);
                    setSelected(null);
                    onClose();
                  }}
                  className="w-full rounded-lg bg-gradient-gold px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-gold-foreground"
                >
                  Reutilizar briefing
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => onDownload(fullRes ?? selected.thumbnail, null)}
                    className="flex items-center justify-center gap-2 rounded-lg border border-border px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:border-gold/50 hover:text-gold"
                  >
                    <Download className="h-3.5 w-3.5" /> Original
                  </button>
                  {RATIOS.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => onDownload(fullRes ?? selected.thumbnail, r.id)}
                      className="rounded-lg border border-border px-3 py-2.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:border-gold/50 hover:text-gold"
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => {
                    onDelete(selected.id);
                    setSelected(null);
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-destructive/40 px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest text-destructive transition-colors hover:bg-destructive/10"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Excluir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
