import { useState } from 'react';
import { Check, Copy, Loader2, Sparkles } from 'lucide-react';
import type { CopyIdea, CopyMode } from './lib/ai-client.ts';

export type { CopyIdea, CopyMode };

function IdeaList({ items }: { items: CopyIdea[] }) {
  const [copied, setCopied] = useState<number | null>(null);

  const copy = async (index: number, text: string) => {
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
    setCopied(index);
    setTimeout(() => setCopied((c) => (c === index ? null : c)), 1600);
  };

  return (
    <div className="mt-6 space-y-3 text-left">
      {items.map((item, index) => (
        <div key={index} className="rounded-2xl border border-border bg-background/40 p-5">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-gold">
            {String(index + 1).padStart(2, '0')} — {item.title}
          </p>
          <p className="mt-3 text-sm font-light leading-relaxed text-foreground">{item.text}</p>
          <button
            onClick={() => copy(index, item.text)}
            className="mt-4 flex items-center gap-2 rounded-full border border-border px-4 py-2 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground transition-colors hover:border-gold/50 hover:text-gold"
          >
            {copied === index ? (
              <>
                <Check className="h-3.5 w-3.5" /> Copiado
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copiar texto
              </>
            )}
          </button>
        </div>
      ))}
    </div>
  );
}

function Block({
  title,
  description,
  cta,
  loading,
  items,
  onRun,
  disabled,
}: {
  title: string;
  description: string;
  cta: string;
  loading: boolean;
  items: CopyIdea[] | null;
  onRun: () => void;
  disabled: boolean;
}) {
  return (
    <div className="py-10 text-center">
      <h3 className="font-display text-3xl italic tracking-wide">{title}</h3>
      <p className="mx-auto mt-3 max-w-xl text-[10px] font-bold uppercase leading-relaxed tracking-[0.16em] text-muted-foreground">
        {description}
      </p>
      <button
        onClick={onRun}
        disabled={disabled || loading}
        className="mx-auto mt-6 flex items-center justify-center gap-3 rounded-full bg-gradient-gold px-10 py-4 text-[11px] font-bold uppercase tracking-[0.2em] text-gold-foreground shadow-gold-soft transition-all hover:shadow-gold active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Escrevendo...
          </>
        ) : (
          <>
            <Sparkles className="h-4 w-4" /> {cta}
          </>
        )}
      </button>
      {disabled && (
        <p className="mt-3 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Gere uma foto ou envie o produto primeiro
        </p>
      )}
      {items && <IdeaList items={items} />}
    </div>
  );
}

export function CopyStudio({
  disabled,
  loading,
  results,
  onRun,
}: {
  disabled: boolean;
  loading: CopyMode | null;
  results: Record<CopyMode, CopyIdea[] | null>;
  onRun: (mode: CopyMode) => void;
}) {
  return (
    <section className="mt-20 border-t border-border">
      <Block
        title="Gancho Viral"
        description="Deixe a IA analisar seu produto e gerar uma frase magnética para prender a atenção nos primeiros segundos do seu Reel/TikTok."
        cta="Gerar gancho viral"
        loading={loading === 'hook'}
        items={results.hook}
        onRun={() => onRun('hook')}
        disabled={disabled}
      />
      <div className="border-t border-border" />
      <Block
        title="Narração para Vídeo"
        description="Roteiros curtos (15s) em tom natural e conversado. A IA analisa seu produto e a foto gerada para criar os textos ideais."
        cta="Gerar roteiros de narração"
        loading={loading === 'narration'}
        items={results.narration}
        onRun={() => onRun('narration')}
        disabled={disabled}
      />
    </section>
  );
}
