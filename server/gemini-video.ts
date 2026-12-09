// ---------------------------------------------------------------------------
// Geração de vídeo com Gemini Omni Flash — WiseMagic / PostMagic AI.
//
// O Veo 3.1 Preview (veo-3.1-fast-generate-preview) foi DESLIGADO pelo
// Google em 22 de outubro de 2026: a chamada antiga devolvia
// "models/veo-3.1-fast-generate-preview is not found for API version
// v1beta". A documentação oficial manda migrar para o Gemini Omni Flash
// (https://ai.google.dev/gemini-api/docs/video). O vídeo agora é gerado
// de verdade pelo gemini-omni-1.2-flash, no servidor, com a chave já salva
// no Admin API — mesmo padrão da geração de imagem/texto do PostMagic
// (server/gemini.ts). Nenhuma chave sai do servidor. O motor fica em
// server/omni-video.ts e é o mesmo do Influencer Elite Premium.
//
// Como funciona (a chamada do Omni é síncrona e pode demorar minutos):
//   1. POST /api/gemini/video/start  — manda prompt + foto do produto e
//      devolve o id do trabalho (não o vídeo ainda).
//   2. GET  /api/gemini/video/status?operation=... — o cliente pergunta
//      de tempos em tempos se já terminou; quando termina, o servidor
//      devolve o MP4 em base64.
//   3. GET  /api/gemini/video/usage — quantos vídeos a conta já usou
//      neste mês (limite de 10, para segurar o custo do vídeo).
//
// Limite de custo (regra da dona): no máximo 10 vídeos por usuário, por
// mês. A contagem fica salva em data/video-usage.json (não some quando o
// servidor reinicia, diferente do limite diário de imagens, que é em
// memória). Só conta quando o vídeo fica pronto: a contagem soma quando a
// geração começa e é devolvida se ela falhar depois — se falhar, não
// desconta do limite (decisão da dona).
// ---------------------------------------------------------------------------
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response as ExpressResponse } from 'express';
import { getGeminiApiKey, sanitizeGeminiError } from './gemini';
import { getSessionUser } from './session';
import {
  getOmniVideoJob,
  isOmniVideoJobId,
  normalizeOmniAspectRatio,
  normalizeOmniDuration,
  startOmniVideoJob,
  type OmniVideoImage,
} from './omni-video';

/** Vídeos por usuário, por mês (regra da dona, para segurar o custo). */
export const VIDEO_LIMIT_PER_MONTH = 10;

// ---------------------------------------------------------------------------
// Contagem mensal (data/video-usage.json): { "email|AAAA-MM": quantidade }
// ---------------------------------------------------------------------------
function usageFilePath(): string {
  return path.resolve(process.cwd(), 'data', 'video-usage.json');
}

function readUsage(): Record<string, number> {
  try {
    const raw = fs.readFileSync(usageFilePath(), 'utf-8');
    const data = JSON.parse(raw) as unknown;
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      const out: Record<string, number> = {};
      for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) out[k] = Math.floor(v);
      }
      return out;
    }
  } catch {
    // Arquivo ainda não existe ou está ilegível: começa do zero.
  }
  return {};
}

function writeUsage(usage: Record<string, number>): void {
  try {
    // Apaga meses antigos para o arquivo não crescer sem fim.
    const currentMonth = new Date().toISOString().slice(0, 7);
    const kept: Record<string, number> = {};
    for (const [k, v] of Object.entries(usage)) {
      if (k.endsWith(`|${currentMonth}`)) kept[k] = v;
    }
    fs.mkdirSync(path.dirname(usageFilePath()), { recursive: true });
    fs.writeFileSync(usageFilePath(), JSON.stringify(kept, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Omni] Não consegui salvar a contagem de vídeos:', sanitizeGeminiError(err));
  }
}

function monthKey(email: string): string {
  const month = new Date().toISOString().slice(0, 7); // AAAA-MM (UTC)
  return `${email.toLowerCase()}|${month}`;
}

function usedThisMonth(email: string): number {
  return readUsage()[monthKey(email)] ?? 0;
}

function countVideo(email: string): number {
  const usage = readUsage();
  const key = monthKey(email);
  const next = (usage[key] ?? 0) + 1;
  usage[key] = next;
  writeUsage(usage);
  return next;
}

/** Devolve 1 vídeo ao limite do mês (quando a geração falha): nunca abaixo de zero. */
function refundVideo(email: string): number {
  const usage = readUsage();
  const key = monthKey(email);
  const next = Math.max(0, (usage[key] ?? 0) - 1);
  if (next > 0) usage[key] = next;
  else delete usage[key];
  writeUsage(usage);
  return next;
}

// ---------------------------------------------------------------------------
// GET /api/gemini/video/usage — quantos vídeos a conta já usou neste mês.
// ---------------------------------------------------------------------------
export function handleVideoUsage(req: Request, res: ExpressResponse): void {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ ok: false, error: 'Entre na sua conta para continuar.' });
    return;
  }
  const used = usedThisMonth(user.email);
  res.json({ ok: true, used, limit: VIDEO_LIMIT_PER_MONTH, remaining: Math.max(0, VIDEO_LIMIT_PER_MONTH - used) });
}

// ---------------------------------------------------------------------------
// POST /api/gemini/video/start — inicia a geração e devolve o trabalho.
// Corpo: { prompt, imageBase64?, imageMimeType?, aspectRatio?, durationSeconds? }
// ---------------------------------------------------------------------------
export async function handleVideoStart(req: Request, res: ExpressResponse): Promise<void> {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ ok: false, error: 'Entre na sua conta para continuar.' });
    return;
  }

  const key = getGeminiApiKey();
  if (!key) {
    res.status(500).json({
      ok: false,
      error: 'Chave do Gemini não configurada: salve a chave no Admin API da WiseMagic.',
    });
    return;
  }

  const body = (req.body ?? {}) as Record<string, unknown>;
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    res.status(400).json({ ok: false, error: 'Descreva o vídeo que você quer gerar.' });
    return;
  }
  if (prompt.length > 20000) {
    res.status(400).json({ ok: false, error: 'O texto enviado é longo demais para a IA. Encurte e tente de novo.' });
    return;
  }

  const aspectRatio = normalizeOmniAspectRatio(body.aspectRatio);
  const durationSeconds = normalizeOmniDuration(body.durationSeconds);

  const used = usedThisMonth(user.email);
  if (used >= VIDEO_LIMIT_PER_MONTH) {
    res.status(429).json({
      ok: false,
      error: `Você já usou os ${VIDEO_LIMIT_PER_MONTH} vídeos deste mês. O limite renova no próximo mês.`,
      used,
      limit: VIDEO_LIMIT_PER_MONTH,
    });
    return;
  }

  const images: OmniVideoImage[] = [];
  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
  if (imageBase64) {
    const mimeType =
      typeof body.imageMimeType === 'string' && body.imageMimeType.startsWith('image/')
        ? body.imageMimeType
        : 'image/png';
    images.push({ base64: imageBase64, mimeType });
  }

  // A geração do Omni é síncrona e demora minutos: ela roda em segundo
  // plano e o cliente acompanha pelo /status. A contagem do mês soma
  // aqui, quando a geração começa, e é devolvida se ela falhar depois:
  // só conta o vídeo quando ele fica pronto (decisão da dona — se
  // falhar, não desconta do limite).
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
          `[IA] ${new Date().toISOString()} ${user.email} POST /gemini/video/start vídeo falhou, devolvido ${refunded}/${VIDEO_LIMIT_PER_MONTH}`,
        );
      }
    },
  });

  const nextUsed = countVideo(user.email);
  console.log(
    `[IA] ${new Date().toISOString()} ${user.email} POST /gemini/video/start video ${nextUsed}/${VIDEO_LIMIT_PER_MONTH} ok`,
  );
  res.json({
    ok: true,
    operation,
    used: nextUsed,
    limit: VIDEO_LIMIT_PER_MONTH,
    remaining: Math.max(0, VIDEO_LIMIT_PER_MONTH - nextUsed),
  });
}

// ---------------------------------------------------------------------------
// GET /api/gemini/video/status?operation=... — já terminou? Se sim, o MP4.
// ---------------------------------------------------------------------------
export async function handleVideoStatus(req: Request, res: ExpressResponse): Promise<void> {
  const user = getSessionUser(req);
  if (!user) {
    res.status(401).json({ ok: false, error: 'Entre na sua conta para continuar.' });
    return;
  }

  const operation = typeof req.query.operation === 'string' ? req.query.operation : '';
  if (!isOmniVideoJobId(operation)) {
    res.status(400).json({ ok: false, error: 'Operação de vídeo inválida.' });
    return;
  }

  const job = getOmniVideoJob(operation);
  if (!job) {
    res.status(404).json({
      ok: false,
      error: 'Essa geração de vídeo não foi encontrada — o servidor pode ter reiniciado. Gere o vídeo de novo.',
    });
    return;
  }
  if (job.status === 'running') {
    res.json({ ok: true, done: false });
    return;
  }
  if (job.status === 'failed') {
    res.status(502).json({
      ok: false,
      error: job.error ?? 'A geração do vídeo falhou. Tente de novo.',
    });
    return;
  }

  console.log(`[IA] ${new Date().toISOString()} ${user.email} GET /gemini/video/status video pronto ok`);
  res.json({ ok: true, done: true, videoDataUrl: job.videoDataUrl });
}
