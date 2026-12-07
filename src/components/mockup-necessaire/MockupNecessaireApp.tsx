import React, { useState, useRef } from 'react';
import { sessionTokenHeaders } from "../../lib/space-client";
import {
  ArrowLeft,
  Image as ImageIcon,
  Upload,
  Sparkles,
  Download,
  Eye,
  Copy,
  Check,
  X,
  Palette,
  Loader2,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ZIPPER_COLOR_PRESETS,
  STRAP_COLOR_PRESETS,
} from './presets';
import { renderMockupCanvas, downloadImage } from './compositor';

export interface MockupNecessaireAppProps {
  onClose?: () => void;
  onBackToWiseMagic?: () => void;
}

export function MockupNecessaireApp({ onClose, onBackToWiseMagic }: MockupNecessaireAppProps) {
  const handleBack = onClose || onBackToWiseMagic;

  // Foto real do produto (bolsa, necessaire, estojo, etc.) enviada pela artesã
  const [productPhotoUrl, setProductPhotoUrl] = useState<string | null>(null);
  const [productPhotoName, setProductPhotoName] = useState<string>('');

  // Estampa enviada pela artesã
  const [patternUrl, setPatternUrl] = useState<string | null>(null);
  const [patternName, setPatternName] = useState<string>('');

  // Cores do zíper e da alça (valores padrão: preto #000000 conforme o protótipo)
  const [zipperColor, setZipperColor] = useState<string>('#000000');
  const [zipperName, setZipperName] = useState<string>('Preto');
  const [strapColor, setStrapColor] = useState<string>('#000000');
  const [strapName, setStrapName] = useState<string>('Preto');

  // Modais de escolha de cor
  const [isZipperPickerOpen, setIsZipperPickerOpen] = useState(false);
  const [isStrapPickerOpen, setIsStrapPickerOpen] = useState(false);

  // Estado de geração e resultado
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStage, setGenerationStage] = useState<string>('');
  const [resultMockupUrl, setResultMockupUrl] = useState<string | null>(null);
  const [isHdModalOpen, setIsHdModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Refs de upload
  const productUploadRef = useRef<HTMLInputElement>(null);
  const patternUploadRef = useRef<HTMLInputElement>(null);

  // Upload da foto do produto
  const handleProductUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target?.result as string;
      if (url) {
        setProductPhotoUrl(url);
        setProductPhotoName(file.name);
        toast.success('Foto do produto enviada com sucesso!');
      }
    };
    reader.readAsDataURL(file);
  };

  // Upload da estampa
  const handlePatternUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target?.result as string;
      if (url) {
        setPatternUrl(url);
        setPatternName(file.name);
        toast.success('Estampa enviada com sucesso!');
      }
    };
    reader.readAsDataURL(file);
  };

  // Gera a peça customizada de forma 100% automática para QUALQUER produto enviado
  const handleGenerate = async () => {
    if (!productPhotoUrl) {
      toast.error('Envie a foto do seu produto (bolsa/necessaire) no passo 1.');
      productUploadRef.current?.click();
      return;
    }

    if (!patternUrl) {
      toast.error('Envie a estampa no passo 2 para aplicar na peça.');
      patternUploadRef.current?.click();
      return;
    }

    setIsGenerating(true);
    setGenerationStage('Detectando tecido da peça e aplicando sublimação...');

    try {
      // 1. Tenta gerar via rota de IA no servidor caso a API esteja conectada
      let finalImageUrl: string | null = null;
      try {
        const response = await fetch('/api/mockup-necessaire/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...sessionTokenHeaders() },
          body: JSON.stringify({
            baseImage: productPhotoUrl,
            patternImage: patternUrl,
            zipperColor,
            zipperColorName: zipperName,
            strapColor,
            strapColorName: strapName,
          }),
        });

        const data = await response.json().catch(() => ({}));
        if (response.ok && data.ok && data.imageUrl) {
          finalImageUrl = data.imageUrl;
        }
      } catch {
        // Segue imediatamente para o motor de sublimação automática
      }

      // 2. Se a rota de API não retornou imagem (ex: cota ou sem chave ativa),
      // o motor de visão e composição universal mapeia a estampa diretamente na peça enviada
      if (!finalImageUrl) {
        setGenerationStage('Mapeando estampa no formato real da sua peça...');
        finalImageUrl = await renderMockupCanvas({
          baseImageUrl: productPhotoUrl,
          patternImageUrl: patternUrl,
          zipperColor,
          strapColor,
        });
      }

      setResultMockupUrl(finalImageUrl);
      toast.success('Mockup da sua peça gerado com sucesso!');
    } catch (err: any) {
      console.error('Erro na geração:', err);
      toast.error('Não foi possível processar a imagem do seu produto.');
    } finally {
      setIsGenerating(false);
      setGenerationStage('');
    }
  };

  // Download do Mockup em PNG HD
  const handleDownload = () => {
    if (!resultMockupUrl) return;
    const filename = `mockup-${Date.now()}.png`;
    downloadImage(resultMockupUrl, filename);
    toast.success('Mockup baixado em alta resolução!');
  };

  // Copiar Imagem
  const handleCopy = async () => {
    if (!resultMockupUrl) return;
    try {
      const response = await fetch(resultMockupUrl);
      const blob = await response.blob();
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob }),
      ]);
      setCopied(true);
      toast.success('Imagem copiada para a área de transferência!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Não foi possível copiar diretamente. Clique em Baixar.');
    }
  };

  return (
    <div className="min-h-screen bg-[#070112] text-white flex flex-col font-sans selection:bg-pink-500 selection:text-white">
      {/* Inputs ocultos para envio de arquivos */}
      <input
        ref={productUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleProductUpload}
      />
      <input
        ref={patternUploadRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handlePatternUpload}
      />

      {/* HEADER SUPERIOR WISE MAGIC */}
      <header className="sticky top-0 z-40 border-b border-purple-900/40 bg-[#090217]/95 backdrop-blur-md px-4 py-3 sm:px-6">
        <div className="max-w-7xl lg:max-w-[1600px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {handleBack && (
              <button
                type="button"
                onClick={handleBack}
                className="flex items-center gap-1.5 rounded-xl border border-purple-500/40 bg-[#190a30] px-3 py-2 text-xs font-bold uppercase text-white transition-all hover:border-pink-500/60 hover:bg-[#280e4a] cursor-pointer lg:text-sm"
                title="Voltar ao WiseMagic"
              >
                <ArrowLeft className="size-4 text-pink-400" />
                <span className="hidden sm:inline">VOLTAR AO WISEMAGIC</span>
                <span className="sm:hidden">VOLTAR</span>
              </button>
            )}

            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-600 via-pink-600 to-pink-500 font-black text-sm text-white shadow-[0_0_15px_rgba(236,72,153,0.5)] lg:text-base">
                WM
              </span>
              <div>
                <div className="font-extrabold text-sm sm:text-base lg:text-lg tracking-wide text-white leading-tight">
                  WISE MAGIC
                </div>
                <div className="text-[10px] lg:text-sm text-pink-400 font-bold uppercase tracking-wider">
                  MOCKUP COM SUAS ESTAMPAS
                </div>
              </div>
            </div>
          </div>

          {/* Botão removido conforme solicitado: ação de geração permanece unificada no botão principal */}
        </div>
      </header>

      {/* SUBTÍTULO CENTRALIZADO (EXATAMENTE COMO NA FOTO) */}
      <div className="w-full text-center pt-6 pb-2 px-4">
        <h2 className="text-sm sm:text-base md:text-lg lg:text-xl font-bold text-zinc-300 tracking-wide">
          Personalize estampas, zíperes e alças com precisão
        </h2>
      </div>

      {/* ÁREA PRINCIPAL: GRID 2 COLUNAS (EXATAMENTE COMO NA FOTO) */}
      <main className="max-w-7xl lg:max-w-[1600px] mx-auto w-full px-4 sm:px-6 py-4 flex-1 flex flex-col gap-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-6 items-start">
          
          {/* ======================================================== */}
          {/* COLUNA ESQUERDA: CONTROLES E ENVIOS                      */}
          {/* ======================================================== */}
          <div className="flex flex-col gap-5 w-full">
            
            {/* CARD 1: FOTO DA PEÇA (BASE) */}
            <div className="rounded-2xl border border-purple-500/25 bg-[#120722]/90 backdrop-blur-md p-5 shadow-xl transition-all hover:border-purple-500/40">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-black text-sm sm:text-base lg:text-lg text-white flex items-center gap-2">
                  <span className="text-blue-400">📸</span> 1. Foto da Peça (Base)
                </h3>
                {productPhotoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      setProductPhotoUrl(null);
                      setProductPhotoName('');
                    }}
                    className="text-[11px] lg:text-sm text-zinc-400 hover:text-pink-400 flex items-center gap-1 font-semibold cursor-pointer"
                  >
                    <Trash2 className="size-3.5" />
                    <span>Remover foto</span>
                  </button>
                )}
              </div>

              {/* ÁREA DE DROPZONE / UPLOAD (CONFORME A FOTO) */}
              <div
                onClick={() => productUploadRef.current?.click()}
                className="group relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-purple-600/40 bg-[#160a2c]/60 p-6 transition-all hover:border-pink-500/70 hover:bg-[#1f0e3a]/70 cursor-pointer min-h-[160px]"
              >
                {productPhotoUrl ? (
                  <div className="flex items-center gap-4 w-full">
                    <img
                      src={productPhotoUrl}
                      alt="Foto do produto enviada"
                      className="size-24 rounded-lg object-contain bg-black/40 border border-purple-500/40 shadow-md p-1"
                    />
                    <div className="text-left flex-1 min-w-0">
                      <div className="inline-flex items-center gap-1 text-[10px] lg:text-sm font-bold uppercase tracking-wider text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded-full mb-1 border border-emerald-500/30">
                        <Check className="size-3" /> Foto do produto pronta
                      </div>
                      <div className="text-xs lg:text-sm font-bold text-white truncate">{productPhotoName || 'Foto da sua peça'}</div>
                      <div className="text-[11px] lg:text-sm text-pink-400 font-semibold mt-1 group-hover:underline">
                        Clique para trocar por outra foto
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <Upload className="size-7 text-purple-400 group-hover:text-pink-400 transition-colors mb-2" />
                    <span className="text-xs sm:text-sm lg:text-base font-bold text-zinc-300 group-hover:text-white transition-colors">
                      Enviar foto da bolsa/necessaire
                    </span>
                    <span className="text-[11px] lg:text-sm text-zinc-500 mt-1">
                      Envie a foto real do seu produto para manter o mesmo formato
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* CARD 2: PERSONALIZAÇÃO (ESTAMPA, ZÍPER E ALÇA) */}
            <div className="rounded-2xl border border-purple-500/25 bg-[#120722]/90 backdrop-blur-md p-5 shadow-xl transition-all hover:border-purple-500/40">
              <h3 className="font-black text-sm sm:text-base lg:text-lg text-white flex items-center gap-2 mb-3.5">
                <span className="text-pink-400">🖼️</span> 2. Personalização
              </h3>

              {/* LINHA COM OS 3 BOTÕES EM QUADRADO (EXATAMENTE COMO NA FOTO) */}
              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                
                {/* 1. QUADRADO: ESTAMPA */}
                <div className="flex flex-col items-center">
                  <div
                    onClick={() => patternUploadRef.current?.click()}
                    className="relative size-24 sm:size-28 rounded-xl border-2 border-dashed border-purple-500/40 bg-[#160a2c]/80 flex flex-col items-center justify-center p-2 text-center cursor-pointer transition-all hover:border-pink-500/80 hover:bg-[#230f40] overflow-hidden group shadow-md"
                    title="Enviar sua estampa"
                  >
                    {patternUrl ? (
                      <div className="relative size-full flex items-center justify-center">
                        <img
                          src={patternUrl}
                          alt="Estampa enviada"
                          className="size-full object-cover rounded-lg"
                        />
                        <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-[10px] font-bold text-white">
                          Trocar
                        </div>
                      </div>
                    ) : (
                      <>
                        <Upload className="size-5 text-purple-400 group-hover:text-pink-400 transition-colors mb-1.5" />
                        <span className="text-[11px] font-bold text-zinc-300">Estampa</span>
                      </>
                    )}
                  </div>
                  <span className="text-[10px] lg:text-sm text-zinc-400 mt-2 truncate max-w-full text-center">
                    {patternName || 'Enviar estampa'}
                  </span>
                </div>

                {/* 2. QUADRADO: ZÍPER COM QUADRADO PRETO E CÓDIGO HEX (CONFORME A FOTO) */}
                <div className="flex flex-col items-center">
                  <div
                    onClick={() => setIsZipperPickerOpen(true)}
                    className="relative size-24 sm:size-28 rounded-xl border border-purple-500/30 bg-[#160a2c]/80 flex flex-col items-center justify-center p-2 text-center cursor-pointer transition-all hover:border-pink-500/80 hover:bg-[#230f40] shadow-md group"
                    title="Clique para escolher a cor do zíper"
                  >
                    <div className="text-[10px] lg:text-sm font-extrabold text-purple-300 uppercase tracking-wider mb-1.5">
                      ZÍPER
                    </div>
                    <div
                      className="size-10 sm:size-11 rounded-lg border border-white/20 shadow-inner transition-transform group-hover:scale-105"
                      style={{ backgroundColor: zipperColor }}
                    />
                    <div className="text-[10px] lg:text-sm font-mono font-bold text-zinc-400 mt-1.5 uppercase">
                      {zipperColor}
                    </div>
                  </div>
                  <span className="text-[10px] lg:text-sm text-zinc-400 mt-2 font-medium">{zipperName}</span>
                </div>

                {/* 3. QUADRADO: ALÇA COM QUADRADO PRETO E CÓDIGO HEX (CONFORME A FOTO) */}
                <div className="flex flex-col items-center">
                  <div
                    onClick={() => setIsStrapPickerOpen(true)}
                    className="relative size-24 sm:size-28 rounded-xl border border-purple-500/30 bg-[#160a2c]/80 flex flex-col items-center justify-center p-2 text-center cursor-pointer transition-all hover:border-pink-500/80 hover:bg-[#230f40] shadow-md group"
                    title="Clique para escolher a cor da alça"
                  >
                    <div className="text-[10px] lg:text-sm font-extrabold text-purple-300 uppercase tracking-wider mb-1.5">
                      ALÇA
                    </div>
                    <div
                      className="size-10 sm:size-11 rounded-lg border border-white/20 shadow-inner transition-transform group-hover:scale-105"
                      style={{ backgroundColor: strapColor }}
                    />
                    <div className="text-[10px] lg:text-sm font-mono font-bold text-zinc-400 mt-1.5 uppercase">
                      {strapColor}
                    </div>
                  </div>
                  <span className="text-[10px] lg:text-sm text-zinc-400 mt-2 font-medium">{strapName}</span>
                </div>

              </div>

              {/* BOTÃO GRANDE: GERAR PEÇA CUSTOMIZADA (CONFORME A FOTO) */}
              <div className="mt-5">
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={isGenerating || !productPhotoUrl || !patternUrl}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-pink-600 to-pink-500 py-3.5 px-6 font-black text-sm md:text-base lg:text-lg uppercase tracking-wider text-white shadow-[0_0_22px_rgba(236,72,153,0.5)] transition-all hover:brightness-110 hover:shadow-[0_0_30px_rgba(236,72,153,0.7)] cursor-pointer disabled:opacity-50"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="size-5 animate-spin" />
                      <span>{generationStage || 'Processando com realismo...'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="size-5" />
                      <span>Gerar Peça Customizada</span>
                    </>
                  )}
                </button>
              </div>

            </div>

          </div>

          {/* ======================================================== */}
          {/* COLUNA DIREITA: RESULTADO FINAL (CONFORME A FOTO)        */}
          {/* ======================================================== */}
          <div className="w-full">
            <div className="rounded-2xl border border-purple-500/25 bg-[#120722]/90 backdrop-blur-md p-5 shadow-xl transition-all hover:border-purple-500/40 flex flex-col">
              
              <div className="flex items-center justify-between mb-3.5">
                <h3 className="font-black text-sm sm:text-base lg:text-lg text-white flex items-center gap-2">
                  <span className="text-emerald-400">🟢</span> Resultado Final
                </h3>
                {resultMockupUrl && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsHdModalOpen(true)}
                      className="flex items-center gap-1 rounded-lg border border-purple-500/30 bg-[#1c0c33] px-2.5 py-1 text-xs lg:text-sm font-bold text-zinc-300 hover:text-white hover:border-pink-500/50 cursor-pointer transition-all"
                      title="Visualização HD imersiva"
                    >
                      <Eye className="size-3.5 text-pink-400" />
                      <span>HD</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopy}
                      className="p-1 rounded-lg border border-purple-500/30 bg-[#1c0c33] text-zinc-300 hover:text-white cursor-pointer"
                      title="Copiar imagem"
                    >
                      {copied ? <Check className="size-4 text-emerald-400" /> : <Copy className="size-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="flex items-center gap-1 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 px-3 py-1 text-xs lg:text-sm font-bold text-white shadow-md hover:brightness-110 cursor-pointer"
                      title="Baixar foto PNG em alta resolução"
                    >
                      <Download className="size-3.5" />
                      <span>Baixar</span>
                    </button>
                  </div>
                )}
              </div>

              {/* ÁREA DE EXIBIÇÃO DA FOTO FINAL (CONFORME A FOTO) */}
              <div className="relative w-full aspect-[4/3] rounded-xl border border-purple-800/40 bg-[#0c0517] overflow-hidden flex items-center justify-center shadow-inner group">
                {isGenerating ? (
                  <div className="flex flex-col items-center justify-center p-6 text-center text-zinc-300">
                    <div className="size-12 rounded-full border-4 border-pink-500 border-t-transparent animate-spin mb-3 shadow-[0_0_15px_rgba(236,72,153,0.5)]" />
                    <span className="text-sm lg:text-base font-bold text-white">
                      {generationStage || 'Personalizando seu produto...'}
                    </span>
                    <span className="text-xs lg:text-sm text-zinc-400 mt-1 max-w-xs">
                      Aplicando a estampa uniformemente no corpo da bolsa e preservando suas alças e sombras originais.
                    </span>
                  </div>
                ) : resultMockupUrl ? (
                  <>
                    <img
                      src={resultMockupUrl}
                      alt="Resultado da peça customizada"
                      className="size-full object-contain cursor-pointer transition-transform duration-300 group-hover:scale-[1.01]"
                      onClick={() => setIsHdModalOpen(true)}
                    />
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 text-center text-zinc-500">
                    <ImageIcon className="size-16 stroke-[1.2] text-zinc-700 mb-3" />
                    <span className="text-sm lg:text-base font-semibold text-zinc-400">
                      O resultado aparecerá aqui
                    </span>
                    <span className="text-xs lg:text-sm text-zinc-600 mt-1 max-w-xs">
                      Envie a foto do seu produto e a estampa desejada, ajuste as cores e clique em "Gerar Peça Customizada".
                    </span>
                  </div>
                )}
              </div>

              {/* INFORMAÇÕES RESUMIDAS DA PEÇA */}
              {resultMockupUrl && !isGenerating && (
                <div className="mt-3.5 pt-3 border-t border-purple-900/30 flex items-center justify-between text-xs lg:text-sm text-zinc-400">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <span className="size-2 rounded-full" style={{ backgroundColor: zipperColor }} />
                      Zíper: <strong className="text-white">{zipperName}</strong>
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="size-2 rounded-full" style={{ backgroundColor: strapColor }} />
                      Alça: <strong className="text-white">{strapName}</strong>
                    </span>
                  </div>
                  <span className="text-[11px] text-pink-400 font-bold">Mesmo produto mantido</span>
                </div>
              )}

            </div>
          </div>

        </div>

        {/* ======================================================== */}
        {/* CARDS INFORMATIVOS INFERIORES (CONFORME A FOTO)          */}
        {/* ======================================================== */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          
          {/* CARD 1: MAPEAMENTO DE ALÇA (AZUL / ÍNDIGO) */}
          <div className="rounded-xl border border-blue-500/40 bg-[#0d102b]/70 backdrop-blur-sm p-4 shadow-md transition-all hover:border-blue-400/60">
            <h4 className="text-xs lg:text-sm font-black uppercase tracking-wider text-blue-400 mb-1.5 flex items-center gap-1.5">
              <span>MAPEAMENTO DE ALÇA</span>
            </h4>
            <p className="text-xs lg:text-sm leading-relaxed text-zinc-300">
              A IA identifica alças de mão ou de ombro e aplica a cor selecionada mantendo a textura original.
            </p>
          </div>

          {/* CARD 2: ZÍPER & ACABAMENTOS (ROXO / LILÁS) */}
          <div className="rounded-xl border border-purple-500/40 bg-[#170a2a]/70 backdrop-blur-sm p-4 shadow-md transition-all hover:border-purple-400/60">
            <h4 className="text-xs lg:text-sm font-black uppercase tracking-wider text-purple-400 mb-1.5 flex items-center gap-1.5">
              <span>ZÍPER & ACABAMENTOS</span>
            </h4>
            <p className="text-xs lg:text-sm leading-relaxed text-zinc-300">
              Agora você pode combinar a cor do zíper com a alça ou criar contrastes criativos.
            </p>
          </div>

          {/* CARD 3: VISUALIZAÇÃO HD (AMBER / DOURADO) */}
          <div
            onClick={() => resultMockupUrl && setIsHdModalOpen(true)}
            className={`rounded-xl border border-amber-500/40 bg-[#1e1509]/70 backdrop-blur-sm p-4 shadow-md transition-all hover:border-amber-400/60 ${
              resultMockupUrl ? 'cursor-pointer' : ''
            }`}
          >
            <h4 className="text-xs lg:text-sm font-black uppercase tracking-wider text-amber-400 mb-1.5 flex items-center gap-1.5">
              <span>VISUALIZAÇÃO HD</span>
            </h4>
            <p className="text-xs lg:text-sm leading-relaxed text-zinc-300">
              Clique no olho para uma visão imersiva. Ideal para aprovação rápida de protótipos.
            </p>
          </div>

        </div>
      </main>

      {/* ======================================================== */}
      {/* MODAL: SELETOR DE COR DO ZÍPER                           */}
      {/* ======================================================== */}
      {isZipperPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-md rounded-2xl border border-purple-500/40 bg-[#140827] p-5 shadow-2xl text-white">
            <div className="flex items-center justify-between pb-3 border-b border-purple-900/40 mb-4">
              <h3 className="text-base lg:text-lg font-bold text-white flex items-center gap-2">
                <span className="size-4 rounded-full" style={{ backgroundColor: zipperColor }} />
                Cor do Zíper
              </h3>
              <button
                type="button"
                onClick={() => setIsZipperPickerOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Input livre e hex */}
            <div className="flex items-center gap-3 bg-[#1e0c3a] p-3 rounded-xl border border-purple-500/30 mb-4">
              <input
                type="color"
                value={zipperColor}
                onChange={(e) => {
                  setZipperColor(e.target.value);
                  setZipperName(e.target.value.toUpperCase());
                }}
                className="size-10 rounded-lg cursor-pointer bg-transparent border-0"
              />
              <div className="flex-1">
                <div className="text-[11px] lg:text-sm text-zinc-400">Código Hexadecimal:</div>
                <input
                  type="text"
                  value={zipperColor}
                  onChange={(e) => {
                    setZipperColor(e.target.value);
                    setZipperName(e.target.value.toUpperCase());
                  }}
                  className="font-mono text-sm lg:text-base font-bold uppercase text-white bg-transparent border-b border-purple-500/50 w-full focus:outline-none focus:border-pink-500"
                />
              </div>
            </div>

            {/* Paleta rápida de cores de zíper */}
            <div className="text-[11px] lg:text-sm font-bold text-purple-300 uppercase tracking-wider mb-2">
              Cores populares de zíperes:
            </div>
            <div className="grid grid-cols-4 gap-2">
              {ZIPPER_COLOR_PRESETS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => {
                    setZipperColor(c.hex);
                    setZipperName(c.name);
                    setIsZipperPickerOpen(false);
                  }}
                  className={`flex flex-col items-center gap-1 p-2 rounded-xl border text-center transition-all cursor-pointer ${
                    zipperColor.toLowerCase() === c.hex.toLowerCase()
                      ? 'border-pink-500 bg-pink-500/20'
                      : 'border-purple-800/40 bg-[#1b0a33] hover:border-purple-500/60'
                  }`}
                >
                  <span
                    className="size-7 rounded-lg border border-white/20 shadow-sm"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span className="text-[9px] truncate w-full text-zinc-300">{c.name}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsZipperPickerOpen(false)}
              className="w-full mt-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-xs lg:text-sm font-bold text-white uppercase tracking-wider cursor-pointer hover:brightness-110"
            >
              Confirmar Cor do Zíper
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: SELETOR DE COR DA ALÇA                            */}
      {/* ======================================================== */}
      {isStrapPickerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-md rounded-2xl border border-purple-500/40 bg-[#140827] p-5 shadow-2xl text-white">
            <div className="flex items-center justify-between pb-3 border-b border-purple-900/40 mb-4">
              <h3 className="text-base lg:text-lg font-bold text-white flex items-center gap-2">
                <span className="size-4 rounded-full" style={{ backgroundColor: strapColor }} />
                Cor da Alça (Couro / Tecido)
              </h3>
              <button
                type="button"
                onClick={() => setIsStrapPickerOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X className="size-5" />
              </button>
            </div>

            {/* Input livre e hex */}
            <div className="flex items-center gap-3 bg-[#1e0c3a] p-3 rounded-xl border border-purple-500/30 mb-4">
              <input
                type="color"
                value={strapColor}
                onChange={(e) => {
                  setStrapColor(e.target.value);
                  setStrapName(e.target.value.toUpperCase());
                }}
                className="size-10 rounded-lg cursor-pointer bg-transparent border-0"
              />
              <div className="flex-1">
                <div className="text-[11px] lg:text-sm text-zinc-400">Código Hexadecimal:</div>
                <input
                  type="text"
                  value={strapColor}
                  onChange={(e) => {
                    setStrapColor(e.target.value);
                    setStrapName(e.target.value.toUpperCase());
                  }}
                  className="font-mono text-sm lg:text-base font-bold uppercase text-white bg-transparent border-b border-purple-500/50 w-full focus:outline-none focus:border-pink-500"
                />
              </div>
            </div>

            {/* Paleta rápida de cores de alça */}
            <div className="text-[11px] lg:text-sm font-bold text-purple-300 uppercase tracking-wider mb-2">
              Cores populares de alças:
            </div>
            <div className="grid grid-cols-4 gap-2">
              {STRAP_COLOR_PRESETS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => {
                    setStrapColor(c.hex);
                    setStrapName(c.name);
                    setIsStrapPickerOpen(false);
                  }}
                  className={`flex flex-col items-center gap-1 p-2 rounded-xl border text-center transition-all cursor-pointer ${
                    strapColor.toLowerCase() === c.hex.toLowerCase()
                      ? 'border-pink-500 bg-pink-500/20'
                      : 'border-purple-800/40 bg-[#1b0a33] hover:border-purple-500/60'
                  }`}
                >
                  <span
                    className="size-7 rounded-lg border border-white/20 shadow-sm"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span className="text-[9px] truncate w-full text-zinc-300">{c.name}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsStrapPickerOpen(false)}
              className="w-full mt-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 text-xs lg:text-sm font-bold text-white uppercase tracking-wider cursor-pointer hover:brightness-110"
            >
              Confirmar Cor da Alça
            </button>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL: VISUALIZAÇÃO HD IMERSIVA                          */}
      {/* ======================================================== */}
      {isHdModalOpen && resultMockupUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-md p-4">
          <div className="relative max-w-5xl w-full flex flex-col items-center">
            <div className="absolute top-2 right-2 z-10 flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 px-4 py-2 text-xs font-bold text-white shadow-lg cursor-pointer hover:brightness-110 lg:text-sm"
              >
                <Download className="size-4" />
                <span>Baixar Foto HD</span>
              </button>
              <button
                type="button"
                onClick={() => setIsHdModalOpen(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer transition-all"
              >
                <X className="size-6" />
              </button>
            </div>

            <img
              src={resultMockupUrl}
              alt="Visualização HD da Peça Customizada"
              className="max-h-[85vh] w-auto max-w-full rounded-2xl object-contain shadow-2xl border border-purple-500/30"
            />
            <div className="mt-3 text-center text-xs lg:text-sm text-zinc-400 font-medium">
              Mockup em alta definição gerado com IA da Wise Magic
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

export default MockupNecessaireApp;
