import React, { useCallback, useRef, useState } from 'react';
import { sessionTokenHeaders } from "../../lib/space-client";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Type as TypeIcon,
  Wand2,
  Zap,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import './gerador-thumbnail.css';
import {
  downloadDataUrl,
  extractYoutubeVideoId,
  fetchYoutubeThumbnail,
  fileToEncodedImage,
  type EncodedImage,
} from './youtube';

interface GeradorThumbnailAppProps {
  onClose?: () => void;
}

interface GeneratedThumbnail {
  id: string;
  imageUrl: string;
  promptUsed: string;
  headline: string;
  createdAt: string;
}

const ELEMENT_SLOTS = 4;

export const GeradorThumbnailApp: React.FC<GeradorThumbnailAppProps> = ({ onClose }) => {
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [loadingYoutube, setLoadingYoutube] = useState(false);

  const [referenceImage, setReferenceImage] = useState<EncodedImage | null>(null);
  const [isDraggingRef, setIsDraggingRef] = useState(false);
  const refInputRef = useRef<HTMLInputElement>(null);

  const [designPrompt, setDesignPrompt] = useState('');
  const [thumbnailText, setThumbnailText] = useState('');

  const [elements, setElements] = useState<Array<EncodedImage | null>>(
    Array.from({ length: ELEMENT_SLOTS }, () => null),
  );
  const elementInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [extractingStyle, setExtractingStyle] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [apiNotice, setApiNotice] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [history, setHistory] = useState<GeneratedThumbnail[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const activeResult = history.find((item) => item.id === activeId) ?? history[0] ?? null;

  const parseServerError = (status: number, payload: unknown, fallback: string): string => {
    const data = payload as {
      error?: { message?: string } | string;
      message?: string;
      requiresApiKey?: boolean;
    } | null;
    const rawMsg =
      (typeof data?.error === 'object' ? data?.error?.message : data?.error) ||
      data?.message ||
      fallback;
    const lower = String(rawMsg).toLowerCase();

    if (
      status === 401 ||
      status === 403 ||
      status === 429 ||
      data?.requiresApiKey ||
      lower.includes('gemini_api_key') ||
      lower.includes('api_key') ||
      lower.includes('api key') ||
      lower.includes('quota') ||
      lower.includes('não configurada')
    ) {
      return 'A API de geração ainda não está ativa neste ambiente. Assim que você conectar sua chave de API ao finalizar o aplicativo, a extração de estilo e a geração funcionarão automaticamente.';
    }

    return String(rawMsg);
  };

  const handleLoadYoutube = useCallback(async () => {
    const videoId = extractYoutubeVideoId(youtubeUrl);
    if (!videoId) {
      toast.error('Cole um link válido do YouTube (youtube.com ou youtu.be).');
      return;
    }
    setLoadingYoutube(true);
    setApiNotice(null);
    try {
      const thumb = await fetchYoutubeThumbnail(videoId);
      setReferenceImage(thumb);
      toast.success('Thumbnail de referência importada do YouTube!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao importar capa do YouTube.';
      toast.error(msg);
    } finally {
      setLoadingYoutube(false);
    }
  }, [youtubeUrl]);

  const handleReferenceFile = useCallback(async (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Selecione um arquivo de imagem válido (PNG, JPG ou WebP).');
      return;
    }
    try {
      const encoded = await fileToEncodedImage(file);
      setReferenceImage(encoded);
      setApiNotice(null);
      toast.success('Imagem de referência carregada!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao ler imagem.');
    }
  }, []);

  const handleElementFile = useCallback(async (slotIndex: number, file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Envie uma imagem PNG, JPG ou WebP.');
      return;
    }
    try {
      const encoded = await fileToEncodedImage(file, 1280);
      setElements((prev) => {
        const next = [...prev];
        next[slotIndex] = encoded;
        return next;
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao carregar elemento.');
    }
  }, []);

  const removeElement = useCallback((slotIndex: number) => {
    setElements((prev) => {
      const next = [...prev];
      next[slotIndex] = null;
      return next;
    });
    const input = elementInputRefs.current[slotIndex];
    if (input) input.value = '';
  }, []);

  const handleExtractStyle = useCallback(async () => {
    if (!referenceImage) {
      toast.warning('Envie uma imagem ou importe um link do YouTube primeiro.');
      return;
    }
    if (extractingStyle) return;

    setExtractingStyle(true);
    setApiNotice(null);

    try {
      const systemInstruction = `Você é um diretor de arte especialista em thumbnails virais de YouTube com altíssimo CTR.
Analise a imagem de referência enviada e descreva exclusivamente o ESTILO VISUAL, sem copiar pessoas específicas:
- Paleta de cores dominantes e contrastes
- Tipo de iluminação (rim light, neon, luz dramática, brilho de fundo, sombras)
- Composição e enquadramento (close-up, regra dos terços, profundidade de campo, elementos flutuantes)
- Estilo tipográfico observado (fonte grossa, contorno, sombra projetada, gradiente, destaque em palavras)
- Atmosfera e estética geral (3D, fotorrealista, editorial, vibrante, etc.)

Responda com um único parágrafo claro e direto em português, pronto para ser usado como Prompt de Design na geração de uma nova thumbnail.`;

      const res = await fetch('/api/gemini/generate-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify({
          model: 'gemini-3.8-flash',
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: 'Extraia o estilo visual completo desta thumbnail para eu usar como base no Prompt de Design:',
                },
                {
                  inlineData: {
                    mimeType: referenceImage.mimeType,
                    data: referenceImage.base64,
                  },
                },
              ],
            },
          ],
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        const message = parseServerError(
          res.status,
          data,
          'Não foi possível extrair o estilo pela API.',
        );
        setApiNotice(message);
        toast.error(message);
        return;
      }

      const extracted =
        data.text ||
        data.candidates?.[0]?.content?.parts?.find((p: { text?: string }) => p.text)?.text ||
        '';

      if (!extracted.trim()) {
        throw new Error('A API não retornou descrição de estilo.');
      }

      setDesignPrompt(extracted.trim());
      toast.success('Estilo visual extraído para o Prompt de Design!');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao conectar com a API.';
      setApiNotice(message);
      toast.error(message);
    } finally {
      setExtractingStyle(false);
    }
  }, [referenceImage, extractingStyle]);

  const handleGenerateThumbnail = useCallback(async () => {
    if (generating) return;

    const cleanPrompt = designPrompt.trim();
    const cleanText = thumbnailText.trim();
    const activeElements = elements.filter((el): el is EncodedImage => el !== null);

    if (!cleanPrompt && !cleanText && !referenceImage && activeElements.length === 0) {
      toast.warning('Descreva o prompt de design, adicione um texto ou envie uma referência.');
      return;
    }

    setGenerating(true);
    setApiNotice(null);

    try {
      const promptSegments: string[] = [
        'Crie uma thumbnail profissional e chamativa para YouTube em proporção 16:9 widescreen, alta definição, alto contraste e estética impactante.',
      ];

      if (cleanPrompt) {
        promptSegments.push(`Estilo e direção de arte: ${cleanPrompt}.`);
      }

      if (cleanText) {
        promptSegments.push(
          `Inclua o texto principal exatamente escrito como "${cleanText}" com tipografia grande, altamente legível, destaque visual e ótimo contraste contra o fundo.`,
        );
      }

      if (referenceImage) {
        promptSegments.push(
          'Use a primeira imagem enviada apenas como referência de estilo, paleta, iluminação e composição (não copie o conteúdo literal se houver elementos próprios).',
        );
      }

      if (activeElements.length > 0) {
        promptSegments.push(
          `Integre de forma natural e harmoniosa os ${activeElements.length} elemento(s)/foto(s)/logo(s) adicionais enviados na composição principal da thumbnail.`,
        );
      }

      const imageParts: Array<{ inlineData: { mimeType: string; data: string } }> = [];
      if (referenceImage) {
        imageParts.push({
          inlineData: {
            mimeType: referenceImage.mimeType,
            data: referenceImage.base64,
          },
        });
      }
      for (const el of activeElements) {
        imageParts.push({
          inlineData: {
            mimeType: el.mimeType,
            data: el.base64,
          },
        });
      }

      const res = await fetch('/api/gemini/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
        body: JSON.stringify({
          model: 'gemini-nano-banana-2.1',
          prompt: promptSegments.join(' '),
          aspectRatio: '16:9',
          imageParts,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        const message = parseServerError(
          res.status,
          data,
          'Não foi possível gerar a thumbnail pela API.',
        );
        setApiNotice(message);
        toast.error(message);
        return;
      }

      let imageUrl: string | undefined = data.imageUrl;
      if (!imageUrl) {
        const base64 = data?.candidates?.[0]?.content?.parts?.find(
          (p: { inlineData?: { data?: string } }) => p.inlineData?.data,
        )?.inlineData?.data;
        if (base64) {
          imageUrl = `data:image/png;base64,${base64}`;
        }
      }

      if (!imageUrl) {
        throw new Error('A API não retornou uma imagem válida.');
      }

      const item: GeneratedThumbnail = {
        id: `thumb-${Date.now()}`,
        imageUrl,
        promptUsed: cleanPrompt,
        headline: cleanText,
        createdAt: new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setHistory((prev) => [item, ...prev]);
      setActiveId(item.id);
      toast.success('Thumbnail gerada com sucesso!');
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro ao comunicar com a API.';
      setApiNotice(message);
      toast.error(message);
    } finally {
      setGenerating(false);
    }
  }, [generating, designPrompt, thumbnailText, referenceImage, elements]);

  const handleCopyPrompt = useCallback(async () => {
    if (!designPrompt.trim()) return;
    try {
      await navigator.clipboard.writeText(designPrompt);
      setCopiedPrompt(true);
      toast.success('Prompt copiado!');
      window.setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {
      toast.error('Não foi possível copiar o prompt.');
    }
  }, [designPrompt]);

  return (
    <div className="gerador-thumbnail-root min-h-[100dvh] w-full flex flex-col pb-[env(safe-area-inset-bottom)]">
      <Toaster theme="dark" richColors position="top-center" />

      {/* Top Header Bar */}
      <header
        className="sticky top-0 z-30 w-full backdrop-blur-xl"
        style={{
          backgroundColor: 'rgba(16, 4, 32, 0.85)',
          borderBottom: '1px solid var(--gt-border)',
        }}
      >
        <div className="w-full px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Voltar para Wise Magic"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold text-purple-100 bg-[#1b0838] border border-purple-400/25 hover:border-pink-400/50 hover:text-white transition cursor-pointer flex-none"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
            )}

            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl flex items-center justify-center flex-none shadow-lg"
                style={{
                  backgroundImage: 'var(--gt-gradient-primary)',
                  boxShadow: 'var(--gt-shadow-glow)',
                }}
              >
                <Wand2 className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base sm:text-xl font-extrabold tracking-tight text-white truncate">
                  Gerador de Thumbnail
                </h1>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-8 py-5 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[410px_minmax(0,1fr)] xl:grid-cols-[440px_minmax(0,1fr)] gap-5 sm:gap-6 items-start">
          {/* Left Controls Column */}
          <div className="flex flex-col gap-4 w-full">
            {/* Section 1: Referência de Estilo */}
            <section className="gt-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center gap-2 mb-4">
                <Layers className="h-4 w-4 text-pink-400 flex-none" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-purple-100">
                  Referência de Estilo
                </h2>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="gt-youtube-url"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-purple-300/80 mb-1.5"
                  >
                    URL do YouTube
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="gt-youtube-url"
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleLoadYoutube();
                        }
                      }}
                      placeholder="Cole o link do vídeo..."
                      className="gt-input-surface flex-1 min-w-0 h-11 rounded-xl px-3.5 text-base sm:text-sm transition"
                    />
                    <button
                      type="button"
                      onClick={() => void handleLoadYoutube()}
                      disabled={loadingYoutube}
                      aria-label="Importar thumbnail do YouTube"
                      className="h-11 w-11 flex-none rounded-xl flex items-center justify-center text-white font-bold transition hover:brightness-110 active:scale-95 disabled:opacity-60 cursor-pointer"
                      style={{
                        backgroundImage: 'var(--gt-gradient-primary)',
                        boxShadow: 'var(--gt-shadow-glow)',
                      }}
                    >
                      {loadingYoutube ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ArrowRight className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Divider OU */}
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-purple-400/20" />
                  <span className="mx-3 text-[11px] font-semibold uppercase tracking-widest text-purple-300/60">
                    ou
                  </span>
                  <div className="flex-grow border-t border-purple-400/20" />
                </div>

                {/* Upload de Imagem */}
                <div>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-purple-300/80 mb-1.5">
                    Upload de Imagem
                  </span>
                  <label
                    htmlFor="gt-ref-upload"
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingRef(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      setIsDraggingRef(false);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingRef(false);
                      const file = e.dataTransfer.files?.[0] ?? null;
                      void handleReferenceFile(file);
                    }}
                    className={`relative flex h-36 sm:h-40 w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed transition ${
                      isDraggingRef
                        ? 'border-pink-400 bg-pink-500/10'
                        : 'border-purple-400/25 bg-[#0f051e]/75 hover:border-pink-400/50'
                    }`}
                  >
                    {referenceImage ? (
                      <>
                        <img
                          src={referenceImage.dataUrl}
                          alt="Referência de estilo"
                          className="h-full w-full object-contain p-1.5"
                          referrerPolicy="no-referrer"
                        />
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setReferenceImage(null);
                            if (refInputRef.current) refInputRef.current.value = '';
                          }}
                          aria-label="Remover referência"
                          className="absolute right-2.5 top-2.5 h-9 w-9 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white flex items-center justify-center shadow-lg transition cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <div className="px-4 text-center">
                        <ImageIcon className="h-6 w-6 text-purple-300/70 mx-auto mb-2" />
                        <p className="text-xs font-medium text-purple-200/80">
                          Arraste ou clique para enviar
                        </p>
                      </div>
                    )}
                    <input
                      id="gt-ref-upload"
                      ref={refInputRef}
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        void handleReferenceFile(e.target.files?.[0] ?? null);
                      }}
                    />
                  </label>
                </div>

                {/* Extract Style Button */}
                <button
                  type="button"
                  onClick={() => void handleExtractStyle()}
                  disabled={extractingStyle}
                  className="w-full min-h-[44px] rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-purple-100 flex items-center justify-center gap-2 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60 cursor-pointer"
                  style={{
                    backgroundImage: 'var(--gt-gradient-soft)',
                    border: '1px solid rgba(236, 72, 153, 0.35)',
                  }}
                >
                  {extractingStyle ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-pink-400" />
                      <span>Extraindo estilo...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 text-pink-400" />
                      <span>Extrair Estilo da Imagem</span>
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* Section 2: Conteúdo e Texto */}
            <section className="gt-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2">
                  <TypeIcon className="h-4 w-4 text-pink-400 flex-none" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-purple-100">
                    Conteúdo e Texto
                  </h2>
                </div>
                {designPrompt.trim() && (
                  <button
                    type="button"
                    onClick={() => void handleCopyPrompt()}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-pink-300 hover:text-pink-200 transition cursor-pointer"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="space-y-3.5">
                <div>
                  <label
                    htmlFor="gt-design-prompt"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-purple-300/80 mb-1.5"
                  >
                    Prompt de Design
                  </label>
                  <textarea
                    id="gt-design-prompt"
                    rows={4}
                    value={designPrompt}
                    onChange={(e) => setDesignPrompt(e.target.value)}
                    placeholder="O estilo extraído aparece aqui. Você também pode escrever o prompt manualmente."
                    className="gt-input-surface w-full rounded-xl p-3.5 text-base sm:text-sm leading-relaxed resize-y min-h-[106px] transition"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gt-thumb-text"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-purple-300/80 mb-1.5"
                  >
                    Texto na Thumbnail
                  </label>
                  <input
                    id="gt-thumb-text"
                    type="text"
                    value={thumbnailText}
                    onChange={(e) => setThumbnailText(e.target.value)}
                    placeholder="CRIE THUMBNAILS INCRÍVEIS"
                    className="gt-input-surface w-full h-11 rounded-xl px-3.5 text-base sm:text-sm font-semibold transition"
                  />
                </div>
              </div>
            </section>

            {/* Section 3: Seus Elementos (Opcional) */}
            <section className="gt-card rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2">
                  <Plus className="h-4 w-4 text-pink-400 flex-none" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-purple-100">
                    Seus Elementos
                  </h2>
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-300/60">
                  Opcional
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2.5">
                {elements.map((el, idx) => (
                  <div key={idx} className="relative aspect-square">
                    <label
                      htmlFor={`gt-element-${idx}`}
                      className="flex h-full w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-purple-400/30 bg-[#0f051e]/80 hover:border-pink-400/60 transition"
                    >
                      {el ? (
                        <img
                          src={el.dataUrl}
                          alt={`Elemento ${idx + 1}`}
                          className="h-full w-full object-contain p-1"
                          referrerPolicy="no-referrer"
                        />
                      ) : idx === 0 ? (
                        <ImageIcon className="h-5 w-5 text-purple-300/65" />
                      ) : (
                        <Plus className="h-5 w-5 text-purple-300/65" />
                      )}
                      <input
                        id={`gt-element-${idx}`}
                        ref={(node) => {
                          elementInputRefs.current[idx] = node;
                        }}
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          void handleElementFile(idx, e.target.files?.[0] ?? null);
                        }}
                      />
                    </label>
                    {el && (
                      <button
                        type="button"
                        onClick={() => removeElement(idx)}
                        aria-label={`Remover elemento ${idx + 1}`}
                        className="absolute -right-1.5 -top-1.5 h-6 w-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-md hover:bg-rose-500 transition cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <p className="mt-3 text-xs text-purple-300/70 leading-relaxed">
                Use fotos, logos e PNGs. Eles serão enviados junto com a referência.
              </p>
            </section>

            {/* Primary CTA Button */}
            <button
              type="button"
              onClick={() => void handleGenerateThumbnail()}
              disabled={generating}
              className="w-full min-h-[52px] rounded-2xl px-6 py-3.5 text-sm font-extrabold uppercase tracking-wider text-white flex items-center justify-center gap-2.5 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-65 cursor-pointer"
              style={{
                backgroundImage: 'var(--gt-gradient-primary)',
                boxShadow: 'var(--gt-shadow-glow)',
              }}
            >
              {generating ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Gerando Thumbnail...</span>
                </>
              ) : (
                <>
                  <Zap className="h-5 w-5 fill-white" />
                  <span>Gerar sua Thumbnail</span>
                </>
              )}
            </button>
          </div>

          {/* Right Preview Column */}
          <section className="gt-card rounded-2xl p-5 sm:p-6 lg:p-7 flex flex-col min-h-[420px] lg:min-h-[680px]">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  Preview
                </h2>
                <p className="text-xs sm:text-sm text-purple-200/75">
                  O resultado final aparecerá aqui
                </p>
              </div>

              {activeResult && (
                <button
                  type="button"
                  onClick={() =>
                    downloadDataUrl(
                      activeResult.imageUrl,
                      `thumbnail-wisemagic-${activeResult.id}.png`,
                    )
                  }
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-bold text-white transition hover:brightness-110 active:scale-95 cursor-pointer"
                  style={{
                    backgroundImage: 'var(--gt-gradient-primary)',
                    boxShadow: 'var(--gt-shadow-glow)',
                  }}
                >
                  <Download className="h-4 w-4" />
                  <span>Baixar PNG (16:9)</span>
                </button>
              )}
            </div>

            {apiNotice && (
              <div
                role="status"
                className="mb-5 rounded-xl border border-pink-400/40 bg-pink-500/10 p-4 flex items-start gap-3 text-sm text-pink-100"
              >
                <AlertCircle className="h-5 w-5 text-pink-400 flex-none mt-0.5" />
                <div className="space-y-1">
                  <p className="font-semibold text-white">Conexão com a API</p>
                  <p className="text-xs sm:text-sm text-purple-100/90 leading-relaxed">
                    {apiNotice}
                  </p>
                </div>
              </div>
            )}

            {/* 16:9 Canvas Stage */}
            <div className="flex-1 flex flex-col justify-center">
              <div className="relative w-full aspect-video rounded-2xl border border-purple-400/20 bg-[#0b0217]/80 overflow-hidden flex items-center justify-center">
                {generating ? (
                  <div className="flex flex-col items-center justify-center gap-3 px-6 text-center">
                    <div
                      className="h-14 w-14 rounded-2xl flex items-center justify-center shadow-lg"
                      style={{
                        backgroundImage: 'var(--gt-gradient-primary)',
                        boxShadow: 'var(--gt-shadow-glow)',
                      }}
                    >
                      <Loader2 className="h-7 w-7 text-white animate-spin" />
                    </div>
                    <p className="text-sm sm:text-base font-bold text-white">
                      Criando sua thumbnail com IA...
                    </p>
                    <p className="text-xs text-purple-200/75 max-w-sm">
                      Aplicando estilo visual, iluminação, texto e elementos em proporção 16:9.
                    </p>
                  </div>
                ) : activeResult ? (
                  <img
                    src={activeResult.imageUrl}
                    alt={activeResult.headline || 'Thumbnail gerada'}
                    className="h-full w-full object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center px-6 py-10 text-center max-w-md">
                    <div className="h-14 w-14 rounded-2xl bg-purple-500/15 border border-purple-400/25 flex items-center justify-center mb-4">
                      <ImageIcon className="h-7 w-7 text-pink-400" />
                    </div>
                    <p className="text-sm sm:text-base font-bold text-white">
                      Área de visualização 16:9
                    </p>
                    <p className="mt-1.5 text-xs sm:text-sm text-purple-200/70 leading-relaxed">
                      Importe um link do YouTube ou envie uma referência, extraia o estilo, defina o texto e clique em{' '}
                      <strong className="text-pink-300">Gerar sua Thumbnail</strong>.
                    </p>
                  </div>
                )}
              </div>

              {/* Session History Thumbnails */}
              {history.length > 1 && (
                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-purple-300/75 mb-2.5">
                    Versões geradas nesta sessão ({history.length})
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {history.map((item) => {
                      const isSelected = activeResult?.id === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveId(item.id)}
                          className={`group relative aspect-video rounded-xl overflow-hidden border transition cursor-pointer ${
                            isSelected
                              ? 'border-pink-400 ring-2 ring-pink-500/40'
                              : 'border-purple-400/25 hover:border-purple-300/60'
                          }`}
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.headline || `Thumbnail ${item.createdAt}`}
                            className="h-full w-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-medium text-white tabular-nums">
                            {item.createdAt}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default GeradorThumbnailApp;
