import { createRoot } from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App.tsx";
import "./index.css";

// Register Service Worker for PWA
const updateSW = registerSW({
  onNeedRefresh() {
    console.log("Nova versão disponível. Atualizando automaticamente.");
    updateSW(true);
  },
  onOfflineReady() {
    console.log("App pronto para uso offline.");
  },
  onRegistered(registration) {
    console.log("Service Worker registrado:", registration);
  },
  onRegisterError(error) {
    console.error("Erro ao registrar Service Worker:", error);
  },
});

createRoot(document.getElementById("root")!).render(<App />);
