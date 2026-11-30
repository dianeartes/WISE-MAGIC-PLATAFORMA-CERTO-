import React, { useCallback, useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  ArrowLeft,
  ArrowUp,
  Download,
  FileArchive,
  Loader2,
  Trash2,
  Upload,
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import './sticker-fofos.css';
import { downloadBlob, processImage, type Sticker } from './sticker-processor';

interface FigurinhasAppProps {
  onClose?: () => void;
}

export const FigurinhasApp: React.FC<FigurinhasAppProps> = ({ onClose }) => {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [processing, setProcessing] = useState(false);
  const [zipping, setZipping] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const onSelectFile = useCallback(
    (f: File | null) => {
      if (f && !f.type.startsWith('image/')) {
        toast.error('Por favor, selecione um arquivo de imagem (PNG, JPG ou WebP).');
        return;
      }
      setError(null);
      setStickers([]);
      setProgress(0);
      setStatusMsg('');
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(f);
      setPreviewUrl(f ? URL.createObjectURL(f) : null);
    },
    [previewUrl],
  );

  const clearSelectedImage = useCallback(() => {
    setError(null);
    setStickers([]);
    setProgress(0);
    setStatusMsg('');
    setFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (inputRef.current) inputRef.current.value = '';
  }, [previewUrl]);

  const handleProcess = useCallback(async () => {
    if (!file || processing) return;
    setProcessing(true);
    setError(null);
    setStickers([]);
    setProgress(0);
    setStatusMsg('Iniciando...');
    try {
      const result = await processImage(file, {
        onProgress: (pct, msg) => {
          setProgress(pct);
          setStatusMsg(msg);
        },
      });
      setStickers(result);
      setStatusMsg(`${result.length} figurinha(s) encontrada(s)`);
      if (result.length === 0) {
        toast.warning('Nenhuma figurinha foi identificada nessa imagem.');
      } else {
        toast.success(`${result.length} figurinha(s) separada(s) com sucesso!`);
      }
    } catch (e: unknown) {
      console.error(e);
      const message =
        e instanceof Error ? e.message : 'Falha ao processar imagem';
      setError(message);
      toast.error(message);
    } finally {
      setProcessing(false);
    }
  }, [file, processing]);

  const downloadOne = useCallback((s: Sticker) => {
    downloadBlob(s.blob, `figurinha-${String(s.id).padStart(3, '0')}.png`);
  }, []);

  const downloadZip = useCallback(async () => {
    if (!stickers.length || zipping) return;
    setZipping(true);
    try {
      const zip = new JSZip();
      stickers.forEach((s) => {
        zip.file(`figurinha-${String(s.id).padStart(3, '0')}.png`, s.blob);
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, 'figurinhas.zip');
      toast.success('Arquivo ZIP gerado com sucesso!');
    } catch (e) {
      console.error(e);
      toast.error('Não foi possível gerar o ZIP.');
    } finally {
      setZipping(false);
    }
  }, [stickers, zipping]);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLLabelElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const droppedFile = e.dataTransfer.files?.[0] ?? null;
      if (droppedFile) onSelectFile(droppedFile);
    },
    [onSelectFile],
  );

  const count = stickers.length;
  const hasResults = count > 0;

  return (
    <div className="sticker-fofos-root min-h-[100dvh] w-full flex flex-col pb-[env(safe-area-inset-bottom)]">
      <Toaster theme="dark" richColors position="top-center" />

      {/* Top Navigation Bar */}
      <header
        className="sticky top-0 z-30 w-full backdrop-blur-xl"
        style={{
          backgroundColor: 'rgba(20, 10, 26, 0.72)',
          borderBottom: '1px solid var(--sf-border)',
        }}
      >
        <div className="w-full px-4 sm:px-6 lg:px-10 py-3.5 sm:py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Voltar para Wise Magic"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full px-3.5 py-2 text-xs sm:text-sm font-medium transition hover:brightness-110 active:scale-95 flex-none cursor-pointer"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid var(--sf-border)',
                  color: 'var(--sf-foreground)',
                }}
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar</span>
              </button>
            )}
            <div className="min-w-0">
              <h1
                className="bg-clip-text text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-transparent truncate"
                style={{ backgroundImage: 'var(--sf-gradient-primary)' }}
              >
                Separador de Figurinhas
              </h1>
              <p
                className="text-xs sm:text-sm truncate"
                style={{ color: 'var(--sf-muted-foreground)' }}
              >
                Separe cartelas em figurinhas individuais com fundo transparente
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Full-Screen Workspace */}
      <main className="flex-1 w-full px-4 sm:px-6 lg:px-10 py-6 sm:py-8">
        {/* Upload & Processing Card */}
        <section
          className="w-full rounded-3xl p-4 sm:p-6 lg:p-8 shadow-xl backdrop-blur-xl"
          style={{
            backgroundColor: 'var(--sf-card)',
            border: '1px solid var(--sf-border)',
          }}
        >
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Left Column: Image Upload + Process Trigger */}
            <div className="flex flex-col">
              <label
                htmlFor="sf-file-input"
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIsDragging(false);
                }}
                onDrop={handleDrop}
                className="group relative flex h-64 sm:h-72 lg:h-80 w-full cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition"
                style={{
                  borderColor: isDragging
                    ? 'var(--sf-primary)'
                    : 'var(--sf-border)',
                  backgroundColor: isDragging
                    ? 'rgba(255, 255, 255, 0.06)'
                    : 'rgba(15, 7, 20, 0.45)',
                }}
              >
                {previewUrl ? (
                  <>
                    <img
                      src={previewUrl}
                      alt="Prévia da cartela"
                      className="h-full w-full object-contain p-2"
                    />
                    <button
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        clearSelectedImage();
                      }}
                      aria-label="Remover imagem"
                      className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full shadow-lg transition hover:scale-105 hover:brightness-110 active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--sf-destructive)',
                        color: 'var(--sf-destructive-foreground)',
                        border: '1px solid rgba(255,255,255,0.2)',
                      }}
                    >
                      <Trash2 className="h-5 w-5" />
                    </button>
                  </>
                ) : (
                  <div className="px-6 text-center">
                    <div
                      className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full transition group-hover:scale-105"
                      style={{
                        backgroundColor: 'rgba(244, 114, 182, 0.14)',
                        color: 'var(--sf-primary)',
                      }}
                    >
                      <Upload className="h-6 w-6" />
                    </div>
                    <p
                      className="text-sm sm:text-base font-medium"
                      style={{ color: 'var(--sf-foreground)' }}
                    >
                      Clique ou toque para selecionar
                    </p>
                    <p
                      className="mt-1 text-xs sm:text-sm"
                      style={{ color: 'var(--sf-muted-foreground)' }}
                    >
                      PNG com fundo transparente ou cartela com fundo sólido
                    </p>
                  </div>
                )}
                <input
                  id="sf-file-input"
                  ref={inputRef}
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => onSelectFile(e.target.files?.[0] ?? null)}
                />
              </label>

              <div className="mt-4 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {file ? (
                    <span
                      className="block truncate text-xs sm:text-sm font-medium"
                      style={{ color: 'var(--sf-foreground)' }}
                    >
                      {file.name}
                    </span>
                  ) : (
                    <span
                      className="block text-xs sm:text-sm"
                      style={{ color: 'var(--sf-muted-foreground)' }}
                    >
                      Selecione uma imagem para começar
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleProcess}
                  disabled={!file || processing}
                  aria-label="Processar figurinhas"
                  className="inline-flex h-12 min-w-[48px] px-5 flex-none items-center justify-center gap-2 rounded-full text-sm font-semibold transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                  style={{
                    backgroundImage: 'var(--sf-gradient-primary)',
                    boxShadow: 'var(--sf-shadow-glow)',
                    color: 'var(--sf-primary-foreground)',
                  }}
                >
                  {processing ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span className="hidden sm:inline">Processando...</span>
                    </>
                  ) : (
                    <>
                      <ArrowUp className="h-5 w-5" />
                      <span>Separar</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Column: Instructions + Progress */}
            <div
              className="flex flex-col justify-between rounded-2xl p-5 sm:p-6"
              style={{
                backgroundColor: 'rgba(15, 7, 20, 0.42)',
                border: '1px solid var(--sf-border)',
              }}
            >
              <div>
                <h2
                  className="text-xs sm:text-sm font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--sf-muted-foreground)' }}
                >
                  Como funciona
                </h2>
                <ol
                  className="mt-4 space-y-3 text-sm sm:text-base"
                  style={{ color: 'var(--sf-foreground)' }}
                >
                  <li className="flex items-start gap-2.5">
                    <span
                      className="inline-flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-bold"
                      style={{
                        backgroundImage: 'var(--sf-gradient-primary)',
                        color: 'var(--sf-primary-foreground)',
                      }}
                    >
                      1
                    </span>
                    <span>Selecione o PNG com fundo transparente ou cartela.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span
                      className="inline-flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-bold"
                      style={{
                        backgroundImage: 'var(--sf-gradient-primary)',
                        color: 'var(--sf-primary-foreground)',
                      }}
                    >
                      2
                    </span>
                    <span>Toque no botão Separar para recortar automaticamente.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span
                      className="inline-flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-bold"
                      style={{
                        backgroundImage: 'var(--sf-gradient-primary)',
                        color: 'var(--sf-primary-foreground)',
                      }}
                    >
                      3
                    </span>
                    <span>Baixe cada figurinha em PNG ou todas juntas em ZIP.</span>
                  </li>
                </ol>
              </div>

              <div className="mt-6 pt-4" style={{ borderTop: '1px solid var(--sf-border)' }}>
                <div
                  className="flex items-center justify-between text-xs sm:text-sm"
                  style={{ color: 'var(--sf-muted-foreground)' }}
                >
                  <span className="truncate pr-2">{statusMsg || 'Aguardando...'}</span>
                  <span className="tabular-nums font-semibold">{progress}%</span>
                </div>
                <div
                  className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: 'var(--sf-muted)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300 ease-out"
                    style={{
                      width: `${progress}%`,
                      backgroundImage: 'var(--sf-gradient-primary)',
                    }}
                  />
                </div>
                {error && (
                  <p
                    className="mt-3 text-sm font-medium"
                    style={{ color: 'var(--sf-destructive)' }}
                  >
                    {error}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Extracted Stickers Gallery */}
        {hasResults && (
          <section
            className="mt-6 sm:mt-8 w-full rounded-3xl p-4 sm:p-6 lg:p-8 shadow-xl backdrop-blur-xl"
            style={{
              backgroundColor: 'var(--sf-card)',
              border: '1px solid var(--sf-border)',
            }}
          >
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2
                  className="text-xl sm:text-2xl font-semibold"
                  style={{ color: 'var(--sf-foreground)' }}
                >
                  Resultados
                </h2>
                <p
                  className="text-sm"
                  style={{ color: 'var(--sf-muted-foreground)' }}
                >
                  {count} figurinha{count === 1 ? '' : 's'} pronta{count === 1 ? '' : 's'} em PNG transparente
                </p>
              </div>
              <button
                type="button"
                onClick={downloadZip}
                disabled={zipping}
                className="inline-flex min-h-[44px] w-full sm:w-auto items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold transition hover:brightness-110 active:scale-95 disabled:opacity-60 cursor-pointer"
                style={{
                  backgroundImage: 'var(--sf-gradient-accent)',
                  boxShadow: 'var(--sf-shadow-accent)',
                  color: 'var(--sf-accent-foreground)',
                }}
              >
                {zipping ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Gerando ZIP...</span>
                  </>
                ) : (
                  <>
                    <FileArchive className="h-4 w-4" />
                    <span>Baixar Tudo (ZIP)</span>
                  </>
                )}
              </button>
            </div>

            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
              {stickers.map((s) => (
                <li
                  key={s.id}
                  className="group flex flex-col overflow-hidden rounded-2xl transition hover:-translate-y-0.5"
                  style={{
                    backgroundColor: 'rgba(15, 7, 20, 0.45)',
                    border: '1px solid var(--sf-border)',
                  }}
                >
                  <div className="sf-checkerboard flex aspect-square items-center justify-center p-3">
                    <img
                      src={s.dataUrl}
                      alt={`Figurinha ${s.id}`}
                      className="max-h-full max-w-full object-contain transition group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <span
                      className="text-xs tabular-nums"
                      style={{ color: 'var(--sf-muted-foreground)' }}
                    >
                      #{s.id} • {s.width}×{s.height}
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadOne(s)}
                      className="inline-flex min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition hover:brightness-110 active:scale-95 cursor-pointer"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.08)',
                        border: '1px solid var(--sf-border)',
                        color: 'var(--sf-foreground)',
                      }}
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Baixar PNG</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
};

export default FigurinhasApp;
