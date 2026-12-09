// ---------------------------------------------------------------------------
// Geração de vídeo com Gemini Omni Flash (Interactions API) — WiseMagic.
//
// Motor único de vídeo usado pelo PostMagic (server/gemini-video.ts) e pelo
// Influencer Elite Premium (server/apps/influencer-elite-premium/routes.ts).
//
// Por que existe este arquivo: o Veo 3.1 Preview (veo-3.1-fast-generate-
// preview) foi DESLIGADO pelo Google em 22 de outubro de 2026 — a chamada
// antiga devolvia "models/veo-3.1-fast-generate-preview is not found for
// API version v1beta". A documentação oficial manda migrar para o Gemini
// Omni Flash: https://ai.google.dev/gemini-api/docs/video
// (modelo gemini-omni-1.2-flash, pela Interactions API — REST, sem SDK
// novo). A chave vai SEMPRE no header x-goog-api-key, nunca na URL.
//
// Como funciona (a chamada do Omni é síncrona e pode demorar minutos
// para vídeos longos, então ela roda em segundo plano no servidor):
//   1. startOmniVideoJob() dispara a geração e devolve um id de trabalho
//      ("omni_..."); o cliente não fica esperando a resposta do Google.
//   2. getOmniVideoJob(id) diz se o trabalho ainda está rodando, se
//      terminou (com o MP4 em base64) ou se falhou (com o erro em pt-BR).
//
// O trabalho fica só na memória do servidor: se ele reiniciar no meio de
// uma geração, o trabalho some e a tela avisa para gerar de novo. O vídeo
// é cobrado pela API do Google — por isso o limite de 10 vídeos por
// usuário por mês continua valendo, conferido por quem chama este motor.
// ---------------------------------------------------------------------------
import crypto from 'node:crypto';
import { sanitizeGeminiError } from './gemini';

/** Modelo de vídeo em uso (Gemini Omni Flash). */
export const OMNI_VIDEO_MODEL = 'gemini-omni-1.2-flash';

const OMNI_INTERACTIONS_URL =
  'https://generativelanguage.googleapis.com/v1beta/interactions';

/** O Omni aceita até 6 imagens de referência por vídeo. */
export const OMNI_MAX_REFERENCE_IMAGES = 6;

/** Duração em segundos: de 3 s a 15 s (padrão da API: 10 s). */
export const OMNI_MIN_DURATION_SECONDS = 3;
export const OMNI_MAX_DURATION_SECONDS = 15;

/** A geração síncrona pode demorar minutos em vídeos longos. */
const GENERATION_TIMEOUT_MS = 10 * 60 * 1000;

/** Trabalhos terminados (prontos ou com erro) ficam 30 minutos na memória. */
const JOB_TTL_MS = 30 * 60 * 1000;

/** Prefixo do id de trabalho — só aceita esse formato, nunca outro. */
export const OMNI_VIDEO_JOB_PREFIX = 'omni_';
const JOB_ID_RE = /^omni_[A-Za-z0-9_-]{16,64}$/;

export type OmniVideoImage = { base64: string; mimeType: string };

export type OmniVideoJobStatus = 'running' | 'done' | 'failed';

export type OmniVideoJob = {
  id: string;
  status: OmniVideoJobStatus;
  /** data:video/mp4;base64,... — só quando status é 'done'. */
  videoDataUrl?: string;
  /** Erro em pt-BR — só quando status é 'failed'. */
  error?: string;
  createdAt: number;
};

const jobs = new Map<string, OmniVideoJob>();

function purgeOldJobs(): void {
  const now = Date.now();
  for (const [id, job] of jobs) {
    if (job.status !== 'running' && now - job.createdAt > JOB_TTL_MS) jobs.delete(id);
  }
  // Trava de segurança para a memória não crescer sem fim.
  if (jobs.size > 200) {
    const sorted = [...jobs.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt);
    for (const [id] of sorted.slice(0, jobs.size - 200)) jobs.delete(id);
  }
}

/** A duração válida do Omni mais próxima da pedida (padrão: 8 s). */
export function normalizeOmniDuration(wanted: unknown, fallback = 8): number {
  const n = typeof wanted === 'number' && Number.isFinite(wanted) ? Math.floor(wanted) : fallback;
  return Math.min(Math.max(n, OMNI_MIN_DURATION_SECONDS), OMNI_MAX_DURATION_SECONDS);
}

/** '9:16' ou '16:9'; qualquer outro valor vira '9:16'. */
export function normalizeOmniAspectRatio(wanted: unknown): string {
  return wanted === '16:9' || wanted === '9:16' ? wanted : '9:16';
}

/** Só aceita ids de trabalho criados por este motor. */
export function isOmniVideoJobId(value: unknown): value is string {
  return typeof value === 'string' && JOB_ID_RE.test(value);
}

/**
 * Procura o vídeo na resposta REST do Omni: o campo de conveniência
 * `output_video` só existe no SDK — no REST o vídeo vem no array `steps`,
 * num passo `model_output` com conteúdo
 * { "type": "video", "mime_type": "video/mp4", "data": "<base64>" }.
 * A busca é recursiva para não quebrar se o Google mudar a ordem dos passos.
 */
export function extractOmniVideoBase64(data: unknown): string | null {
  if (!data || typeof data !== 'object') return null;
  if (Array.isArray(data)) {
    for (const item of data) {
      const found = extractOmniVideoBase64(item);
      if (found) return found;
    }
    return null;
  }
  const obj = data as Record<string, unknown>;
  if (
    obj.type === 'video' &&
    typeof obj.data === 'string' &&
    obj.data.length > 0 &&
    (typeof obj.mime_type !== 'string' || obj.mime_type.startsWith('video/'))
  ) {
    return obj.data;
  }
  for (const value of Object.values(obj)) {
    const found = extractOmniVideoBase64(value);
    if (found) return found;
  }
  return null;
}

/** Erro do Google em pt-BR, sem vazar a chave e sem texto em inglês. */
export function omniErrorMessage(data: unknown, status: number, fallback: string): string {
  const raw =
    (data as { error?: { message?: string } } | null)?.error?.message ?? '';
  const clean = sanitizeGeminiError(raw);
  if (status === 429) {
    return 'O serviço de vídeo está ocupado agora. Aguarde alguns minutos e tente de novo.';
  }
  if (status === 404) {
    return 'O modelo de vídeo não foi encontrado no Google. Avise a dona da plataforma.';
  }
  if (clean) return clean;
  return fallback;
}

export type StartOmniVideoJobOptions = {
  key: string;
  prompt: string;
  images: OmniVideoImage[];
  aspectRatio: string;
  durationSeconds: number;
};

/**
 * Dispara a geração em segundo plano e devolve o id do trabalho na hora.
 * O chamador conta o vídeo no limite mensal quando esta função devolve
 * o id (o Google cobra a tentativa mesmo se a geração falhar depois).
 */
export function startOmniVideoJob(options: StartOmniVideoJobOptions): string {
  purgeOldJobs();
  const id = `${OMNI_VIDEO_JOB_PREFIX}${crypto.randomBytes(16).toString('hex')}`;
  const job: OmniVideoJob = { id, status: 'running', createdAt: Date.now() };
  jobs.set(id, job);
  void runOmniVideoJob(job, options);
  return id;
}

export function getOmniVideoJob(id: string): OmniVideoJob | undefined {
  purgeOldJobs();
  return jobs.get(id);
}

async function runOmniVideoJob(
  job: OmniVideoJob,
  options: StartOmniVideoJobOptions,
): Promise<void> {
  const input: Array<Record<string, unknown>> = [];
  for (const image of options.images.slice(0, OMNI_MAX_REFERENCE_IMAGES)) {
    if (!image.base64) continue;
    input.push({
      type: 'image',
      data: image.base64,
      mime_type: image.mimeType || 'image/jpeg',
    });
  }
  input.push({ type: 'text', text: options.prompt });

  let upstream: Response;
  let text = '';
  try {
    upstream = await fetch(OMNI_INTERACTIONS_URL, {
      method: 'POST',
      headers: { 'x-goog-api-key': options.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OMNI_VIDEO_MODEL,
        input,
        response_format: {
          type: 'video',
          aspect_ratio: options.aspectRatio,
          duration: `${options.durationSeconds}s`,
        },
      }),
      signal: AbortSignal.timeout(GENERATION_TIMEOUT_MS),
    });
    text = await upstream.text();
  } catch (err) {
    console.error('[Omni] Falha ao falar com o Google:', sanitizeGeminiError(err));
    job.status = 'failed';
    job.error = 'Não consegui falar com o serviço de vídeo agora. Tente de novo em instantes.';
    return;
  }

  let data: unknown = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = null;
  }

  if (!upstream.ok) {
    console.error(
      '[Omni] O Google recusou a geração do vídeo:',
      sanitizeGeminiError(text).slice(0, 500),
    );
    job.status = 'failed';
    job.error = omniErrorMessage(
      data,
      upstream.status,
      'O Google recusou a geração do vídeo. Tente de novo.',
    );
    return;
  }

  const base64 = extractOmniVideoBase64(data);
  if (!base64) {
    job.status = 'failed';
    job.error = 'O Google não devolveu o vídeo. Tente gerar de novo.';
    return;
  }

  job.status = 'done';
  job.videoDataUrl = `data:video/mp4;base64,${base64}`;
}
