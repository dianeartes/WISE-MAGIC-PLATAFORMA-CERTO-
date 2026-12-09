/**
 * Influencer Elite Premium — vídeo com Veo e limite mensal.
 *
 * Rotas próprias do aplicativo (montadas em /api/influencer-elite-premium):
 * - POST /video   { action: 'start' }  → inicia a geração (Veo 3.1 fast)
 * - POST /video   { action: 'status' } → acompanha a operação e baixa o vídeo
 * - GET  /video-usage → quantos vídeos a conta já usou neste mês
 *
 * Limite da dona: 10 vídeos por usuário por mês. O controle é no servidor,
 * por conta logada, e fica guardado em data/apps/influencer-elite-premium.json
 * (não zera quando o servidor reinicia). A foto segue o limite de imagens
 * que a plataforma já usa (30 por dia) e os textos o limite de 60 por dia —
 * por isso foto, legenda, copy e prompt de vídeo usam as rotas que já
 * existem (/api/gemini/generate-image e /api/gemini/generate-content).
 *
 * A chave do Gemini nunca sai do servidor: ela vem do Admin API (a mesma
 * que os outros aplicativos usam) e vai só no cabeçalho x-goog-api-key,
 * nunca na URL e nunca no log.
 */
import { Router, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { requirePremium, type AuthedRequest } from '../../session';
import { getGeminiApiKey, sanitizeGeminiError } from '../../gemini';

export const influencer_elite_premium_router = Router();

// Só entra quem pagou (ou a dona): sem sessão/assinatura, 401/403.
influencer_elite_premium_router.use(requirePremium);

/** Vídeos por usuário, por mês. */
export const VIDEO_LIMIT_PER_MONTH = 10;

const VEO_MODEL = 'veo-3.1-fast-generate-preview';
const VEO_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const VEO_RATIOS = new Set(['16:9', '9:16']);

const STORE_FILE = path.resolve(
  process.cwd(),
  'data',
  'apps',
  'influencer-elite-premium.json',
);

type UsageStore = {
  videoUsage?: Record<string, Record<string, number>>;
};

/** Mês atual no formato AAAA-MM (UTC, igual aos outros limites da plataforma). */
function monthKey(): string {
  return new Date().toISOString().slice(0, 7);
}

function readStore(): UsageStore {
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf-8');
    const data = JSON.parse(raw) as UsageStore;
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

/** Escrita atômica (temporário + rename), igual ao resto do servidor. */
function writeStore(store: UsageStore): void {
  fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
  const tmp = `${STORE_FILE}.tmp-${process.pid}-${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmp, STORE_FILE);
}

function usedThisMonth(email: string): number {
  const store = readStore();
  return store.videoUsage?.[email.toLowerCase()]?.[monthKey()] ?? 0;
}

/** Soma 1 vídeo no mês da conta e devolve o total novo. */
function countVideo(email: string): number {
  const store = readStore();
  const key = email.toLowerCase();
  const month = monthKey();
  const perUser = store.videoUsage?.[key] ?? {};
  const next = (perUser[month] ?? 0) + 1;
  store.videoUsage = {
    ...(store.videoUsage ?? {}),
    [key]: { ...perUser, [month]: next },
  };
  writeStore(store);
  return next;
}

function monthlyLimitMessage(): string {
  return `Você já usou seus ${VIDEO_LIMIT_PER_MONTH} vídeos deste mês. O limite renova no próximo mês.`;
}

/**
 * Quantos vídeos a conta já usou neste mês (para mostrar na tela).
 */
influencer_elite_premium_router.get(
  '/video-usage',
  (req: AuthedRequest, res: Response) => {
    const user = req.user;
    if (!user) {
      return res.status(401).json({ ok: false, error: 'Entre na sua conta para continuar.' });
    }
    return res.json({
      ok: true,
      used: usedThisMonth(user.email),
      limit: VIDEO_LIMIT_PER_MONTH,
      month: monthKey(),
    });
  },
);

type VideoBody = {
  action?: string;
  prompt?: string;
  imageDataUrl?: string;
  ratio?: string;
  duration?: number;
  operation?: string;
};

influencer_elite_premium_router.post('/video', async (req: AuthedRequest, res: Response) => {
  const user = req.user;
  if (!user) {
    return res.status(401).json({ ok: false, error: 'Entre na sua conta para continuar.' });
  }

  const key = getGeminiApiKey();
  if (!key) {
    return res.status(400).json({
      ok: false,
      error:
        'Configure a chave do Gemini no Admin API da WiseMagic ou no .env do servidor para gerar vídeos.',
    });
  }

  const body = (req.body ?? {}) as VideoBody;

  // -------------------------------------------------------------
  // Iniciar a geração (Veo 3.1 fast, 4 a 8 segundos, 9:16 ou 16:9)
  // -------------------------------------------------------------
  if (body.action === 'start') {
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    if (!prompt) {
      return res.status(400).json({ ok: false, error: 'Prompt do vídeo é obrigatório.' });
    }
    if (prompt.length > 20000) {
      return res.status(400).json({ ok: false, error: 'O prompt do vídeo é longo demais.' });
    }

    // O limite é conferido ANTES de chamar o Google: tentativa barrada
    // não gasta vídeo e não gasta cota da chave.
    const used = usedThisMonth(user.email);
    if (used >= VIDEO_LIMIT_PER_MONTH) {
      return res.status(429).json({
        ok: false,
        error: monthlyLimitMessage(),
        code: 'VIDEO_MONTHLY_LIMIT',
        used,
        limit: VIDEO_LIMIT_PER_MONTH,
      });
    }

    const instance: Record<string, unknown> = { prompt };
    if (typeof body.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image')) {
      const [meta, data] = body.imageDataUrl.split(',');
      instance.image = {
        bytesBase64Encoded: data,
        mimeType: meta.slice(5, meta.indexOf(';')) || 'image/png',
      };
    }
    const aspectRatio = VEO_RATIOS.has(body.ratio ?? '') ? (body.ratio as string) : '9:16';
    // O Veo 3.1 fast aceita apenas 4, 6 ou 8 segundos.
    const wanted = Math.min(Math.max(Number(body.duration) || 8, 4), 8);

    const startWith = (durationSeconds: number) =>
      fetch(`${VEO_BASE}/models/${VEO_MODEL}:predictLongRunning`, {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [instance],
          parameters: { aspectRatio, durationSeconds },
        }),
        signal: AbortSignal.timeout(120_000),
      });

    try {
      const attempts = [wanted, 8, 6].filter(
        (v, i, arr) => v <= wanted && arr.indexOf(v) === i,
      );
      let upstream = await startWith(attempts[0]);
      let text = await upstream.text();
      // Só reduz a duração quando o Google rejeitar os parâmetros (400).
      // Não repete 429/5xx aqui: isso multiplicava chamadas durante uma
      // limitação de cota e mantinha a pessoa presa no aviso de ocupado.
      for (let i = 1; i < attempts.length && !upstream.ok && upstream.status === 400; i++) {
        upstream = await startWith(attempts[i]);
        text = await upstream.text();
      }

      if (!upstream.ok) {
        const message = sanitizeGeminiError(text) || `Falha ao iniciar o vídeo (${upstream.status}).`;
        return res.status(upstream.status).json({ ok: false, error: message });
      }
      const json = JSON.parse(text) as { name?: string };
      if (!json.name) {
        return res.status(502).json({ ok: false, error: 'A operação de vídeo não foi iniciada.' });
      }

      // Só conta o vídeo quando a operação começou de verdade no Google.
      const usedNow = countVideo(user.email);
      console.log(
        `[IA] ${new Date().toISOString()} ${user.email} POST /influencer-elite-premium/video start ${usedNow}/${VIDEO_LIMIT_PER_MONTH} ok`,
      );
      return res.json({
        ok: true,
        operation: json.name,
        used: usedNow,
        limit: VIDEO_LIMIT_PER_MONTH,
      });
    } catch (err) {
      console.error('[Influencer Elite Premium] Erro ao iniciar vídeo:', sanitizeGeminiError(err));
      return res.status(500).json({
        ok: false,
        error: 'Não foi possível iniciar o vídeo agora. Tente de novo em instantes.',
      });
    }
  }

  // -------------------------------------------------------------
  // Acompanhar a operação e baixar o vídeo pronto
  // -------------------------------------------------------------
  if (body.action === 'status') {
    if (!body.operation || typeof body.operation !== 'string') {
      return res.status(400).json({ ok: false, error: 'Operação do vídeo é obrigatória.' });
    }
    // A operação vem do Google (ex.: "operations/abc..."): só aceita o
    // formato esperado, para ninguém mandar o servidor buscar outra URL.
    if (!/^operations\/[A-Za-z0-9_-]+$/.test(body.operation.trim())) {
      return res.status(400).json({ ok: false, error: 'Operação de vídeo inválida.' });
    }

    try {
      const upstream = await fetch(`${VEO_BASE}/${body.operation.trim()}`, {
        headers: { 'x-goog-api-key': key },
        signal: AbortSignal.timeout(60_000),
      });
      const text = await upstream.text();
      if (!upstream.ok) {
        const message = sanitizeGeminiError(text) || `Falha ao acompanhar o vídeo (${upstream.status}).`;
        return res.status(upstream.status).json({ ok: false, error: message });
      }
      const json = JSON.parse(text) as {
        done?: boolean;
        error?: { message?: string };
        response?: {
          generateVideoResponse?: {
            generatedSamples?: Array<{ video?: { uri?: string } }>;
          };
        };
      };
      if (json.error) {
        return res.status(502).json({
          ok: false,
          error: sanitizeGeminiError(json.error.message ?? 'Falha no vídeo') || 'Falha no vídeo.',
        });
      }
      if (!json.done) return res.json({ ok: true, done: false });

      const uri = json.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
      if (!uri) {
        return res.status(502).json({ ok: false, error: 'Nenhum vídeo retornado.' });
      }

      const file = await fetch(uri, {
        headers: { 'x-goog-api-key': key },
        signal: AbortSignal.timeout(120_000),
      });
      if (!file.ok) {
        return res.status(file.status).json({
          ok: false,
          error: sanitizeGeminiError(await file.text()) || 'Falha ao baixar o vídeo.',
        });
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
      }
      return res.json({ ok: true, done: true, videoDataUrl: `data:video/mp4;base64,${btoa(binary)}` });
    } catch (err) {
      console.error('[Influencer Elite Premium] Erro ao acompanhar vídeo:', sanitizeGeminiError(err));
      return res.status(500).json({
        ok: false,
        error: 'Não foi possível acompanhar o vídeo agora. Tente de novo em instantes.',
      });
    }
  }

  return res.status(400).json({ ok: false, error: 'Ação inválida.' });
});
