import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// PWA: registra o service worker para instalar no celular e abrir offline.
// Se o registro falhar (navegador sem suporte, por exemplo), o site
// continua funcionando normalmente, só sem instalar.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Silencioso de propósito: sem SW, nada muda para quem usa o site.
    });
  });
}
