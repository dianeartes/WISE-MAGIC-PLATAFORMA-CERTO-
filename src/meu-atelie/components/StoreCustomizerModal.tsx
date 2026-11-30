import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Palette,
  Image as ImageIcon,
  Store,
  LayoutGrid,
  Eye,
  Check,
  Smartphone,
  Monitor,
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  Star,
  Sparkles,
  RotateCcw,
  Save,
  HelpCircle,
  Instagram,
  Phone,
  Truck,
  Heart,
  ShoppingCart,
  CheckCircle2,
  Youtube,
  Facebook,
  Share2,
  Globe,
  Link as LinkIcon,
  Plus,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ArtisanProfile, Product, StoreTheme, StoreSettings, StoreBanner } from '../types';
import { formatPhone } from '../utils/phoneMask';

interface StoreCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: ArtisanProfile | null;
  products: Product[];
  onSaveProfile: (updated: Partial<ArtisanProfile>) => Promise<void>;
  onUpdateProduct: (id: string, updated: Partial<Product>) => Promise<void>;
  onOpenStorefront?: () => void;
}

// 6 Paletas Prontas Oficiais Solicitadas
export const PRESET_THEMES: Array<{
  id: string;
  name: string;
  description: string;
  theme: StoreTheme;
}> = [
  {
    id: 'rosa-lilas',
    name: 'Rosa & Lilás',
    description: 'Delicado, afetivo e acolhedor — ideal para maternidade e costura criativa',
    theme: {
      primaryColor: '#7219B6',
      secondaryColor: '#E615A8',
      buttonColor: '#E615A8',
      accentColor: '#BA66F2',
      backgroundColor: '#FAF7F2', // Creme suave e acolhedor
      titleColor: '#310B48',
      textColor: '#33243E',
    },
  },
  {
    id: 'verde-creme',
    name: 'Verde & Creme',
    description: 'Botânico, artesanal e sustentável — perfeito para linho, bordado e artesanato rústico',
    theme: {
      primaryColor: '#1B4332',
      secondaryColor: '#2D6A4F',
      buttonColor: '#2D6A4F',
      accentColor: '#52B788',
      backgroundColor: '#FAF5EE', // Creme linho botânico
      titleColor: '#1B4332',
      textColor: '#2D3748',
    },
  },
  {
    id: 'laranja-branco',
    name: 'Laranja & Creme',
    description: 'Vibrante, alegre e moderno — excelente para sublimação, brindes e datas festivas',
    theme: {
      primaryColor: '#E65100',
      secondaryColor: '#F57C00',
      buttonColor: '#E65100',
      accentColor: '#FF9800',
      backgroundColor: '#FFFDF9', // Creme marfim solar
      titleColor: '#BF360C',
      textColor: '#374151',
    },
  },
  {
    id: 'azul-branco',
    name: 'Azul & Branco Neve',
    description: 'Sereno, profissional e confiável — ideal para enxoval de meninos e papelaria executiva',
    theme: {
      primaryColor: '#1E3A8A',
      secondaryColor: '#2563EB',
      buttonColor: '#2563EB',
      accentColor: '#60A5FA',
      backgroundColor: '#F8FAFC',
      titleColor: '#0F172A',
      textColor: '#334155',
    },
  },
  {
    id: 'preto-dourado',
    name: 'Preto & Dourado Nobre',
    description: 'Luxo, elegância e sofisticação — para caixas cartonadas premium e bordados finos',
    theme: {
      primaryColor: '#1C1917',
      secondaryColor: '#B45309',
      buttonColor: '#B45309',
      accentColor: '#F59E0B',
      backgroundColor: '#FDFBF7', // Marfim nobre
      titleColor: '#1C1917',
      textColor: '#292524',
    },
  },
  {
    id: 'tons-terrosos',
    name: 'Tons Terrosos & Creme',
    description: 'Aconchegante, orgânico e artesanal — perfeito para cerâmica, patchwork e couro sintético',
    theme: {
      primaryColor: '#5D4037',
      secondaryColor: '#795548',
      buttonColor: '#6D4C41',
      accentColor: '#8D6E63',
      backgroundColor: '#FAF6EE', // Creme terracota suave
      titleColor: '#3E2723',
      textColor: '#4E342E',
    },
  },
];

export interface ColorElementConfig {
  key: keyof StoreTheme;
  label: string;
  icon: string;
  desc: string;
}

export const COLOR_ELEMENTS: ColorElementConfig[] = [
  { key: 'primaryColor', label: 'Cor Principal', icon: '👑', desc: 'Identidade e topo' },
  { key: 'secondaryColor', label: 'Cor Secundária', icon: '🎨', desc: 'Acentos e detalhes' },
  { key: 'buttonColor', label: 'Botões da Loja', icon: '🔘', desc: 'Botões de compra' },
  { key: 'accentColor', label: 'Destaque', icon: '✨', desc: 'Selos e ofertas' },
  { key: 'backgroundColor', label: 'Fundo da Loja', icon: '🖼️', desc: 'Fundo da vitrine' },
  { key: 'titleColor', label: 'Títulos', icon: '📝', desc: 'Nomes e títulos' },
  { key: 'textColor', label: 'Textos', icon: '📄', desc: 'Descrições e textos' },
];

export const DEFAULT_THEME: StoreTheme = PRESET_THEMES[0].theme;

const slugify = (text: string) =>
  (text || '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const StoreCustomizerModal: React.FC<StoreCustomizerModalProps> = ({
  isOpen,
  onClose,
  profile,
  products,
  onSaveProfile,
  onUpdateProduct,
  onOpenStorefront,
}) => {
  const [activeTab, setActiveTab] = useState<
    'identity' | 'colors' | 'banners' | 'organization' | 'preview'
  >('identity');

  // Preview Mode: desktop or mobile
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');

  // Tab 1: Identity & Social Networks
  const [name, setName] = useState(profile?.name || '');
  const [artisanName, setArtisanName] = useState(profile?.artisanName || '');
  const [slug, setSlug] = useState(profile?.slug || '');
  const [tagline, setTagline] = useState(profile?.tagline || profile?.bannerTagline || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [phone, setPhone] = useState(formatPhone(profile?.phone || ''));
  const [instagram, setInstagram] = useState(profile?.instagram || '');
  const [youtube, setYoutube] = useState(profile?.youtube || '');
  const [facebook, setFacebook] = useState(profile?.facebook || '');
  const [tiktok, setTiktok] = useState(profile?.tiktok || '');
  const [pinterest, setPinterest] = useState(profile?.pinterest || '');
  const [otherSocial, setOtherSocial] = useState(profile?.otherSocial || '');
  const [otherSocialLabel, setOtherSocialLabel] = useState(profile?.otherSocialLabel || '');
  const [deliveryInfo, setDeliveryInfo] = useState(
    profile?.deliveryInfo || 'Retirada no ateliê ou envio via correios / motoboy.'
  );
  const [deliveryOptions, setDeliveryOptions] = useState<Array<{ name: string; price: number }>>(
    profile?.deliveryOptions && profile.deliveryOptions.length > 0
      ? profile.deliveryOptions
      : [
          { name: 'Envio Correios (PAC)', price: 25.0 },
          { name: 'Envio Correios (SEDEX)', price: 42.0 },
          { name: 'A Combinar Entrega pelo WhatsApp', price: 0 },
          { name: 'Retirada no Ateliê (Sem custo)', price: 0 },
        ]
  );

  // Logo (500x500)
  const [logo, setLogo] = useState(profile?.logo || '');
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Tab 2: Colors & Appearance
  const [storeTheme, setStoreTheme] = useState<StoreTheme>(
    profile?.storeTheme || DEFAULT_THEME
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>('rosa-lilas');

  // Tab 3: Banners & Carrossel (Até 5 Banners com passagem para os lados)
  const [banners, setBanners] = useState<StoreBanner[]>(() => {
    if (profile?.banners && profile.banners.length > 0) {
      return profile.banners;
    }
    if (profile?.banner) {
      return [
        {
          id: 'banner-1',
          desktop: profile.banner,
          mobile: profile.mobileBanner || profile.banner,
          title: profile.name || 'Diane Artes',
          subtitle: profile.bannerTagline || '',
        },
      ];
    }
    return [];
  });
  const [editingBannerIndex, setEditingBannerIndex] = useState<number | null>(null);
  const [previewBannerIndex, setPreviewBannerIndex] = useState(0);
  const bannerUploadInputRef = useRef<HTMLInputElement | null>(null);

  const [desktopBanner, setDesktopBanner] = useState(
    profile?.banner || (profile?.banners && profile.banners[0]?.desktop) || ''
  );
  const [mobileBanner, setMobileBanner] = useState(
    profile?.mobileBanner || (profile?.banners && profile.banners[0]?.mobile) || ''
  );
  const [bannerTagline, setBannerTagline] = useState(
    profile?.bannerTagline || ''
  );
  const desktopBannerRef = useRef<HTMLInputElement | null>(null);
  const mobileBannerRef = useRef<HTMLInputElement | null>(null);

  // Tab 4: Product Organization & Settings
  const [showPromotions, setShowPromotions] = useState<boolean>(
    profile?.storeSettings?.showPromotions ?? true
  );
  const [hideUnavailable, setHideUnavailable] = useState<boolean>(
    profile?.storeSettings?.hideUnavailable ?? false
  );
  const [featuredProductIds, setFeaturedProductIds] = useState<string[]>(
    profile?.storeSettings?.featuredProductIds || []
  );
  const [orderedProducts, setOrderedProducts] = useState<Product[]>([]);

  // Feedback states
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [savingBanners, setSavingBanners] = useState(false);
  const [bannerSaveSuccess, setBannerSaveSuccess] = useState('');
  const [bannerSaveError, setBannerSaveError] = useState('');

  // Synchronize on open
  useEffect(() => {
    if (profile) {
      setName(profile.name || '');
      setArtisanName(profile.artisanName || '');
      setSlug(
        profile.slug ||
          (profile.name || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
      );
      setTagline(profile.tagline || profile.bannerTagline || '');
      setBio(profile.bio || '');
      setPhone(formatPhone(profile.phone || ''));
      setInstagram(profile.instagram || '');
      setYoutube(profile.youtube || '');
      setFacebook(profile.facebook || '');
      setTiktok(profile.tiktok || '');
      setPinterest(profile.pinterest || '');
      setOtherSocial(profile.otherSocial || '');
      setOtherSocialLabel(profile.otherSocialLabel || '');
      setDeliveryInfo(profile.deliveryInfo || 'Retirada no ateliê ou envio via correios / motoboy.');
      setDeliveryOptions(
        profile.deliveryOptions && profile.deliveryOptions.length > 0
          ? profile.deliveryOptions
          : [
              { name: 'Envio Correios (PAC)', price: 25.0 },
              { name: 'Envio Correios (SEDEX)', price: 42.0 },
              { name: 'A Combinar Entrega pelo WhatsApp', price: 0 },
              { name: 'Retirada no Ateliê (Sem custo)', price: 0 },
            ]
      );
      if (profile.banners && profile.banners.length > 0) {
        setBanners(profile.banners);
      } else if (profile.banner) {
        setBanners([
          {
            id: 'banner-1',
            desktop: profile.banner,
            mobile: profile.mobileBanner || profile.banner,
            title: profile.name || 'Diane Artes',
            subtitle: profile.bannerTagline || '',
          },
        ]);
      }
      setDesktopBanner(profile.banner || (profile.banners && profile.banners[0]?.desktop) || '');
      setMobileBanner(profile.mobileBanner || (profile.banners && profile.banners[0]?.mobile) || '');
      setBannerTagline(profile.bannerTagline || '');
      setStoreTheme(profile.storeTheme || DEFAULT_THEME);

      if (profile.storeSettings) {
        setShowPromotions(profile.storeSettings.showPromotions);
        setHideUnavailable(profile.storeSettings.hideUnavailable);
        setFeaturedProductIds(profile.storeSettings.featuredProductIds || []);
      }
    }
  }, [profile, isOpen]);

  // Sort products based on storeSettings.productOrder
  useEffect(() => {
    if (products.length > 0) {
      const order = profile?.storeSettings?.productOrder || [];
      const sorted = [...products].sort((a, b) => {
        const idxA = order.indexOf(a.id);
        const idxB = order.indexOf(b.id);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return 0;
      });
      setOrderedProducts(sorted);
    }
  }, [products, profile]);

  if (!isOpen) return null;

  // Image compressor for fast, crisp banners and logos (never fails on large images)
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

  // File Upload Handlers with compression
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setBannerSaveError('Por favor, selecione uma logomarca PNG, JPG ou WebP.');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 500, 500, 0.85);
      if (compressed) {
        setLogo(compressed);
        setBannerSaveSuccess('✅ Logomarca salva com sucesso!');
        setTimeout(() => setBannerSaveSuccess(''), 4000);
        await onSaveProfile({ logo: compressed });
      }
    } catch (err) {
      console.error('Error compressing logo:', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveLogo = async () => {
    setLogo('');
    if (logoInputRef.current) logoInputRef.current.value = '';
    await onSaveProfile({ logo: '' });
    setBannerSaveSuccess('Logomarca removida com sucesso!');
    setTimeout(() => setBannerSaveSuccess(''), 4000);
  };

  const handleDesktopBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setBannerSaveError('Por favor, envie uma imagem nos formatos PNG, JPG ou WebP.');
      return;
    }
    try {
      const imgData = await compressImageFile(file, 1400, 700, 0.82);
      if (imgData) {
        setDesktopBanner(imgData);
        if (!mobileBanner || mobileBanner === desktopBanner) {
          setMobileBanner(imgData);
        }
      }
    } catch (err) {
      console.error('Error compressing desktop banner:', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleMobileBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setBannerSaveError('Por favor, envie uma imagem nos formatos PNG, JPG ou WebP.');
      return;
    }
    try {
      const imgData = await compressImageFile(file, 800, 1000, 0.82);
      if (imgData) setMobileBanner(imgData);
    } catch (err) {
      console.error('Error compressing mobile banner:', err);
    } finally {
      e.target.value = '';
    }
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>, targetIndex?: number | null) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setBannerSaveError('Por favor, envie uma imagem nos formatos PNG, JPG ou WebP.');
      return;
    }

    try {
      setBannerSaveError('');
      const dataUrl = await compressImageFile(file, 1400, 700, 0.82);
      if (!dataUrl) return;

      let updatedList: StoreBanner[] = [];
      if (typeof targetIndex === 'number' && targetIndex >= 0 && targetIndex < banners.length) {
        updatedList = [...banners];
        updatedList[targetIndex] = {
          ...updatedList[targetIndex],
          desktop: dataUrl,
          mobile: dataUrl,
        };
      } else {
        if (banners.length >= 5) {
          setBannerSaveError('Você pode cadastrar no máximo 5 banners para o carrossel.');
          return;
        }
        updatedList = [
          ...banners,
          {
            id: `banner-${Date.now()}`,
            desktop: dataUrl,
            mobile: dataUrl,
            title: name || 'Diane Artes',
            subtitle: '',
          },
        ];
      }

      setBanners(updatedList);
      setDesktopBanner(dataUrl);
      setMobileBanner(dataUrl);

      // Salva imediatamente para a artesã nunca perder nenhuma foto!
      await handleSaveBannersDirectly(updatedList);
    } catch (err) {
      console.error('Error uploading banner:', err);
      setBannerSaveError('Erro ao carregar a foto do banner. Tente novamente.');
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveBanner = async (indexToRemove: number) => {
    const updated = banners.filter((_, idx) => idx !== indexToRemove);
    setBanners(updated);
    await handleSaveBannersDirectly(updated);
  };

  const handleClearAllBanners = async () => {
    setBanners([]);
    await handleSaveBannersDirectly([]);
  };

  const handleMoveBanner = async (index: number, direction: 'left' | 'right') => {
    const targetIdx = direction === 'left' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= banners.length) return;
    const next = [...banners];
    const [item] = next.splice(index, 1);
    next.splice(targetIdx, 0, item);
    setBanners(next);
    await handleSaveBannersDirectly(next);
  };

  const handleUpdateBannerSubtitle = (index: number, subtitle: string) => {
    setBanners((prev) => {
      const next = [...prev];
      if (next[index]) {
        next[index] = { ...next[index], subtitle };
      }
      return next;
    });
  };

  const handleSaveBannerSubtitle = async () => {
    await handleSaveBannersDirectly(banners);
  };

  // Salva diretamente os banners no servidor e vitrine online
  const handleSaveBannersDirectly = async (customBanners = banners) => {
    setSavingBanners(true);
    setBannerSaveSuccess('');
    setBannerSaveError('');
    try {
      const updatedSettings: StoreSettings = {
        showPromotions,
        hideUnavailable,
        featuredProductIds,
        productOrder: orderedProducts.map((p) => p.id),
      };

      await onSaveProfile({
        name,
        artisanName,
        slug: slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
        tagline,
        bio,
        phone,
        instagram,
        youtube,
        facebook,
        tiktok,
        pinterest,
        otherSocial,
        otherSocialLabel,
        deliveryInfo,
        deliveryOptions,
        logo,
        banner: customBanners.length > 0 ? customBanners[0].desktop : desktopBanner,
        mobileBanner: customBanners.length > 0 ? (customBanners[0].mobile || customBanners[0].desktop) : mobileBanner,
        bannerTagline: customBanners.length > 0 ? (customBanners[0].subtitle || bannerTagline) : bannerTagline,
        banners: customBanners,
        primaryColor: storeTheme.primaryColor,
        storeTheme,
        storeSettings: updatedSettings,
      });

      setBannerSaveSuccess('✅ Banners salvos diretamente na sua vitrine online!');
      setTimeout(() => setBannerSaveSuccess(''), 5000);
    } catch (err) {
      console.error('Error saving banners directly:', err);
      setBannerSaveError('Não foi possível salvar os banners agora. Tente novamente.');
    } finally {
      setSavingBanners(false);
    }
  };

  const handleSelectPreset = (preset: (typeof PRESET_THEMES)[0]) => {
    setSelectedPresetId(preset.id);
    setStoreTheme({ ...preset.theme });
  };

  const handleRestoreDefaultColors = () => {
    setSelectedPresetId('rosa-lilas');
    setStoreTheme({ ...DEFAULT_THEME });
  };

  const toggleFeatured = (productId: string) => {
    setFeaturedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const moveProduct = (index: number, direction: 'up' | 'down') => {
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= orderedProducts.length) return;
    const nextList = [...orderedProducts];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(newIdx, 0, moved);
    setOrderedProducts(nextList);
  };

  // Save changes to artisan profile directly to disk and store
  const handlePublish = async () => {
    setSaving(true);
    try {
      const updatedSettings: StoreSettings = {
        showPromotions,
        hideUnavailable,
        featuredProductIds,
        productOrder: orderedProducts.map((p) => p.id),
      };

      await onSaveProfile({
        name,
        artisanName,
        slug: slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
        tagline,
        bio,
        phone,
        instagram,
        youtube,
        facebook,
        tiktok,
        pinterest,
        otherSocial,
        otherSocialLabel,
        deliveryInfo,
        deliveryOptions,
        logo,
        banner: banners.length > 0 ? banners[0].desktop : desktopBanner,
        mobileBanner: banners.length > 0 ? (banners[0].mobile || banners[0].desktop) : mobileBanner,
        bannerTagline: banners.length > 0 ? (banners[0].subtitle || bannerTagline) : bannerTagline,
        banners,
        primaryColor: storeTheme.primaryColor,
        storeTheme,
        storeSettings: updatedSettings,
      });

      setSuccessMsg('✅ Banners e vitrine salvos e publicados com sucesso!');
      setTimeout(() => {
        setSuccessMsg('');
        onClose();
      }, 1200);
    } catch (err) {
      console.error('Error saving store customization:', err);
      setErrorMsg('Erro ao salvar personalização da loja. Tente novamente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-[#FAF7F2] rounded-3xl max-w-5xl w-full max-h-[94vh] flex flex-col shadow-2xl border border-[#E8DEC8] overflow-hidden animate-in fade-in zoom-in-95 text-stone-800">
        {/* Modal Header */}
        <div className="px-6 py-4.5 bg-[#21072F] text-white flex items-center justify-between border-b border-[#7219B6]/40 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] flex items-center justify-center shadow-md">
              <Palette className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="font-serif font-black text-xl sm:text-2xl text-white tracking-tight flex items-center gap-2.5">
                Personalizar Minha Loja
                <span className="text-xs sm:text-sm bg-[#E615A8] px-3 py-0.5 rounded-full font-bold shadow-xs">
                  Vitrine Oficial
                </span>
              </h2>
              <p className="text-xs sm:text-sm text-[#BA66F2] mt-0.5 font-medium">
                Personalize a identidade, banners, paleta de cores e organização dos produtos da sua vitrine.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2.5 rounded-full text-stone-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* 5 Navegação por Abas Simples */}
        <div className="flex border-b border-[#E8DEC8] bg-[#FAF7F2] px-4 sm:px-6 overflow-x-auto shrink-0 scrollbar-none gap-2 py-2.5">
          <button
            onClick={() => setActiveTab('identity')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm sm:text-base whitespace-nowrap transition cursor-pointer ${
              activeTab === 'identity'
                ? 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white shadow-xs'
                : 'text-stone-700 hover:text-[#310B48] hover:bg-[#EFE8D8]'
            }`}
          >
            <Store className="w-4.5 h-4.5" />
            <span>1. Identidade da Loja</span>
          </button>

          <button
            onClick={() => setActiveTab('colors')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm sm:text-base whitespace-nowrap transition cursor-pointer ${
              activeTab === 'colors'
                ? 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white shadow-xs'
                : 'text-stone-700 hover:text-[#310B48] hover:bg-[#EFE8D8]'
            }`}
          >
            <Palette className="w-4.5 h-4.5" />
            <span>2. Cores & Aparência</span>
          </button>

          <button
            onClick={() => setActiveTab('banners')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm sm:text-base whitespace-nowrap transition cursor-pointer ${
              activeTab === 'banners'
                ? 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white shadow-xs'
                : 'text-stone-700 hover:text-[#310B48] hover:bg-[#EFE8D8]'
            }`}
          >
            <ImageIcon className="w-4.5 h-4.5" />
            <span>3. Banners & Logomarca</span>
          </button>

          <button
            onClick={() => setActiveTab('organization')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm sm:text-base whitespace-nowrap transition cursor-pointer ${
              activeTab === 'organization'
                ? 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white shadow-xs'
                : 'text-stone-700 hover:text-[#310B48] hover:bg-[#EFE8D8]'
            }`}
          >
            <LayoutGrid className="w-4.5 h-4.5" />
            <span>4. Organização dos Produtos</span>
          </button>

          <button
            onClick={() => setActiveTab('preview')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm sm:text-base whitespace-nowrap transition cursor-pointer ${
              activeTab === 'preview'
                ? 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white shadow-xs'
                : 'text-stone-700 hover:text-[#310B48] hover:bg-[#EFE8D8]'
            }`}
          >
            <Eye className="w-4.5 h-4.5" />
            <span>5. Prévia da Vitrine</span>
          </button>
        </div>

        {/* Main Tab Content */}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-6 bg-[#FAF7F2]">
          {/* TAB 1: IDENTIDADE DA LOJA & REDES SOCIAIS */}
          {activeTab === 'identity' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              <div className="bg-[#FAF7F2] p-6 sm:p-8 rounded-3xl border border-[#E8DEC8] shadow-xs space-y-6">
                <div className="border-b border-[#E8DEC8] pb-4">
                  <h3 className="font-serif font-black text-xl sm:text-2xl text-[#310B48]">
                    Informações Comerciais da Vitrine
                  </h3>
                  <p className="text-sm sm:text-base text-stone-600 mt-1 leading-relaxed">
                    Estes dados serão apresentados com destaque no topo e rodapé da vitrine virtual da sua cliente.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <label className="font-bold text-sm sm:text-base text-stone-800 block mb-1.5">
                      Nome Comercial do Ateliê *
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (!slug || slug === 'seu-atelie') {
                          setSlug(
                            e.target.value
                              .toLowerCase()
                              .normalize('NFD')
                              .replace(/[\u0300-\u036f]/g, '')
                              .replace(/[^a-z0-9]+/g, '-')
                              .replace(/^-+|-+$/g, '')
                          );
                        }
                      }}
                      placeholder="Ex: Diane Artes"
                      className="w-full text-base px-4 py-3 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none font-medium"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-sm sm:text-base text-stone-800 block mb-1.5">
                      Nome da Artesã Responsável *
                    </label>
                    <input
                      type="text"
                      value={artisanName}
                      onChange={(e) => setArtisanName(e.target.value)}
                      placeholder="Ex: Diane Rocha"
                      className="w-full text-base px-4 py-3 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none font-medium"
                    />
                  </div>

                  {/* LINK CURTO DA LOJA COM O NOME DO ATELIÊ */}
                  <div className="sm:col-span-2 bg-[#FFFDF9] p-4 sm:p-5 rounded-2xl border border-[#E8DEC8]">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                      <label className="font-black text-sm sm:text-base text-[#310B48] flex items-center gap-2">
                        <Share2 className="w-5 h-5 text-[#E615A8]" />
                        <span>Link Curto da Loja com Nome do Ateliê</span>
                      </label>
                      <span className="text-xs sm:text-sm font-bold text-[#7219B6] bg-[#F2E5FF] px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                        Link limpo e fácil para divulgar ✨
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-mono font-bold text-stone-600 bg-[#FAF7F2] px-3.5 py-3 rounded-xl border border-[#D5C7B0] shrink-0">
                        {window.location.origin}/?loja=
                      </span>
                      <input
                        type="text"
                        value={slug}
                        onChange={(e) =>
                          setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-'))
                        }
                        placeholder="diane-artes"
                        className="flex-1 text-base px-4 py-3 rounded-xl border border-[#D5C7B0] bg-white text-stone-900 font-mono font-bold focus:ring-2 focus:ring-[#7219B6] outline-none"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mt-2">
                      <p className="text-xs sm:text-sm text-stone-600">
                        Sua cliente acessará diretamente:{' '}
                        <strong className="text-[#7219B6]">
                          {window.location.origin}/?loja={slug || 'seu-atelie'}
                        </strong>
                      </p>
                      <button
                        type="button"
                        onClick={() => setSlug(slugify(name || 'meu-atelie'))}
                        className="text-xs text-[#7219B6] hover:text-[#58118f] font-bold underline cursor-pointer self-start sm:self-auto"
                      >
                        Usar nome da loja: ?loja={slugify(name || 'meu-atelie')}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-bold text-sm sm:text-base text-stone-800 block mb-1.5">
                      Frase de Apresentação / Slogan
                    </label>
                    <input
                      type="text"
                      value={tagline}
                      onChange={(e) => setTagline(e.target.value)}
                      placeholder="Ex: Peças artesanais exclusivas feitas à mão com amor e afeto"
                      className="w-full text-base px-4 py-3 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-bold text-sm sm:text-base text-stone-800 block mb-1.5">
                      Descrição do Negócio (Apresentação Completa)
                    </label>
                    <textarea
                      rows={3}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Conte para suas clientes sua história com o artesanato, materiais utilizados e o cuidado em cada detalhe..."
                      className="w-full text-base px-4 py-3 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none resize-none leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-sm sm:text-base text-stone-800 block mb-1.5 flex items-center gap-2">
                      <Phone className="w-4 h-4 text-emerald-600" />
                      WhatsApp Comercial (para pedidos da loja) *
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(formatPhone(e.target.value, phone))}
                      placeholder="(86) 99955-0248"
                      maxLength={15}
                      className="w-full text-base px-4 py-3 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none font-medium font-mono"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-sm sm:text-base text-stone-800 block mb-1.5 flex items-center gap-2">
                      <Truck className="w-4 h-4 text-[#7219B6]" />
                      Informações de Entrega e Retirada
                    </label>
                    <input
                      type="text"
                      value={deliveryInfo}
                      onChange={(e) => setDeliveryInfo(e.target.value)}
                      placeholder="Ex: Retirada no ateliê ou envio via Correios/Sedex para todo o Brasil"
                      className="w-full text-base px-4 py-3 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                    />
                  </div>

                  {/* SEÇÃO DE OPÇÕES DE FRETE E ENTREGA (PAC, SEDEX, A COMBINAR, RETIRADA) */}
                  <div className="sm:col-span-2 p-5 rounded-2xl bg-white border border-[#E8DEC8] space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h4 className="font-serif font-black text-lg text-[#310B48] flex items-center gap-2">
                          <Truck className="w-5 h-5 text-[#7219B6]" />
                          <span>Opções e Valores de Frete da Vitrine</span>
                        </h4>
                        <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                          Personalize as formas de envio e os valores que suas clientes verão no carrinho e checkout. Se não tiver contrato com os Correios, pode usar a opção <strong>"A Combinar Entrega pelo WhatsApp" (R$ 0,00)</strong> ou colocar valores médios estimados!
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setDeliveryOptions([
                            { name: 'Envio Correios (PAC)', price: 25.0 },
                            { name: 'Envio Correios (SEDEX)', price: 42.0 },
                            { name: 'A Combinar Entrega pelo WhatsApp', price: 0 },
                            { name: 'Retirada no Ateliê (Sem custo)', price: 0 },
                          ])
                        }
                        className="text-xs text-[#7219B6] hover:text-[#58118f] font-bold underline shrink-0 cursor-pointer self-start sm:self-auto"
                      >
                        Restaurar Opções Padrão
                      </button>
                    </div>

                    <div className="space-y-3">
                      {deliveryOptions.map((opt, idx) => (
                        <div
                          key={idx}
                          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#E8DEC8]"
                        >
                          <div className="flex-1">
                            <label className="text-xs font-bold text-stone-600 block mb-1">
                              Nome da Opção de Envio
                            </label>
                            <input
                              type="text"
                              value={opt.name}
                              onChange={(e) => {
                                const newOpts = [...deliveryOptions];
                                newOpts[idx] = { ...newOpts[idx], name: e.target.value };
                                setDeliveryOptions(newOpts);
                              }}
                              placeholder="Ex: Envio Correios (PAC)"
                              className="w-full text-sm px-3.5 py-2.5 rounded-lg border border-[#D5C7B0] bg-white font-medium text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                            />
                          </div>
                          <div className="w-full sm:w-36">
                            <label className="text-xs font-bold text-stone-600 block mb-1">
                              Valor (R$)
                            </label>
                            <div className="relative">
                              <span className="absolute left-2.5 top-2.5 text-xs font-bold text-stone-500">
                                R$
                              </span>
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={opt.price}
                                onChange={(e) => {
                                  const newOpts = [...deliveryOptions];
                                  newOpts[idx] = {
                                    ...newOpts[idx],
                                    price: parseFloat(e.target.value) || 0,
                                  };
                                  setDeliveryOptions(newOpts);
                                }}
                                className="w-full text-sm pl-8 pr-3 py-2.5 rounded-lg border border-[#D5C7B0] bg-white font-bold text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                              />
                            </div>
                          </div>
                          <div className="sm:self-end flex items-center">
                            {deliveryOptions.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeliveryOptions(deliveryOptions.filter((_, i) => i !== idx))
                                }
                                title="Remover opção de envio"
                                className="p-2.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer transition"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setDeliveryOptions([
                          ...deliveryOptions,
                          { name: 'Entrega por Motoboy (Cidade)', price: 15.0 },
                        ])
                      }
                      className="px-4 py-2.5 rounded-xl border border-dashed border-[#7219B6] text-[#7219B6] hover:bg-[#7219B6]/10 font-bold text-xs sm:text-sm flex items-center gap-2 cursor-pointer transition"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Adicionar Mais uma Opção de Envio</span>
                    </button>
                  </div>

                  {/* SEÇÃO SOLICITADA: REDES SOCIAIS DA ARTESÃ (Instagram, YouTube, etc.) */}
                  <div className="sm:col-span-2 pt-4 border-t border-[#E8DEC8]">
                    <div className="mb-4">
                      <h4 className="font-serif font-black text-lg sm:text-xl text-[#310B48] flex items-center gap-2">
                        <Globe className="w-5 h-5 text-[#E615A8]" />
                        <span>Redes Sociais & Links do Ateliê</span>
                      </h4>
                      <p className="text-xs sm:text-sm text-stone-600 mt-1 leading-relaxed">
                        Coloque seus links e perfis para que as clientes possam acompanhar seus vídeos no YouTube, fotos no Instagram e novidades em outras redes:
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* Instagram */}
                      <div>
                        <label className="font-bold text-xs sm:text-sm text-stone-800 block mb-1 flex items-center gap-1.5">
                          <Instagram className="w-4 h-4 text-pink-600" />
                          <span>Instagram (perfil ou link)</span>
                        </label>
                        <input
                          type="text"
                          value={instagram}
                          onChange={(e) => setInstagram(e.target.value)}
                          placeholder="@dianearts.atelie ou link"
                          className="w-full text-sm sm:text-base px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                        />
                      </div>

                      {/* YouTube */}
                      <div>
                        <label className="font-bold text-xs sm:text-sm text-stone-800 block mb-1 flex items-center gap-1.5">
                          <Youtube className="w-4 h-4 text-red-600" />
                          <span>Canal do YouTube</span>
                        </label>
                        <input
                          type="text"
                          value={youtube}
                          onChange={(e) => setYoutube(e.target.value)}
                          placeholder="https://youtube.com/@dianearts.atelie"
                          className="w-full text-sm sm:text-base px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                        />
                      </div>

                      {/* Facebook */}
                      <div>
                        <label className="font-bold text-xs sm:text-sm text-stone-800 block mb-1 flex items-center gap-1.5">
                          <Facebook className="w-4 h-4 text-blue-600" />
                          <span>Página do Facebook</span>
                        </label>
                        <input
                          type="text"
                          value={facebook}
                          onChange={(e) => setFacebook(e.target.value)}
                          placeholder="https://facebook.com/dianearts58"
                          className="w-full text-sm sm:text-base px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                        />
                      </div>

                      {/* TikTok */}
                      <div>
                        <label className="font-bold text-xs sm:text-sm text-stone-800 block mb-1 flex items-center gap-1.5">
                          <Share2 className="w-4 h-4 text-stone-800" />
                          <span>TikTok</span>
                        </label>
                        <input
                          type="text"
                          value={tiktok}
                          onChange={(e) => setTiktok(e.target.value)}
                          placeholder="@dianearts"
                          className="w-full text-sm sm:text-base px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                        />
                      </div>

                      {/* Pinterest */}
                      <div>
                        <label className="font-bold text-xs sm:text-sm text-stone-800 block mb-1 flex items-center gap-1.5">
                          <Heart className="w-4 h-4 text-rose-600" />
                          <span>Pinterest</span>
                        </label>
                        <input
                          type="text"
                          value={pinterest}
                          onChange={(e) => setPinterest(e.target.value)}
                          placeholder="https://pinterest.com/dianearts"
                          className="w-full text-sm sm:text-base px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                        />
                      </div>

                      {/* Outro Link / Site / Blog */}
                      <div>
                        <label className="font-bold text-xs sm:text-sm text-stone-800 block mb-1 flex items-center gap-1.5">
                          <LinkIcon className="w-4 h-4 text-[#7219B6]" />
                          <span>Outra Rede Social ou Site Oficial</span>
                        </label>
                        <input
                          type="text"
                          value={otherSocial}
                          onChange={(e) => setOtherSocial(e.target.value)}
                          placeholder="https://meusite.com.br ou blog"
                          className="w-full text-sm sm:text-base px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CORES E APARÊNCIA */}
          {activeTab === 'colors' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              {/* Info Banner */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#F2E5FF] border border-[#BA66F2]/40 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-[#E615A8] shrink-0 mt-0.5" />
                <div className="text-sm sm:text-base text-[#310B48] leading-relaxed">
                  <strong>Personalização 100% Exclusiva da sua Vitrine:</strong> As cores escolhidas abaixo modificarão <strong>somente a loja virtual</strong> vista pelas suas clientes, mantendo o painel de gestão interno protegido com a identidade oficial da Wise Magic.
                </div>
              </div>

              {/* 6 Paletas Prontas Solicitadas */}
              <div className="bg-[#FFFDF9] p-6 sm:p-7 rounded-3xl border border-[#E8DEC8] shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8DEC8] pb-3.5">
                  <div>
                    <h3 className="font-serif font-black text-lg sm:text-xl text-[#310B48]">
                      Paletas Prontas Recomendadas
                    </h3>
                    <p className="text-sm text-stone-600 mt-0.5">
                      Clique em qualquer uma das combinações profissionais para aplicar instantaneamente na sua loja:
                    </p>
                  </div>
                  <button
                    onClick={handleRestoreDefaultColors}
                    className="self-start sm:self-auto flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D5C7B0] hover:bg-[#FAF7F2] text-sm font-bold text-stone-700 transition cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4 text-stone-500" />
                    <span>Restaurar cores padrão</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {PRESET_THEMES.map((preset) => {
                    const isSelected = selectedPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={`p-4 rounded-2xl border text-left transition cursor-pointer relative ${
                          isSelected
                            ? 'border-[#E615A8] ring-2 ring-[#E615A8]/30 bg-[#F2E5FF]/40 shadow-xs'
                            : 'border-[#E8DEC8] hover:border-stone-400 bg-[#FAF7F2]'
                        }`}
                      >
                        {isSelected && (
                          <span className="absolute top-3 right-3 bg-[#E615A8] text-white p-1 rounded-full shadow-xs">
                            <Check className="w-4 h-4 stroke-[3]" />
                          </span>
                        )}
                        <div className="font-bold text-base text-[#310B48]">{preset.name}</div>
                        <p className="text-xs sm:text-sm text-stone-600 mt-1 line-clamp-2">
                          {preset.description}
                        </p>

                        {/* Color swatches preview */}
                        <div className="flex items-center gap-2 mt-3 pt-2.5 border-t border-[#E8DEC8]">
                          <span
                            className="w-5.5 h-5.5 rounded-full ring-1 ring-black/10 shadow-2xs"
                            style={{ backgroundColor: preset.theme.primaryColor }}
                            title="Cor Principal"
                          />
                          <span
                            className="w-5.5 h-5.5 rounded-full ring-1 ring-black/10 shadow-2xs"
                            style={{ backgroundColor: preset.theme.secondaryColor }}
                            title="Cor Secundária"
                          />
                          <span
                            className="w-5.5 h-5.5 rounded-full ring-1 ring-black/10 shadow-2xs"
                            style={{ backgroundColor: preset.theme.buttonColor }}
                            title="Cor dos Botões"
                          />
                          <span
                            className="w-5.5 h-5.5 rounded-full ring-1 ring-black/10 shadow-2xs"
                            style={{ backgroundColor: preset.theme.accentColor }}
                            title="Destaque"
                          />
                          <span
                            className="w-5.5 h-5.5 rounded-full ring-1 ring-black/10 shadow-2xs border border-stone-200"
                            style={{ backgroundColor: preset.theme.backgroundColor }}
                            title="Fundo da Loja"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Personalização com os Ícones que a artesã gostou (em linha horizontal no computador, em quadrinhos no celular) */}
              <div className="bg-[#FFFDF9] p-5 sm:p-7 rounded-3xl border border-[#E8DEC8] shadow-xs space-y-4">
                <div className="border-b border-[#E8DEC8] pb-3">
                  <h3 className="font-serif font-black text-lg sm:text-xl text-[#310B48] flex items-center gap-2">
                    <Palette className="w-5 h-5 text-[#E615A8]" />
                    <span>Cores dos Elementos da Vitrine</span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                    Toque no círculo colorido de cada ícone para escolher a cor desejada:
                  </p>
                </div>

                {/* Linha horizontal no computador (lg:grid-cols-7), quadrinhos compactos no celular (grid-cols-2) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                  {COLOR_ELEMENTS.map((el) => {
                    const currentColor = storeTheme[el.key] || '#7219B6';
                    return (
                      <div
                        key={el.key}
                        className="bg-[#FAF7F2] p-3.5 rounded-2xl border border-[#E8DEC8] hover:border-[#7219B6]/60 transition flex flex-col justify-between shadow-2xs group relative"
                      >
                        <div className="flex items-center justify-between w-full mb-2">
                          <span className="text-2xl" title={el.desc}>{el.icon}</span>
                          <label
                            className="relative cursor-pointer group-hover:scale-110 transition shrink-0"
                            title={`Escolher cor de ${el.label}`}
                          >
                            <span
                              className="w-7 h-7 rounded-full block border-2 border-white shadow-sm ring-1 ring-black/15"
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
                                setSelectedPresetId('');
                              }}
                              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                            />
                          </label>
                        </div>

                        <div>
                          <div className="font-bold text-xs sm:text-sm text-[#310B48] leading-tight">
                            {el.label}
                          </div>
                          <div className="text-[11px] font-mono text-stone-500 mt-1 uppercase font-semibold">
                            {currentColor}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* TAB 3: BANNERS E LOGOMARCA */}
          {activeTab === 'banners' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              {/* LOGOMARCA (500x500px) */}
              <div className="bg-[#FFFDF9] p-6 sm:p-7 rounded-3xl border border-[#E8DEC8] shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E8DEC8] pb-3.5 gap-2">
                  <div>
                    <h3 className="font-serif font-black text-lg sm:text-xl text-[#310B48] flex items-center gap-2.5">
                      <span>Logomarca Própria do Ateliê</span>
                      <span className="text-xs sm:text-sm font-bold bg-[#F2E5FF] text-[#7219B6] px-3 py-1 rounded-full border border-[#BA66F2]/30">
                        Medida recomendada: 500 × 500 pixels
                      </span>
                    </h3>
                    <p className="text-sm sm:text-base text-stone-600 mt-1 leading-relaxed">
                      Aceita PNG transparente, JPG e WebP. Será exibida na vitrine e nos orçamentos, recibos e PDFs comerciais.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-6">
                  {/* Logo Preview */}
                  <div className="w-36 h-36 rounded-3xl border-2 border-dashed border-[#D5C7B0] p-2 flex items-center justify-center bg-[#FAF7F2] shrink-0 relative overflow-hidden shadow-xs">
                    {logo ? (
                      <img
                        src={logo}
                        alt="Logomarca"
                        className="w-full h-full object-contain rounded-2xl"
                      />
                    ) : (
                      <div className="text-center text-stone-400">
                        <ImageIcon className="w-9 h-9 mx-auto mb-1.5 opacity-50" />
                        <span className="text-xs font-bold block">Sem Logomarca</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-3 text-center sm:text-left flex-1">
                    <input
                      type="file"
                      ref={logoInputRef}
                      onChange={handleLogoUpload}
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                    />

                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white text-sm sm:text-base font-bold shadow-xs hover:opacity-95 transition cursor-pointer"
                      >
                        <Upload className="w-4.5 h-4.5" />
                        <span>{logo ? 'Substituir Logomarca' : 'Enviar Logomarca (500x500)'}</span>
                      </button>

                      {logo && (
                        <button
                          type="button"
                          onClick={handleRemoveLogo}
                          className="flex items-center gap-1.5 px-4 py-3 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-sm font-bold transition cursor-pointer"
                        >
                          <Trash2 className="w-4.5 h-4.5" />
                          <span>Remover</span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      Dica: Para um resultado perfeito em orçamentos e na loja, prefira imagens quadradas com fundo transparente.
                    </p>
                  </div>
                </div>
              </div>

              {/* INFORMATIVO: CARROSSEL DE BANNERS DESLIZANTE */}
              <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-purple-50 via-[#FAF7F2] to-pink-50 border border-[#BA66F2]/40 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-serif font-black text-xl sm:text-2xl text-[#310B48] flex items-center gap-2.5">
                    <Sparkles className="w-6 h-6 text-[#E615A8]" />
                    <span>Carrossel de Banners da Vitrine (Até 5 Banners)</span>
                  </h3>
                  <p className="text-sm sm:text-base text-stone-700 mt-1 leading-relaxed">
                    Seus banners <strong>passam para os lados</strong> na vitrine das clientes. Você pode colocar <strong>até 5 banners</strong> das suas peças, remover capas que não quiser e ordenar como preferir!
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="file"
                    ref={bannerUploadInputRef}
                    onChange={(e) => {
                      if (editingBannerIndex !== null) {
                        handleBannerUpload(e, editingBannerIndex);
                        setEditingBannerIndex(null);
                      } else {
                        handleBannerUpload(e);
                      }
                    }}
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                  />
                  {banners.length < 5 && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBannerIndex(null);
                        bannerUploadInputRef.current?.click();
                      }}
                      className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold text-sm shadow-md hover:opacity-95 transition flex items-center gap-2 cursor-pointer"
                    >
                      <Plus className="w-4.5 h-4.5 stroke-[3]" />
                      <span>+ Adicionar Banner ({banners.length}/5)</span>
                    </button>
                  )}
                  {banners.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearAllBanners}
                      className="px-3.5 py-2.5 rounded-2xl border border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-xs sm:text-sm transition flex items-center gap-1.5 cursor-pointer"
                      title="Remover todas as capas padrão"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Limpar Capas</span>
                    </button>
                  )}
                </div>
              </div>

              {/* BARRA DE AÇÃO DIRETA: SALVAR BANNERS */}
              <div className="p-4 sm:p-5 rounded-3xl bg-[#FFFDF9] border-2 border-[#7219B6]/40 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h4 className="font-serif font-black text-base sm:text-lg text-[#310B48] flex items-center gap-2">
                    <Save className="w-5 h-5 text-[#E615A8]" />
                    <span>Banners Salvos Diretamente na Loja</span>
                  </h4>
                  <p className="text-xs sm:text-sm text-stone-600 mt-0.5">
                    Ao adicionar ou trocar uma foto, seus banners são salvos e já aparecem na sua vitrine online!
                  </p>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto shrink-0">
                  <button
                    type="button"
                    disabled={savingBanners}
                    onClick={() => handleSaveBannersDirectly()}
                    className="flex-1 sm:flex-initial flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#8219B8] to-[#E615A8] hover:opacity-95 text-white font-black text-sm shadow-md transition cursor-pointer disabled:opacity-50 transform active:scale-95"
                  >
                    <Save className="w-4.5 h-4.5" />
                    <span>{savingBanners ? 'Salvando na Loja...' : 'Salvar Banners na Loja'}</span>
                  </button>

                  {onOpenStorefront && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStorefront();
                      }}
                      className="px-4 py-3.5 rounded-2xl border-2 border-[#7219B6] text-[#7219B6] hover:bg-[#F2E5FF] font-bold text-xs sm:text-sm transition flex items-center gap-1.5 cursor-pointer"
                      title="Ver como ficou na sua loja virtual"
                    >
                      <Store className="w-4 h-4" />
                      <span>Ver Loja</span>
                    </button>
                  )}
                </div>
              </div>

              {bannerSaveSuccess && (
                <div className="p-4 rounded-2xl bg-emerald-50 border-2 border-emerald-400 text-emerald-900 font-bold text-sm flex items-center justify-between gap-2 shadow-xs animate-in fade-in">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>{bannerSaveSuccess}</span>
                  </div>
                  {onOpenStorefront && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStorefront();
                      }}
                      className="underline text-emerald-800 hover:text-emerald-950 text-xs font-black shrink-0 cursor-pointer"
                    >
                      Abrir Loja Agora &rarr;
                    </button>
                  )}
                </div>
              )}

              {bannerSaveError && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 font-bold text-xs sm:text-sm animate-in fade-in">
                  ⚠️ {bannerSaveError}
                </div>
              )}

              {/* Informative Note */}
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center gap-3 text-xs sm:text-sm text-emerald-950 font-medium">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span>
                  <strong>Adaptação automática:</strong> Você só precisa enviar 1 foto para cada banner. O sistema redimensiona e enquadra tudo sozinho para computadores e celulares, permitindo que as clientes passem os banners para os lados no touch do celular!
                </span>
              </div>

              {/* LIVE CAROUSEL PREVIEW IN TAB 3 */}
              {banners.length > 0 && (
                <div className="rounded-3xl border border-[#BA66F2]/40 overflow-hidden bg-stone-900 shadow-lg space-y-2 p-3 sm:p-4">
                  <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-white px-2">
                    <span className="flex items-center gap-2">
                      <Eye className="w-4 h-4 text-[#E615A8]" />
                      <span>Pré-visualização do Carrossel em Tempo Real</span>
                    </span>
                    <span className="text-white/70 text-xs">
                      Banner {(previewBannerIndex % banners.length) + 1} de {banners.length}
                    </span>
                  </div>

                  <div className="relative h-44 sm:h-64 w-full rounded-2xl overflow-hidden group">
                    <img
                      src={banners[previewBannerIndex % banners.length]?.desktop}
                      alt="Banner Preview"
                      className="w-full h-full object-cover transition-all duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />

                    {(banners[previewBannerIndex % banners.length]?.title ||
                      banners[previewBannerIndex % banners.length]?.subtitle) && (
                      <div className="absolute bottom-4 left-4 right-4 text-white drop-shadow-md pointer-events-none">
                        {banners[previewBannerIndex % banners.length]?.title && (
                          <span className="inline-block px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-extrabold border border-white/30 mb-1.5">
                            {banners[previewBannerIndex % banners.length].title}
                          </span>
                        )}
                        {banners[previewBannerIndex % banners.length]?.subtitle && (
                          <p className="text-xs sm:text-sm font-semibold text-white/90 line-clamp-1">
                            {banners[previewBannerIndex % banners.length].subtitle}
                          </p>
                        )}
                      </div>
                    )}

                    {banners.length > 1 && (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewBannerIndex((prev) => (prev - 1 + banners.length) % banners.length);
                          }}
                          className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center cursor-pointer shadow-md border border-white/20"
                          title="Banner anterior"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewBannerIndex((prev) => (prev + 1) % banners.length);
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center cursor-pointer shadow-md border border-white/20"
                          title="Próximo banner"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>

                        <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 bg-black/60 px-2.5 py-1 rounded-full backdrop-blur-xs border border-white/20">
                          {banners.map((_, dotIdx) => (
                            <button
                              key={dotIdx}
                              type="button"
                              onClick={() => setPreviewBannerIndex(dotIdx)}
                              className={`rounded-full transition-all cursor-pointer ${
                                (previewBannerIndex % banners.length) === dotIdx
                                  ? 'w-4 h-1.5 bg-white'
                                  : 'w-1.5 h-1.5 bg-white/40'
                              }`}
                            />
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Banners List (1 to 5) */}
              {banners.length === 0 ? (
                <div className="p-10 rounded-3xl bg-[#FFFDF9] border-2 border-dashed border-[#D5C7B0] text-center space-y-4">
                  <div className="w-16 h-16 rounded-3xl bg-[#F2E5FF] text-[#7219B6] flex items-center justify-center mx-auto">
                    <ImageIcon className="w-8 h-8" />
                  </div>
                  <div>
                    <h4 className="font-bold text-lg text-stone-900">
                      Nenhum banner cadastrado no momento
                    </h4>
                    <p className="text-sm text-stone-600 mt-1 max-w-md mx-auto">
                      Envie as fotos das suas peças favoritas para criar seu carrossel de até 5 banners!
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingBannerIndex(null);
                      bannerUploadInputRef.current?.click();
                    }}
                    className="px-6 py-3 rounded-2xl bg-[#7219B6] text-white font-bold text-base shadow-md hover:bg-[#5C1193] transition inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Plus className="w-5 h-5" />
                    <span>Enviar Primeiro Banner</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {banners.map((bItem, bIdx) => (
                    <div
                      key={bItem.id || bIdx}
                      className="bg-[#FFFDF9] p-5 sm:p-6 rounded-3xl border border-[#E8DEC8] shadow-xs space-y-4 hover:border-[#BA66F2] transition"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E8DEC8] pb-3.5">
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-full bg-[#7219B6] text-white font-black text-sm flex items-center justify-center shadow-xs">
                            {bIdx + 1}
                          </span>
                          <div>
                            <span className="font-serif font-black text-base sm:text-lg text-[#310B48]">
                              Banner {bIdx + 1} de {banners.length}
                            </span>
                            <span className="text-xs text-stone-500 block">
                              {bIdx === 0 ? 'Exibido primeiro ao abrir a loja' : `Slide ${bIdx + 1} do carrossel`}
                            </span>
                          </div>
                        </div>

                        {/* Actions for this banner: Move Left, Move Right, Replace, Delete */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={bIdx === 0}
                            onClick={() => handleMoveBanner(bIdx, 'left')}
                            className="p-2 rounded-xl border border-[#D5C7B0] text-stone-700 hover:bg-[#FAF7F2] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title="Mover banner para a esquerda (anterior)"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            disabled={bIdx === banners.length - 1}
                            onClick={() => handleMoveBanner(bIdx, 'right')}
                            className="p-2 rounded-xl border border-[#D5C7B0] text-stone-700 hover:bg-[#FAF7F2] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            title="Mover banner para a direita (próximo)"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingBannerIndex(bIdx);
                              bannerUploadInputRef.current?.click();
                            }}
                            className="px-3.5 py-2 rounded-xl border border-[#D5C7B0] hover:bg-[#FAF7F2] text-xs sm:text-sm font-bold text-stone-800 transition flex items-center gap-1.5 cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5 text-[#7219B6]" />
                            <span>Trocar Foto</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveBanner(bIdx)}
                            className="px-3 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs sm:text-sm font-bold transition flex items-center gap-1.5 cursor-pointer"
                            title="Remover este banner"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>Remover</span>
                          </button>
                        </div>
                      </div>

                      {/* Banner Image Preview */}
                      <div className="relative h-44 sm:h-56 w-full rounded-2xl overflow-hidden border border-[#D5C7B0] bg-stone-900 shadow-inner">
                        <img
                          src={bItem.desktop}
                          alt={`Banner ${bIdx + 1}`}
                          className="w-full h-full object-cover object-center"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end p-4">
                          <span className="text-white text-xs sm:text-sm font-bold bg-black/60 px-3 py-1 rounded-xl backdrop-blur-xs">
                            Adapta automaticamente para computador e celular
                          </span>
                        </div>
                      </div>

                      {/* Banner Subtitle / Slogan */}
                      <div>
                        <label className="font-bold text-xs sm:text-sm text-stone-700 block mb-1">
                          Texto em Destaque neste Banner (opcional):
                        </label>
                        <input
                          type="text"
                          value={bItem.subtitle || ''}
                          onChange={(e) => handleUpdateBannerSubtitle(bIdx, e.target.value)}
                          placeholder="Ex: Peças Artesanais Exclusivas & Enxovais Personalizados com Amor"
                          className="w-full text-sm sm:text-base px-4 py-2.5 rounded-xl border border-[#D5C7B0] bg-[#FAF7F2] text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                        />
                      </div>
                    </div>
                  ))}

                  {/* Add more button if < 5 */}
                  {banners.length < 5 && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBannerIndex(null);
                        bannerUploadInputRef.current?.click();
                      }}
                      className="w-full py-4 rounded-3xl border-2 border-dashed border-[#BA66F2]/50 hover:border-[#7219B6] bg-[#FAF7F2] hover:bg-[#F2E5FF]/40 text-[#7219B6] font-bold text-base transition flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                    >
                      <Plus className="w-5 h-5 stroke-[2.5]" />
                      <span>+ Adicionar Mais um Banner (Você pode colocar até 5 banners — {banners.length}/5)</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: ORGANIZAÇÃO DOS PRODUTOS */}
          {activeTab === 'organization' && (
            <div className="space-y-6 max-w-4xl mx-auto">
              {/* Opções Gerais de Exibição */}
              <div className="bg-[#FFFDF9] p-6 sm:p-7 rounded-3xl border border-[#E8DEC8] shadow-xs space-y-5">
                <h3 className="font-serif font-black text-lg sm:text-xl text-[#310B48] border-b border-[#E8DEC8] pb-3.5">
                  Regras de Exibição na Vitrine
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex items-start gap-3.5 p-4 sm:p-5 rounded-2xl border border-[#D5C7B0] hover:bg-[#FAF7F2] transition cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showPromotions}
                      onChange={(e) => setShowPromotions(e.target.checked)}
                      className="w-5 h-5 mt-0.5 rounded text-[#E615A8] focus:ring-[#E615A8]"
                    />
                    <div>
                      <span className="font-bold text-sm sm:text-base text-[#310B48] block">
                        Destacar Peças em Promoção
                      </span>
                      <span className="text-xs sm:text-sm text-stone-600 block mt-1 leading-relaxed">
                        Exibe o selo de oferta e o preço promocional com desconto quando cadastrado.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-3.5 p-4 sm:p-5 rounded-2xl border border-[#D5C7B0] hover:bg-[#FAF7F2] transition cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hideUnavailable}
                      onChange={(e) => setHideUnavailable(e.target.checked)}
                      className="w-5 h-5 mt-0.5 rounded text-[#7219B6] focus:ring-[#7219B6]"
                    />
                    <div>
                      <span className="font-bold text-sm sm:text-base text-[#310B48] block">
                        Ocultar Peças Indisponíveis
                      </span>
                      <span className="text-xs sm:text-sm text-stone-600 block mt-1 leading-relaxed">
                        Não exibe produtos desativados ou sem estoque na vitrine das clientes.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Lista e Reordenação de Produtos */}
              <div className="bg-[#FFFDF9] p-6 sm:p-7 rounded-3xl border border-[#E8DEC8] shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#E8DEC8] pb-3.5 gap-2">
                  <div>
                    <h3 className="font-serif font-black text-lg sm:text-xl text-[#310B48]">
                      Ordem e Destaques na Vitrine
                    </h3>
                    <p className="text-sm text-stone-600 mt-0.5">
                      Clique na estrela para destacar no topo da loja. Use as setas para definir a ordem exata de exibição.
                    </p>
                  </div>
                  <span className="self-start sm:self-auto text-xs sm:text-sm font-bold bg-[#F2E5FF] text-[#7219B6] px-3.5 py-1.5 rounded-full border border-[#BA66F2]/30">
                    {orderedProducts.length} Produtos Cadastrados
                  </span>
                </div>

                <div className="space-y-2.5 max-h-96 overflow-y-auto divide-y divide-[#E8DEC8] pr-1">
                  {orderedProducts.map((p, idx) => {
                    const isFeat = featuredProductIds.includes(p.id);
                    return (
                      <div
                        key={p.id}
                        className={`p-3.5 rounded-2xl flex items-center justify-between gap-3.5 transition ${
                          isFeat ? 'bg-amber-50/80 border border-amber-200' : 'hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <div className="flex items-center gap-3.5">
                          <img
                            src={p.photo}
                            alt={p.name}
                            className="w-14 h-14 rounded-2xl object-cover bg-stone-100 shrink-0 border border-[#E8DEC8]"
                          />
                          <div>
                            <div className="font-bold text-sm sm:text-base text-[#310B48] flex items-center gap-2">
                              <span>{p.name}</span>
                              {isFeat && (
                                <span className="bg-amber-100 text-amber-900 text-xs font-black px-2.5 py-0.5 rounded-full flex items-center gap-1 border border-amber-300">
                                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                                  Destaque
                                </span>
                              )}
                            </div>
                            <span className="text-xs sm:text-sm text-stone-600 font-medium">
                              {p.category} &bull; R$ {p.price.toFixed(2)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {/* Toggle Featured */}
                          <button
                            type="button"
                            onClick={() => toggleFeatured(p.id)}
                            className={`p-2.5 rounded-xl transition cursor-pointer ${
                              isFeat
                                ? 'bg-amber-500 text-white shadow-xs'
                                : 'text-stone-400 hover:text-amber-500 hover:bg-[#EFE8D8]'
                            }`}
                            title={isFeat ? 'Remover destaque' : 'Colocar em destaque'}
                          >
                            <Star className="w-5 h-5 fill-current" />
                          </button>

                          {/* Reorder Up */}
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveProduct(idx, 'up')}
                            className="p-2.5 rounded-xl text-stone-700 hover:bg-[#EFE8D8] disabled:opacity-25 disabled:hover:bg-transparent transition cursor-pointer"
                            title="Mover para cima"
                          >
                            <ArrowUp className="w-5 h-5" />
                          </button>

                          {/* Reorder Down */}
                          <button
                            type="button"
                            disabled={idx === orderedProducts.length - 1}
                            onClick={() => moveProduct(idx, 'down')}
                            className="p-2.5 rounded-xl text-stone-700 hover:bg-[#EFE8D8] disabled:opacity-25 disabled:hover:bg-transparent transition cursor-pointer"
                            title="Mover para baixo"
                          >
                            <ArrowDown className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: VISUALIZAR E PUBLICAR (PRÉVIA INTERATIVA) */}
          {activeTab === 'preview' && (
            <div className="space-y-6">
              {/* Preview Controller Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between bg-[#FFFDF9] p-4 sm:p-5 rounded-2xl border border-[#E8DEC8] shadow-xs gap-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-stone-800">Modo de Visualização:</span>
                  <div className="flex items-center bg-[#EFE8D8] p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setPreviewMode('desktop')}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                        previewMode === 'desktop'
                          ? 'bg-[#FFFDF9] text-[#310B48] shadow-xs'
                          : 'text-stone-700 hover:text-[#310B48]'
                      }`}
                    >
                      <Monitor className="w-4 h-4" />
                      <span>Computador</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('mobile')}
                      className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition cursor-pointer ${
                        previewMode === 'mobile'
                          ? 'bg-[#FFFDF9] text-[#310B48] shadow-xs'
                          : 'text-stone-700 hover:text-[#310B48]'
                      }`}
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Celular</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handlePublish}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] hover:opacity-95 text-white text-xs sm:text-sm font-bold shadow-md transition cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Salvando na Loja...' : 'Salvar Alterações na Loja'}</span>
                  </button>

                  {onOpenStorefront && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenStorefront();
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#7219B6] text-[#7219B6] hover:bg-[#F2E5FF] font-bold text-xs sm:text-sm transition cursor-pointer"
                    >
                      <Store className="w-4 h-4" />
                      <span>Abrir Loja</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Preview Canvas Container */}
              <div
                className={`mx-auto rounded-3xl border border-[#D5C7B0] shadow-2xl overflow-hidden transition-all duration-300 ${
                  previewMode === 'mobile' ? 'max-w-sm' : 'max-w-full'
                }`}
                style={{
                  backgroundColor: storeTheme.backgroundColor,
                  color: storeTheme.textColor,
                }}
              >
                {/* Simulated Public Store Header & Dynamic Banner Carousel */}
                <div className="relative">
                  <div
                    className={`w-full overflow-hidden relative ${
                      previewMode === 'mobile' ? 'h-52' : 'h-64 sm:h-72'
                    }`}
                  >
                    {banners.length > 0 ? (
                      <div className="w-full h-full relative group">
                        <img
                          src={
                            previewMode === 'mobile'
                              ? banners[previewBannerIndex % banners.length]?.mobile ||
                                banners[previewBannerIndex % banners.length]?.desktop
                              : banners[previewBannerIndex % banners.length]?.desktop
                          }
                          alt={`Banner ${((previewBannerIndex % banners.length) + 1)}`}
                          className="w-full h-full object-cover transition-all duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent pointer-events-none" />

                        {/* Title and subtitle overlay on preview banner */}
                        {(banners[previewBannerIndex % banners.length]?.title ||
                          banners[previewBannerIndex % banners.length]?.subtitle) && (
                          <div className="absolute top-4 left-4 right-4 text-white drop-shadow-md pointer-events-none">
                            {banners[previewBannerIndex % banners.length]?.title && (
                              <span className="inline-block px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-extrabold border border-white/30 mb-1.5">
                                {banners[previewBannerIndex % banners.length].title}
                              </span>
                            )}
                            {banners[previewBannerIndex % banners.length]?.subtitle && (
                              <p className="text-xs sm:text-sm font-semibold text-white/90 line-clamp-1">
                                {banners[previewBannerIndex % banners.length].subtitle}
                              </p>
                            )}
                          </div>
                        )}

                        {/* Left & Right buttons in preview */}
                        {banners.length > 1 && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewBannerIndex(
                                  (prev) => (prev - 1 + banners.length) % banners.length
                                );
                              }}
                              className="absolute left-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center cursor-pointer transition shadow-md border border-white/20"
                              title="Banner anterior"
                            >
                              <ChevronLeft className="w-4 h-4 stroke-[2.5]" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewBannerIndex((prev) => (prev + 1) % banners.length);
                              }}
                              className="absolute right-2 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center cursor-pointer transition shadow-md border border-white/20"
                              title="Próximo banner"
                            >
                              <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                            </button>

                            {/* Dots indicator */}
                            <div className="absolute bottom-16 sm:bottom-20 left-0 right-0 z-20 flex items-center justify-center gap-1.5">
                              {banners.map((_, dotIdx) => (
                                <button
                                  key={dotIdx}
                                  type="button"
                                  onClick={() => setPreviewBannerIndex(dotIdx)}
                                  className={`rounded-full transition-all cursor-pointer ${
                                    (previewBannerIndex % banners.length) === dotIdx
                                      ? 'w-5 h-1.5 bg-white shadow-xs'
                                      : 'w-1.5 h-1.5 bg-white/45'
                                  }`}
                                />
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="w-full h-full bg-stone-900 flex items-center justify-center text-stone-400 text-xs sm:text-sm">
                        <span>Nenhum banner cadastrado</span>
                      </div>
                    )}
                  </div>

                  {/* Artisan Branding overlay */}
                  <div className="p-4 sm:p-6 relative -mt-16 z-10 flex items-end gap-3.5">
                    {logo ? (
                      <img
                        src={logo}
                        alt="Logo"
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-contain bg-[#FFFDF9] p-1.5 ring-2 ring-white shadow-lg shrink-0 border border-[#E8DEC8]"
                      />
                    ) : (
                      <div
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl flex items-center justify-center text-white font-black text-2xl ring-2 ring-white shadow-lg shrink-0"
                        style={{ backgroundColor: storeTheme.primaryColor }}
                      >
                        {name ? name.slice(0, 1) : 'A'}
                      </div>
                    )}
                    <div className="text-white drop-shadow-sm">
                      <h4
                        className="font-serif font-black text-lg sm:text-2xl leading-tight text-white"
                        style={{ color: '#ffffff' }}
                      >
                        {name || 'Nome do Ateliê'}
                      </h4>
                      <p className="text-xs sm:text-sm text-white/90">
                        Por {artisanName || 'Artesã'} &bull; {tagline || 'Peças artesanais feitas à mão'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Simulated Products Grid in Preview */}
                <div className="p-4 sm:p-6 space-y-4">
                  {/* Category Filter Pill */}
                  <div className="flex gap-2 overflow-x-auto pb-1 text-xs sm:text-sm">
                    <span
                      className="px-3.5 py-1.5 rounded-full font-bold text-white shadow-xs"
                      style={{ backgroundColor: storeTheme.buttonColor }}
                    >
                      Todos os Produtos
                    </span>
                    <span className="px-3.5 py-1.5 rounded-full font-bold bg-[#FFFDF9] text-stone-700 border border-[#E8DEC8]">
                      Costura Criativa
                    </span>
                    <span className="px-3.5 py-1.5 rounded-full font-bold bg-[#FFFDF9] text-stone-700 border border-[#E8DEC8]">
                      Bordados
                    </span>
                  </div>

                  <div
                    className={`grid gap-3.5 ${
                      previewMode === 'mobile' ? 'grid-cols-1' : 'grid-cols-2 sm:grid-cols-3'
                    }`}
                  >
                    {orderedProducts.slice(0, 4).map((p) => {
                      const isFeat = featuredProductIds.includes(p.id);
                      return (
                        <div
                          key={p.id}
                          className="bg-[#FFFDF9] rounded-2xl border border-[#E8DEC8] overflow-hidden shadow-xs flex flex-col justify-between relative"
                        >
                          {isFeat && (
                            <span className="absolute top-2 left-2 bg-amber-500 text-white text-xs font-bold px-2.5 py-0.5 rounded-full z-10 shadow-xs flex items-center gap-1">
                              <Star className="w-3.5 h-3.5 fill-white" />
                              Destaque
                            </span>
                          )}
                          <div className="h-40 w-full overflow-hidden bg-stone-100">
                            <img
                              src={p.photo}
                              alt={p.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-3.5 space-y-2">
                            <h5
                              className="font-bold text-sm sm:text-base line-clamp-1"
                              style={{ color: storeTheme.titleColor }}
                            >
                              {p.name}
                            </h5>
                            <div className="flex items-center justify-between">
                              <span
                                className="font-extrabold text-base sm:text-lg"
                                style={{ color: storeTheme.primaryColor }}
                              >
                                R$ {p.price.toFixed(2)}
                              </span>
                              <span
                                className="text-xs sm:text-sm font-bold px-3 py-1.5 rounded-xl text-white shadow-xs"
                                style={{ backgroundColor: storeTheme.buttonColor }}
                              >
                                Ver Detalhes
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Preview Footer */}
                <div
                  className="py-4 px-6 text-center text-xs sm:text-sm border-t border-black/10 mt-4"
                  style={{ backgroundColor: storeTheme.primaryColor, color: '#ffffff' }}
                >
                  <p className="font-bold text-base">{name || 'Meu Ateliê'}</p>
                  <p className="text-xs sm:text-sm opacity-90 mt-0.5">
                    WhatsApp: {phone} &bull; Feito à Mão com Amor
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        <div className="px-6 py-4.5 bg-[#FAF7F2] border-t border-[#E8DEC8] flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {successMsg && (
              <span className="text-sm font-bold text-emerald-800 flex items-center gap-2 bg-emerald-100 px-4 py-2 rounded-xl border border-emerald-300">
                <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                {successMsg}
              </span>
            )}
            {errorMsg && (
              <span className="text-sm font-bold text-rose-800 flex items-center gap-2 bg-rose-100 px-4 py-2 rounded-xl border border-rose-300">
                ⚠️ {errorMsg}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded-2xl border border-[#D5C7B0] text-stone-700 hover:bg-[#FFFDF9] text-sm sm:text-base font-bold transition cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handlePublish}
              className="flex items-center gap-2 px-7 py-3.5 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#8219B8] to-[#E615A8] hover:opacity-95 text-white text-base font-black shadow-lg hover:shadow-xl transition cursor-pointer disabled:opacity-50 transform active:scale-95"
            >
              <Save className="w-5 h-5" />
              <span>{saving ? 'Salvando na Loja...' : 'Salvar na Loja'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
