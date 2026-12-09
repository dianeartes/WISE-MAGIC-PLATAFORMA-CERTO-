import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  ImagePlus,
  Loader2,
  MapPin,
  Sparkles,
  ShoppingBag,
  X,
} from 'lucide-react';
import { ImageZoomModal, PhotoDisplay, type Shot } from './PhotoDisplay.tsx';
import { GalleryModal } from './GalleryModal.tsx';
import { PromptLibraryModal } from './PromptLibraryModal.tsx';
import { CopyStudio, type CopyIdea, type CopyMode } from './CopyStudio.tsx';
import { PROMPT_PACKS, type PromptPack } from './lib/prompt-packs.ts';
import { getEditInstruction, getModelInstruction, RATIOS } from './lib/prompts.ts';
import {
  generateCaption,
  generateCopyIdeas,
  generateEliteImage,
  generateEliteVideo,
  getVideoUsage,
  suggestVideoPrompt,
  type VideoUsage,
} from './lib/ai-client.ts';
import { createThumbnail, cropToRatio, downloadImage, toBase64 } from './lib/image-utils.ts';
import {
  deleteImage,
  loadHistory,
  persistHistory,
  saveImage,
  storageKeyFor,
  type HistoryItem,
} from './lib/gallery-storage.ts';
import './influencer-elite-premium.css';

export function InfluencerElitePremiumApp({
  onClose,
  userEmail,
}: {
  onClose: () => void;
  userEmail?: string;
}) {
  const userKey = storageKeyFor(userEmail);
  const [personImage, setPersonImage] = useState<string | null>(null);
  const [productImage, setProductImage] = useState<string | null>(null);
  const [sceneImage, setSceneImage] = useState<string | null>(null);
  const [libraryPack, setLibraryPack] = useState<PromptPack | null>(null);
  const [scene, setScene] = useState('');

  const [variation, setVariation] = useState('');
  const [ratio, setRatio] = useState('4:5');
  const [count, setCount] = useState(2);
  const [shots, setShots] = useState<Shot[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [videoUsage, setVideoUsage] = useState<VideoUsage>({ used: 0, limit: 10, month: '' });
  const [videoDuration, setVideoDuration] = useState(8);
  const resultsRef = useRef<HTMLDivElement>(null);

  const [copyLoading, setCopyLoading] = useState<CopyMode | null>(null);
  const [copyResults, setCopyResults] = useState<Record<CopyMode, CopyIdea[] | null>>({
    hook: null,
    narration: null,
  });

  useEffect(() => {
    setHistory(loadHistory(userKey));
    getVideoUsage().then(setVideoUsage).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userKey]);

  const refreshVideoUsage = useCallback(() => {
    getVideoUsage().then(setVideoUsage).catch(() => {});
  }, []);

  const saveToHistory = useCallback(
    async (imageUrl: string, prompt: string, variationText: string, shotRatio: string) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const thumbnail = await createThumbnail(imageUrl);
      await saveImage(userKey, `inf_img_${id}`, imageUrl);
      setHistory((prev) => {
        const next = [
          { id, prompt, variation: variationText, ratio: shotRatio, thumbnail, createdAt: Date.now() },
          ...prev,
        ].slice(0, 120);
        persistHistory(userKey, next);
        return next;
      });
    },
    [userKey],
  );

  const deleteHistoryItem = useCallback(
    (id: string) => {
      void deleteImage(userKey, `inf_img_${id}`);
      setHistory((prev) => {
        const next = prev.filter((item) => item.id !== id);
        persistHistory(userKey, next);
        return next;
      });
    },
    [userKey],
  );

  const updateShot = (index: number, patch: Partial<Shot>) =>
    setShots((prev) => prev.map((s, i) => (i === index ? { ...s, ...patch } : s)));

  const runShot = async (index: number, isTextOnly: boolean) => {
    const instruction = getModelInstruction(
      scene,
      variation,
      index,
      !!productImage,
      isTextOnly,
      ratio,
      !!sceneImage,
    );
    const images = [
      ...(!isTextOnly && personImage ? [personImage] : []),
      ...(productImage ? [productImage] : []),
      ...(sceneImage ? [sceneImage] : []),
    ];
    const dataUrl = await generateEliteImage({ prompt: instruction, images, ratio });
    updateShot(index, { imageUrl: dataUrl, isFinalFrame: true, status: 'success' });
    await saveToHistory(dataUrl, scene, variation, ratio);
  };

  const handleGenerate = async (isTextOnly = false) => {
    if (!scene.trim()) {
      setError('Descreva o cenário antes de produzir.');
      return;
    }
    if (!isTextOnly && !personImage) {
      setError('Envie a foto da modelo ou use o modo sem foto.');
      return;
    }
    setError(null);
    setIsLoading(true);
    setShots(
      Array.from({ length: count }, () => ({
        status: 'pending' as const,
        loadingText: 'Montando cenário...',
        ratio,
        movement: null,
      })),
    );
    requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: 'smooth' }));

    for (let i = 0; i < count; i++) {
      try {
        await runShot(i, isTextOnly);
      } catch (e) {
        updateShot(i, { status: 'failed' });
        setError(e instanceof Error ? e.message : 'Falha na geração.');
      }
    }
    setIsLoading(false);
  };

  const handleRegenerate = async (index: number) => {
    updateShot(index, { status: 'pending', loadingText: 'Repetindo take...', caption: undefined });
    try {
      await runShot(index, !personImage);
    } catch (e) {
      updateShot(index, { status: 'failed' });
      setError(e instanceof Error ? e.message : 'Falha na geração.');
    }
  };

  const handleEdit = async (index: number, text: string) => {
    const current = shots[index]?.imageUrl;
    if (!current) return;
    updateShot(index, { status: 'pending', loadingText: 'Aplicando retoque...' });
    try {
      const dataUrl = await generateEliteImage({
        prompt: getEditInstruction(text),
        images: [current],
        ratio,
      });
      updateShot(index, { imageUrl: dataUrl, isFinalFrame: true, status: 'success' });
      await saveToHistory(dataUrl, `Retoque: ${text}`, variation, ratio);
    } catch (e) {
      updateShot(index, { status: 'success' });
      setError(e instanceof Error ? e.message : 'Falha no retoque.');
    }
  };

  const handleCaption = async (index: number) => {
    const url = shots[index]?.imageUrl;
    if (!url) return;
    updateShot(index, { captionLoading: true });
    try {
      const res = await generateCaption({ imageDataUrl: url, context: scene });
      updateShot(index, { captionLoading: false, caption: res.caption, stories: res.stories });
    } catch (e) {
      updateShot(index, { captionLoading: false });
      setError(e instanceof Error ? e.message : 'Falha ao redigir a copy.');
    }
  };

  const handleAnimate = async (index: number, prompt: string, part: number) => {
    const shot = shots[index];
    if (!shot?.imageUrl) return;
    if (!prompt.trim()) {
      setError('Cole o prompt do vídeo antes de criar.');
      return;
    }
    if (videoUsage.used >= videoUsage.limit) {
      setError(
        `Você já usou seus ${videoUsage.limit} vídeos deste mês. O limite renova no próximo mês.`,
      );
      return;
    }

    const slot = Math.min(Math.max(part, 1), 3) - 1;
    const cleaned = prompt
      .replace(/^\s*-{2,}\s*BLOCO\s*\d*\s*-{2,}\s*$/gim, '')
      .trim();

    updateShot(index, {
      videoLoading: true,
      videoProgress: `Vídeo ${slot + 1} — iniciando render...`,
    });

    try {
      // O vídeo sai em 9:16; recortamos a foto para 9:16 antes de enviar
      // para o vídeo não sair com faixas pretas em cima e embaixo.
      const source = await cropToRatio(shot.imageUrl, '9:16');
      const clip = await generateEliteVideo({
        prompt: cleaned,
        imageDataUrl: source,
        // Fotos de referência: a pessoa e o produto, para a IA manter
        // os dois fiéis no vídeo (o take já traz os dois juntos).
        imageDataUrls: [personImage, productImage].filter(
          (url): url is string => typeof url === 'string' && url.startsWith('data:image'),
        ),
        ratio: '9:16',
        duration: videoDuration,
        onProgress: (text) =>
          updateShot(index, { videoProgress: `Vídeo ${slot + 1} — ${text}` }),
      });

      setShots((prev) =>
        prev.map((s, i) => {
          if (i !== index) return s;
          const current = [...(s.clips ?? [])];
          while (current.length <= slot) current.push('');
          current[slot] = clip;
          return { ...s, clips: current, videoLoading: false, videoProgress: undefined };
        }),
      );
      refreshVideoUsage();
    } catch (e) {
      updateShot(index, { videoLoading: false, videoProgress: undefined });
      setError(e instanceof Error ? e.message : 'Falha ao gerar o vídeo.');
    }
  };

  const handlePromptChange = (index: number, part: number, value: string) =>
    setShots((prev) =>
      prev.map((s, i) =>
        i === index ? { ...s, videoPrompts: { ...(s.videoPrompts ?? {}), [part]: value } } : s,
      ),
    );

  const handleSuggestPrompt = async (index: number, part: number) => {
    const shot = shots[index];
    if (!shot?.imageUrl) return null;
    try {
      const res = await suggestVideoPrompt({
        imageDataUrl: shot.imageUrl,
        details: [scene, variation].filter(Boolean).join(' | '),
        part: Math.min(Math.max(part, 1), 3),
      });
      handlePromptChange(index, part, res.prompt);
      return res.prompt;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao criar o prompt.');
      return null;
    }
  };

  const copySourceImage =
    shots.find((s) => s.status === 'success' && s.imageUrl)?.imageUrl ?? productImage;

  const handleCopyIdeas = async (mode: CopyMode) => {
    if (!copySourceImage) return;
    setCopyLoading(mode);
    try {
      const res = await generateCopyIdeas({
        imageDataUrl: copySourceImage,
        details: [scene, variation].filter(Boolean).join(' | '),
        mode,
      });
      setCopyResults((prev) => ({ ...prev, [mode]: res.items }));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao criar os textos.');
    } finally {
      setCopyLoading(null);
    }
  };

  const handleDownload = async (url: string, targetRatio?: string | null) => {
    try {
      await downloadImage(url, targetRatio ?? null);
    } catch {
      setError('Erro na exportação do arquivo.');
    }
  };

  const handleUpload = async (file: File | undefined, kind: 'person' | 'product' | 'scene') => {
    if (!file) return;
    try {
      const base64 = await toBase64(file);
      if (kind === 'person') setPersonImage(base64);
      else if (kind === 'product') setProductImage(base64);
      else setSceneImage(base64);
    } catch {
      setError('Não consegui ler essa imagem.');
    }
  };

  const videoRemaining = Math.max(0, videoUsage.limit - videoUsage.used);

  return (
    <div className="iep animate-fade-in relative min-h-screen w-full">
      <ImageZoomModal imageUrl={zoomed} onClose={() => setZoomed(null)} />
      <GalleryModal
        isOpen={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        history={history}
        userKey={userKey}
        onDelete={deleteHistoryItem}
        onUsePrompt={(item) => {
          setScene(item.prompt);
          setVariation(item.variation);
        }}
        onDownload={handleDownload}
      />
      <PromptLibraryModal
        pack={libraryPack}
        onClose={() => setLibraryPack(null)}
        onUse={(text) => {
          setScene(text);
          setLibraryPack(null);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <div className="fixed left-6 top-6 z-40">
        <button
          onClick={onClose}
          className="group flex items-center gap-2 rounded-full border border-border bg-background/50 px-5 py-3 shadow-2xl backdrop-blur-xl transition-all hover:border-gold/50 hover:shadow-gold-soft"
        >
          <ArrowLeft className="h-4 w-4 text-gold transition-transform group-hover:-translate-x-0.5" />
          <span className="text-[11px] font-bold uppercase tracking-widest">Voltar</span>
        </button>
      </div>

      <div className="fixed right-6 top-6 z-40 flex flex-wrap items-center justify-end gap-2">
        <span className="flex items-center gap-2 rounded-full border border-border bg-background/50 px-5 py-3 shadow-2xl backdrop-blur-xl">
          <span className="text-[11px] font-bold uppercase tracking-widest text-gold">
            Vídeos neste mês: {videoUsage.used}/{videoUsage.limit}
          </span>
        </span>
        <button
          onClick={() => setGalleryOpen(true)}
          className="group flex items-center gap-3 rounded-full border border-border bg-background/50 px-5 py-3 shadow-2xl backdrop-blur-xl transition-all hover:border-gold/50 hover:shadow-gold-soft"
        >
          <Clock className="h-4 w-4 text-gold transition-transform group-hover:-rotate-12" />
          <span className="text-[11px] font-bold uppercase tracking-widest">Galeria</span>
          <span className="rounded-full bg-foreground px-2 py-0.5 text-[10px] font-black text-background">
            {history.length}
          </span>
        </button>
        {PROMPT_PACKS.map((pack) => (
          <button
            key={pack.id}
            onClick={() => setLibraryPack(pack)}
            className="flex items-center gap-2 rounded-full border border-border bg-background/50 px-5 py-3 shadow-2xl backdrop-blur-xl transition-all hover:border-gold/50 hover:shadow-gold-soft"
          >
            <Sparkles className="h-4 w-4 text-gold" />
            <span className="text-[11px] font-bold uppercase tracking-widest">
              Pack de Prompts ({pack.id === 'produto' ? 'Produto' : 'Modelo'})
            </span>
          </button>
        ))}
      </div>

      {error && (
        <div className="fixed left-1/2 top-6 z-50 flex -translate-x-1/2 items-center gap-4 rounded-full border border-destructive/50 bg-destructive/20 px-6 py-3 text-sm font-light text-destructive-foreground backdrop-blur-md">
          <span>{error}</span>
          <button onClick={() => setError(null)} aria-label="Fechar alerta">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="mx-auto w-full max-w-[1600px] px-6 pb-32 pt-20 md:px-12">
        <header className="mb-16 border-b border-border pb-10">
          <h1 className="font-display text-4xl font-light tracking-tight md:text-6xl">
            Influencer <span className="text-gradient-gold italic">Elite Premium</span>
          </h1>
          <p className="mt-3 text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground md:text-sm">
            Produção executiva de conteúdo digital — foto e vídeo com IA
          </p>
        </header>

        <div className="relative grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="pointer-events-none absolute -left-32 top-1/4 -z-10 h-[500px] w-[500px] rounded-full bg-gold/5 blur-[120px]" />

          <div className="space-y-14 lg:col-span-7">
            <Step number="01" title="Briefing da Cena">
              <textarea
                value={scene}
                onChange={(e) => setScene(e.target.value)}
                rows={4}
                placeholder="Descreva a cena ou cole um prompt da biblioteca. Ex: Em um café luxuoso em Paris, iluminação de cinema..."
                className="w-full resize-none rounded-2xl border border-input bg-surface p-4 text-sm leading-relaxed outline-none transition-colors placeholder:text-muted-foreground focus:border-gold"
              />
            </Step>

            <Step number="02" title="Detalhes & Estilo">
              <input
                value={variation}
                onChange={(e) => setVariation(e.target.value)}
                placeholder="Ex: Vestido de alta costura, batom vermelho..."
                className="w-full rounded-xl border border-input bg-surface px-4 py-4 text-xs outline-none placeholder:text-muted-foreground focus:border-gold"
              />
            </Step>

            <div ref={resultsRef}>
              <p className="mb-6 text-[10px] font-bold uppercase tracking-[0.3em] text-gold">
                A entrega
              </p>
              {shots.length === 0 ? (
                <div className="flex aspect-[4/5] max-h-[420px] flex-col items-center justify-center gap-4 rounded-3xl border border-dashed border-border bg-surface/50 px-8 text-center">
                  <Sparkles className="h-8 w-8 text-gold/40" />
                  <p className="text-xs font-light leading-relaxed tracking-wide text-muted-foreground">
                    Seus takes editoriais aparecem aqui.
                    <br />
                    Envie a foto, escreva o briefing e produza.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6">
                  {shots.map((shot, index) => (
                    <PhotoDisplay
                      key={index}
                      shot={shot}
                      index={index}
                      videoRemaining={videoRemaining}
                      videoDuration={videoDuration}
                      onVideoDurationChange={setVideoDuration}
                      onZoom={setZoomed}
                      onDownload={handleDownload}
                      onRegenerate={handleRegenerate}
                      onCaption={handleCaption}
                      onEdit={handleEdit}
                      onAnimate={handleAnimate}
                      onSuggestPrompt={handleSuggestPrompt}
                      onPromptChange={handlePromptChange}
                    />
                  ))}
                </div>
              )}
            </div>

            <CopyStudio
              disabled={!copySourceImage}
              loading={copyLoading}
              results={copyResults}
              onRun={handleCopyIdeas}
            />
          </div>

          <div className="lg:col-span-5">
            <div className="sticky top-24 max-h-[calc(100vh-7rem)] space-y-6 overflow-y-auto overscroll-contain rounded-3xl border border-border bg-surface/60 p-6 shadow-2xl backdrop-blur-xl">
              <h2 className="font-display text-lg italic tracking-wide">03. Modelo &amp; Produto</h2>

              <div className="space-y-4">
                <UploadSlot
                  label="1. O seu Rosto (Base)"
                  hint="Envie uma foto de rosto clara e de frente."
                  icon={<ImagePlus className="h-6 w-6" />}
                  image={personImage}
                  onSelect={(f) => handleUpload(f, 'person')}
                  onClear={() => setPersonImage(null)}
                />
                <UploadSlot
                  label="2. O Produto (Opcional)"
                  hint="Envie a foto do produto que deseja divulgar."
                  icon={<ShoppingBag className="h-6 w-6" />}
                  image={productImage}
                  onSelect={(f) => handleUpload(f, 'product')}
                  onClear={() => setProductImage(null)}
                />
                <UploadSlot
                  label="3. Foto do Ambiente (Opcional)"
                  hint="Envie uma foto do ambiente que deseja reproduzir."
                  icon={<MapPin className="h-6 w-6" />}
                  image={sceneImage}
                  onSelect={(f) => handleUpload(f, 'scene')}
                  onClear={() => setSceneImage(null)}
                />
              </div>

              <button
                onClick={() => handleGenerate(true)}
                disabled={isLoading || !scene.trim()}
                className="w-full rounded-xl border border-border py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground transition-colors hover:border-gold/50 hover:text-gold disabled:opacity-40"
              >
                Gerar apenas com texto (sem rosto)
              </button>

              <div className="border-t border-border pt-5">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Formato da foto
                </p>
                <div className="grid grid-cols-2 gap-2 rounded-full border border-border bg-background/40 p-1.5">
                  {RATIOS.map((r) => (
                    <button
                      key={r.id}
                      onClick={() => setRatio(r.id)}
                      className={`rounded-full px-3 py-2.5 text-[10px] font-bold tracking-wide transition-all ${
                        ratio === r.id
                          ? 'bg-gradient-gold text-gold-foreground shadow-gold'
                          : 'text-muted-foreground hover:bg-surface-2 hover:text-foreground'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Quantidade
                </p>
                <div className="grid grid-cols-3 gap-2 rounded-full border border-border bg-background/40 p-1.5">
                  {[1, 2, 4].map((n) => (
                    <button
                      key={n}
                      onClick={() => setCount(n)}
                      className={`rounded-full px-3 py-2.5 text-[10px] font-bold transition-all ${
                        count === n
                          ? 'bg-surface-2 text-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {n} Fotos
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => handleGenerate(false)}
                disabled={isLoading || !personImage || !scene.trim()}
                className="flex w-full items-center justify-center gap-3 rounded-full bg-gradient-gold px-6 py-5 text-xs font-bold uppercase tracking-[0.2em] text-gold-foreground shadow-gold-soft transition-all hover:shadow-gold active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Produzindo ensaio...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" /> Gerar ensaio com modelo
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        <footer className="mt-24 border-t border-border pt-8 text-center">
          <p className="text-[10px] tracking-[0.2em] text-muted-foreground">
            Use apenas imagens que você tem direito de utilizar. Conteúdo gerado por IA.
          </p>
        </footer>
      </div>
    </div>
  );
}

function Step({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-5 flex items-baseline gap-4">
        <span className="font-display text-5xl font-light italic text-gold/30">{number}</span>
        <h2 className="font-display text-2xl tracking-wide">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function UploadSlot({
  label,
  hint,
  icon,
  image,
  onSelect,
  onClear,
}: {
  label: string;
  hint: string;
  icon: React.ReactNode;
  image: string | null;
  onSelect: (file: File | undefined) => void;
  onClear: () => void;
}) {
  return (
    <div className="rounded-2xl border border-border bg-background/40 p-4">
      <div className="mb-3 flex items-center gap-2 text-muted-foreground">
        <span className="text-gold/70">{icon}</span>
        <span className="text-[11px] font-bold tracking-wide">{label}</span>
        {image && (
          <button
            onClick={onClear}
            className="ml-auto rounded-full border border-border p-1.5 transition-colors hover:text-gold"
            aria-label={`Remover ${label}`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      {image ? (
        <img src={image} alt={label} className="aspect-[4/3] w-full rounded-xl object-cover" />
      ) : (
        <label className="flex aspect-[4/3] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border px-6 text-center text-[10px] font-light leading-relaxed tracking-wide text-muted-foreground transition-colors hover:border-gold/50 hover:text-gold">
          {hint}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => onSelect(e.target.files?.[0])}
          />
        </label>
      )}
    </div>
  );
}
