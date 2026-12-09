/**
 * Chamadas de IA do Influencer Elite Premium — todas pelo servidor da
 * WiseMagic, com a chave do Gemini já salva no Admin API.
 *
 * - Foto: POST /api/gemini/generate-image (limite da plataforma: 30/dia)
 * - Textos (legenda, copy, prompt de vídeo): POST /api/gemini/generate-content
 *   (limite da plataforma: 60/dia)
 * - Vídeo: POST /api/influencer-elite-premium/video (limite da dona: 10/mês)
 *
 * Nada de chave no navegador: o token de sessão vai no cabeçalho
 * (sessionTokenHeaders) e o servidor barra sem login/assinatura.
 */
import { sessionTokenHeaders } from '../../../lib/space-client.ts';

export type VideoUsage = { used: number; limit: number; month: string };

function jsonHeaders(): Record<string, string> {
  return { 'Content-Type': 'application/json', ...sessionTokenHeaders() };
}

/** Mensagem de erro do servidor em pt-BR (vários formatos de resposta). */
async function readServerError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    const err = (data as Record<string, unknown>)?.error;
    if (typeof err === 'string' && err.trim()) return err;
    if (err && typeof err === 'object') {
      const msg = (err as Record<string, unknown>).message;
      if (typeof msg === 'string' && msg.trim()) return msg;
    }
    const message = (data as Record<string, unknown>)?.message;
    if (typeof message === 'string' && message.trim()) return message;
  } catch {
    /* corpo sem JSON */
  }
  return `Falha na geração (${res.status}).`;
}

/** Código de erro do servidor, quando ele manda um (ex.: VIDEO_MONTHLY_LIMIT). */
async function readErrorCode(res: Response): Promise<string | null> {
  try {
    const data = await res.clone().json();
    const code = (data as Record<string, unknown>)?.code;
    return typeof code === 'string' ? code : null;
  } catch {
    return null;
  }
}

/** Proporção da foto para o formato que o servidor aceita (4:5 vira 3:4). */
function serverAspectRatio(ratio: string): string {
  if (ratio === '9:16' || ratio === '16:9' || ratio === '4:3' || ratio === '3:4') return ratio;
  if (ratio === '4:5') return '3:4';
  return '1:1';
}

/**
 * Gera uma foto editorial (uma chamada). Devolve a imagem em data URL.
 * O servidor responde de uma vez (sem streaming): a tela mostra o estado
 * "produzindo" até a foto chegar.
 */
export async function generateEliteImage(body: {
  prompt: string;
  images?: string[];
  ratio?: string;
}): Promise<string> {
  const res = await fetch('/api/gemini/generate-image', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      prompt: body.prompt,
      images: body.images ?? [],
      aspectRatio: serverAspectRatio(body.ratio ?? '1:1'),
    }),
  });
  if (res.status === 429) {
    throw new Error(
      'Você atingiu o limite de gerações de imagem de hoje (30 por dia). Tente de novo amanhã.',
    );
  }
  if (!res.ok) throw new Error(await readServerError(res));
  const data = (await res.json()) as {
    imageUrl?: string;
    candidates?: Array<{ content?: { parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }> } }>;
  };
  if (data.imageUrl) return data.imageUrl;
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
  if (part?.inlineData?.data) {
    return `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`;
  }
  throw new Error('A IA não retornou a imagem. Tente gerar novamente.');
}

/** Texto com IA a partir de prompt + imagem (legenda, copy, prompt de vídeo). */
async function generateEliteText(payload: {
  contents: unknown;
  systemInstruction: string;
}): Promise<string> {
  const res = await fetch('/api/gemini/generate-content', {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify({
      contents: payload.contents,
      systemInstruction: payload.systemInstruction,
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });
  if (res.status === 429) {
    throw new Error(
      'Você atingiu o limite de textos com IA de hoje (60 por dia). Tente de novo amanhã.',
    );
  }
  if (!res.ok) throw new Error(await readServerError(res));
  const data = (await res.json()) as {
    text?: string;
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text =
    data.text ??
    data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ??
    '';
  if (!text.trim()) throw new Error('A IA não retornou o texto. Tente gerar novamente.');
  return text.trim();
}

function splitDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const [meta, data] = dataUrl.split(',');
  return { mimeType: meta.slice(5, meta.indexOf(';')) || 'image/png', data };
}

function cleanJson(text: string): string {
  return text.replace(/^```json/i, '').replace(/```$/, '').trim();
}

/** Legenda do post + 5 frases de stories, a partir da foto gerada. */
export async function generateCaption(input: {
  imageDataUrl: string;
  context?: string;
}): Promise<{ caption: string; stories: string[] }> {
  const { mimeType, data } = splitDataUrl(input.imageDataUrl);
  const text = await generateEliteText({
    systemInstruction: [
      'Você é uma influenciadora digital brasileira carismática e especialista em copy de vendas.',
      'Analise a foto e devolve APENAS um JSON válido (sem markdown) no formato:',
      '{"caption":"...","stories":["...","...","...","...","..."]}',
      'caption: legenda de Instagram em português, storytelling leve, uma CTA e 4 a 6 hashtags no final, máximo 400 caracteres.',
      'stories: exatamente 5 frases curtas (máximo 90 caracteres cada) para escrever POR CIMA da foto nos stories.',
      'As 5 frases formam um storytelling de vendas em sequência: 1) gancho de impacto, 2) dor/desejo, 3) prova ou detalhe irresistível do produto, 4) quebra de objeção, 5) CTA direta.',
      'Tom viral, gera desejo, sem emojis em excesso (no máximo 1 por frase).',
    ].join(' '),
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: input.context
              ? `Contexto da foto: ${input.context}. Gere a legenda e os stories.`
              : 'Gere a legenda e os stories para esta foto.',
          },
          { inlineData: { mimeType, data } },
        ],
      },
    ],
  });
  try {
    const parsed = JSON.parse(cleanJson(text)) as { caption?: string; stories?: string[] };
    return {
      caption: (parsed.caption ?? '').trim() || cleanJson(text),
      stories: (parsed.stories ?? []).filter(Boolean).slice(0, 5),
    };
  } catch {
    return { caption: cleanJson(text), stories: [] as string[] };
  }
}

export type CopyIdea = { title: string; text: string };
export type CopyMode = 'hook' | 'narration';

const COPY_SYSTEM: Record<CopyMode, string> = {
  hook: [
    'Você é copywriter de social media especialista em Reels e TikTok no Brasil.',
    'Observe a imagem com atenção: identifique o produto, material, cor, estilo e para quem ele serve.',
    'Escreva exatamente 3 GANCHOS VIRAIS diferentes: frases magnéticas de no máximo 12 palavras para prender a atenção nos 3 primeiros segundos.',
    'Tom natural, humano, brasileiro. Sem emoji exagerado, sem hashtag, sem aspas.',
    'Responda SOMENTE com JSON válido: {"items":[{"title":"nome curto do gancho","text":"o gancho"}]}',
  ].join(' '),
  narration: [
    'Você é roteirista de vídeos publicitários curtos para Reels e TikTok no Brasil.',
    'Observe a imagem com atenção: produto, material, cor, detalhes e benefício real.',
    'Escreva exatamente 3 ROTEIROS DE NARRAÇÃO de aproximadamente 15 segundos (35 a 40 palavras cada), em tom natural e conversado, como se a influenciadora estivesse falando com uma amiga.',
    'Cada roteiro deve ter: gancho, benefício concreto do produto e chamada para ação no final.',
    'Sem marcações de cena, sem emoji, sem hashtag — apenas o texto falado.',
    'Responda SOMENTE com JSON válido: {"items":[{"title":"nome curto do roteiro","text":"o texto falado"}]}',
  ].join(' '),
};

/** 3 ganchos virais ou 3 roteiros de narração, a partir da foto. */
export async function generateCopyIdeas(input: {
  imageDataUrl: string;
  details?: string;
  mode: CopyMode;
}): Promise<{ items: CopyIdea[] }> {
  const { mimeType, data } = splitDataUrl(input.imageDataUrl);
  const text = await generateEliteText({
    systemInstruction: COPY_SYSTEM[input.mode],
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: input.details?.trim()
              ? `Detalhes informados pela cliente: ${input.details.trim()}.`
              : 'Use apenas a imagem como referência.',
          },
          { inlineData: { mimeType, data } },
        ],
      },
    ],
  });
  let items: CopyIdea[] = [];
  try {
    const parsed = JSON.parse(cleanJson(text)) as { items?: unknown };
    if (Array.isArray(parsed.items)) {
      items = parsed.items
        .map((raw) => {
          const it = raw as { title?: unknown; text?: unknown };
          return {
            title: String(it.title ?? '').trim() || 'Ideia',
            text: String(it.text ?? '').trim(),
          };
        })
        .filter((it) => it.text);
    }
  } catch {
    items = [{ title: 'Ideia', text: cleanJson(text) }];
  }
  if (!items.length) items = [{ title: 'Ideia', text: cleanJson(text) }];
  return { items: items.slice(0, 3) };
}

/** Sugere o prompt do vídeo (gancho, objeção ou CTA) a partir da foto. */
export async function suggestVideoPrompt(input: {
  imageDataUrl: string;
  details?: string;
  part: number;
}): Promise<{ prompt: string; blocks: string[] }> {
  const { mimeType, data } = splitDataUrl(input.imageDataUrl);
  const part = Math.min(Math.max(input.part, 1), 3);
  const maxWords = 24;
  const PART_ROLE: Record<number, string> = {
    1: 'GANCHO: uma frase curta e impactante que prende a atenção nos primeiros segundos (pergunta ou afirmação surpreendente). Não fale de preço, não faça chamada para ação.',
    2: 'QUEBRA DE OBJEÇÃO + BENEFÍCIO principal (durabilidade, acabamento, exclusividade, utilidade), respondendo a dúvida mais comum de quem não compra. Não repita o gancho e não faça chamada para ação.',
    3: 'CHAMADA PARA AÇÃO direta e desejável (chamar no direct / clicar no link), citando a marca. Sem gancho, sem repetir benefícios já ditos.',
  };
  const system = [
    'Você é diretor de vídeo publicitário e escreve prompts para o modelo de vídeo (imagem-para-vídeo).',
    'Primeiro OBSERVE a imagem com muita atenção: quem é a modelo, roupa, cabelo, mãos, o produto (formato, cor, estampa, alças, zíperes, ferragens, compartimentos), o cenário, a luz e o enquadramento.',
    `Escreva UM ÚNICO bloco de 8 segundos: este é o VÍDEO ${part} de uma sequência de 3 vídeos separados com a MESMA modelo, mesma roupa, mesmo produto, mesmo cenário e mesma luz. A fala deste vídeo deve ser exclusivamente ${PART_ROLE[part]}`,
    'Cada bloco deve conter, nesta ordem:',
    "1) 'Use a imagem enviada como referência EXCLUSIVA.' + descrição fiel do produto exigindo que ele permaneça IDÊNTICO (mesma estampa, cores, ferragens, formato; nada de itens novos ou removidos; mãos sem deformação) e a modelo idêntica (rosto, cabelo, roupa).",
    '2) Ação natural e humana da modelo (respiração, micro-expressões, sorriso, olhar para a câmera, mãos apresentando o produto e mostrando detalhes) — suave, nada robótico.',
    '3) Movimento de câmera cinematográfico, sempre lento e contínuo. REGRA OBRIGATÓRIA: enquanto a modelo estiver falando, a câmera fica em plano médio ESTÁVEL (sem push-in, sem zoom, sem close, sem aproximar do produto) — no máximo uma leve deriva lateral. Aproximações, close macro e detalhes do produto só podem acontecer em trechos SEM fala. Nunca deforme, estique, borre ou recrie a estampa, o logotipo, o texto ou as ferragens da peça: o produto deve permanecer nítido, com proporções fixas e arte impressa idêntica à imagem enviada.',
    `4) ÁUDIO OBRIGATÓRIO: a modelo FALA EM VOZ ALTA olhando para a câmera, com lip sync natural, voz feminina brasileira, português do Brasil, áudio nítido e sem música alta por cima; sem legendas na tela. Escreva a fala completa entre aspas dentro do prompt, no formato: A modelo fala em voz alta: "..." — frase inteira, com começo e fim, nada cortado. Entre ${maxWords - 6} e ${maxWords} palavras faladas, começando no segundo 0 e terminando pelo menos 0,3s antes do fim dos 8 segundos.`,
    '5) A FALA DEVE OBEDECER aos detalhes/estilo informados pela cliente (produto, marca, público, promessa, tom de voz): use as palavras, o nome da marca e os benefícios que ela citou. Nunca invente informações que contradigam esses detalhes.',
    '6) Fechamento técnico: hiper-realista, movimento natural a 24fps, 4K, vertical 1080x1920, enquadramento vertical cheio ocupando a tela inteira, sem bordas ou faixas pretas.',
    'Responda SOMENTE com JSON válido no formato {"blocks":["prompt do bloco 1","prompt do bloco 2"]} sem markdown.',
  ].join(' ');
  const text = await generateEliteText({
    systemInstruction: system,
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: input.details?.trim()
              ? `Detalhes do produto e da campanha informados pela cliente: ${input.details.trim()}. Gere 1 bloco(s).`
              : 'Gere 1 bloco(s) com base apenas na imagem.',
          },
          { inlineData: { mimeType, data } },
        ],
      },
    ],
  });
  let list: string[] = [];
  try {
    const parsed = JSON.parse(cleanJson(text)) as { blocks?: unknown };
    if (Array.isArray(parsed.blocks)) {
      list = parsed.blocks.map((b) => String(b).trim()).filter(Boolean);
    }
  } catch {
    list = [cleanJson(text)];
  }
  if (!list.length) list = [cleanJson(text)];
  const prompt = list
    .map((b, i) => (list.length > 1 ? `--- BLOCO ${i + 1} ---\n${b}` : b))
    .join('\n\n');
  return { prompt, blocks: list };
}

/** Quantos vídeos a conta já usou neste mês (para mostrar na tela). */
export async function getVideoUsage(): Promise<VideoUsage> {
  try {
    const res = await fetch('/api/influencer-elite-premium/video-usage', {
      headers: sessionTokenHeaders(),
    });
    if (!res.ok) return { used: 0, limit: 10, month: '' };
    const data = (await res.json()) as Partial<VideoUsage>;
    return {
      used: data.used ?? 0,
      limit: data.limit ?? 10,
      month: data.month ?? '',
    };
  } catch {
    return { used: 0, limit: 10, month: '' };
  }
}

/**
 * Gera um vídeo com o Gemini Omni Flash, a partir da foto e do prompt.
 * O servidor devolve o trabalho e a tela acompanha até o vídeo ficar
 * pronto (até 10 minutos). O limite de 10 vídeos por mês é conferido no
 * servidor: quando acaba, a mensagem vem de lá e não há nova tentativa.
 */
export async function generateEliteVideo(opts: {
  prompt: string;
  imageDataUrl?: string;
  /** Fotos de referência extras (pessoa e produto). */
  imageDataUrls?: string[];
  ratio?: string;
  duration?: number;
  onProgress?: (text: string) => void;
}): Promise<string> {
  let start: Response | null = null;
  let startError = 'Falha ao iniciar o vídeo';
  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch('/api/influencer-elite-premium/video', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({
        action: 'start',
        prompt: opts.prompt,
        imageDataUrl: opts.imageDataUrl,
        imageDataUrls: opts.imageDataUrls,
        ratio: opts.ratio,
        duration: opts.duration ?? 8,
      }),
    });
    if (res.ok) {
      start = res;
      break;
    }
    const code = await readErrorCode(res);
    const responseText = await readServerError(res);

    // Limite mensal da conta: não adianta tentar de novo, o mês acabou.
    if (res.status === 429 && code === 'VIDEO_MONTHLY_LIMIT') {
      throw new Error(responseText);
    }

    // Um 429 do Google significa limite/cota da chave, não um defeito do
    // vídeo. Muitas tentativas em sequência só prolongam o bloqueio.
    if (res.status === 429) {
      startError =
        'A cota de vídeos da chave do Google está temporariamente no limite. Aguarde alguns minutos e tente novamente.';
      if (attempt >= 2) break;
      opts.onProgress?.('Limite temporário do Google. Nova tentativa em 30 segundos (1/2)...');
      await new Promise((r) => setTimeout(r, 30000));
      continue;
    }

    startError = responseText || `Falha na geração (${res.status})`;
    // Erros 5xx podem ser apenas uma indisponibilidade momentânea do modelo.
    if (res.status < 500) break;
    opts.onProgress?.(`Servidor do Google ocupado, tentando de novo (${attempt}/4)...`);
    await new Promise((r) => setTimeout(r, 12000 * attempt));
  }
  if (!start) throw new Error(startError);
  const { operation } = (await start.json()) as { operation: string };

  const deadline = Date.now() + 10 * 60 * 1000;
  let tick = 0;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 8000));
    tick++;
    opts.onProgress?.(`Renderizando vídeo... ${tick * 8}s`);
    const res = await fetch('/api/influencer-elite-premium/video', {
      method: 'POST',
      headers: jsonHeaders(),
      body: JSON.stringify({ action: 'status', operation }),
    });
    if (!res.ok) throw new Error((await readServerError(res)) || 'Falha ao renderizar o vídeo');
    const json = (await res.json()) as { done: boolean; videoDataUrl?: string };
    if (json.done && json.videoDataUrl) return json.videoDataUrl;
  }
  throw new Error('O vídeo demorou demais para ficar pronto.');
}
