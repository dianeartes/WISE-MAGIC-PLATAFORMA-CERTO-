import 'dotenv/config';
import fs from 'fs';
import http from 'http';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { apiRouter } from './server/routes';
import { setupLiveApiWebSocket } from './server/gemini';
import { authRouter } from './server/auth';
import { mercadopagoRouter } from './server/mercadopago';
import { filesRouter } from './server/space-compat';
import { grafts_router } from './server/apps/grafts/routes';
import { convite_router } from './server/apps/convite/routes';
import { costura_router } from './server/apps/costura/routes';
import { galeria_story_router } from './server/apps/galeria-story/routes';
import { biblioteca_premium_router } from './server/apps/biblioteca-premium/routes';
import { magic_prompts_router } from './server/apps/magic-prompts/routes';
import { drive_arquivos_router } from './server/apps/drive-arquivos/routes';
import { financeiro_router } from './server/apps/financeiro/routes';
import { tutoriais_router } from './server/apps/tutoriais/routes';
import { api_wisemagic_router } from './server/apps/api-wisemagic/routes';
import { etiqueta_magica_router } from './server/apps/etiqueta-magica/routes';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Webhook do Mercado Pago ANTES do express.json: a assinatura do webhook
  // é calculada sobre o corpo cru, e o roteador usa express.raw.
  app.use('/api/mercadopago', mercadopagoRouter());

  app.use(express.json({ limit: '100mb' }));
  app.use(express.urlencoded({ extended: true, limit: '100mb' }));

  // API Routes
  app.use('/api', apiRouter);

  // Login e aplicativos portados do Muse (cada um com seu próprio
  // armazenamento em data/apps/<modulo>.json; o login usa data/auth.json).
  // Nenhuma rota existente acima foi alterada.
  app.use('/api/auth', authRouter);
  app.use('/api/grafts', grafts_router);
  app.use('/api/convite', convite_router);
  app.use('/api/costura', costura_router);
  app.use('/api/galeria-story', galeria_story_router);
  app.use('/api/biblioteca-premium', biblioteca_premium_router);
  app.use('/api/magic-prompts', magic_prompts_router);
  app.use('/api/drive-arquivos', drive_arquivos_router);
  app.use('/api/financeiro', financeiro_router);
  app.use('/api/tutoriais', tutoriais_router);
  app.use('/api/api-wisemagic', api_wisemagic_router);
  app.use('/api/etiqueta-magica', etiqueta_magica_router);
  // Arquivos enviados pelos aplicativos (fotos, ZIPs) em data/uploads/.
  app.use('/api/files', filesRouter());

  // Serve static assets from public folder
  app.use(express.static(path.resolve(__dirname, 'public')));

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        const indexHtmlPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexHtmlPath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  }

  const server = http.createServer(app);

  // Setup server-side Gemini Live API WebSocket endpoint
  setupLiveApiWebSocket(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[WISE MAGIC] Servidor rodando em http://0.0.0.0:${PORT}`);
  });
}

startServer();

