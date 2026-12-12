import fs from 'node:fs';
import path from 'node:path';
import { Request, Response } from 'express';
import { GoogleGenAI, Modality, LiveServerMessage } from '@google/genai';
import { WebSocketServer, WebSocket } from 'ws';
import { getUserByToken, hasPremiumAccess } from './session';

/**
 * Tira a chave de qualquer texto antes de ir para o log: se a mensagem de
 * erro do Google trouxer a chave no meio (URL, detalhe), ela é apagada.
 * Log nenhum pode vazar a chave.
 */
function redactKey(text: string): string {
  const key = getGeminiApiKey();
  if (key && text.includes(key)) {
    return text.split(key).join('[chave oculta]');
  }
  return text;
}

function safeMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return redactKey(msg);
}

/** Mensagem de erro segura para devolver/logar: nunca contém a chave. */
export function sanitizeGeminiError(err: unknown): string {
  return safeMessage(err);
}

/**
 * Chave do Gemini salva no Admin API WiseMagic (tabela api_config, linha
 * id = 1, em data/apps/api-wisemagic.json). O arquivo é o mesmo que o
 * JsonDb do módulo api-wisemagic lê e escreve — aqui lemos direto, sem
 * passar pelo roteador de actions. A chave completa nunca sai do servidor.
 */
function readSavedApiKey(): string | null {
  try {
    const file = path.resolve(process.cwd(), 'data', 'apps', 'api-wisemagic.json');
    const raw = fs.readFileSync(file, 'utf-8');
    const data = JSON.parse(raw) as Record<string, unknown>;
    const rows = Array.isArray(data.api_config) ? data.api_config : [];
    const row = (rows.find((r) => (r as Record<string, unknown>)?.id === 1) ?? rows[0]) as
      | Record<string, unknown>
      | undefined;
    const key = row?.apiKey ?? row?.api_key;
    return typeof key === 'string' && key.trim() ? key.trim() : null;
  } catch {
    return null;
  }
}

/** A chave salva no Admin API (sem passar pelo .env). */
export function getSavedApiKey(): string | null {
  return readSavedApiKey();
}

/**
 * Valores que NÃO são chave de verdade: o .env.example da plataforma traz
 * GEMINI_API_KEY="MY_GEMINI_API_KEY" como exemplo, e o .env da VPS foi
 * copiado dele. Se essa linha nunca foi trocada por uma chave real, o
 * servidor mandava o texto "MY_GEMINI_API_KEY" para o Google em TODA
 * geração — e o Google devolvia "API key not valid" — enquanto o Testar
 * conexão (que lê a chave salva no admin) dava OK. Por isso um valor
 * de exemplo, curto demais ou vazio não vale como chave: ele é ignorado
 * e a geração usa a chave salva no Admin API.
 */
const PLACEHOLDER_KEYS = new Set([
  'MY_GEMINI_API_KEY',
  'YOUR_GEMINI_API_KEY',
  'YOUR_API_KEY',
  'YOUR_GEMINI_API_KEY_HERE',
  'REPLACE_ME',
  'CHAVE_AQUI',
  'SUA_CHAVE_AQUI',
]);

function isUsableKey(value: string | undefined | null): value is string {
  if (!value) return false;
  const key = value.trim();
  if (key.length < 20) return false;
  if (PLACEHOLDER_KEYS.has(key.toUpperCase())) return false;
  if (/^(YOUR_|MY_|REPLACE|CHAVE|PLACEHOLDER|SUA_CHAVE|<)/i.test(key)) return false;
  return true;
}

/** De onde vem a chave que a geração vai usar: .env, Admin API ou nenhuma. */
export function getGeminiKeySource(): 'env' | 'admin' | 'none' {
  if (isUsableKey(process.env.GEMINI_API_KEY)) return 'env';
  if (readSavedApiKey()) return 'admin';
  return 'none';
}

/**
 * Chave do Gemini para o servidor, sem lançar erro quando falta.
 * Ordem: 1) GEMINI_API_KEY do .env (manda no servidor), desde que seja
 * uma chave de verdade (valor de exemplo do .env.example é ignorado);
 * 2) chave salva no Admin API WiseMagic (a dona salva pela tela do
 * admin, sem tocar no .env).
 */
export function getGeminiApiKey(): string | null {
  const envKey = process.env.GEMINI_API_KEY?.trim();
  if (isUsableKey(envKey)) return envKey;
  return readSavedApiKey();
}

function getApiKey(): string {
  const key = getGeminiApiKey();
  if (!key) {
    throw new Error('Chave do Gemini não configurada: salve a chave no Admin API da WiseMagic ou configure GEMINI_API_KEY no .env do servidor.');
  }
  return key;
}

export function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getApiKey(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Maps legacy/deprecated model names to the approved @google/genai models
 */
function mapTextModel(requestedModel?: string): string {
  if (!requestedModel) return 'gemini-3.8-flash';
  const clean = requestedModel.toLowerCase();
  if (clean.includes('flash') || clean.includes('gemini-2.5') || clean.includes('gemini-2.0') || clean.includes('gemini-1.5')) {
    return 'gemini-3.8-flash';
  }
  if (clean.includes('pro') || clean.includes('argon')) {
    return 'gemini-4-argon';
  }
  return requestedModel;
}

function mapImageModel(requestedModel?: string): string {
  if (!requestedModel) return 'gemini-nano-banana-2.1';
  const clean = requestedModel.toLowerCase();
  if (clean.includes('banana') || clean.includes('nano')) {
    return 'gemini-nano-banana-2.1';
  }
  if (clean.includes('lite') || clean.includes('flash-image') || clean.includes('flash')) {
    return 'gemini-3.1-flash-lite-image';
  }
  return 'gemini-nano-banana-2.1';
}

/**
 * Endpoint for text & multimodal text generation (prompt expansion, scene analysis, copywriter, comics script, etc.)
 */
export async function handleGenerateContent(req: Request, res: Response) {
  try {
    const key = getApiKey();
    const ai = getGeminiClient();

    const body = req.body || {};
    const requestedModel = body.model;
    const model = mapTextModel(requestedModel);

    // Support both direct high-level parameters and raw Gemini REST payloads
    let contents = body.contents;
    let systemInstruction = body.systemInstruction;
    const generationConfig = body.generationConfig;

    if (!contents) {
      if (body.prompt) {
        const parts: any[] = [{ text: body.prompt }];
        if (body.image) {
          const raw = body.image.data || body.image;
          const cleanData = typeof raw === 'string' && raw.includes(',') ? raw.split(',')[1] : raw;
          parts.push({
            inlineData: {
              mimeType: body.image.mimeType || 'image/png',
              data: cleanData,
            },
          });
        }
        contents = [{ parts }];
      } else {
        return res.status(400).json({ ok: false, error: 'Prompt ou contents são obrigatórios.' });
      }
    }

    // Try @google/genai SDK first
    try {
      const config: any = {};
      if (systemInstruction) {
        if (typeof systemInstruction === 'string') {
          config.systemInstruction = systemInstruction;
        } else if (systemInstruction.parts?.[0]?.text) {
          config.systemInstruction = systemInstruction.parts[0].text;
        }
      }
      if (generationConfig?.responseMimeType) {
        config.responseMimeType = generationConfig.responseMimeType;
      }

      const response = await ai.models.generateContent({
        model,
        contents,
        config,
      });

      const textOutput = response.text || response.candidates?.[0]?.content?.parts?.[0]?.text || '';

      return res.json({
        ok: true,
        text: textOutput,
        candidates: [
          {
            content: {
              parts: [{ text: textOutput }],
              role: 'model',
            },
          },
        ],
      });
    } catch (sdkErr: any) {
      console.warn('[Gemini API Server] SDK call failed, attempting fallback:', safeMessage(sdkErr));
      // Fallback: server-side REST with GEMINI_API_KEY, trying primary then backup models.
      // A chave vai no header x-goog-api-key, NUNCA na URL (?key=): as
      // chaves novas de autorização do AI Studio (AQ. ...) só valem por
      // header, e a chave na URL ainda vazaria para os logs do servidor.
      const fallbackModels = [model, 'gemini-2.5-flash', 'gemini-2.5-flash-preview-09-2025'];
      let lastResult: any = null;
      let lastStatus = 500;

      for (const m of fallbackModels) {
        try {
          const restUrl = `https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`;
          const restRes = await fetch(restUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({ contents, systemInstruction, generationConfig }),
          });
          const restData: any = await restRes.json();
          if (restRes.ok) {
            const textOutput = restData.candidates?.[0]?.content?.parts?.[0]?.text || '';
            return res.json({
              ok: true,
              text: textOutput,
              ...restData,
            });
          }
          lastResult = restData;
          lastStatus = restRes.status;
          if (restRes.status !== 503 && restRes.status !== 429) {
            break;
          }
        } catch (fetchErr) {
          console.warn(`[Gemini API Server] Model ${m} fallback error:`, safeMessage(fetchErr));
        }
      }

      return res.status(lastStatus).json(lastResult || { error: { message: 'Serviço temporariamente indisponível. Tente novamente em instantes.' } });
    }
  } catch (err: any) {
    console.error('[Gemini API Server Error]:', safeMessage(err));
    return res.status(500).json({
      ok: false,
      error: { message: safeMessage(err) || 'Erro ao processar conteúdo com IA.' },
    });
  }
}

/**
 * Endpoint for image generation & editing
 */
export async function handleGenerateImage(req: Request, res: Response) {
  try {
    const key = getApiKey();
    const ai = getGeminiClient();

    const body = req.body || {};
    const requestedModel = body.model;
    const model = mapImageModel(requestedModel);

    let prompt = body.prompt;
    let parts: any[] = [];
    let aspectRatio = body.aspectRatio || '1:1';

    // Handle instances format (from Imagen calls)
    if (body.instances?.[0]?.prompt) {
      prompt = body.instances[0].prompt;
      aspectRatio = body.parameters?.aspectRatio || aspectRatio;
      parts = [{ text: prompt }];
    } else if (body.contents?.[0]?.parts) {
      // Handle contents parts format
      parts = body.contents[0].parts;
      const textPart = parts.find((p: any) => p.text);
      if (textPart) prompt = textPart.text;
    } else if (body.imageParts || body.images) {
      const imgs = body.imageParts || body.images;
      parts = [{ text: prompt || '' }];
      for (const img of imgs) {
        const raw = img.inlineData?.data || img.data || img;
        const clean = typeof raw === 'string' && raw.includes(',') ? raw.split(',')[1] : raw;
        const mime = img.inlineData?.mimeType || img.mimeType || 'image/png';
        parts.push({ inlineData: { mimeType: mime, data: clean } });
      }
    } else if (prompt) {
      parts = [{ text: prompt }];
    }

    // Try @google/genai SDK
    try {
      const response = await ai.models.generateContent({
        model,
        contents: { parts },
        config: {
          imageConfig: {
            // 4:5 e 5:4 também valem no modelo de imagem (o PostMagic AI usa
            // 4:5 nos posts e carrosséis). 21:9 é o formato bem largo do
            // banner do computador da loja (1920×600): gerando em 16:9, o
            // recorte para o tamanho exato cortava o texto de cima e de
            // baixo. O resto continua caindo em 1:1.
            aspectRatio: (aspectRatio === '9:16' || aspectRatio === '16:9' || aspectRatio === '21:9' || aspectRatio === '4:3' || aspectRatio === '3:4' || aspectRatio === '4:5' || aspectRatio === '5:4') ? aspectRatio : '1:1',
          },
        },
      });

      let base64Data = '';
      let mimeType = 'image/png';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          base64Data = part.inlineData.data;
          mimeType = part.inlineData.mimeType || 'image/png';
          break;
        }
      }

      if (base64Data) {
        const imageUrl = `data:${mimeType};base64,${base64Data}`;
        return res.json({
          ok: true,
          imageUrl,
          candidates: [
            {
              content: {
                parts: [{ inlineData: { mimeType, data: base64Data } }],
              },
            },
          ],
          predictions: [
            {
              bytesBase64Encoded: base64Data,
              mimeType,
            },
          ],
        });
      }
    } catch (sdkErr: any) {
      console.warn('[Gemini API Server] Image SDK generation fallback:', safeMessage(sdkErr));
    }

    // Direct server-side REST fallback with GEMINI_API_KEY.
    // Chave no header x-goog-api-key (nunca na URL) e modelo
    // gemini-2.5-flash-image: o modelo -preview foi desligado pelo Google
    // em 25/06/2026, então o fallback antigo nunca funcionava.
    const fallbackUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent`;
    const restRes = await fetch(fallbackUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseModalities: ['IMAGE'],
          imageConfig: {
            aspectRatio: (aspectRatio === '9:16' || aspectRatio === '16:9' || aspectRatio === '21:9' || aspectRatio === '4:3' || aspectRatio === '3:4' || aspectRatio === '4:5' || aspectRatio === '5:4') ? aspectRatio : '1:1',
          },
        },
      }),
    });

    const restData: any = await restRes.json();
    const imagePart = restData?.candidates?.[0]?.content?.parts?.find((p: any) => p.inlineData);
    if (imagePart?.inlineData?.data) {
      const mime = imagePart.inlineData.mimeType || 'image/png';
      const data = imagePart.inlineData.data;
      return res.json({
        ok: true,
        imageUrl: `data:${mime};base64,${data}`,
        candidates: restData.candidates,
        predictions: [{ bytesBase64Encoded: data, mimeType: mime }],
      });
    }

    // Sem imagem, devolve o erro real do Google (sem a chave) em vez de
    // uma mensagem genérica: é ele que diz se a chave é inválida, se o
    // projeto não tem faturamento ou se a API não está habilitada.
    const googleMessage = sanitizeGeminiError(restData?.error?.message ?? '');
    return res.status(restRes.ok ? 400 : restRes.status).json({
      ok: false,
      error: { message: googleMessage || 'A IA não retornou imagem válida.' },
    });
  } catch (err: any) {
    console.error('[Gemini Image Server Error]:', safeMessage(err));
    return res.status(500).json({
      ok: false,
      error: { message: safeMessage(err) || 'Falha na geração de imagem com IA.' },
    });
  }
}

/**
 * Server-Sent Events (SSE) Streaming Content Generation
 */
export async function handleStreamContent(req: Request, res: Response) {
  try {
    const ai = getGeminiClient();
    const { prompt, systemInstruction, model = 'gemini-3.8-flash' } = req.body || {};

    if (!prompt) {
      return res.status(400).json({ ok: false, error: 'Prompt é obrigatório para streaming.' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const config: any = {};
    if (systemInstruction) config.systemInstruction = systemInstruction;

    const stream = await ai.models.generateContentStream({
      model: mapTextModel(model),
      contents: prompt,
      config,
    });

    for await (const chunk of stream) {
      const chunkText = chunk.text || '';
      res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
    }

    res.write('data: [DONE]\n\n');
    res.end();
  } catch (err: any) {
    console.error('[Gemini Stream Error]:', safeMessage(err));
    if (!res.headersSent) {
      res.status(500).json({ ok: false, error: safeMessage(err) || 'Erro no streaming da IA.' });
    } else {
      res.write(`data: ${JSON.stringify({ error: safeMessage(err) })}\n\n`);
      res.end();
    }
  }
}

/**
 * Set up server-side WebSocket for Gemini Live API.
 *
 * O WebSocket NÃO passa pelo Express, então o guarda do apiRouter não o
 * alcança: sem a verificação abaixo, qualquer pessoa na internet poderia
 * abrir essa conexão e gastar a chave da dona sem nem ter conta. Por isso
 * a conexão só é aceita com token de sessão válido (?token=<token>) de
 * dona ou de cliente com assinatura ativa; sem isso, fecha com 4401/4403.
 */
export function setupLiveApiWebSocket(server: any) {
  const wss = new WebSocketServer({ server, path: '/api/gemini/live-ws' });

  wss.on('connection', async (clientWs: WebSocket, req: any) => {
    let token = '';
    try {
      token = new URL(req?.url ?? '', 'http://localhost').searchParams.get('token') ?? '';
    } catch {
      token = '';
    }
    const user = getUserByToken(token);
    if (!user) {
      clientWs.close(4401, 'Entre na sua conta para continuar.');
      return;
    }
    if (!hasPremiumAccess(user)) {
      clientWs.close(4403, 'Assine o Plano Mensal para usar a IA.');
      return;
    }
    console.log(`[IA] ${new Date().toISOString()} ${user.email} live-ws conectado`);
    try {
      const ai = getGeminiClient();
      const session = await ai.live.connect({
        model: 'gemini-3.8-live',
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
          },
          systemInstruction: 'Você é a assistente de criação da Wise Magic em português brasileiro.',
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            for (const part of message.serverContent?.modelTurn?.parts ?? []) {
              if (part.inlineData?.data) {
                clientWs.send(JSON.stringify({ audio: part.inlineData.data }));
              }
            }
            if (message.serverContent?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onclose: () => {
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close();
            }
          },
        },
      });

      clientWs.on('message', (data: any) => {
        try {
          const payload = JSON.parse(data.toString());
          if (payload.audio) {
            session.sendRealtimeInput({
              audio: { data: payload.audio, mimeType: 'audio/pcm;rate=16000' },
            });
          } else if (payload.text) {
            session.sendRealtimeInput({
              text: payload.text,
            });
          }
        } catch (err) {
          console.error('[Live API WS Input Error]:', safeMessage(err));
        }
      });

      clientWs.on('close', () => {
        try { session.close(); } catch {}
      });
    } catch (err) {
      console.error('[Live API WS Session Init Error]:', safeMessage(err));
      clientWs.send(JSON.stringify({ error: 'Live API connection error' }));
      clientWs.close();
    }
  });

  return wss;
}
