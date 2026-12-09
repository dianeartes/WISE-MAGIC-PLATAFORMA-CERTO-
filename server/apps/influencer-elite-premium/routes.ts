/**
 * Influencer Elite Premium — vídeo com Gemini Omni Flash e limite mensal.
 *
 * Rotas próprias do aplicativo (montadas em /api/influencer-elite-premium):
 * - POST /video   { action: 'start' }  → inicia a geração (Omni Flash)
 * - POST /video   { action: 'status' } → acompanha o trabalho e baixa o vídeo
 * - GET  /video-usage → quantos vídeos a conta já usou neste mês
 *
 * O Veo 3.1 Preview foi desligado pelo Google em 22/10/2026 — por isso o
 * vídeo agora usa o gemini-omni-1.2-flash (Interactions API), o mesmo
 * motor do PostMagic (server/omni-video.ts).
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
import { getGeminiApiKey } from '../../gemini';
import {
  OMNI_MAX_REFERENCE_IMAGES,
  getOmniVideoJob,
  isOmniVideoJobId,
  normalizeOmniAspectRatio,
  normalizeOmniDuration,
  startOmniVideoJob,
  type OmniVideoImage,
} from '../../omni-video';

export const influencer_elite_premium_router = Router();

// Só entra quem pagou (ou a dona): sem sessão/assinatura, 401/403.
influencer_elite_premium_router.use(requirePremium);

/** Vídeos por usuário, por mês. */
export const VIDEO_LIMIT_PER_MONTH = 10;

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

/** Devolve 1 vídeo ao limite do mês (quando a geração falha): nunca abaixo de zero. */
function refundVideo(email: string): number {
  const store = readStore();
  const key = email.toLowerCase();
  const month = monthKey();
  const perUser = store.videoUsage?.[key] ?? {};
  const next = Math.max(0, (perUser[month] ?? 0) - 1);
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
  /** Fotos de referência extras (pessoa e produto) — até 6 no total. */
  imageDataUrls?: string[];
  ratio?: string;
  duration?: number;
  operation?: string;
};

/** Tira base64 e mime de um data:image/...; fora desse formato, ignora. */
function parseDataUrl(value: unknown): OmniVideoImage | null {
  if (typeof value !== 'string' || !value.startsWith('data:image')) return null;
  const comma = value.indexOf(',');
  if (comma < 0) return null;
  const meta = value.slice(0, comma);
  const data = value.slice(comma + 1);
  if (!data) return null;
  return { base64: data, mimeType: meta.slice(5, meta.indexOf(';')) || 'image/png' };
}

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
  // Iniciar a geração (Omni Flash, 3 a 15 segundos, 9:16 ou 16:9)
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

    // Primeira imagem: o take editorial gerado (pessoa + produto + cenário).
    // Depois, como referência: a foto da pessoa e a do produto.
    const images: OmniVideoImage[] = [];
    const first = parseDataUrl(body.imageDataUrl);
    if (first) images.push(first);
    if (Array.isArray(body.imageDataUrls)) {
      for (const extra of body.imageDataUrls) {
        if (images.length >= OMNI_MAX_REFERENCE_IMAGES) break;
        const parsed = parseDataUrl(extra);
        if (parsed) images.push(parsed);
      }
    }
    const aspectRatio = normalizeOmniAspectRatio(body.ratio);
    const durationSeconds = normalizeOmniDuration(body.duration);

    // A geração do Omni é síncrona e demora minutos: ela roda em segundo
    // plano e a tela acompanha pelo status. A contagem soma quando a
    // geração começa e é devolvida se ela falhar depois: só conta o
    // vídeo quando ele fica pronto (decisão da dona — se falhar, não
    // desconta do limite).
    const operation = startOmniVideoJob({
      key,
      prompt,
      images,
      aspectRatio,
      durationSeconds,
      onSettled: (ok) => {
        if (!ok) {
          const refunded = refundVideo(user.email);
          console.log(
            `[IA] ${new Date().toISOString()} ${user.email} POST /influencer-elite-premium/video start vídeo falhou, devolvido ${refunded}/${VIDEO_LIMIT_PER_MONTH}`,
          );
        }
      },
    });
    const usedNow = countVideo(user.email);
    console.log(
      `[IA] ${new Date().toISOString()} ${user.email} POST /influencer-elite-premium/video start ${usedNow}/${VIDEO_LIMIT_PER_MONTH} ok`,
    );
    return res.json({
      ok: true,
      operation,
      used: usedNow,
      limit: VIDEO_LIMIT_PER_MONTH,
    });
  }

  // -------------------------------------------------------------
  // Acompanhar o trabalho e devolver o vídeo pronto
  // -------------------------------------------------------------
  if (body.action === 'status') {
    if (!body.operation || typeof body.operation !== 'string') {
      return res.status(400).json({ ok: false, error: 'Operação do vídeo é obrigatória.' });
    }
    // O id do trabalho vem do servidor (ex.: "omni_..."): só aceita o
    // formato esperado, para ninguém mandar o servidor buscar outra coisa.
    if (!isOmniVideoJobId(body.operation.trim())) {
      return res.status(400).json({ ok: false, error: 'Operação de vídeo inválida.' });
    }

    const job = getOmniVideoJob(body.operation.trim());
    if (!job) {
      return res.status(404).json({
        ok: false,
        error: 'Essa geração de vídeo não foi encontrada — o servidor pode ter reiniciado. Gere o vídeo de novo.',
      });
    }
    if (job.status === 'running') return res.json({ ok: true, done: false });
    if (job.status === 'failed') {
      return res.status(502).json({
        ok: false,
        error: job.error ?? 'Falha no vídeo.',
      });
    }
    return res.json({ ok: true, done: true, videoDataUrl: job.videoDataUrl });
  }

  return res.status(400).json({ ok: false, error: 'Ação inválida.' });
});
