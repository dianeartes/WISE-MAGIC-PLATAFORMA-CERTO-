import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  QrCode,
  Copy,
  Check,
  ExternalLink,
  X,
  Store,
  Share2,
  ShieldCheck,
  Sparkles,
  Edit3,
  Save,
  CheckCircle,
  Zap,
  Globe,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { ArtisanProfile } from '../types';
import { api, setActiveArtisanId } from '../api';

interface StoreQrModalProps {
  profile: ArtisanProfile | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenStorefront: () => void;
  onUpdateProfile?: (updated: Partial<ArtisanProfile>) => Promise<void>;
}

export const StoreQrModal: React.FC<StoreQrModalProps> = ({
  profile,
  isOpen,
  onClose,
  onOpenStorefront,
  onUpdateProfile,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [isEditingSlug, setIsEditingSlug] = useState(false);
  const [customSlug, setCustomSlug] = useState('');
  const [savingSlug, setSavingSlug] = useState(false);
  const [slugSavedMsg, setSlugSavedMsg] = useState(false);

  // Short URL state (TinyURL)
  const [shortUrl, setShortUrl] = useState('');
  const [isShortening, setIsShortening] = useState(false);

  // Helper to slugify text for clean short URLs
  const slugify = (text: string) =>
    (text || '')
      .toString()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

  // Name of the store as a clean slug
  const storeNameSlug = slugify(profile?.name || 'atelie');
  const artisanNameSlug = slugify(profile?.artisanName || 'diane-arts');

  // Currently active slug
  const activeSlug = profile?.slug || storeNameSlug;

  useEffect(() => {
    if (profile?.slug) {
      setCustomSlug(profile.slug);
    } else {
      setCustomSlug(storeNameSlug);
    }
  }, [profile?.slug, storeNameSlug]);

  const baseUrl = window.location.origin;
  const storeUrl = `${baseUrl}/?loja=${activeSlug}`;

  useEffect(() => {
    if (isOpen && canvasRef.current) {
      QRCode.toCanvas(
        canvasRef.current,
        shortUrl || storeUrl,
        {
          width: 220,
          margin: 2,
          color: {
            dark: '#21072F',
            light: '#FAF7F2',
          },
        },
        (error) => {
          if (error) console.error('Error generating QR code:', error);
        }
      );
    }
  }, [isOpen, storeUrl, shortUrl]);

  if (!isOpen) return null;

  const handleCopy = (textToCopy?: string) => {
    const text = textToCopy || shortUrl || storeUrl;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleGenerateShortUrl = async () => {
    try {
      setIsShortening(true);
      const res = await api.shortenUrl(storeUrl);
      if (res && res.startsWith('http')) {
        setShortUrl(res);
        navigator.clipboard.writeText(res);
        setCopied(true);
        setTimeout(() => setCopied(false), 3000);
      }
    } catch (e) {
      console.error('Error generating short url:', e);
    } finally {
      setIsShortening(false);
    }
  };

  const handleApplySlug = async (newSlug: string) => {
    const clean = slugify(newSlug);
    if (!clean) return;
    try {
      setSavingSlug(true);
      if (onUpdateProfile) {
        await onUpdateProfile({ slug: clean });
      }
      setCustomSlug(clean);
      setIsEditingSlug(false);
      setShortUrl(''); // Reset short url when slug changes
      setSlugSavedMsg(true);
      setTimeout(() => setSlugSavedMsg(false), 2500);
    } catch (err) {
      console.error('Error saving slug:', err);
    } finally {
      setSavingSlug(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-5 animate-in fade-in overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Container com Fundo Creme Acolhedor e Bordas Refinadas */}
      <div className="bg-[#FAF7F2] rounded-3xl max-w-lg w-full p-5 sm:p-8 shadow-2xl border border-[#E8DEC8] animate-in fade-in zoom-in-95 relative text-stone-800 my-6 sm:my-10">
        {/* Botão de Fechar fixo no topo direito */}
        <div className="flex justify-end sticky top-0 z-30 -mr-2 -mt-2 mb-1">
          <button
            onClick={onClose}
            className="p-2.5 rounded-full bg-white hover:bg-stone-100 text-stone-700 hover:text-stone-900 shadow-md border border-stone-200 transition cursor-pointer flex items-center justify-center"
            aria-label="Fechar modal"
            title="Fechar (X)"
          >
            <X className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
          </button>
        </div>

        <div className="text-center mb-5">
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] text-white flex items-center justify-center mx-auto mb-3 shadow-md">
            <Store className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>
          <h3 className="font-serif font-black text-2xl sm:text-3xl text-[#310B48]">
            Sua Vitrine Online Exclusiva
          </h3>
          <p className="text-sm sm:text-base text-stone-600 mt-1 max-w-md mx-auto leading-relaxed">
            Compartilhe seu catálogo profissional no WhatsApp, Instagram e cartões com o nome do seu ateliê!
          </p>
        </div>

        {/* QR Code Canvas Card com Fundo Creme Suave */}
        <div className="bg-[#FFFDF9] p-4 sm:p-5 rounded-2xl border border-[#E8DEC8] flex flex-col items-center justify-center mb-4 shadow-xs">
          <div className="p-3 bg-white rounded-2xl shadow-sm border border-[#E8DEC8]">
            <canvas ref={canvasRef} className="rounded-xl max-w-full" />
          </div>
          <span className="text-xs sm:text-sm font-bold text-[#7219B6] mt-2.5 flex items-center gap-1.5">
            <QrCode className="w-4 h-4 text-[#E615A8]" />
            Aponte a câmera do celular para testar sua vitrine
          </span>
        </div>

        {/* SEÇÃO PRINCIPAL: DESTAQUE DO NOME DO ATELIÊ NO LINK */}
        <div className="space-y-3.5 mb-5">
          {/* Card de Nome da Loja e Identificador */}
          <div className="p-4 rounded-2xl bg-[#FFFDF9] border-2 border-[#7219B6]/25 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[#7219B6] flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#E615A8]" />
                Nome da sua Loja no Link
              </span>
              <span className="text-xs font-black text-white bg-gradient-to-r from-[#7219B6] to-[#E615A8] px-2.5 py-0.5 rounded-full shadow-xs">
                {profile?.name || 'Seu Ateliê'}
              </span>
            </div>

            {/* Opções de Nome do Link para a Artesã Escolher com 1 Clique */}
            <div className="pt-1">
              <label className="text-xs font-bold text-stone-600 block mb-1.5">
                Escolha o nome que você quer que apareça no link:
              </label>
              <div className="flex flex-wrap gap-2">
                {/* Opção 1: Nome da Loja */}
                <button
                  type="button"
                  onClick={() => handleApplySlug(storeNameSlug)}
                  className={`text-xs px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                    activeSlug === storeNameSlug
                      ? 'bg-[#7219B6] text-white border-[#7219B6] shadow-xs'
                      : 'bg-white text-stone-700 border-[#D5C7B0] hover:bg-stone-50'
                  }`}
                >
                  <Store className="w-3.5 h-3.5" />
                  <span>Com Nome da Loja ({storeNameSlug})</span>
                  {activeSlug === storeNameSlug && <Check className="w-3.5 h-3.5 text-white" />}
                </button>

                {/* Opção 2: Nome da Artesã */}
                {artisanNameSlug && artisanNameSlug !== storeNameSlug && (
                  <button
                    type="button"
                    onClick={() => handleApplySlug(artisanNameSlug)}
                    className={`text-xs px-3 py-1.5 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                      activeSlug === artisanNameSlug
                        ? 'bg-[#7219B6] text-white border-[#7219B6] shadow-xs'
                        : 'bg-white text-stone-700 border-[#D5C7B0] hover:bg-stone-50'
                    }`}
                  >
                    <span>Com Nome Pessoal ({artisanNameSlug})</span>
                    {activeSlug === artisanNameSlug && <Check className="w-3.5 h-3.5 text-white" />}
                  </button>
                )}

                {/* Botão de Personalizar Manualmente */}
                <button
                  type="button"
                  onClick={() => setIsEditingSlug(!isEditingSlug)}
                  className="text-xs px-2.5 py-1.5 rounded-xl font-bold text-[#7219B6] hover:bg-[#F2E5FF] transition flex items-center gap-1 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isEditingSlug ? 'Fechar Edição' : 'Digitar Outro Nome'}</span>
                </button>
              </div>

              {/* Campo para digitar slug personalizado */}
              {isEditingSlug && (
                <div className="mt-3 p-3 bg-white rounded-xl border border-[#D5C7B0] space-y-2">
                  <label className="text-xs font-bold text-stone-700 block">
                    Digite o nome que você quer no link:
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={customSlug}
                      onChange={(e) => setCustomSlug(slugify(e.target.value))}
                      placeholder="ex: diane-atelie"
                      className="flex-1 text-sm font-mono font-bold px-3 py-2 rounded-lg border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 outline-none focus:ring-2 focus:ring-[#7219B6]"
                    />
                    <button
                      type="button"
                      disabled={savingSlug || !customSlug.trim()}
                      onClick={() => handleApplySlug(customSlug)}
                      className="px-4 py-2 rounded-lg bg-[#7219B6] hover:bg-[#5b1392] text-white text-xs font-black flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingSlug ? 'Salvando...' : 'Salvar'}</span>
                    </button>
                  </div>
                  <span className="text-[11px] text-stone-500 block">
                    Apenas letras minúsculas e números sem espaços ou acentos.
                  </span>
                </div>
              )}

              {slugSavedMsg && (
                <p className="text-xs text-emerald-700 font-bold mt-2 flex items-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                  Nome da sua loja atualizado no link com sucesso!
                </p>
              )}
            </div>

            {/* SEÇÃO DO LINK ENCURTADO AUTOMÁTICO */}
            {shortUrl && (
              <div className="p-3 rounded-xl bg-purple-50 border border-purple-200 space-y-1">
                <span className="text-xs font-bold text-[#7219B6] flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                  Link Encurtado Pronto para WhatsApp / Instagram:
                </span>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-black text-sm text-purple-950 select-all">
                    {shortUrl}
                  </span>
                  <button
                    onClick={() => handleCopy(shortUrl)}
                    className="px-3 py-1 bg-[#7219B6] text-white text-xs font-bold rounded-lg hover:bg-[#5b1392] cursor-pointer"
                  >
                    Copiar
                  </button>
                </div>
              </div>
            )}

            {/* Visualização Completa do Link */}
            <div className="pt-2 border-t border-[#E8DEC8]">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-stone-700 flex items-center gap-1">
                  <span>Link da sua Vitrine Online:</span>
                </label>
                <span className="text-[11px] font-bold text-[#E615A8]">
                  Identificador da sua loja destacado no final 👇
                </span>
              </div>

              <div
                onClick={() => handleCopy()}
                title="Clique aqui para copiar o link completo"
                className="p-3 rounded-xl bg-white border border-[#D5C7B0] hover:border-[#7219B6] cursor-pointer transition text-xs sm:text-sm font-mono break-all leading-relaxed shadow-2xs group"
              >
                <span className="text-stone-400 select-all">{baseUrl}/</span>
                <span className="bg-[#7219B6] text-white font-black px-1.5 py-0.5 rounded shadow-xs select-all text-sm sm:text-base">
                  ?loja={activeSlug}
                </span>
              </div>
            </div>
          </div>

          {/* Botões de Ação Principal */}
          <div className="flex flex-col sm:flex-row gap-2">
            <button
              onClick={() => handleCopy()}
              className="flex-1 flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] hover:opacity-95 text-white text-sm sm:text-base font-black transition shadow-md cursor-pointer"
            >
              {copied ? <Check className="w-5 h-5 text-white" /> : <Copy className="w-5 h-5" />}
              <span>{copied ? 'Link Copiado! ✨' : 'Copiar Link da Loja'}</span>
            </button>

            <button
              onClick={handleGenerateShortUrl}
              disabled={isShortening}
              className="flex items-center justify-center gap-1.5 py-3.5 px-4 rounded-2xl border-2 border-[#7219B6] bg-white hover:bg-[#FAF7F2] text-[#7219B6] font-black text-sm transition cursor-pointer shrink-0 disabled:opacity-50"
              title="Cria um link bem curtinho para WhatsApp"
            >
              {isShortening ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Encurtando...</span>
                </>
              ) : (
                <>
                  <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
                  <span>Gerar Link Curto</span>
                </>
              )}
            </button>
          </div>

          {/* Botões de Ação Secundária */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={() => {
                onClose();
                onOpenStorefront();
              }}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#310B48] hover:bg-[#21072F] text-white text-sm font-black transition shadow-xs cursor-pointer"
            >
              <ExternalLink className="w-4 h-4 text-[#BA66F2]" />
              <span>Abrir Vitrine Agora</span>
            </button>

            <button
              onClick={() => handleCopy()}
              className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-[#D5C7B0] hover:bg-white text-stone-800 text-sm font-bold transition cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-[#7219B6]" />
              <span>{copied ? 'Copiado!' : 'Compartilhar Link'}</span>
            </button>
          </div>
        </div>

        {/* GUIA DIDÁTICO: COMO COLOCAR O NOME DO ATELIÊ EM 1º LUGAR */}
        <div className="p-4 rounded-2xl bg-[#E8F5E9] border border-emerald-300/80 space-y-1.5 text-left">
          <div className="flex items-center gap-2 text-emerald-950 font-black text-xs sm:text-sm">
            <Globe className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Como ter o nome do seu ateliê em 1º lugar na internet:</span>
          </div>
          <p className="text-[11px] sm:text-xs text-emerald-900 leading-relaxed">
            • <strong>Domínio Próprio Oficial:</strong> Você pode registrar um endereço como <strong>www.ateliecosturas.com.br</strong> no Registro.br por R$ 40/ano para sua loja oficial.<br />
            • <strong>No Instagram & WhatsApp:</strong> Use o botão <em>Gerar Link Curto</em> acima ou coloque no Linktree (<strong>linktr.ee/ateliecosturas</strong>) para divulgar com elegância sem mostrar links compridos!
          </p>
        </div>

        {/* Botão de Fechar no rodapé */}
        <div className="pt-2">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-2xl bg-[#EFE8D8] hover:bg-[#E4DCBA] text-stone-800 font-bold text-sm transition cursor-pointer flex items-center justify-center gap-2 border border-[#D5C7B0]"
          >
            <X className="w-4 h-4 stroke-[2.5]" />
            <span>Fechar Janela</span>
          </button>
        </div>
      </div>
    </div>
  );
};
