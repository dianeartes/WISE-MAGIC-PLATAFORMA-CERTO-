import React, { useState, useRef, useCallback } from 'react';
import { sessionTokenHeaders } from "../../lib/space-client";
import {
  ArrowLeft,
  Upload,
  Link as LinkIcon,
  Sparkles,
  RotateCcw,
  Download,
  FileText,
  Copy,
  Check,
  Image as ImageIcon,
  Layers,
  Sliders,
  ShieldCheck,
  Clock,
  Loader2,
  Eye,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { removeBackground, exportCutoutToPdf } from './engine';

interface RemoveFundoAppProps {
  onClose: () => void;
}

type BgPreviewMode = 'checkerboard' | 'white' | 'black' | 'pink';

export const RemoveFundoApp: React.FC<RemoveFundoAppProps> = ({ onClose }) => {
  // Estados de Imagem
  const [originalImageUrl, setOriginalImageUrl] = useState<string | null>(null);
  const [originalImageName, setOriginalImageName] = useState<string>('');
  const [originalFileSize, setOriginalFileSize] = useState<string>('');
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);

  // Estados de Entrada por URL
  const [urlInput, setUrlInput] = useState('');
  const [isLoadingUrl, setIsLoadingUrl] = useState(false);

  // Estados de Processamento e Recorte
  const [isProcessing, setIsProcessing] = useState(false);
  const [processStage, setProcessStage] = useState('');
  const [resultImageUrl, setResultImageUrl] = useState<string | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [copied, setCopied] = useState(false);

  // Modo de fundo para visualização do recorte
  const [bgPreviewMode, setBgPreviewMode] = useState<BgPreviewMode>('checkerboard');

  // Drag & drop
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Formata tamanho de arquivo
  const formatBytes = (bytes: number): string => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  // Carrega arquivo local (Upload ou Drag & Drop)
  const handleFileLoad = (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.error('Por favor, selecione um arquivo de imagem válido.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      const img = new Image();
      img.onload = () => {
        setOriginalImageUrl(dataUrl);
        setOriginalImageName(file.name);
        setOriginalFileSize(formatBytes(file.size));
        setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
        setResultImageUrl(null);
        setResultBlob(null);
        toast.success(`Imagem "${file.name}" carregada com sucesso!`);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileLoad(file);
    if (e.target) e.target.value = '';
  };

  // Drag & Drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileLoad(file);
  };

  // Carrega imagem por URL via Proxy Seguro (sem erro de CORS)
  const handleLoadFromUrl = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      toast.error('Cole um link de imagem válido.');
      return;
    }

    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      toast.error('O link deve começar com http:// ou https://');
      return;
    }

    setIsLoadingUrl(true);
    try {
      const res = await fetch(`/api/proxy-image?url=${encodeURIComponent(trimmed)}`, { headers: sessionTokenHeaders() });
      const data = await res.json();

      if (!res.ok || !data.ok || !data.dataUrl) {
        throw new Error(data.error || 'Falha ao buscar imagem externa');
      }

      const img = new Image();
      img.onload = () => {
        setOriginalImageUrl(data.dataUrl);
        const fileName = trimmed.split('/').pop()?.split('?')[0] || 'imagem_web.png';
        setOriginalImageName(fileName);
        setOriginalFileSize('Link da Web');
        setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });
        setResultImageUrl(null);
        setResultBlob(null);
        toast.success('Imagem da internet carregada com sucesso!');
      };
      img.src = data.dataUrl;
    } catch (err: any) {
      console.error('Erro ao carregar URL:', err);
      toast.error(err.message || 'Não foi possível carregar a imagem deste link.');
    } finally {
      setIsLoadingUrl(false);
    }
  };

  // Executa a Remoção de Fundo
  const handleRemoveBackground = async () => {
    if (!originalImageUrl) {
      toast.error('Envie uma imagem primeiro para recortar o fundo.');
      return;
    }

    setIsProcessing(true);
    setProcessStage('Iniciando IA neural de recorte...');

    try {
      const result = await removeBackground(originalImageUrl, (stage, percent) => {
        setProcessStage(stage);
      });

      setResultImageUrl(result.dataUrl);
      setResultBlob(result.blob);
      setProcessStage('');
      toast.success('Fundo removido com sucesso!');
    } catch (err: any) {
      console.error('Erro no processamento do recorte:', err);
      // Se falhar, não deixa o resultado antigo na tela como se fosse o novo.
      setResultImageUrl(null);
      setResultBlob(null);
      toast.error(err.message || 'Não foi possível processar o recorte.');
    } finally {
      setIsProcessing(false);
      setProcessStage('');
    }
  };

  // Limpar tudo
  const handleClear = () => {
    setOriginalImageUrl(null);
    setOriginalImageName('');
    setOriginalFileSize('');
    setImageDimensions(null);
    setResultImageUrl(null);
    setResultBlob(null);
    setUrlInput('');
    toast.info('Tela limpa para uma nova imagem.');
  };

  // Download PNG transparente
  const handleDownloadPng = () => {
    if (!resultImageUrl) return;
    const link = document.createElement('a');
    const baseName = originalImageName.replace(/\.[^/.]+$/, '') || 'imagem';
    link.download = `${baseName}-sem-fundo.png`;
    link.href = resultImageUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Download do PNG transparente iniciado!');
  };

  // Download PDF em alta resolução
  const handleDownloadPdf = async () => {
    if (!resultImageUrl || !imageDimensions) return;
    try {
      toast.info('Preparando PDF em alta resolução...');
      const baseName = originalImageName.replace(/\.[^/.]+$/, '') || 'imagem';
      const pdfBlob = await exportCutoutToPdf(
        resultImageUrl,
        imageDimensions.width,
        imageDimensions.height,
        `Recorte: ${originalImageName || 'Imagem sem fundo'}`
      );

      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.download = `${baseName}-sem-fundo.pdf`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success('PDF baixado com sucesso!');
    } catch (err: any) {
      console.error('Erro ao exportar PDF:', err);
      toast.error('Falha ao gerar PDF.');
    }
  };

  // Copiar imagem PNG para a área de transferência
  const handleCopy = async () => {
    if (!resultBlob) return;
    try {
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': resultBlob }),
      ]);
      setCopied(true);
      toast.success('Imagem copiada para a área de transferência!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Seu navegador não suporta cópia direta de imagem. Use o botão Baixar PNG.');
    }
  };

  // Estilo do fundo de preview para verificar transparência
  const getPreviewBgStyle = () => {
    switch (bgPreviewMode) {
      case 'white':
        return 'bg-white';
      case 'black':
        return 'bg-black';
      case 'pink':
        return 'bg-[#ff2a85]';
      case 'checkerboard':
      default:
        return 'bg-[#0b0416] [background-image:linear-gradient(45deg,#18082c_25%,transparent_25%),linear-gradient(-45deg,#18082c_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#18082c_75%),linear-gradient(-45deg,transparent_75%,#18082c_75%)] [background-size:20px_20px] [background-position:0_0,0_10px,10px_-10px,-10px_0px]';
    }
  };

  return (
    <div className="min-h-screen bg-[#070114] text-white flex flex-col font-sans selection:bg-pink-500 selection:text-white">
      {/* ======================================================== */}
      {/* 1. CABEÇALHO SUPERIOR (PADRÃO WISE MAGIC)                 */}
      {/* ======================================================== */}
      <header className="sticky top-0 z-40 w-full border-b border-purple-900/40 bg-[#0d041a]/95 backdrop-blur-md px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 rounded-xl border border-purple-500/30 bg-[#16072b] px-3 py-1.5 text-xs font-bold text-zinc-300 hover:text-white hover:border-pink-500/60 transition-all cursor-pointer shadow-sm hover:scale-105 active:scale-95 lg:text-sm"
            >
              <ArrowLeft className="size-4 text-pink-400" />
              <span className="hidden sm:inline">VOLTAR AO WISEMAGIC</span>
              <span className="sm:hidden">VOLTAR</span>
            </button>

            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-600 via-pink-600 to-pink-500 font-black text-sm text-white shadow-[0_0_15px_rgba(236,72,153,0.5)] lg:text-base">
                WM
              </span>
              <div>
                <div className="font-extrabold text-sm sm:text-base tracking-wide text-white leading-tight">
                  WISE MAGIC
                </div>
                <div className="text-[10px] text-pink-400 font-bold uppercase tracking-wider">
                  REMOVE FUNDO
                </div>
              </div>
            </div>
          </div>

          {resultImageUrl && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_0_15px_rgba(236,72,153,0.4)] hover:brightness-110 cursor-pointer transition-all lg:text-sm"
              >
                <Download className="size-3.5" />
                <span>Baixar PNG</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ======================================================== */}
      {/* 2. ÁREA PRINCIPAL CENTRALIZADA (CONFORME A IMAGEM)       */}
      {/* ======================================================== */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col items-center md:max-w-6xl">
        {/* CONTAINER COM BORDA SUAVE ROXA (ESTILO DA FOTO) */}
        <div className="w-full rounded-2xl sm:rounded-3xl border border-purple-500/25 bg-[#0f0422]/90 backdrop-blur-xl p-5 sm:p-7 shadow-[0_0_50px_rgba(88,28,135,0.25)] flex flex-col items-center">
          
          {/* BADGE "Ferramenta do cliente" */}
          <div className="inline-flex items-center justify-center rounded-full border border-purple-500/40 bg-purple-950/50 px-3.5 py-0.5 text-[11px] font-bold text-purple-300 tracking-wider mb-2">
            Ferramenta do cliente
          </div>

          {/* TÍTULO PRINCIPAL */}
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-black text-white tracking-wide text-center drop-shadow-md">
            Remove fundo
          </h1>

          {/* SUBTÍTULO DESCRITIVO */}
          <p className="text-zinc-400 text-xs sm:text-sm text-center max-w-2xl mt-2 mb-6 leading-relaxed">
            Envie uma imagem do seu PC ou cole um link da Internet para gerar um recorte com fundo
            transparente e baixar em PNG ou PDF.
          </p>

          {/* ======================================================== */}
          {/* 3. DOIS CARDS DE ENTRADA: COMPUTADOR E LINK DA INTERNET  */}
          {/* ======================================================== */}
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* CARD 1: IMAGEM DO COMPUTADOR */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`rounded-2xl border ${
                isDragging
                  ? 'border-pink-500 bg-pink-950/20 scale-[1.01]'
                  : 'border-purple-800/40 bg-[#14062a]/80'
              } p-4 sm:p-5 flex flex-col items-center justify-center text-center transition-all shadow-md group`}
            >
              <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-widest text-cyan-400 mb-1">
                IMAGEM DO COMPUTADOR
              </div>
              <div className="text-sm sm:text-base font-bold text-white mb-0.5">
                Carregue um arquivo para recortar
              </div>
              <div className="text-[11px] sm:text-xs text-zinc-400 mb-4 max-w-xs lg:text-sm">
                Escolha PNG, JPG, WEBP, BMP, GIF, TIFF ou AVIF.
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileInputChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_0_18px_rgba(236,72,153,0.45)] hover:brightness-110 hover:shadow-[0_0_25px_rgba(236,72,153,0.65)] cursor-pointer transition-all active:scale-95"
              >
                <Upload className="size-4" />
                <span>Escolher Imagem</span>
              </button>
            </div>

            {/* CARD 2: LINK DA INTERNET */}
            <div className="rounded-2xl border border-purple-800/40 bg-[#14062a]/80 p-4 sm:p-5 flex flex-col items-center justify-center text-center transition-all shadow-md">
              <div className="text-[10px] sm:text-[11px] font-extrabold uppercase tracking-widest text-cyan-400 mb-1">
                LINK DA INTERNET
              </div>
              <div className="text-sm sm:text-base font-bold text-white mb-0.5">
                Carregue uma imagem pela URL
              </div>
              <div className="text-[11px] sm:text-xs text-zinc-400 mb-3 max-w-xs leading-tight lg:text-sm">
                Cole o link direto do arquivo PNG, JPG, WEBP, BMP, GIF, TIFF ou AVIF para o sistema buscar e preparar o preview.
              </div>

              <div className="w-full flex flex-col sm:flex-row items-center gap-2 mt-auto">
                <input
                  type="url"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleLoadFromUrl()}
                  placeholder="https://site.com/imagem.webp"
                  className="w-full rounded-xl border border-purple-700/50 bg-[#0d041c] px-3.5 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-pink-500 transition-colors shadow-inner lg:text-sm"
                />
                <button
                  type="button"
                  onClick={handleLoadFromUrl}
                  disabled={isLoadingUrl || !urlInput.trim()}
                  className="w-full sm:w-auto flex items-center justify-center gap-1.5 shrink-0 rounded-xl border border-purple-500/40 bg-[#210940] hover:bg-[#2b0c53] px-3.5 py-2 text-xs font-bold text-zinc-200 hover:text-white cursor-pointer disabled:opacity-50 transition-all active:scale-95 shadow-sm lg:text-sm"
                >
                  {isLoadingUrl ? (
                    <Loader2 className="size-3.5 animate-spin text-pink-400" />
                  ) : (
                    <LinkIcon className="size-3.5 text-pink-400" />
                  )}
                  <span>Carregar link</span>
                </button>
              </div>
            </div>

          </div>

          {/* ======================================================== */}
          {/* 4. BADGES DE STATUS E BOTÃO PRINCIPAL                    */}
          {/* ======================================================== */}
          <div className="w-full flex flex-wrap items-center justify-center gap-2 sm:gap-3 mt-5">
            {/* Badge 1: Status da imagem */}
            <div className="flex items-center gap-1.5 rounded-full border border-purple-600/30 bg-[#180731] px-3.5 py-1.5 text-xs text-zinc-300 shadow-inner lg:text-sm">
              <ImageIcon className="size-3.5 text-pink-400" />
              {originalImageUrl ? (
                <span className="font-semibold text-emerald-300 truncate max-w-[200px]">
                  {originalImageName} {originalFileSize && `(${originalFileSize})`}
                </span>
              ) : (
                <span>Nenhuma imagem carregada</span>
              )}
            </div>

            {/* Badge 2: Saída em PNG e PDF */}
            <div className="flex items-center gap-1.5 rounded-full border border-purple-600/30 bg-[#180731] px-3.5 py-1.5 text-xs text-zinc-300 shadow-inner lg:text-sm">
              <FileText className="size-3.5 text-pink-400" />
              <span>Saída em PNG e PDF</span>
            </div>
          </div>

          {/* BOTÕES DE AÇÃO: REMOVER FUNDO & LIMPAR */}
          <div className="flex items-center justify-center gap-3 mt-4">
            <button
              type="button"
              onClick={() => handleRemoveBackground()}
              disabled={isProcessing || !originalImageUrl}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 px-6 py-2.5 text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white shadow-[0_0_22px_rgba(236,72,153,0.5)] hover:brightness-110 hover:shadow-[0_0_30px_rgba(236,72,153,0.7)] cursor-pointer disabled:opacity-50 transition-all active:scale-95"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  <span>{processStage || 'Recortando fundo...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-4" />
                  <span>Remover fundo</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleClear}
              disabled={isProcessing || (!originalImageUrl && !resultImageUrl)}
              className="flex items-center gap-1.5 rounded-xl border border-purple-700/50 bg-[#1a0833] hover:bg-[#250b48] px-4 py-2.5 text-xs sm:text-sm font-bold text-zinc-300 hover:text-white cursor-pointer disabled:opacity-40 transition-all active:scale-95"
            >
              <RotateCcw className="size-3.5" />
              <span>Limpar</span>
            </button>
          </div>

          {/* MENSAGEM DE STATUS INFORMATIVA (ESTILO DA FOTO) */}
          <div className="w-full text-center text-xs text-zinc-400 mt-5 pt-3 border-t border-purple-900/30 lg:text-sm">
            {isProcessing ? (
              <span className="text-pink-300 font-semibold animate-pulse">
                {processStage || 'Processando imagem com precisão...'}
              </span>
            ) : resultImageUrl ? (
              <span className="text-emerald-300 font-semibold">
                ✨ Fundo removido com sucesso! Escolha o formato abaixo para baixar.
              </span>
            ) : (
              <span>Envie uma imagem para começar. O preview e o arquivo final ficam centralizados aqui.</span>
            )}
          </div>

          {/* ======================================================== */}
          {/* 5. DOIS PREVIEWS: ORIGINAL E RESULTADO (CONFORME A FOTO) */}
          {/* ======================================================== */}
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
            
            {/* BOX 1: ORIGINAL */}
            <div className="rounded-2xl border border-purple-800/40 bg-[#120524] overflow-hidden flex flex-col shadow-lg">
              <div className="px-4 py-2.5 border-b border-purple-900/40 bg-[#190831] flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-widest text-cyan-400 leading-tight">
                    ORIGINAL
                  </div>
                  <div className="text-xs font-bold text-white leading-tight lg:text-sm">
                    Imagem carregada
                  </div>
                </div>
                {imageDimensions && (
                  <span className="text-[10px] font-mono text-zinc-400 bg-black/40 px-2 py-0.5 rounded">
                    {imageDimensions.width} × {imageDimensions.height} px
                  </span>
                )}
              </div>

              {/* ÁREA COM TEXTURA XADREZ (TRANSPARÊNCIA) */}
              <div className="relative w-full aspect-[4/3] bg-[#0b0416] [background-image:linear-gradient(45deg,#18082c_25%,transparent_25%),linear-gradient(-45deg,#18082c_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#18082c_75%),linear-gradient(-45deg,transparent_75%,#18082c_75%)] [background-size:20px_20px] [background-position:0_0,0_10px,10px_-10px,-10px_0px] flex items-center justify-center p-3 overflow-hidden">
                {originalImageUrl ? (
                  <img
                    src={originalImageUrl}
                    alt="Original"
                    className="max-h-full max-w-full object-contain rounded-lg shadow-md transition-transform duration-200 hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-zinc-500">
                    <div className="size-12 rounded-xl bg-purple-950/40 border border-purple-800/30 flex items-center justify-center mb-2">
                      <ImageIcon className="size-6 text-cyan-400/80 stroke-[1.5]" />
                    </div>
                    <span className="text-xs text-zinc-400 font-medium lg:text-sm">
                      Nenhuma imagem escolhida
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* BOX 2: RESULTADO */}
            <div className="rounded-2xl border border-purple-800/40 bg-[#120524] overflow-hidden flex flex-col shadow-lg">
              <div className="px-4 py-2.5 border-b border-purple-900/40 bg-[#190831] flex items-center justify-between">
                <div>
                  <div className="text-[10px] font-extrabold uppercase tracking-widest text-pink-400 leading-tight">
                    RESULTADO
                  </div>
                  <div className="text-xs font-bold text-white leading-tight lg:text-sm">
                    PNG sem fundo
                  </div>
                </div>

                {/* Seletores de Fundo de Teste */}
                {resultImageUrl && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-zinc-400 hidden sm:inline">Visualizar com:</span>
                    <button
                      type="button"
                      onClick={() => setBgPreviewMode('checkerboard')}
                      className={`size-5 rounded-full border ${
                        bgPreviewMode === 'checkerboard' ? 'border-pink-500 scale-110' : 'border-zinc-700'
                      } bg-[#18082c] cursor-pointer`}
                      title="Transparente (xadrez)"
                    />
                    <button
                      type="button"
                      onClick={() => setBgPreviewMode('white')}
                      className={`size-5 rounded-full border ${
                        bgPreviewMode === 'white' ? 'border-pink-500 scale-110' : 'border-zinc-700'
                      } bg-white cursor-pointer`}
                      title="Fundo branco"
                    />
                    <button
                      type="button"
                      onClick={() => setBgPreviewMode('black')}
                      className={`size-5 rounded-full border ${
                        bgPreviewMode === 'black' ? 'border-pink-500 scale-110' : 'border-zinc-700'
                      } bg-black cursor-pointer`}
                      title="Fundo preto"
                    />
                    <button
                      type="button"
                      onClick={() => setBgPreviewMode('pink')}
                      className={`size-5 rounded-full border ${
                        bgPreviewMode === 'pink' ? 'border-white scale-110' : 'border-zinc-700'
                      } bg-[#ff2a85] cursor-pointer`}
                      title="Fundo rosa vibrante"
                    />
                  </div>
                )}
              </div>

              {/* ÁREA DO RESULTADO (COM FUNDO SELECIONADO) */}
              <div
                className={`relative w-full aspect-[4/3] ${getPreviewBgStyle()} flex items-center justify-center p-3 overflow-hidden transition-colors duration-200`}
              >
                {isProcessing ? (
                  <div className="flex flex-col items-center justify-center text-center p-4">
                    <div className="size-12 rounded-full border-4 border-pink-500 border-t-transparent animate-spin mb-3 shadow-[0_0_15px_rgba(236,72,153,0.5)]" />
                    <span className="text-xs font-bold text-white lg:text-sm">
                      {processStage || 'Recortando imagem...'}
                    </span>
                    <span className="text-[11px] text-zinc-400 mt-1">
                      Preservando texturas e bordas
                    </span>
                  </div>
                ) : resultImageUrl ? (
                  <img
                    src={resultImageUrl}
                    alt="Resultado sem fundo"
                    className="max-h-full max-w-full object-contain rounded-lg shadow-md transition-transform duration-200 hover:scale-[1.02]"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-zinc-500">
                    <div className="size-12 rounded-xl bg-purple-950/40 border border-purple-800/30 flex items-center justify-center mb-2">
                      <Layers className="size-6 text-cyan-400/80 stroke-[1.5]" />
                    </div>
                    <span className="text-xs text-zinc-400 font-medium lg:text-sm">
                      O resultado aparece aqui
                    </span>
                  </div>
                )}
              </div>

              {/* BOTÕES DE EXPORTAÇÃO RÁPIDA (QUANDO O RESULTADO ESTÁ PRONTO) */}
              {resultImageUrl && !isProcessing && (
                <div className="p-3 bg-[#17072e] border-t border-purple-900/40 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 px-4 py-2 text-xs font-bold text-white shadow-md hover:brightness-110 cursor-pointer active:scale-95 transition-all lg:text-sm"
                  >
                    <Download className="size-3.5" />
                    <span>Baixar PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadPdf}
                    className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-[#250b48] hover:bg-[#310e5f] px-3.5 py-2 text-xs font-bold text-zinc-200 hover:text-white cursor-pointer active:scale-95 transition-all lg:text-sm"
                  >
                    <FileText className="size-3.5 text-pink-400" />
                    <span>Baixar PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopy}
                    className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-[#250b48] hover:bg-[#310e5f] px-3 py-2 text-xs font-bold text-zinc-200 hover:text-white cursor-pointer active:scale-95 transition-all lg:text-sm"
                  >
                    {copied ? <Check className="size-3.5 text-emerald-400" /> : <Copy className="size-3.5" />}
                    <span>{copied ? 'Copiado!' : 'Copiar'}</span>
                  </button>
                </div>
              )}
            </div>

          </div>

          {/* ======================================================== */}
          {/* 6. RODAPÉ DE AVISOS (CONFORME A IMAGEM)                  */}
          {/* ======================================================== */}
          <div className="w-full flex flex-wrap items-center justify-between gap-3 text-[11px] sm:text-xs text-zinc-400 mt-6 pt-3 border-t border-purple-900/40 lg:text-sm">
            <div className="flex items-center gap-1.5">
              <Clock className="size-3.5 text-pink-400" />
              <span>O primeiro recorte pode demorar um pouco mais.</span>
            </div>
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-emerald-400" />
              <span>Depois de gerar, você pode baixar o PNG no seu computador.</span>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
};
