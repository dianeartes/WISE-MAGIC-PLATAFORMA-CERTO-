import { useState } from 'react';
import { Check, ChevronDown, Copy, Sparkles, Wand2, X } from 'lucide-react';
import type { PromptPack } from './lib/prompt-packs.ts';

export function PromptLibraryModal({
  pack,
  onClose,
  onUse,
}: {
  pack: PromptPack | null;
  onClose: () => void;
  onUse?: (text: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  if (!pack) return null;

  const copy = async (item: { id: string; text: string }) => {
    try {
      await navigator.clipboard.writeText(item.text);
    } catch {
      const el = document.createElement('textarea');
      el.value = item.text;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      el.remove();
    }
    setCopied(item.id);
    setTimeout(() => setCopied((c) => (c === item.id ? null : c)), 1600);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-background/90 p-4 backdrop-blur-md">
      <div className="mt-6 flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-border px-6 py-5">
          <div>
            <h2 className="font-display text-xl italic tracking-wide text-gold">{pack.title}</h2>
            <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              {pack.subtitle}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar biblioteca"
            className="text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto px-6 py-6">
          {pack.items.map((item) => {
            const isOpen = open === item.id;
            return (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl border border-border bg-background/40"
              >
                <button
                  onClick={() => setOpen(isOpen ? null : item.id)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold">
                    {item.id} — {item.title}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                {isOpen && (
                  <div className="space-y-4 px-5 pb-5">
                    <p className="text-xs font-light leading-relaxed text-muted-foreground">
                      {item.text}
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <button
                        onClick={() => copy(item)}
                        className="flex items-center justify-center gap-2 rounded-xl bg-gradient-gold py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-foreground shadow-gold-soft transition-all hover:shadow-gold active:scale-[0.99]"
                      >
                        {copied === item.id ? (
                          <>
                            <Check className="h-3.5 w-3.5" /> Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" /> Copiar prompt
                          </>
                        )}
                      </button>
                      {onUse && (
                        <button
                          onClick={() => onUse(item.text)}
                          className="flex items-center justify-center gap-2 rounded-xl border border-border py-3 text-[10px] font-bold uppercase tracking-[0.2em] text-foreground transition-colors hover:border-gold hover:text-gold active:scale-[0.99]"
                        >
                          <Wand2 className="h-3.5 w-3.5" /> Usar no app
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-2 border-t border-border px-6 py-4 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-gold" />
          Cole no campo &quot;Criar vídeo&quot; da foto escolhida
        </div>
      </div>
    </div>
  );
}
