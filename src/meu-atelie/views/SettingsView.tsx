import React, { useState, useRef, useEffect } from 'react';
import { ArtisanProfile, StoreTheme, StoreBanner } from '../types';
import {
  Settings,
  Bell,
  Store,
  Save,
  Check,
  Clock,
  ArrowRightLeft,
  Upload,
  Trash2,
  Image as ImageIcon,
  Instagram,
  Phone,
  Mail,
  MapPin,
  Sparkles,
  Palette,
  RotateCcw,
  Smartphone,
  Monitor,
  CheckCircle2,
  HelpCircle,
  Type,
  Plus,
} from 'lucide-react';
import { getActiveArtisanId } from '../api';
import { PRESET_THEMES, DEFAULT_THEME, COLOR_ELEMENTS } from '../components/StoreCustomizerModal';
import { formatPhone } from '../utils/phoneMask';

interface SettingsViewProps {
  profile: ArtisanProfile | null;
  onUpdateProfile: (profile: Partial<ArtisanProfile>) => Promise<void>;
  onArtisanChanged: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  onUpdateProfile,
  onArtisanChanged,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const desktopBannerRef = useRef<HTMLInputElement | null>(null);
  const mobileBannerRef = useRef<HTMLInputElement | null>(null);

  // Profile data
  const [name, setName] = useState(profile?.name || '');
  const [artisanName, setArtisanName] = useState(profile?.artisanName || '');
  const [slug, setSlug] = useState(profile?.slug || 'diane-artes');
  const [logo, setLogo] = useState(profile?.logo || '');
  const [banner, setBanner] = useState(profile?.banner || '');
  const [mobileBanner, setMobileBanner] = useState(profile?.mobileBanner || '');
  const [bannerTagline, setBannerTagline] = useState(profile?.bannerTagline || '');
  const [banners, setBanners] = useState<StoreBanner[]>(profile?.banners || []);
  const [fontSizePreference, setFontSizePreference] = useState<'normal' | 'large' | 'xlarge'>(
    profile?.fontSizePreference || 'large'
  );
  const [tagline, setTagline] = useState(profile?.tagline || '');
  const [phone, setPhone] = useState(formatPhone(profile?.phone || ''));
  const [instagram, setInstagram] = useState(profile?.instagram || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [address, setAddress] = useState(profile?.address || '');
  const [deliveryInfo, setDeliveryInfo] = useState(
    profile?.deliveryInfo || 'Retirada no ateliê ou entrega via motoboy / correios.'
  );
  const [pixKey, setPixKey] = useState(profile?.pixKey || '');

  // Theme / Colors
  const [storeTheme, setStoreTheme] = useState<StoreTheme>(
    profile?.storeTheme || DEFAULT_THEME
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>('rosa-lilas');

  // Reminders
  const [reminderDaysBefore, setReminderDaysBefore] = useState<number>(
    profile?.reminderDaysBefore || 2
  );

  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setArtisanName(profile.artisanName || '');
      setSlug(profile.slug || 'diane-artes');
      setLogo(profile.logo || '');
      setBanner(profile.banner || '');
      setMobileBanner(profile.mobileBanner || '');
      setBannerTagline(profile.bannerTagline || '');
      setTagline(profile.tagline || profile.bannerTagline || '');
      setBanners(profile.banners || []);
      setFontSizePreference(profile.fontSizePreference || 'large');
      setPhone(formatPhone(profile.phone || ''));
      setInstagram(profile.instagram || '');
      setEmail(profile.email || '');
      setBio(profile.bio || '');
      setAddress(profile.address || '');
      setDeliveryInfo(profile.deliveryInfo || 'Retirada no ateliê ou entrega via motoboy / correios.');
      setPixKey(profile.pixKey || '');
      setReminderDaysBefore(profile.reminderDaysBefore || 2);
      if (profile.storeTheme) {
        setStoreTheme(profile.storeTheme);
      }
    }
  }, [profile]);

  // File upload for artisan logo (500x500px, PNG, JPG, WebP)
  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      return;
    }

    try {
      const dataUrl = await compressImageFile(file, 500, 500, 0.85);
      if (dataUrl) {
        setLogo(dataUrl);
        await onUpdateProfile({ logo: dataUrl });
        setSavedSuccess(true);
        setTimeout(() => setSavedSuccess(false), 4000);
      }
    } catch (err) {
      console.error('Error compressing logo in settings:', err);
    } finally {
      e.target.value = '';
    }
  };

  const compressImageFile = (
    file: File,
    maxWidth = 1400,
    maxHeight = 700,
    quality = 0.82
  ): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          if (width > maxWidth || height > maxHeight) {
            if (width / maxWidth > height / maxHeight) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            } else {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve((e.target?.result as string) || '');
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => resolve((e.target?.result as string) || '');
        img.src = (e.target?.result as string) || '';
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  };

  // File upload for Desktop Banner (1400x700px compressed)
  const handleDesktopBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      return;
    }

    try {
      const imgData = await compressImageFile(file, 1400, 700, 0.82);
      if (!imgData) return;
      setBanner(imgData);
      const newMobile = (!mobileBanner || mobileBanner === banner) ? imgData : mobileBanner;
      if (!mobileBanner || mobileBanner === banner) {
        setMobileBanner(imgData);
      }
      const updatedBanners: StoreBanner[] =
        banners.length > 0
          ? banners.map((b, i) =>
              i === 0 ? { ...b, desktop: imgData, mobile: b.mobile || newMobile } : b
            )
          : [
              {
                id: 'banner-1',
                desktop: imgData,
                mobile: newMobile,
                title: name || 'Diane Artes',
                subtitle: bannerTagline || '',
              },
            ];
      setBanners(updatedBanners);
      await onUpdateProfile({
        banner: imgData,
        mobileBanner: newMobile,
        banners: updatedBanners,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (err) {
      console.error('Error compressing desktop banner:', err);
    } finally {
      e.target.value = '';
    }
  };

  // File upload for Mobile Banner (800x1000px compressed)
  const handleMobileBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      return;
    }

    try {
      const imgData = await compressImageFile(file, 800, 1000, 0.82);
      if (!imgData) return;
      setMobileBanner(imgData);
      const updatedBanners: StoreBanner[] =
        banners.length > 0
          ? banners.map((b, i) => (i === 0 ? { ...b, mobile: imgData } : b))
          : [
              {
                id: 'banner-1',
                desktop: banner || imgData,
                mobile: imgData,
                title: name || 'Diane Artes',
                subtitle: bannerTagline || '',
              },
            ];
      setBanners(updatedBanners);
      await onUpdateProfile({
        mobileBanner: imgData,
        banners: updatedBanners,
      });
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 4000);
    } catch (err) {
      console.error('Error compressing mobile banner:', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleDirectSaveBanners = async () => {
    const finalBanners =
      banners.length > 0
        ? banners.map((b, i) =>
            i === 0 ? { ...b, desktop: banner || b.desktop, mobile: mobileBanner || b.mobile } : b
          )
        : banner
        ? [
            {
              id: 'banner-1',
              desktop: banner,
              mobile: mobileBanner || banner,
              title: name || 'Diane Artes',
              subtitle: bannerTagline || '',
            },
          ]
        : [];

    await onUpdateProfile({
      banner,
      mobileBanner,
      bannerTagline,
      banners: finalBanners,
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 4000);
  };

  const handleSelectPreset = (preset: (typeof PRESET_THEMES)[0]) => {
    setSelectedPresetId(preset.id);
    setStoreTheme({ ...preset.theme });
  };

  const handleRestoreDefaultColors = () => {
    setSelectedPresetId('rosa-lilas');
    setStoreTheme({ ...DEFAULT_THEME });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalBanners =
      banners.length > 0
        ? banners.map((b, i) =>
            i === 0 ? { ...b, desktop: banner || b.desktop, mobile: mobileBanner || b.mobile } : b
          )
        : banner
        ? [
            {
              id: 'banner-1',
              desktop: banner,
              mobile: mobileBanner || banner,
              title: name || 'Diane Artes',
              subtitle: bannerTagline || '',
            },
          ]
        : [];

    await onUpdateProfile({
      name,
      artisanName,
      slug: (slug || name || 'diane-artes').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
      logo,
      banner,
      mobileBanner,
      bannerTagline,
      banners: finalBanners,
      fontSizePreference,
      tagline,
      phone,
      instagram,
      email,
      bio,
      address,
      deliveryInfo,
      deliveryOptions: profile?.deliveryOptions,
      pixKey,
      reminderDaysBefore: Number(reminderDaysBefore),
      primaryColor: storeTheme.primaryColor,
      storeTheme,
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto animate-in fade-in duration-150 pb-12">
      <div>
        <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#310B48] tracking-tight">
          Configurações & Identidade do Ateliê
        </h1>
        <p className="text-xs sm:text-sm text-stone-600 mt-1">
          Personalize as informações da sua marca, banners, logomarca e cores da sua loja virtual de forma simples e direta.
        </p>
      </div>

      {/* GUIA DE MEDIDAS DAS IMAGENS (CLARO, VISÍVEL E DIRETO) */}
      <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-r from-[#21072F] via-[#310B48] to-[#7219B6] text-white shadow-xl border border-[#BA66F2]/30 relative overflow-hidden">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center shrink-0 border border-white/20">
            <ImageIcon className="w-6 h-6 text-[#E615A8]" />
          </div>
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-wider uppercase text-[#BA66F2] bg-white/10 px-2.5 py-0.5 rounded-full">
                Guia Rápido de Medidas
              </span>
              <span className="text-xs text-white/70">Para não distorcer nem cortar nada</span>
            </div>
            <h2 className="font-serif font-black text-lg text-white">
              Tamanhos Recomendados das Imagens da sua Loja
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 pt-2 text-xs">
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15">
                <span className="text-[10px] text-[#BA66F2] font-black uppercase block">Logomarca</span>
                <span className="font-mono font-bold text-sm text-white">500 × 500 px</span>
                <span className="text-[10px] text-white/70 block mt-0.5">Quadrada (PNG transparente)</span>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15">
                <span className="text-[10px] text-[#BA66F2] font-black uppercase block">Banner Computador</span>
                <span className="font-mono font-bold text-sm text-white">1920 × 600 px</span>
                <span className="text-[10px] text-white/70 block mt-0.5">Panorâmico horizontal</span>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15">
                <span className="text-[10px] text-[#BA66F2] font-black uppercase block">Banner Celular</span>
                <span className="font-mono font-bold text-sm text-white">750 × 900 px</span>
                <span className="text-[10px] text-white/70 block mt-0.5">Vertical para smartphones</span>
              </div>
              <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15">
                <span className="text-[10px] text-[#BA66F2] font-black uppercase block">Fotos dos Produtos</span>
                <span className="font-mono font-bold text-sm text-white">1200 × 1200 px</span>
                <span className="text-[10px] text-white/70 block mt-0.5">Até 5 fotos por peça</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* IDENTIDADE DO MEU ATELIÊ */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/90 shadow-2xs space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] text-white flex items-center justify-center font-bold shadow-xs">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-[#310B48]">
                IDENTIDADE DO MEU ATELIÊ
              </h2>
              <p className="text-xs text-stone-500">
                Seus dados comerciais aparecem na vitrine da cliente, orçamentos, recibos e documentos oficiais.
              </p>
            </div>
          </div>

          {/* Form Fields: Nome comercial, Artesã, Frase, WhatsApp, Instagram */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="font-bold text-stone-700 block mb-1">
                Nome Comercial do Ateliê *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSlug(e.target.value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9_-]/g, '-').replace(/^-+|-+$/g, ''));
                }}
                placeholder="Ex: Diane Artes"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 font-bold text-[#310B48] focus:ring-2 focus:ring-[#7219B6] outline-none"
              />
            </div>

            <div>
              <label className="font-bold text-stone-700 block mb-1">
                Link Curto da Loja Online (?loja=...)
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-'))}
                placeholder="Ex: diane-artes"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 font-mono font-bold text-[#7219B6] focus:ring-2 focus:ring-[#7219B6] outline-none"
              />
            </div>

            <div>
              <label className="font-bold text-stone-700 block mb-1">
                Nome da Artesã Responsável *
              </label>
              <input
                type="text"
                required
                value={artisanName}
                onChange={(e) => setArtisanName(e.target.value)}
                placeholder="Ex: Maria da Silva"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#7219B6] outline-none"
              />
            </div>

            <div>
              <label className="font-bold text-stone-700 block mb-1 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>WhatsApp Comercial (com DDD) *</span>
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(formatPhone(e.target.value, phone))}
                placeholder="(86) 99955-0248"
                maxLength={15}
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 font-mono focus:ring-2 focus:ring-[#7219B6] outline-none"
              />
            </div>

            <div>
              <label className="font-bold text-stone-700 block mb-1 flex items-center gap-1">
                <Instagram className="w-3.5 h-3.5 text-[#E615A8]" />
                <span>Instagram Comercial</span>
              </label>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="Ex: @atelieencanto"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#7219B6] outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-bold text-stone-700 block mb-1">
                Frase de Apresentação da Vitrine (Tagline curta)
              </label>
              <input
                type="text"
                value={bannerTagline || tagline}
                onChange={(e) => {
                  setBannerTagline(e.target.value);
                  setTagline(e.target.value);
                }}
                placeholder="Ex: Peças Exclusivas Feitas à Mão com Amor e Dedicação"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 font-medium text-[#310B48] focus:ring-2 focus:ring-[#7219B6] outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-bold text-stone-700 block mb-1">
                Descrição do Negócio (Apresentação completa)
              </label>
              <textarea
                rows={2}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Conte para a cliente sobre o carinho da sua produção artesanal..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#7219B6] outline-none resize-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="font-bold text-stone-700 block mb-1">
                Informações de Entrega e Retirada *
              </label>
              <input
                type="text"
                value={deliveryInfo}
                onChange={(e) => setDeliveryInfo(e.target.value)}
                placeholder="Ex: Retirada com hora marcada no ateliê ou envio via Correios / Motoboy para todo Brasil"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#7219B6] outline-none"
              />
            </div>

            <div>
              <label className="font-bold text-stone-700 block mb-1">
                Chave Pix para Sinais e Pagamentos
              </label>
              <input
                type="text"
                value={pixKey}
                onChange={(e) => setPixKey(e.target.value)}
                placeholder="Chave Pix (CPF, CNPJ, E-mail ou Celular)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 font-mono text-xs focus:ring-2 focus:ring-[#7219B6] outline-none"
              />
            </div>

            <div>
              <label className="font-bold text-stone-700 block mb-1 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-stone-400" />
                <span>E-mail Comercial (Opcional)</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="contato@atelieencanto.com.br"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#7219B6] outline-none"
              />
            </div>
          </div>
        </div>

        {/* LOGOMARCA E BANNERS (UPLOAD DIRETO COM MEDIDAS EM DESTAQUE) */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/90 shadow-2xs space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-stone-100">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] text-white flex items-center justify-center font-bold shadow-xs">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-[#310B48]">
                Banners e Logomarca do Ateliê
              </h2>
              <p className="text-xs text-stone-500">
                Envie suas imagens para personalizar a vitrine no computador e no celular.
              </p>
            </div>
          </div>

          {/* 1. Logomarca (500x500px) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F2E5FF]/40 border border-[#BA66F2]/30 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="font-bold text-xs text-[#310B48] flex items-center gap-2">
                  <span>Logomarca Própria do Ateliê</span>
                  <span className="text-[11px] font-black text-white bg-[#7219B6] px-2 py-0.5 rounded-full">
                    500 × 500 px
                  </span>
                </label>
                <p className="text-[11px] text-stone-600 mt-0.5">
                  Medida recomendada: <strong>500 × 500 pixels</strong> (formato quadrado, aceita PNG com fundo transparente, JPG e WebP).
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold text-xs shadow-xs hover:opacity-95 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{logo ? 'Substituir Logomarca' : 'Enviar Logomarca'}</span>
                </button>
                {logo && (
                  <button
                    type="button"
                    onClick={() => {
                      setLogo('');
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="p-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 transition border border-rose-200 cursor-pointer"
                    title="Remover Logomarca"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-4 pt-1">
              <div className="w-24 h-24 rounded-2xl bg-white border-2 border-dashed border-[#BA66F2] flex items-center justify-center overflow-hidden shrink-0 shadow-inner">
                {logo ? (
                  <img
                    src={logo}
                    alt="Logo do Ateliê"
                    className="w-full h-full object-contain p-1"
                  />
                ) : (
                  <div className="text-center p-2 text-stone-400">
                    <ImageIcon className="w-8 h-8 mx-auto mb-1 opacity-40" />
                    <span className="text-[9px] block">Sem logo</span>
                  </div>
                )}
              </div>
              <div className="text-xs text-stone-500">
                Esta logo aparecerá no cabeçalho da sua vitrine da cliente e também nos orçamentos e recibos impressos.
              </div>
            </div>
          </div>

          {/* INFORMATIVO: ADAPTAÇÃO AUTOMÁTICA */}
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm">
              <strong className="block text-emerald-900 font-bold mb-0.5">
                Adaptação 100% Automática de Banners e Fotos!
              </strong>
              <span>
                Você <strong>não precisa criar duas imagens nem se preocupar com tamanhos</strong>! Basta enviar 1 foto no Banner Principal que o sistema enquadra e adapta sozinho para computador e celular. O banner de celular é opcional (use só se quiser uma foto diferente).
              </span>
            </div>
          </div>

          {/* 2. Banner para Computador (1920x600px) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F2E5FF]/40 border border-[#BA66F2]/30 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="font-bold text-xs text-[#310B48] flex items-center gap-2 flex-wrap">
                  <Monitor className="w-4 h-4 text-[#7219B6]" />
                  <span>Banner Principal da Loja</span>
                  <span className="text-[11px] font-black text-white bg-emerald-600 px-2.5 py-0.5 rounded-full">
                    Adapta PC & Celular
                  </span>
                </label>
                <p className="text-[11px] text-stone-600 mt-0.5">
                  Envie sua foto de capa aqui. O sistema adapta e redimensiona no automático tanto para computador quanto para celular!
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={desktopBannerRef}
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleDesktopBannerUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => desktopBannerRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold text-xs shadow-xs hover:opacity-95 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{banner ? 'Substituir Banner PC' : 'Enviar Banner PC'}</span>
                </button>
                {banner && (
                  <button
                    type="button"
                    onClick={() => {
                      setBanner('');
                      if (desktopBannerRef.current) desktopBannerRef.current.value = '';
                    }}
                    className="p-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 transition border border-rose-200 cursor-pointer"
                    title="Remover Banner PC"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Banner Preview */}
            <div className="h-32 sm:h-44 rounded-2xl overflow-hidden relative border border-[#BA66F2]/30 shadow-inner bg-stone-900">
              <img
                src={banner || 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1920&q=85'}
                alt="Banner Computador"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent flex items-end p-3.5 pointer-events-none">
                <span className="text-white text-xs font-bold drop-shadow-md">
                  {bannerTagline || tagline || 'Costura Criativa, Peças Únicas & Enxovais Feitos com Amor'}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Banner para Celular (750x900px) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-[#F2E5FF]/40 border border-[#BA66F2]/30 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="font-bold text-xs text-[#310B48] flex items-center gap-2 flex-wrap">
                  <Smartphone className="w-4 h-4 text-[#E615A8]" />
                  <span>Banner para Celular</span>
                  <span className="text-[11px] font-bold text-emerald-800 bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded-full">
                    100% Opcional
                  </span>
                </label>
                <p className="text-[11px] text-stone-600 mt-0.5">
                  Opcional: Se você não enviar nada aqui, o sistema já usa a foto principal adaptada para o celular! Envie aqui apenas se quiser uma arte exclusiva para o smartphone.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  ref={mobileBannerRef}
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleMobileBannerUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => mobileBannerRef.current?.click()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold text-xs shadow-xs hover:opacity-95 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{mobileBanner ? 'Substituir Banner Celular' : 'Enviar Banner Celular'}</span>
                </button>
                {mobileBanner && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileBanner('');
                      if (mobileBannerRef.current) mobileBannerRef.current.value = '';
                    }}
                    className="p-2 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 transition border border-rose-200 cursor-pointer"
                    title="Remover Banner Celular"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Banner Preview */}
            <div className="flex items-center gap-4">
              <div className="w-32 h-44 rounded-2xl overflow-hidden relative border border-[#BA66F2]/30 shadow-md bg-stone-900 shrink-0">
                <img
                  src={mobileBanner || banner || 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=750&q=85'}
                  alt="Banner Celular"
                  className="w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent flex items-end p-2 pointer-events-none">
                  <span className="text-white text-[9px] font-bold line-clamp-2 drop-shadow-xs">
                    {bannerTagline || tagline || 'Feito com Amor'}
                  </span>
                </div>
              </div>
              <div className="text-xs text-stone-500 space-y-1">
                <p>
                  Quando suas clientes abrirem sua loja no WhatsApp ou Instagram pelo celular, este banner vertical será exibido com encaixe perfeito.
                </p>
                <p className="text-[11px] text-stone-400">
                  (Se você não enviar o banner para celular, o sistema utilizará automaticamente o banner de computador).
                </p>
              </div>
            </div>
          </div>

          {/* Barra de Confirmação Rápida de Banners */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <span className="text-xs text-stone-500">
              Suas fotos de banners são salvas automaticamente assim que você envia.
            </span>
            <button
              type="button"
              onClick={handleDirectSaveBanners}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold text-xs sm:text-sm shadow-md hover:opacity-95 transition flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>Salvar Banners na Loja</span>
            </button>
          </div>
        </div>

        {/* CORES DA LOJA VIRTUAL DA CLIENTE */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/90 shadow-2xs space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-stone-100 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] text-white flex items-center justify-center font-bold shadow-xs">
                <Palette className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-lg text-[#310B48]">
                  Cores da sua Loja Virtual
                </h2>
                <p className="text-xs text-stone-500">
                  Escolha uma paleta pronta com 1 clique para sua vitrine (não altera o painel administrativo).
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleRestoreDefaultColors}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-300 text-stone-700 hover:bg-stone-50 text-xs font-semibold transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-stone-500" />
              <span>Restaurar cores padrão</span>
            </button>
          </div>

          {/* 6 Paletas Prontas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {PRESET_THEMES.map((preset) => {
              const isSelected =
                storeTheme.primaryColor === preset.theme.primaryColor &&
                storeTheme.buttonColor === preset.theme.buttonColor;
              return (
                <button
                  type="button"
                  key={preset.id}
                  onClick={() => handleSelectPreset(preset)}
                  className={`p-3.5 rounded-2xl border text-left transition cursor-pointer relative ${
                    isSelected
                      ? 'border-[#7219B6] bg-[#F2E5FF]/40 ring-2 ring-[#7219B6]/40 shadow-xs'
                      : 'border-stone-200 hover:border-stone-300 bg-white hover:bg-stone-50'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-xs text-[#310B48]">{preset.name}</span>
                    {isSelected && (
                      <CheckCircle2 className="w-4 h-4 text-[#7219B6] fill-[#7219B6] text-white" />
                    )}
                  </div>
                  {/* Swatches */}
                  <div className="flex items-center gap-1.5 mb-2">
                    <div
                      className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                      style={{ backgroundColor: preset.theme.primaryColor }}
                      title="Cor Principal"
                    />
                    <div
                      className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                      style={{ backgroundColor: preset.theme.buttonColor }}
                      title="Botões"
                    />
                    <div
                      className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                      style={{ backgroundColor: preset.theme.accentColor }}
                      title="Destaque"
                    />
                    <div
                      className="w-5 h-5 rounded-full border border-black/10 shadow-2xs"
                      style={{ backgroundColor: preset.theme.backgroundColor }}
                      title="Fundo"
                    />
                  </div>
                  <p className="text-[10px] text-stone-500 line-clamp-1">{preset.description}</p>
                </button>
              );
            })}
          </div>

          {/* Personalização com os Ícones dos Elementos */}
          <div className="pt-4 border-t border-stone-100 space-y-3">
            <div>
              <h3 className="font-bold text-sm text-[#310B48] flex items-center gap-2">
                <span>Cores dos Elementos da Vitrine</span>
              </h3>
              <p className="text-xs text-stone-500">
                Toque no círculo colorido de cada ícone para personalizar a cor desejada:
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {COLOR_ELEMENTS.map((el) => {
                const currentColor = storeTheme[el.key] || '#7219B6';
                return (
                  <div
                    key={el.key}
                    className="bg-[#FAF7F2] p-3 rounded-2xl border border-[#E8DEC8] hover:border-[#7219B6]/60 transition flex flex-col justify-between shadow-2xs group relative"
                  >
                    <div className="flex items-center justify-between w-full mb-1.5">
                      <span className="text-xl" title={el.desc}>{el.icon}</span>
                      <label
                        className="relative cursor-pointer group-hover:scale-110 transition shrink-0"
                        title={`Escolher cor de ${el.label}`}
                      >
                        <span
                          className="w-6 h-6 rounded-full block border-2 border-white shadow-sm ring-1 ring-black/15"
                          style={{ backgroundColor: currentColor }}
                        />
                        <input
                          type="color"
                          value={currentColor}
                          onChange={(e) => {
                            setStoreTheme({
                              ...storeTheme,
                              [el.key]: e.target.value,
                            });
                          }}
                          className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                        />
                      </label>
                    </div>

                    <div>
                      <div className="font-bold text-xs text-[#310B48] leading-tight">
                        {el.label}
                      </div>
                      <div className="text-[10px] font-mono text-stone-500 mt-0.5 uppercase font-semibold">
                        {currentColor}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ANTECEDÊNCIA DOS ALARMES */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/90 shadow-2xs space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-stone-100">
            <div className="w-10 h-10 rounded-2xl bg-[#F2E5FF] text-[#7219B6] flex items-center justify-center font-bold shadow-xs">
              <Bell className="w-5 h-5 text-[#E615A8]" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-[#310B48]">
                Antecedência dos Alarmes Automáticos
              </h2>
              <p className="text-xs text-stone-500">
                Defina com quantos dias de antecedência você deseja receber o alarme de entrega.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[1, 2, 3, 7].map((days) => (
              <button
                type="button"
                key={days}
                onClick={() => setReminderDaysBefore(days)}
                className={`p-4 rounded-2xl border text-center transition cursor-pointer ${
                  reminderDaysBefore === days
                    ? 'border-[#E615A8] bg-[#F2E5FF] text-[#310B48] ring-2 ring-[#E615A8]/30 font-bold shadow-xs'
                    : 'border-stone-200 hover:bg-stone-50 text-stone-700'
                }`}
              >
                <div className="text-lg font-serif font-extrabold">{days} dia{days > 1 ? 's' : ''}</div>
                <div className="text-[10px] text-stone-500 mt-0.5">
                  {days === 2 ? '(Padrão Recomendado)' : 'de antecedência'}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* TAMANHO DA LETRA / FONTE DO SISTEMA */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/90 shadow-2xs space-y-4">
          <div className="flex items-center gap-3 pb-3 border-b border-stone-100">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] text-white flex items-center justify-center font-bold shadow-xs">
              <Type className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-serif font-bold text-lg text-[#310B48]">
                TAMANHO DA FONTE & FACILIDADE DE LEITURA
              </h2>
              <p className="text-xs text-stone-500">
                Aumente as letras de todo o sistema para facilitar a leitura das tabelas, pedidos e vitrine.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { id: 'normal', label: 'Normal (A)', desc: 'Tamanho padrão equilibrado para todo o sistema' },
              { id: 'large', label: 'Grande (A+)', desc: 'Recomendado: amplia letras internas, tabelas e formulários' },
              { id: 'xlarge', label: 'Máximo (A++)', desc: 'Letras bem grandes para leitura fácil no PC e Celular' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setFontSizePreference(item.id as any);
                  document.documentElement.className = `text-scale-${item.id}`;
                  localStorage.setItem('meu_atelie_font_size', item.id);
                }}
                className={`p-4 rounded-2xl border text-left transition cursor-pointer ${
                  fontSizePreference === item.id
                    ? 'border-[#7219B6] bg-[#F2E5FF] text-[#310B48] ring-2 ring-[#BA66F2]/40 font-bold shadow-xs'
                    : 'border-stone-200 hover:bg-stone-50 text-stone-700'
                }`}
              >
                <div className="text-base font-serif font-extrabold flex items-center justify-between">
                  <span>{item.label}</span>
                  {fontSizePreference === item.id && <Check className="w-4 h-4 text-[#7219B6]" />}
                </div>
                <div className="text-xs text-stone-500 mt-1">{item.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* BARRA DE SALVAMENTO DIRETA */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <div className="text-xs text-stone-500">
            {savedSuccess ? (
              <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                <Check className="w-4.5 h-4.5 text-emerald-600" />
                Dados do ateliê salvos e sincronizados com a vitrine com sucesso!
              </span>
            ) : (
              <span>Ao salvar, suas fotos, logo, banners e cores são aplicados diretamente na sua loja.</span>
            )}
          </div>

          <button
            type="submit"
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#8219B8] to-[#E615A8] text-white font-bold text-sm shadow-md hover:shadow-lg transition cursor-pointer"
          >
            <Save className="w-4.5 h-4.5" />
            <span>Salvar Dados do Ateliê</span>
          </button>
        </div>
      </form>
    </div>
  );
};
