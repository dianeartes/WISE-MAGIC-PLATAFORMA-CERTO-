import React, { useEffect, useState } from 'react';
import { Download, Smartphone, X, Share, Plus, MoreVertical } from 'lucide-react';

type BIPEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

function detectPlatform(): 'ios' | 'android' | 'desktop' {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua)) return 'ios';
  if (/Android/.test(ua)) return 'android';
  return 'desktop';
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    // @ts-expect-error iOS Safari standalone check
    window.navigator.standalone === true
  );
}

export const InstallAppButton: React.FC = () => {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [open, setOpen] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (isStandalone()) {
      setInstalled(true);
      return;
    }
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    const onInstalled = () => setInstalled(true);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handler);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const platform = detectPlatform();

  const handleClick = async () => {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === 'accepted') setInstalled(true);
      setDeferred(null);
      return;
    }
    setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="mt-3 flex w-full items-center gap-3 rounded-2xl border sc-border-subtle sc-bg-card p-3.5 transition-all hover:border-[#ff4fd8]/60 cursor-pointer"
      >
        <div className="grid h-10 w-10 place-items-center rounded-xl sc-bg-gradient-brand shrink-0">
          <Download className="h-5 w-5 text-white" />
        </div>
        <div className="flex-1 text-left">
          <div className="text-sm font-bold text-white">Instalar app no celular</div>
          <div className="text-xs sc-text-muted">Acesso rápido com ícone na tela inicial</div>
        </div>
        <Smartphone className="h-5 w-5 sc-text-muted shrink-0" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 grid place-items-end bg-black/75 backdrop-blur-sm md:place-items-center"
          onClick={() => setOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t sc-border-subtle sc-bg-card p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] md:rounded-3xl md:border md:pb-6 text-white"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 className="sc-font-display text-xl sm:text-2xl font-bold">Instalar Story Criativo</h2>
                <p className="mt-1 text-xs sc-text-muted">Siga o passo a passo do seu dispositivo</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar"
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full sc-bg-main ring-1 ring-white/15 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {platform === 'ios' && (
              <ol className="space-y-3 text-sm">
                <Step n={1}>
                  Abra o site no <strong>Safari</strong> (não funciona no Chrome do iPhone).
                </Step>
                <Step n={2}>
                  Toque no botão <strong>Compartilhar</strong>{' '}
                  <Share className="inline h-4 w-4 align-text-bottom" /> na barra inferior.
                </Step>
                <Step n={3}>
                  Role e toque em <strong>“Adicionar à Tela de Início”</strong>{' '}
                  <Plus className="inline h-4 w-4 align-text-bottom" />.
                </Step>
                <Step n={4}>
                  Toque em <strong>“Adicionar”</strong> no canto superior direito. Pronto!
                </Step>
              </ol>
            )}

            {platform === 'android' && (
              <ol className="space-y-3 text-sm">
                <Step n={1}>
                  Abra o site no <strong>Chrome</strong>.
                </Step>
                <Step n={2}>
                  Toque nos <strong>3 pontinhos</strong>{' '}
                  <MoreVertical className="inline h-4 w-4 align-text-bottom" /> no canto superior direito.
                </Step>
                <Step n={3}>
                  Toque em <strong>“Instalar aplicativo”</strong> (ou “Adicionar à tela inicial”).
                </Step>
                <Step n={4}>
                  Confirme em <strong>“Instalar”</strong>. O ícone aparece como um app normal.
                </Step>
              </ol>
            )}

            {platform === 'desktop' && (
              <ol className="space-y-3 text-sm">
                <Step n={1}>
                  Use o <strong>Chrome</strong> ou <strong>Edge</strong>.
                </Step>
                <Step n={2}>
                  Na barra de endereço, clique no ícone de <strong>instalação</strong> do lado direito.
                </Step>
                <Step n={3}>
                  Clique em <strong>“Instalar”</strong>. Vira um app de desktop.
                </Step>
              </ol>
            )}

            <p className="mt-5 rounded-xl sc-bg-main p-3 text-xs sc-text-muted ring-1 ring-white/10">
              Dica: depois de instalar, abra o app pelo ícone na tela inicial para uma experiência em tela cheia.
            </p>
          </div>
        </div>
      )}
    </>
  );
};

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full sc-bg-gradient-brand text-xs font-bold text-white">
        {n}
      </span>
      <span className="pt-0.5 leading-relaxed text-white/90">{children}</span>
    </li>
  );
}
