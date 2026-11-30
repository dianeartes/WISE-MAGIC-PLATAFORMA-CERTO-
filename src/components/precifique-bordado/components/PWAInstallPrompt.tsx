import React, { useState, useEffect } from 'react';
import { Download, X, Share } from 'lucide-react';
import { Button } from '@/components/precifique-bordado/components/ui/button';
import { motion, AnimatePresence } from 'motion/react';

export default function PWAInstallPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Check if it's iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    // Check if already in standalone mode
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone === true;

    if (isStandalone) return;

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // For iOS, we show it after a delay if not standalone
    if (isIOSDevice && !isStandalone) {
      const timer = setTimeout(() => setShowPrompt(true), 3000);
      return () => clearTimeout(timer);
    }

    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShowPrompt(false);
    }
  };

  if (!showPrompt) return null;

  return (
    <AnimatePresence>
      <motion.div 
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 100, opacity: 0 }}
        className="fixed bottom-24 left-4 right-4 z-50 md:left-auto md:right-8 md:w-96"
      >
        <div className="bg-white rounded-3xl p-6 shadow-2xl border-2 border-brand-sand/50 relative overflow-hidden">
          {/* Background Accent */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-brand-sand/10 rounded-full -mr-16 -mt-16" />
          
          <button 
            onClick={() => setShowPrompt(false)}
            className="absolute top-4 right-4 text-brand-muted hover:text-brand-dark transition-colors"
          >
            <X size={20} />
          </button>

          <div className="flex items-start gap-4 mb-6">
            <div className="w-14 h-14 bg-brand-olive rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg">
              <Download size={28} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-brand-dark font-serif">Instalar no Celular</h3>
              <p className="text-sm text-brand-muted font-medium mt-1">
                Acesse seus orçamentos offline e com mais rapidez.
              </p>
            </div>
          </div>

          {isIOS ? (
            <div className="space-y-4">
              <div className="bg-brand-sand/20 p-4 rounded-2xl text-xs font-bold text-brand-dark leading-relaxed">
                <p className="flex items-center gap-2 mb-2">
                  1. Toque no ícone de compartilhamento <Share size={14} className="text-blue-500" />
                </p>
                <p>2. Role para baixo e toque em <span className="font-black">"Adicionar à Tela de Início"</span></p>
              </div>
              <Button 
                onClick={() => setShowPrompt(false)} 
                className="w-full h-12 olive-btn rounded-xl text-sm font-bold"
              >
                Entendi
              </Button>
            </div>
          ) : (
            <div className="flex gap-3">
              <Button 
                onClick={() => setShowPrompt(false)} 
                variant="ghost" 
                className="flex-1 h-12 text-brand-muted font-bold hover:bg-brand-sand/10"
              >
                Agora não
              </Button>
              <Button 
                onClick={handleInstall} 
                className="flex-1 h-12 olive-btn rounded-xl text-sm font-bold shadow-md"
              >
                Instalar Agora
              </Button>
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
