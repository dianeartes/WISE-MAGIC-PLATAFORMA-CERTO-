import { useState, useEffect } from "react";
import { Button } from "@/components/precifique/components/ui/button";
import { Download, X, Check, Smartphone } from "lucide-react";
import logo from "@/components/precifique/assets/logo.png";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isInstalling, setIsInstalling] = useState(false);

  useEffect(() => {
    // Check if already installed as PWA
    const isInStandaloneMode = 
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true;
    
    if (isInStandaloneMode) {
      setIsInstalled(true);
      return;
    }

    // Check if iOS
    const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(isIOSDevice);

    // Check if user has dismissed before
    const dismissed = localStorage.getItem("pwa-install-dismissed");
    const dismissedTime = dismissed ? parseInt(dismissed) : 0;
    const daysSinceDismissed = (Date.now() - dismissedTime) / (1000 * 60 * 60 * 24);

    // Listen for the beforeinstallprompt event (Chrome, Edge, etc.)
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      console.log("beforeinstallprompt event fired");
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      
      // Only show if not dismissed recently
      if (!dismissed || daysSinceDismissed >= 1) {
        setShowPrompt(true);
      }
    };

    // Listen for successful installation
    const handleAppInstalled = () => {
      console.log("App foi instalado com sucesso!");
      setIsInstalled(true);
      setShowPrompt(false);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    // For iOS, show prompt after a delay if not dismissed
    if (isIOSDevice && (!dismissed || daysSinceDismissed >= 1)) {
      const timer = setTimeout(() => {
        setShowPrompt(true);
      }, 3000);
      return () => {
        clearTimeout(timer);
        window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
        window.removeEventListener("appinstalled", handleAppInstalled);
      };
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) {
      return;
    }

    setIsInstalling(true);
    
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      
      console.log("Resultado da instalação:", outcome);
      
      if (outcome === "accepted") {
        setShowPrompt(false);
        setIsInstalled(true);
      }
    } catch (error) {
      console.error("Erro na instalação:", error);
    } finally {
      setIsInstalling(false);
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem("pwa-install-dismissed", Date.now().toString());
  };

  if (!showPrompt || isInstalled) return null;

  const benefits = [
    "Acesso rápido direto da tela inicial",
    "Funciona offline",
    "Experiência semelhante a um app nativo",
    "Atualizações automáticas"
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-md bg-card border border-border rounded-2xl shadow-2xl overflow-hidden">
        {/* Close button */}
        <button
          onClick={handleDismiss}
          className="absolute top-4 right-4 p-2 text-muted-foreground hover:text-foreground hover:bg-muted rounded-full transition-colors"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="p-6">
          {/* Header with icon and title aligned */}
          <div className="flex items-center gap-4 mb-4">
            <img 
              src={logo} 
              alt="Precifiq Artes" 
              className="w-14 h-14 rounded-xl shadow-lg flex-shrink-0 object-contain"
            />
            <div className="text-left">
              <h2 className="text-xl font-bold text-foreground">
                Instale o Precifiq Artes
              </h2>
              <p className="text-muted-foreground text-sm">
                Experiência completa como app
              </p>
            </div>
          </div>

          {/* Benefits list */}
          <div className="space-y-3 mb-6">
            {benefits.map((benefit, index) => (
              <div key={index} className="flex items-center gap-3">
                <div className="flex-shrink-0 w-5 h-5 bg-green-500 rounded-full flex items-center justify-center">
                  <Check className="h-3 w-3 text-white" />
                </div>
                <span className="text-foreground text-sm">{benefit}</span>
              </div>
            ))}
          </div>

          {/* Install section */}
          <div className="space-y-3">
            {isIOS ? (
              // iOS instructions
              <div className="bg-muted/50 rounded-lg p-4 text-sm space-y-3">
                <div className="flex items-center gap-2 text-foreground font-semibold">
                  <Smartphone className="h-5 w-5" />
                  <span>Como instalar no iPhone/iPad:</span>
                </div>
                <ol className="list-decimal list-inside space-y-2 text-muted-foreground">
                  <li>Toque no botão <span className="font-semibold text-foreground">Compartilhar</span> (ícone de quadrado com seta)</li>
                  <li>Role para baixo e toque em <span className="font-semibold text-foreground">"Adicionar à Tela Inicial"</span></li>
                  <li>Toque em <span className="font-semibold text-foreground">"Adicionar"</span></li>
                </ol>
              </div>
            ) : deferredPrompt ? (
              // Chrome/Edge - has install prompt
              <Button 
                className="w-full h-12 text-base font-semibold gap-2"
                onClick={handleInstall}
                disabled={isInstalling}
              >
                <Download className="h-5 w-5" />
                {isInstalling ? "Instalando..." : "Instalar Agora"}
              </Button>
            ) : (
              // Browser without beforeinstallprompt
              <div className="bg-muted/50 rounded-lg p-4 text-sm space-y-3">
                <div className="flex items-center gap-2 text-foreground font-semibold">
                  <Download className="h-5 w-5" />
                  <span>Como instalar:</span>
                </div>
                <div className="space-y-2 text-muted-foreground">
                  <div>
                    <p className="font-semibold text-foreground">No PC (Chrome/Edge):</p>
                    <p>Clique no ícone de instalação <span className="font-mono bg-muted px-1 rounded">⊕</span> na barra de endereço</p>
                  </div>
                  <div>
                    <p className="font-semibold text-foreground">No Android:</p>
                    <p>Menu (⋮) → "Instalar app" ou "Adicionar à tela inicial"</p>
                  </div>
                </div>
              </div>
            )}
            
            {/* Dismiss button */}
            <Button 
              variant="outline"
              className="w-full h-10"
              onClick={handleDismiss}
            >
              Agora não
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
