// ---------------------------------------------------------------------------
// Geração de vídeo com Veo (Gemini) — WiseMagic / PostMagic AI.
//
// O PostMagic AI do Google Flow gerava vídeo com o modelo próprio do Flow
// ("Omni 1.2 Flash"), que não existe fora do Flow. Aqui o vídeo é gerado
// de verdade pelo Veo 3.1 fast da API do Gemini, no servidor, com a chave
// já salva no Admin API — mesmo padrão da geração de imagem/texto do
// PostMagic (server/gemini.ts). Nenhuma chave sai do servidor.
//
// Como funciona (o Veo demora 1 a 2 minutos por vídeo):
//   1. POST /api/gemini/video/start  — manda prompt + foto do produto e
//      devolve o nome da operação do Google (não o vídeo ainda).
//   2. GET  /api/gemini/video/status?operation=... — o cliente pergunta
//      de tempos em tempos se já terminou; quando termina, o servidor
//      baixa o MP4 do Google e devolve em base64.
//   3. GET  /api/gemini/video/usage — quantos vídeos a conta já usou
//      neste mês (limite de 10, para segurar o custo do Veo).
//
// Limite de custo (regra da dona): no máximo 10 vídeos por usuário, por
// mês. A contagem fica salva em data/video-usage.json (não some quando o
// servidor reinicia, diferente do limite diário de imagens, que é em
// memória). Só conta quando o Google aceita a geração; se ele recusar
// (400), não conta. Se a geração falhar depois de aceita, conta — o
// Google cobra a tentativa.
// ---------------------------------------------------------------------------
import fs from 'node:fs';
import path from 'node:path';
import type { Request, Response as ExpressResponse } from 'express';
import { getGeminiApiKey, sanitizeGeminiError } from './gemini';
import { getSessionUser } from './session';

const VEO_MODEL = 'veo-3.1-fast-generate-preview';
const VEO_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const VEO_RATIOS = new Set(['16:9', '9:16']);
/** O Veo 3.1 fast só aceita 4, 6 ou 8 segundos. */
const VEO_DURATIONS = [4, 6, 8] as const;

/** Vídeos por usuário, por mês (regra da dona, para segurar o custo). */
export const VIDEO_LIMIT_PER_MONTH = 10;

/** Nome da operação do Google — só aceita esse formato, nunca outro caminho. */
const OPERATION_RE = /^models\/veo-3\.1-fast-generate-preview\/operations\/[A-Za-z0-9_-]+$/;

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
    console.error('[Veo] Não consegui salvar a contagem de vídeos:', sanitizeGeminiError(err));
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

/** A duração válida do Veo mais próxima da pedida (sempre para cima). */
function mapDuration(wanted: unknown): number {
  const n = typeof wanted === 'number' && Number.isFinite(wanted) ? wanted : 4;
  for (const d of VEO_DURATIONS) {
    if (n <= d) return d;
  }
  return 8;
}

function errorMessage(data: unknown, fallback: string): string {
  const message =
    (data as { error?: { message?: string } } | null)?.error?.message ?? '';
  const clean = sanitizeGeminiError(message);
  return clean || fallback;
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
// POST /api/gemini/video/start — inicia a geração e devolve a operação.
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

  const aspectRatio =
    typeof body.aspectRatio === 'string' && VEO_RATIOS.has(body.aspectRatio) ? body.aspectRatio : '9:16';
  const wanted = mapDuration(body.durationSeconds);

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

  const instance: Record<string, unknown> = { prompt };
  const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64 : '';
  if (imageBase64) {
    const mimeType =
      typeof body.imageMimeType === 'string' && body.imageMimeType.startsWith('image/')
        ? body.imageMimeType
        : 'image/png';
    instance.image = { bytesBase64Encoded: imageBase64, mimeType };
  }

  // O Google só reduz a duração quando rejeita os parâmetros (400).
  // Não repete 429/5xx aqui: isso multiplicava chamadas durante uma
  // limitação de cota e mantinha a pessoa presa no aviso de ocupado.
  const attempts = [wanted, 8, 6].filter((v, i, arr) => v <= wanted && arr.indexOf(v) === i);
  let upstream: Response | null = null;
  let text = '';
  for (const durationSeconds of attempts) {
    try {
      upstream = await fetch(`${VEO_BASE}/models/${VEO_MODEL}:predictLongRunning`, {
        method: 'POST',
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instances: [instance],
          parameters: { aspectRatio, durationSeconds },
        }),
      });
      text = await upstream.text();
      if (upstream.ok || upstream.status !== 400) break;
    } catch (err) {
      console.error('[Veo] Falha ao falar com o Google:', sanitizeGeminiError(err));
      res.status(502).json({
        ok: false,
        error: 'Não consegui falar com o serviço de vídeo agora. Tente de novo em instantes.',
      });
      return;
    }
  }

  if (!upstream) {
    res.status(502).json({ ok: false, error: 'Não consegui falar com o serviço de vídeo agora.' });
    return;
  }
  if (!upstream.ok) {
    let data: unknown = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    res.status(upstream.status).json({
      ok: false,
      error: errorMessage(data, 'O Google recusou a geração do vídeo. Tente de novo.'),
    });
    return;
  }

  let data: { name?: string } = {};
  try {
    data = JSON.parse(text) as { name?: string };
  } catch {
    data = {};
  }
  if (!data.name || !OPERATION_RE.test(data.name)) {
    res.status(502).json({ ok: false, error: 'O Google não iniciou a geração do vídeo. Tente de novo.' });
    return;
  }

  const nextUsed = countVideo(user.email);
  console.log(
    `[IA] ${new Date().toISOString()} ${user.email} POST /gemini/video/start video ${nextUsed}/${VIDEO_LIMIT_PER_MONTH} ok`,
  );
  res.json({
    ok: true,
    operation: data.name,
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

  const key = getGeminiApiKey();
  if (!key) {
    res.status(500).json({
      ok: false,
      error: 'Chave do Gemini não configurada: salve a chave no Admin API da WiseMagic.',
    });
    return;
  }

  const operation = typeof req.query.operation === 'string' ? req.query.operation : '';
  if (!OPERATION_RE.test(operation)) {
    res.status(400).json({ ok: false, error: 'Operação de vídeo inválida.' });
    return;
  }

  let poll: Response;
  let pollText = '';
  try {
    poll = await fetch(`${VEO_BASE}/${operation}`, {
      headers: { 'x-goog-api-key': key },
    });
    pollText = await poll.text();
  } catch (err) {
    console.error('[Veo] Falha ao consultar a operação:', sanitizeGeminiError(err));
    res.status(502).json({ ok: false, error: 'Não consegui consultar o vídeo agora. Tente de novo.' });
    return;
  }
  if (!poll.ok) {
    let data: unknown = null;
    try {
      data = JSON.parse(pollText);
    } catch {
      data = null;
    }
    res.status(poll.status).json({
      ok: false,
      error: errorMessage(data, 'Não consegui consultar o vídeo agora.'),
    });
    return;
  }

  let json: {
    done?: boolean;
    error?: { message?: string };
    response?: {
      generateVideoResponse?: { generatedSamples?: Array<{ video?: { uri?: string } }> };
    };
  } = {};
  try {
    json = JSON.parse(pollText) as typeof json;
  } catch {
    json = {};
  }
  if (json.error) {
    res.status(502).json({
      ok: false,
      error: sanitizeGeminiError(json.error.message ?? '') || 'A geração do vídeo falhou. Tente de novo.',
    });
    return;
  }
  if (!json.done) {
    res.json({ ok: true, done: false });
    return;
  }

  const uri = json.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
  if (!uri) {
    res.status(502).json({ ok: false, error: 'O Google não devolveu o vídeo. Tente gerar de novo.' });
    return;
  }

  let file: Response;
  try {
    file = await fetch(uri, { headers: { 'x-goog-api-key': key } });
  } catch (err) {
    console.error('[Veo] Falha ao baixar o vídeo:', sanitizeGeminiError(err));
    res.status(502).json({ ok: false, error: 'O vídeo ficou pronto, mas não consegui baixá-lo. Tente de novo.' });
    return;
  }
  if (!file.ok) {
    const errText = await file.text().catch(() => '');
    let data: unknown = null;
    try {
      data = JSON.parse(errText);
    } catch {
      data = null;
    }
    res.status(file.status).json({
      ok: false,
      error: errorMessage(data, 'O vídeo ficou pronto, mas não consegui baixá-lo. Tente de novo.'),
    });
    return;
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  console.log(`[IA] ${new Date().toISOString()} ${user.email} GET /gemini/video/status video pronto ok`);
  res.json({ ok: true, done: true, videoDataUrl: `data:video/mp4;base64,${bytes.toString('base64')}` });
}
