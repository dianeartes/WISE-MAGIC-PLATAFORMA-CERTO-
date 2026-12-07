import React, { useState, useEffect, useRef } from 'react';
import { Product, StoreTheme, ArtisanProfile } from '../types';
import { api, getActiveArtisanId } from '../api';
import {
  Store,
  ShoppingCart,
  Phone,
  Clock,
  Sparkles,
  CheckCircle,
  X,
  Plus,
  Minus,
  MessageCircle,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Truck,
  Heart,
  Instagram,
  ShieldCheck,
  Star,
  Tag,
  Image as ImageIcon,
  Youtube,
  Facebook,
  Globe,
  Link as LinkIcon,
  Search,
  Loader2,
} from 'lucide-react';
import { formatPhone } from '../utils/phoneMask';

interface CartItem {
  product: Product;
  quantity: number;
  selectedVariation?: string;
  customizationNotes?: string;
}

interface StorefrontViewProps {
  onBackToAdmin?: () => void;
  artisanIdOverride?: string;
  initialProfile?: ArtisanProfile | null;
}

export const StorefrontView: React.FC<StorefrontViewProps> = ({
  onBackToAdmin,
  artisanIdOverride,
  initialProfile,
}) => {
  // De quem é a loja: 1) artesã do endereço (?loja= / /loja/<id> /
  // ?artisanId=), 2) conta logada vendo a própria loja, 3) vitrine da
  // plataforma (a dona) quando ninguém está logado. Nunca inventa outra
  // artesã: sem id explícito e sem login, é a loja da dona.
  const rawTarget = artisanIdOverride || getActiveArtisanId();
  const targetArtisanId = rawTarget || 'dianearts58@gmail.com';

  const [loading, setLoading] = useState(!initialProfile);
  const [artisanInfo, setArtisanInfo] = useState<any>(initialProfile || null);

  useEffect(() => {
    if (initialProfile) {
      setArtisanInfo(initialProfile);
    }
  }, [initialProfile]);

  const [products, setProducts] = useState<Product[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Selected product modal for customization & gallery
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [modalQuantity, setModalQuantity] = useState(1);
  const [modalVariation, setModalVariation] = useState('');
  const [selectedVariationsMap, setSelectedVariationsMap] = useState<{ [key: string]: string }>({});
  const [modalCustomNotes, setModalCustomNotes] = useState('');

  // Cart
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showCartDrawer, setShowCartDrawer] = useState(false);
  const [selectedShipping, setSelectedShipping] = useState<any>(null);

  // Checkout modal & address states
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerCep, setCustomerCep] = useState('');
  const [customerStreet, setCustomerStreet] = useState('');
  const [customerNumber, setCustomerNumber] = useState('');
  const [customerComplement, setCustomerComplement] = useState('');
  const [customerNeighborhood, setCustomerNeighborhood] = useState('');
  const [customerCity, setCustomerCity] = useState('');
  const [customerState, setCustomerState] = useState('');
  const [isSearchingCep, setIsSearchingCep] = useState(false);
  const [cepFound, setCepFound] = useState(false);
  const [cepError, setCepError] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Carrossel de Banners (Até 5 Banners deslizantes para computador e celular)
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [isAutoPlayPaused, setIsAutoPlayPaused] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const touchEndXRef = useRef<number | null>(null);

  const searchCep = async (cepInput: string) => {
    const raw = cepInput.replace(/\D/g, '');
    if (raw.length !== 8) {
      setCepError('Por favor, informe os 8 dígitos do CEP.');
      return;
    }
    try {
      setIsSearchingCep(true);
      setCepError('');
      const res = await fetch(`https://viacep.com.br/ws/${raw}/json/`);
      const data = await res.json();
      if (data.erro) {
        setCepError('CEP não encontrado. Por favor, confira ou digite seu endereço abaixo.');
        setCepFound(false);
      } else {
        setCustomerStreet(data.logradouro || '');
        setCustomerNeighborhood(data.bairro || '');
        setCustomerCity(data.localidade || '');
        setCustomerState(data.uf || '');
        setCepFound(true);
        setCepError('');
      }
    } catch (e) {
      console.error('Erro ao buscar CEP:', e);
      setCepError('Não foi possível consultar os Correios agora. Preencha o endereço manualmente.');
    } finally {
      setIsSearchingCep(false);
    }
  };

  const handleCepInputChange = (val: string) => {
    const raw = val.replace(/\D/g, '').slice(0, 8);
    const formatted = raw.length > 5 ? `${raw.slice(0, 5)}-${raw.slice(5)}` : raw;
    setCustomerCep(formatted);
    setCepError('');
    if (raw.length === 8) {
      searchCep(raw);
    } else {
      setCepFound(false);
    }
  };

  // Post-order confirmation screen
  const [orderConfirmed, setOrderConfirmed] = useState<{
    orderId: string;
    whatsappUrl: string;
    whatsappMessage?: string;
  } | null>(null);

  useEffect(() => {
    async function loadStore() {
      try {
        setLoading(true);
        const data = await api.getPublicStore(targetArtisanId);
        setArtisanInfo(data.artisan);
        setProducts(data.products);
        if (data.artisan?.deliveryOptions && data.artisan.deliveryOptions.length > 0) {
          setSelectedShipping(data.artisan.deliveryOptions[0]);
        } else {
          setSelectedShipping({ name: 'Envio Correios (PAC)', price: 25.0 });
        }
      } catch (err) {
        console.error('Error loading public store:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStore();
  }, [targetArtisanId]);

  // Apenas categorias que REALMENTE possuem produtos cadastrados na loja (evita abas vazias)
  const categories = [
    'all',
    ...Array.from(
      new Set(
        products.map((p) => p.category).filter(Boolean)
      )
    ),
  ];

  const filteredProducts = products.filter((p) => {
    if (selectedCategory === 'all') return true;
    return p.category === selectedCategory;
  });

  // Featured products (isFeatured or listed in storeSettings)
  const featuredProducts = products.filter(
    (p) => p.isFeatured || artisanInfo?.storeSettings?.featuredProductIds?.includes(p.id)
  );

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const openProductModal = (prod: Product) => {
    setActiveProduct(prod);
    setActivePhotoIndex(0);
    setModalQuantity(1);
    
    // Inicializa mapa de todas as variações da peça (Cor, Tamanho, Modelo, Tema, etc.)
    const initialMap: { [key: string]: string } = {};
    if (prod.variations && prod.variations.length > 0) {
      prod.variations.forEach((v) => {
        if (v.options && v.options.length > 0) {
          initialMap[v.type] = v.options[0];
        }
      });
    }
    setSelectedVariationsMap(initialMap);
    
    const combinedStr = Object.entries(initialMap)
      .map(([type, opt]) => `${type}: ${opt}`)
      .join(' | ');
    setModalVariation(combinedStr);
    setModalCustomNotes('');
  };

  const handleAddToCart = () => {
    if (!activeProduct) return;
    const finalVariation = Object.entries(selectedVariationsMap)
      .filter(([_, opt]) => Boolean(opt))
      .map(([type, opt]) => `${type}: ${opt}`)
      .join(' | ');

    setCart((prev) => [
      ...prev,
      {
        product: activeProduct,
        quantity: modalQuantity,
        selectedVariation: finalVariation || modalVariation,
        customizationNotes: modalCustomNotes,
      },
    ]);
    setActiveProduct(null);
    setShowCartDrawer(true);
  };

  const handleRemoveFromCart = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const cartSubtotal = cart.reduce(
    (acc, it) => acc + (it.product.promoPrice ?? it.product.price) * it.quantity,
    0
  );
  const shippingCost = selectedShipping?.price || 0;
  const cartTotal = cartSubtotal + shippingCost;
  const totalItemsCount = cart.reduce((acc, it) => acc + it.quantity, 0);

  // Submit order to backend first, then generate WhatsApp message
  const handleFinalizeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      alert('Por favor, preencha seu nome e telefone/WhatsApp.');
      return;
    }

    const isPickup = selectedShipping?.name?.toLowerCase().includes('retirada');
    let computedAddress = customerAddress.trim();
    if (isPickup) {
      computedAddress = 'Retirada no Ateliê';
    } else if (customerStreet.trim() || customerCep.trim()) {
      const parts: string[] = [];
      if (customerStreet.trim()) parts.push(customerStreet.trim());
      if (customerNumber.trim()) parts.push(`nº ${customerNumber.trim()}`);
      if (customerComplement.trim()) parts.push(`(${customerComplement.trim()})`);
      if (customerNeighborhood.trim()) parts.push(`Bairro: ${customerNeighborhood.trim()}`);
      if (customerCity.trim() || customerState.trim()) parts.push(`${customerCity.trim()}/${customerState.trim()}`);
      if (customerCep.trim()) parts.push(`CEP: ${customerCep.trim()}`);
      computedAddress = parts.join(', ');
    }

    if (!isPickup && !computedAddress) {
      alert('Por favor, informe seu CEP ou endereço para a entrega das peças.');
      return;
    }

    try {
      setSubmittingOrder(true);

      const itemsPayload = cart.map((item) => ({
        productId: item.product.id,
        name: item.product.name,
        photo: item.product.photo,
        quantity: item.quantity,
        unitPrice: item.product.promoPrice ?? item.product.price,
        selectedVariation: item.selectedVariation,
        customizationNotes: item.customizationNotes,
      }));

      const orderPayload = {
        customer: {
          name: customerName.trim(),
          phone: customerPhone.trim(),
          address: computedAddress,
        },
        items: itemsPayload,
        shippingMethod: selectedShipping,
        notes: customerNotes.trim(),
      };

      const res = await api.submitPublicOrder(targetArtisanId, orderPayload);

      setCart([]);
      setShowCheckoutModal(false);
      setShowCartDrawer(false);
      setOrderConfirmed({
        orderId: res.orderId,
        whatsappUrl: res.whatsappUrl,
        whatsappMessage: res.whatsappMessage,
      });

      // Auto redirect to WhatsApp after a brief delay
      if (res.whatsappUrl) {
        setTimeout(() => {
          window.open(res.whatsappUrl, '_blank');
        }, 1200);
      }
    } catch (err) {
      console.error('Error submitting order:', err);
      alert('Ocorreu um erro ao registrar seu pedido. Por favor, tente novamente.');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const openArtisanWhatsAppDirect = () => {
    if (!artisanInfo?.phone) return;
    const cleanPhone = artisanInfo.phone.replace(/\D/g, '');
    const greeting = encodeURIComponent(
      `Olá, ${artisanInfo.name}! Vi suas peças na sua vitrine online e gostaria de tirar uma dúvida sobre encomendas.`
    );
    window.open(`https://wa.me/55${cleanPhone}?text=${greeting}`, '_blank');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#7219B6] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-base font-bold text-stone-800">Carregando vitrine artesanal...</p>
        </div>
      </div>
    );
  }

  // Active theme colors customized by artisan
  const theme: StoreTheme = artisanInfo?.storeTheme || {
    primaryColor: artisanInfo?.primaryColor || '#7219B6',
    secondaryColor: '#E615A8',
    buttonColor: '#E615A8',
    accentColor: '#BA66F2',
    backgroundColor: '#FAF7F2', // Creme suave e acolhedor solicitado pela usuária
    titleColor: '#310B48',
    textColor: '#33243E',
  };

  const getSocialUrl = (type: string, handleOrUrl?: string): string => {
    if (!handleOrUrl) return '';
    const clean = handleOrUrl.trim();
    if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
    if (type === 'instagram') {
      const handle = clean.replace(/^@/, '');
      return `https://instagram.com/${handle}`;
    }
    if (type === 'tiktok') {
      const handle = clean.replace(/^@/, '');
      return `https://tiktok.com/@${handle}`;
    }
    if (type === 'youtube') {
      const handle = clean.replace(/^@/, '');
      return `https://youtube.com/@${handle}`;
    }
    return `https://${clean}`;
  };

  const desktopBannerImg =
    artisanInfo?.banner ||
    'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1920&q=85';
  const mobileBannerImg = artisanInfo?.mobileBanner || desktopBannerImg;

  // Active product photos (up to 5 photos)
  const currentProductPhotos = activeProduct
    ? activeProduct.photos && activeProduct.photos.length > 0
      ? activeProduct.photos
      : [activeProduct.photo]
    : [];

  return (
    <div
      className="min-h-screen flex flex-col font-sans antialiased transition-colors"
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
      }}
    >
      {/* Top Admin Notice if accessed from admin */}
      {onBackToAdmin && (
        <div className="bg-[#21072F] text-white text-xs sm:text-sm py-2.5 px-4 border-b border-white/20 sticky top-0 z-40">
          <div className="max-w-6xl lg:max-w-7xl mx-auto flex items-center justify-between">
            <span className="flex items-center gap-2 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
              Modo de Visualização: Vitrine Oficial da Cliente
            </span>
            <button
              onClick={onBackToAdmin}
              className="text-[#BA66F2] hover:text-white font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Voltar ao Painel MEU ATELIÊ</span>
            </button>
          </div>
        </div>
      )}

      {/* Top Announcement Bar */}
      <div
        className="text-white text-xs sm:text-sm md:text-base py-2.5 px-4 text-center font-bold tracking-wide shadow-xs"
        style={{
          background: `linear-gradient(135deg, ${theme.primaryColor} 0%, ${theme.buttonColor} 100%)`,
        }}
      >
        <div className="max-w-6xl lg:max-w-7xl mx-auto flex items-center justify-center gap-2">
          <Sparkles className="w-4.5 h-4.5 text-white shrink-0" />
          <span>Vitrine Oficial &bull; Peças 100% Personalizadas Feitas à Mão sob Encomenda</span>
          <Sparkles className="w-4.5 h-4.5 text-white shrink-0" />
        </div>
      </div>

      {/* 1. CARROSSEL DE BANNERS QUE PASSA PARA OS LADOS (Até 5 Banners, Desktop & Celular) */}
      {(() => {
        const rawBanners =
          artisanInfo?.banners && artisanInfo.banners.length > 0
            ? artisanInfo.banners
            : [
                {
                  id: 'b-default',
                  desktop: desktopBannerImg,
                  mobile: mobileBannerImg,
                  title: artisanInfo?.name || 'Diane Artes',
                  subtitle: artisanInfo?.bannerTagline || 'Peças artesanais exclusivas feitas com amor',
                },
              ];
        const bannerList = rawBanners.slice(0, 5);
        const hasMultiple = bannerList.length > 1;

        const handlePrev = (e: React.MouseEvent) => {
          e.stopPropagation();
          setCurrentBannerIndex((prev) => (prev - 1 + bannerList.length) % bannerList.length);
        };

        const handleNext = (e: React.MouseEvent) => {
          e.stopPropagation();
          setCurrentBannerIndex((prev) => (prev + 1) % bannerList.length);
        };

        const handleTouchStart = (e: React.TouchEvent) => {
          touchStartXRef.current = e.targetTouches[0].clientX;
        };

        const handleTouchMove = (e: React.TouchEvent) => {
          touchEndXRef.current = e.targetTouches[0].clientX;
        };

        const handleTouchEnd = () => {
          if (touchStartXRef.current !== null && touchEndXRef.current !== null) {
            const diff = touchStartXRef.current - touchEndXRef.current;
            if (diff > 40) {
              setCurrentBannerIndex((prev) => (prev + 1) % bannerList.length);
            } else if (diff < -40) {
              setCurrentBannerIndex((prev) => (prev - 1 + bannerList.length) % bannerList.length);
            }
          }
          touchStartXRef.current = null;
          touchEndXRef.current = null;
        };

        return (
          <div className="w-full max-w-6xl lg:max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 select-none">
            <div
              className="relative w-full overflow-hidden rounded-3xl bg-stone-900 shadow-2xl group border border-[#E8DEC8]"
              onMouseEnter={() => setIsAutoPlayPaused(true)}
              onMouseLeave={() => setIsAutoPlayPaused(false)}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
            >
              <div className="relative w-full aspect-[16/7] sm:aspect-[16/6] md:aspect-[3.2/1] min-h-[160px] sm:min-h-[220px] max-h-[500px] overflow-hidden bg-stone-950 flex items-center justify-center">
                {/* Sliding Track */}
                <div
                  className="flex h-full w-full transition-transform duration-500 ease-out items-center"
                  style={{ transform: `translateX(-${currentBannerIndex * 100}%)` }}
                >
                  {bannerList.map((bannerItem: any, idx: number) => (
                    <div key={bannerItem.id || idx} className="w-full h-full shrink-0 relative flex items-center justify-center">
                      {bannerItem.mobile && bannerItem.mobile !== bannerItem.desktop ? (
                        <>
                          <img
                            src={bannerItem.mobile}
                            alt={bannerItem.title || `Banner ${idx + 1}`}
                            className="sm:hidden w-full h-full object-contain object-center"
                          />
                          <img
                            src={bannerItem.desktop || desktopBannerImg}
                            alt={bannerItem.title || `Banner ${idx + 1}`}
                            className="hidden sm:block w-full h-full object-cover object-center"
                          />
                        </>
                      ) : (
                        <img
                          src={bannerItem.desktop || bannerItem.mobile || desktopBannerImg}
                          alt={bannerItem.title || `Banner ${idx + 1}`}
                          className="w-full h-full object-contain sm:object-cover object-center"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />

                      {(bannerItem.title || bannerItem.subtitle) && (
                        <div className="absolute top-4 left-4 right-4 sm:top-6 sm:left-6 max-w-xl text-white drop-shadow-md pointer-events-none">
                          {bannerItem.title && (
                            <span className="inline-block px-3 py-1 rounded-full bg-black/40 backdrop-blur-md text-xs sm:text-sm font-extrabold border border-white/30 mb-1.5 text-white">
                              {bannerItem.title}
                            </span>
                          )}
                          {bannerItem.subtitle && (
                            <p className="text-xs sm:text-sm md:text-base font-semibold text-white/95 line-clamp-2">
                              {bannerItem.subtitle}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Botões para passar para a esquerda e direita */}
                {hasMultiple && (
                  <>
                    <button
                      type="button"
                      onClick={handlePrev}
                      className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/55 hover:bg-black/80 backdrop-blur-md text-white flex items-center justify-center border border-white/30 shadow-2xl transition transform active:scale-90 cursor-pointer"
                      aria-label="Banner anterior (deslizar para o lado esquerdo)"
                      title="Banner anterior"
                    >
                      <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
                    </button>

                    <button
                      type="button"
                      onClick={handleNext}
                      className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-black/55 hover:bg-black/80 backdrop-blur-md text-white flex items-center justify-center border border-white/30 shadow-2xl transition transform active:scale-90 cursor-pointer"
                      aria-label="Próximo banner (deslizar para o lado direito)"
                      title="Próximo banner"
                    >
                      <ChevronRight className="w-6 h-6 stroke-[2.5]" />
                    </button>
                  </>
                )}

                {/* Bolinhas indicadoras e contador de banners */}
                {hasMultiple && (
                  <div className="absolute bottom-4 left-0 right-0 z-20 flex items-center justify-center gap-2">
                    <div className="px-3 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/20 flex items-center gap-2 shadow-lg">
                      {bannerList.map((_: any, dotIdx: number) => (
                        <button
                          key={dotIdx}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCurrentBannerIndex(dotIdx);
                          }}
                          className={`transition-all rounded-full cursor-pointer ${
                            currentBannerIndex === dotIdx
                              ? 'w-6 h-2 bg-white shadow-md'
                              : 'w-2 h-2 bg-white/45 hover:bg-white/80'
                          }`}
                          aria-label={`Ir para banner ${dotIdx + 1}`}
                        />
                      ))}
                      <span className="text-[11px] font-black text-white ml-1">
                        {currentBannerIndex + 1}/{bannerList.length}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Atelier Identity Card */}
      <div className="max-w-6xl lg:max-w-7xl mx-auto px-4 sm:px-6 relative -mt-8 sm:-mt-12 pb-8 z-10">
        <div className="bg-[#FFFDF9] rounded-3xl p-5 sm:p-7 shadow-xl border border-[#E8DEC8]">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-6">
            {/* Atelier Identity */}
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left w-full sm:w-auto">
              {/* Atelier Logo Avatar */}
              <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-3xl bg-[#FFFDF9] p-2 shadow-2xl ring-4 ring-[#FFFDF9] shrink-0 overflow-hidden flex items-center justify-center relative border border-[#E8DEC8] -mt-12 sm:-mt-16">
                {artisanInfo?.logo ? (
                  <img
                    src={artisanInfo.logo}
                    alt={artisanInfo.name}
                    className="w-full h-full object-contain rounded-2xl"
                  />
                ) : (
                  <div
                    className="w-full h-full rounded-2xl flex items-center justify-center text-white font-black text-3xl sm:text-4xl"
                    style={{ backgroundColor: theme.primaryColor }}
                  >
                    {artisanInfo?.name?.slice(0, 1) || 'A'}
                  </div>
                )}
                <div
                  className="absolute bottom-1 right-1 bg-emerald-500 w-4.5 h-4.5 rounded-full ring-2 ring-white"
                  title="Ateliê Online"
                />
              </div>

              {/* Text Info */}
              <div className="space-y-1.5 text-stone-900">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F2E5FF] text-[#7219B6] text-xs font-bold border border-[#BA66F2]/30">
                  <Heart className="w-3.5 h-3.5 text-[#E615A8] fill-[#E615A8]" />
                  <span>Ateliê Artesanal Exclusivo</span>
                </div>

                <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black font-serif tracking-tight text-[#310B48]">
                  {artisanInfo?.name || 'Diane Artes'}
                </h1>

                <p className="text-sm sm:text-base text-stone-600 font-medium flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span>
                    Por <strong className="text-stone-800">{artisanInfo?.artisanName || 'Diane Rocha'}</strong>
                  </span>
                  {(artisanInfo?.tagline || artisanInfo?.bannerTagline) && (
                    <>
                      <span className="text-stone-400">&bull;</span>
                      <span className="text-amber-800 font-semibold">
                        {artisanInfo?.tagline || artisanInfo?.bannerTagline}
                      </span>
                    </>
                  )}
                </p>
              </div>
            </div>

            {/* Quick Actions (WhatsApp & Cart) */}
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-3 w-full sm:w-auto">
              {artisanInfo?.phone && (
                <button
                  onClick={openArtisanWhatsAppDirect}
                  className="px-5 py-3 sm:px-6 sm:py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm sm:text-base shadow-md transition flex items-center gap-2 cursor-pointer"
                >
                  <MessageCircle className="w-5 h-5 fill-white text-emerald-600" />
                  <span>Falar no WhatsApp</span>
                </button>
              )}

              <button
                onClick={() => setShowCartDrawer(true)}
                className="px-5 py-3 sm:px-6 sm:py-3.5 rounded-2xl text-white font-bold text-sm sm:text-base shadow-md transition flex items-center gap-2.5 cursor-pointer"
                style={{ backgroundColor: theme.buttonColor }}
              >
                <ShoppingCart className="w-5 h-5" />
                <span>Carrinho</span>
                {totalItemsCount > 0 && (
                  <span className="bg-white text-stone-900 font-black px-2.5 py-0.5 rounded-full text-xs sm:text-sm shadow-xs">
                    {totalItemsCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Bio & Details Strip */}
          <div className="mt-5 pt-4 border-t border-stone-200 grid grid-cols-1 md:grid-cols-3 gap-5 text-stone-700">
            <div className="md:col-span-2 space-y-3">
              <p className="text-sm sm:text-base leading-relaxed text-stone-700 font-normal">
                {artisanInfo?.bio ||
                  'Peças exclusivas de costura criativa, sublimação personalizada e bordados finos feitos à mão com cuidado e dedicação.'}
              </p>

              {/* Redes Sociais da Artesã (Instagram, YouTube, etc.) */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {artisanInfo?.instagram && (
                  <a
                    href={getSocialUrl('instagram', artisanInfo.instagram)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-600 to-purple-600 hover:opacity-95 text-white text-xs sm:text-sm font-bold shadow-xs transition"
                  >
                    <Instagram className="w-4 h-4 text-white" />
                    <span>Instagram: {artisanInfo.instagram}</span>
                  </a>
                )}

                {artisanInfo?.youtube && (
                  <a
                    href={getSocialUrl('youtube', artisanInfo.youtube)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs sm:text-sm font-bold shadow-xs transition"
                  >
                    <Youtube className="w-4 h-4 text-white" />
                    <span>Canal no YouTube</span>
                  </a>
                )}

                {artisanInfo?.facebook && (
                  <a
                    href={getSocialUrl('facebook', artisanInfo.facebook)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-xs transition"
                  >
                    <Facebook className="w-4 h-4 text-white" />
                    <span>Facebook</span>
                  </a>
                )}

                {artisanInfo?.tiktok && (
                  <a
                    href={getSocialUrl('tiktok', artisanInfo.tiktok)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-900 hover:bg-black text-white text-xs sm:text-sm font-bold shadow-xs transition border border-stone-300"
                  >
                    <Globe className="w-4 h-4 text-white" />
                    <span>TikTok: {artisanInfo.tiktok}</span>
                  </a>
                )}

                {artisanInfo?.pinterest && (
                  <a
                    href={getSocialUrl('pinterest', artisanInfo.pinterest)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs sm:text-sm font-bold shadow-xs transition"
                  >
                    <Heart className="w-4 h-4 text-white fill-white" />
                    <span>Pinterest</span>
                  </a>
                )}

                {artisanInfo?.otherSocial && (
                  <a
                    href={getSocialUrl('other', artisanInfo.otherSocial)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#7219B6] hover:bg-[#8B5CF6] text-white text-xs sm:text-sm font-bold shadow-xs transition"
                  >
                    <LinkIcon className="w-4 h-4 text-white" />
                    <span>{artisanInfo?.otherSocialLabel || 'Site Oficial'}</span>
                  </a>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2.5 text-xs sm:text-sm bg-[#FAF7F2] p-4 rounded-2xl border border-stone-200 text-stone-700">
              <div className="flex items-center gap-2.5">
                <Truck className="w-5 h-5 text-amber-700 shrink-0" />
                <span className="font-medium">{artisanInfo?.deliveryInfo || 'Retirada no ateliê ou envio pelos Correios'}</span>
              </div>
              {artisanInfo?.address && (
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-5 h-5 text-purple-700 shrink-0" />
                  <span className="font-medium">{artisanInfo.address}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. PRODUTOS EM DESTAQUE (Se houver produtos marcados com estrela) */}
      {featuredProducts.length > 0 && (
        <section className="max-w-6xl lg:max-w-7xl mx-auto px-4 sm:px-6 pt-8 w-full">
          <div className="flex items-center gap-2 mb-4">
            <div className="p-1.5 rounded-xl bg-amber-500 text-white shadow-xs">
              <Star className="w-5 h-5 fill-white" />
            </div>
            <div>
              <h2
                className="text-lg sm:text-xl font-serif font-black"
                style={{ color: theme.titleColor }}
              >
                Peças em Destaque
              </h2>
              <p className="text-xs text-stone-500">
                Seleção especial de peças mais pedidas do nosso ateliê
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredProducts.slice(0, 3).map((prod) => (
              <div
                key={`feat-${prod.id}`}
                className="bg-[#FFFDF9] rounded-3xl border border-[#E8DEC8] shadow-sm hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden group cursor-pointer relative"
                onClick={() => openProductModal(prod)}
              >
                <div className="relative h-64 sm:h-72 w-full overflow-hidden bg-stone-100">
                  <img
                    src={prod.photo}
                    alt={prod.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  />
                  <span className="absolute top-3 left-3 bg-amber-500 text-white text-xs sm:text-sm font-black px-3.5 py-1.5 rounded-full shadow-md flex items-center gap-1.5">
                    <Star className="w-4 h-4 fill-white" />
                    Destaque
                  </span>
                  {prod.promoPrice && prod.promoPrice < prod.price && (
                    <span className="absolute top-3 right-3 bg-rose-600 text-white text-xs sm:text-sm font-black px-3 py-1.5 rounded-full shadow-md flex items-center gap-1.5">
                      <Tag className="w-4 h-4" />
                      OFERTA
                    </span>
                  )}
                </div>

                <div className="p-6 space-y-2.5">
                  <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-stone-500">
                    {prod.category}
                  </span>
                  <h3
                    className="font-serif font-black text-xl sm:text-2xl line-clamp-1"
                    style={{ color: theme.titleColor }}
                  >
                    {prod.name}
                  </h3>
                  <div className="flex items-center justify-between pt-3 border-t border-[#E8DEC8]">
                    <div>
                      <div
                        className="font-serif font-black text-2xl sm:text-3xl"
                        style={{ color: theme.primaryColor }}
                      >
                        {formatCurrency(prod.promoPrice ?? prod.price)}
                      </div>
                      {prod.promoPrice && prod.promoPrice < prod.price && (
                        <div className="text-sm text-stone-400 line-through">
                          {formatCurrency(prod.price)}
                        </div>
                      )}
                    </div>
                    <button
                      className="px-5 py-2.5 rounded-xl text-white font-black text-sm sm:text-base shadow-md transition"
                      style={{ backgroundColor: theme.buttonColor }}
                    >
                      Personalizar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Categorias da Loja */}
      <div className="max-w-6xl lg:max-w-7xl mx-auto px-4 sm:px-6 py-6 w-full">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2
              className="text-2xl sm:text-3xl font-serif font-black"
              style={{ color: theme.titleColor }}
            >
              Catálogo de Produtos & Encomendas
            </h2>
            <p className="text-base sm:text-lg text-stone-700 mt-1">
              Escolha uma peça para personalizar com seu nome, cores e detalhes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-none">
          {categories.map((cat) => {
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-6 py-3 rounded-2xl text-base sm:text-lg font-bold whitespace-nowrap transition cursor-pointer ${
                  isSelected
                    ? 'text-white shadow-md'
                    : 'bg-[#FFFDF9] border border-[#E8DEC8] text-stone-800 hover:bg-[#FAF7F2]'
                }`}
                style={{
                  backgroundColor: isSelected ? theme.buttonColor : undefined,
                }}
              >
                {cat === 'all' ? '✨ Ver Todas as Peças' : cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Vitrine de Produtos (Grid) */}
      <main className="max-w-6xl lg:max-w-7xl mx-auto px-4 sm:px-6 pb-20 flex-1 w-full">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {filteredProducts.map((prod) => {
            const photoCount = prod.photos && prod.photos.length > 0 ? prod.photos.length : 1;
            return (
              <div
                key={prod.id}
                className="bg-[#FFFDF9] rounded-3xl border border-[#E8DEC8] shadow-xs hover:shadow-xl transition-all duration-300 flex flex-col justify-between overflow-hidden group"
              >
                <div>
                  {/* Photo */}
                  <div className="relative overflow-hidden h-64 sm:h-72 bg-stone-100">
                    <img
                      src={prod.photo}
                      alt={prod.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    />
                    <span className="absolute top-3 left-3 bg-stone-900/85 backdrop-blur-md text-white text-xs sm:text-sm font-bold px-3.5 py-1.5 rounded-full shadow-md">
                      {prod.category}
                    </span>

                    {/* Multiple Photos Badge */}
                    {photoCount > 1 && (
                      <span className="absolute top-3 right-3 bg-black/65 text-white text-xs sm:text-sm font-bold px-3 py-1 rounded-full backdrop-blur-xs flex items-center gap-1.5 shadow-xs">
                        <ImageIcon className="w-3.5 h-3.5" />
                        {photoCount} fotos
                      </span>
                    )}

                    {prod.promoPrice && prod.promoPrice < prod.price && (
                      <span className="absolute bottom-3 right-3 bg-rose-600 text-white text-xs sm:text-sm font-black px-3 py-1 rounded-full shadow-md">
                        PROMOÇÃO
                      </span>
                    )}

                    {prod.isCustomizable && (
                      <span
                        className="absolute bottom-3 left-3 text-white text-xs sm:text-sm font-bold px-3.5 py-1.5 rounded-xl shadow-md flex items-center gap-1.5"
                        style={{ backgroundColor: theme.primaryColor }}
                      >
                        <Sparkles className="w-4 h-4" />
                        Personalizável
                      </span>
                    )}
                  </div>

                  {/* Content */}
                  <div className="p-5 sm:p-6 space-y-3">
                    <h3
                      className="font-serif font-black text-xl sm:text-2xl transition leading-snug"
                      style={{ color: theme.titleColor }}
                    >
                      {prod.name}
                    </h3>
                    <p className="text-base sm:text-lg text-stone-700 leading-relaxed line-clamp-2">
                      {prod.description}
                    </p>
                    <div className="flex items-center gap-2 text-sm sm:text-base text-stone-600 pt-1">
                      <Clock className="w-4.5 h-4.5 text-stone-400 shrink-0" />
                      <span>Produção artesanal: ~{prod.productionDays} dias úteis</span>
                    </div>
                  </div>
                </div>

                {/* Price and CTA Button */}
                <div className="p-5 sm:p-6 pt-0 border-t border-[#E8DEC8] flex items-center justify-between gap-3 mt-3">
                  <div>
                    <span className="text-xs sm:text-sm text-stone-500 block font-bold">Valor da peça</span>
                    <div
                      className="font-serif font-black text-2xl sm:text-3xl"
                      style={{ color: theme.primaryColor }}
                    >
                      {formatCurrency(prod.promoPrice ?? prod.price)}
                    </div>
                    {prod.promoPrice && prod.promoPrice < prod.price && (
                      <div className="text-sm text-stone-400 line-through">
                        {formatCurrency(prod.price)}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => openProductModal(prod)}
                    className="px-5 py-3.5 rounded-2xl text-white font-black text-sm sm:text-base shadow-md transition flex items-center gap-2 cursor-pointer"
                    style={{ backgroundColor: theme.buttonColor }}
                  >
                    <Plus className="w-4.5 h-4.5 stroke-[3]" />
                    <span>Personalizar & Pedir</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </main>

      {/* MODAL: Galeria de Fotos e Personalização do Produto (Fundo Creme Acolhedor) */}
      {activeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-[#E8DEC8] my-6 animate-in fade-in zoom-in-95 text-stone-800">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E8DEC8] mb-4">
              <div>
                <span
                  className="text-xs sm:text-sm font-bold uppercase tracking-wider"
                  style={{ color: theme.primaryColor }}
                >
                  Personalize sua peça sob encomenda
                </span>
                <h3
                  className="font-serif font-black text-2xl sm:text-3xl"
                  style={{ color: theme.titleColor }}
                >
                  {activeProduct.name}
                </h3>
              </div>
              <button
                onClick={() => setActiveProduct(null)}
                className="p-2 rounded-full text-stone-500 hover:text-stone-900 hover:bg-[#EFE8D8] cursor-pointer transition"
                aria-label="Fechar"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="space-y-4">
              {/* GALERIA DE FOTOGRAFIAS PADRONIZADA (Até 5 fotos sem distorção) */}
              <div className="space-y-2">
                <div className="relative h-64 sm:h-80 rounded-2xl overflow-hidden bg-[#FFFDF9] border border-[#E8DEC8] flex items-center justify-center shadow-xs">
                  <img
                    src={currentProductPhotos[activePhotoIndex] || currentProductPhotos[0]}
                    alt={activeProduct.name}
                    className="w-full h-full object-contain"
                  />

                  {currentProductPhotos.length > 1 && (
                    <>
                      {/* Prev / Next controls */}
                      <button
                        type="button"
                        onClick={() =>
                          setActivePhotoIndex((prev) =>
                            prev === 0 ? currentProductPhotos.length - 1 : prev - 1
                          )
                        }
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-xs cursor-pointer shadow-md"
                        aria-label="Foto anterior"
                      >
                        <ChevronLeft className="w-5 h-5 sm:w-6 sm:h-6" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActivePhotoIndex((prev) =>
                            prev === currentProductPhotos.length - 1 ? 0 : prev + 1
                          )
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 text-white hover:bg-black/80 backdrop-blur-xs cursor-pointer shadow-md"
                        aria-label="Próxima foto"
                      >
                        <ChevronRight className="w-5 h-5 sm:w-6 sm:h-6" />
                      </button>

                      <span className="absolute bottom-3 right-3 bg-black/70 text-white text-xs sm:text-sm px-3 py-1 rounded-full font-bold backdrop-blur-xs">
                        {activePhotoIndex + 1} de {currentProductPhotos.length}
                      </span>
                    </>
                  )}
                </div>

                {/* Thumbnails row if more than 1 photo */}
                {currentProductPhotos.length > 1 && (
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-1 pt-1">
                    {currentProductPhotos.map((imgUrl, pIdx) => {
                      const isActive = activePhotoIndex === pIdx;
                      return (
                        <button
                          key={pIdx}
                          type="button"
                          onClick={() => setActivePhotoIndex(pIdx)}
                          className={`w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden border-2 transition shrink-0 cursor-pointer ${
                            isActive
                              ? 'ring-2 ring-offset-2 border-transparent'
                              : 'border-[#E8DEC8] opacity-75 hover:opacity-100'
                          }`}
                          style={{
                            boxShadow: isActive ? `0 0 0 2px ${theme.buttonColor}` : undefined,
                          }}
                        >
                          <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <p className="text-base sm:text-lg text-stone-700 leading-relaxed">
                {activeProduct.description}
              </p>

              {/* Múltiplas Variações (Cor, Tamanho, Modelo, Tema, etc.) */}
              {activeProduct.variations && activeProduct.variations.length > 0 && (
                <div className="space-y-4 pt-1">
                  {activeProduct.variations.map((v, vIdx) => (
                    <div key={vIdx} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <label
                          className="text-sm sm:text-base font-bold block"
                          style={{ color: theme.titleColor }}
                        >
                          Escolha a {v.type}:
                        </label>
                        <span className="text-xs text-stone-500 font-semibold">
                          Selecionado: <strong className="text-stone-900">{selectedVariationsMap[v.type] || v.options[0]}</strong>
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {v.options.map((opt) => {
                          const isSelected = selectedVariationsMap[v.type] === opt;
                          return (
                            <button
                              type="button"
                              key={opt}
                              onClick={() => {
                                const nextMap = { ...selectedVariationsMap, [v.type]: opt };
                                setSelectedVariationsMap(nextMap);
                                const combinedStr = Object.entries(nextMap)
                                  .map(([type, choice]) => `${type}: ${choice}`)
                                  .join(' | ');
                                setModalVariation(combinedStr);
                              }}
                              className={`p-3 rounded-xl text-sm sm:text-base font-bold border transition text-center cursor-pointer ${
                                isSelected
                                  ? 'ring-2 shadow-xs font-black'
                                  : 'border-[#E8DEC8] text-stone-800 bg-[#FFFDF9] hover:bg-stone-50'
                              }`}
                              style={{
                                borderColor: isSelected ? theme.buttonColor : undefined,
                                backgroundColor: isSelected ? `${theme.primaryColor}18` : undefined,
                                color: isSelected ? theme.primaryColor : undefined,
                              }}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Campo de Personalização */}
              {activeProduct.isCustomizable && (
                <div className="space-y-2">
                  <label
                    className="text-base sm:text-lg font-bold flex items-center gap-2"
                    style={{ color: theme.titleColor }}
                  >
                    <Sparkles className="w-5 h-5" style={{ color: theme.buttonColor }} />
                    <span>Detalhes para Personalização da sua Peça:</span>
                  </label>
                  <input
                    type="text"
                    value={modalCustomNotes}
                    onChange={(e) => setModalCustomNotes(e.target.value)}
                    placeholder={
                      activeProduct.customizationPrompt ||
                      'Ex: Nome a bordar: Maria Eduarda / Tema Safari'
                    }
                    className="w-full px-4 py-3.5 rounded-2xl border border-[#D5C7B0] bg-[#FFFDF9] text-base focus:outline-none focus:ring-2"
                    style={{
                      accentColor: theme.buttonColor,
                    }}
                  />
                  <p className="text-xs sm:text-sm text-stone-600">
                    Você poderá conferir e ajustar todos os detalhes também pelo WhatsApp com a artesã.
                  </p>
                </div>
              )}

              {/* Quantidade */}
              <div className="flex items-center justify-between pt-2">
                <span className="text-base sm:text-lg font-bold text-stone-800">Quantidade:</span>
                <div className="flex items-center gap-3 bg-[#EFE8D8] p-1.5 rounded-2xl">
                  <button
                    onClick={() => setModalQuantity((q) => Math.max(1, q - 1))}
                    className="p-2 rounded-xl bg-[#FFFDF9] shadow-xs text-stone-800 hover:bg-white cursor-pointer"
                  >
                    <Minus className="w-4.5 h-4.5" />
                  </button>
                  <span className="font-black text-lg w-9 text-center">{modalQuantity}</span>
                  <button
                    onClick={() => setModalQuantity((q) => q + 1)}
                    className="p-2 rounded-xl bg-[#FFFDF9] shadow-xs text-stone-800 hover:bg-white cursor-pointer"
                  >
                    <Plus className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>

              {/* Footer Modal CTA */}
              <div className="pt-4 border-t border-[#E8DEC8] flex items-center justify-between gap-4">
                <div>
                  <span className="text-xs sm:text-sm text-stone-500 block font-bold">Total do item</span>
                  <div
                    className="font-serif font-black text-2xl sm:text-3xl"
                    style={{ color: theme.primaryColor }}
                  >
                    {formatCurrency(
                      (activeProduct.promoPrice ?? activeProduct.price) * modalQuantity
                    )}
                  </div>
                </div>

                <button
                  onClick={handleAddToCart}
                  className="px-6 py-4 rounded-2xl text-white font-black text-base sm:text-lg shadow-lg transition flex items-center gap-2.5 cursor-pointer"
                  style={{ backgroundColor: theme.buttonColor }}
                >
                  <ShoppingCart className="w-5 h-5 sm:w-6 sm:h-6" />
                  <span>Adicionar ao Carrinho</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DRAWER DO CARRINHO (Fundo Creme Acolhedor) */}
      {showCartDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <div className="bg-[#FAF7F2] w-full max-w-md h-full flex flex-col justify-between shadow-2xl p-6 sm:p-8 animate-in slide-in-from-right duration-200 border-l border-[#E8DEC8] text-stone-800">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#E8DEC8] mb-4">
                <div className="flex items-center gap-2.5">
                  <ShoppingCart className="w-7 h-7" style={{ color: theme.primaryColor }} />
                  <h3
                    className="font-serif font-black text-2xl"
                    style={{ color: theme.titleColor }}
                  >
                    Seu Carrinho ({totalItemsCount})
                  </h3>
                </div>
                <button
                  onClick={() => setShowCartDrawer(false)}
                  className="p-2 rounded-full text-stone-500 hover:text-stone-900 hover:bg-[#EFE8D8] cursor-pointer"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {cart.length === 0 ? (
                <div className="py-20 text-center text-stone-400">
                  <ShoppingCart className="w-14 h-14 mx-auto mb-3 opacity-40 text-stone-400" />
                  <p className="text-lg font-bold text-stone-700">Seu carrinho está vazio</p>
                  <p className="text-sm text-stone-500 mt-1">
                    Navegue pela vitrine e adicione suas peças personalizadas!
                  </p>
                </div>
              ) : (
                <div className="space-y-3.5 max-h-[55vh] overflow-y-auto pr-1">
                  {cart.map((item, index) => (
                    <div
                      key={index}
                      className="p-4 rounded-2xl border border-[#E8DEC8] flex gap-3.5 relative bg-[#FFFDF9] shadow-xs"
                    >
                      <img
                        src={item.product.photo}
                        alt={item.product.name}
                        className="w-18 h-18 rounded-xl object-cover shrink-0"
                      />
                      <div className="flex-1 min-w-0 pr-6">
                        <h4
                          className="font-black text-base truncate"
                          style={{ color: theme.titleColor }}
                        >
                          {item.product.name}
                        </h4>
                        <div className="text-sm font-semibold text-stone-600">
                          {item.quantity}x{' '}
                          {formatCurrency(item.product.promoPrice ?? item.product.price)}
                        </div>
                        {item.selectedVariation && (
                          <div
                            className="text-xs sm:text-sm font-bold mt-0.5"
                            style={{ color: theme.primaryColor }}
                          >
                            {item.selectedVariation}
                          </div>
                        )}
                        {item.customizationNotes && (
                          <div className="text-xs sm:text-sm text-stone-600 italic mt-0.5 truncate">
                            &quot;{item.customizationNotes}&quot;
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => handleRemoveFromCart(index)}
                        className="absolute top-2.5 right-2.5 p-1.5 text-stone-400 hover:text-rose-600 cursor-pointer"
                        title="Remover"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="pt-4 border-t border-[#E8DEC8] space-y-3.5">
                {/* Opções de Entrega */}
                {(() => {
                  const opts =
                    artisanInfo?.deliveryOptions && artisanInfo.deliveryOptions.length > 0
                      ? artisanInfo.deliveryOptions
                      : [
                          { name: 'Envio Correios (PAC)', price: 25.0 },
                          { name: 'Envio Correios (SEDEX)', price: 42.0 },
                          { name: 'A Combinar Entrega pelo WhatsApp', price: 0 },
                          { name: 'Retirada no Ateliê (Sem custo)', price: 0 },
                        ];
                  return (
                    <div className="space-y-1.5">
                      <label className="text-xs sm:text-sm font-bold text-stone-700 block flex items-center gap-1.5">
                        <Truck className="w-4 h-4 text-[#7219B6]" />
                        <span>Opção de Entrega / Retirada:</span>
                      </label>
                      <select
                        value={selectedShipping?.name || opts[0].name}
                        onChange={(e) => {
                          const opt = opts.find((o: any) => o.name === e.target.value);
                          if (opt) setSelectedShipping(opt);
                        }}
                        className="w-full px-3.5 py-3 rounded-xl border border-[#D5C7B0] bg-[#FFFDF9] text-sm font-bold text-stone-900 focus:ring-2 focus:ring-[#7219B6] outline-none"
                      >
                        {opts.map((opt: any) => (
                          <option key={opt.name} value={opt.name}>
                            {opt.name} ({opt.price === 0 ? 'Grátis / A combinar' : formatCurrency(opt.price)})
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })()}

                <div className="space-y-1.5 text-sm sm:text-base text-stone-700">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span className="font-bold">{formatCurrency(cartSubtotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Frete / Entrega:</span>
                    <span className="font-bold">{shippingCost === 0 ? 'Grátis' : formatCurrency(shippingCost)}</span>
                  </div>
                  <div className="flex justify-between text-lg sm:text-xl font-black pt-2 border-t border-[#E8DEC8]">
                    <span style={{ color: theme.titleColor }}>Total Estimado:</span>
                    <span style={{ color: theme.primaryColor }}>{formatCurrency(cartTotal)}</span>
                  </div>
                </div>

                <button
                  onClick={() => setShowCheckoutModal(true)}
                  className="w-full py-4 rounded-2xl text-white font-black text-base sm:text-lg shadow-lg transition flex items-center justify-center gap-2.5 cursor-pointer"
                  style={{ backgroundColor: theme.buttonColor }}
                >
                  <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                  <span>Avançar para Enviar Pedido</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Finalizar Pedido & Dados da Cliente (Fundo Creme Acolhedor & Fontes Maiores) */}
      {showCheckoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[#E8DEC8] my-8 animate-in fade-in zoom-in-95 text-stone-800">
            <div className="flex items-center justify-between pb-3.5 border-b border-[#E8DEC8] mb-5">
              <div>
                <span
                  className="text-xs sm:text-sm font-bold uppercase tracking-wider block"
                  style={{ color: theme.primaryColor }}
                >
                  Etapa Final
                </span>
                <h3
                  className="font-serif font-black text-2xl sm:text-3xl"
                  style={{ color: theme.titleColor }}
                >
                  Seus Dados para Encomenda
                </h3>
              </div>
              <button
                onClick={() => setShowCheckoutModal(false)}
                className="p-2 rounded-full text-stone-500 hover:text-stone-900 hover:bg-[#EFE8D8] cursor-pointer transition"
                aria-label="Fechar"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <form onSubmit={handleFinalizeOrder} className="space-y-4 text-base">
              <div>
                <label className="font-bold text-sm sm:text-base text-stone-800 block mb-1.5">
                  Seu Nome Completo *
                </label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ex: Ana Clara Menezes"
                  className="w-full px-4 py-3.5 rounded-2xl border border-[#D5C7B0] bg-[#FFFDF9] text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7219B6]"
                />
              </div>

              <div>
                <label className="font-bold text-sm sm:text-base text-stone-800 block mb-1.5">
                  Seu WhatsApp com DDD *
                </label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(formatPhone(e.target.value, customerPhone))}
                  placeholder="(86) 99955-0248"
                  maxLength={15}
                  className="w-full px-4 py-3.5 rounded-2xl border border-[#D5C7B0] bg-[#FFFDF9] text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7219B6] font-mono"
                />
                <span className="text-xs sm:text-sm text-stone-600 mt-1.5 block">
                  A artesã entrará em contato por este número para confirmar seu pedido.
                </span>
              </div>

              {/* SELEÇÃO DA FORMA DE ENTREGA / FRETE */}
              <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#E8DEC8] space-y-2">
                <label className="font-bold text-sm sm:text-base text-stone-800 flex items-center gap-2">
                  <Truck className="w-5 h-5 text-[#7219B6]" />
                  <span>Forma de Entrega / Envio *</span>
                </label>
                <select
                  value={selectedShipping?.name || ''}
                  onChange={(e) => {
                    const allOpts =
                      artisanInfo?.deliveryOptions && artisanInfo.deliveryOptions.length > 0
                        ? artisanInfo.deliveryOptions
                        : [
                            { name: 'Envio Correios (PAC)', price: 25.0 },
                            { name: 'Envio Correios (SEDEX)', price: 42.0 },
                            { name: 'A Combinar Entrega pelo WhatsApp', price: 0 },
                            { name: 'Retirada no Ateliê (Sem custo)', price: 0 },
                          ];
                    const found = allOpts.find((o: any) => o.name === e.target.value);
                    if (found) setSelectedShipping(found);
                  }}
                  className="w-full px-4 py-3 rounded-xl border border-[#D5C7B0] bg-white text-base text-stone-900 font-semibold focus:outline-none focus:ring-2 focus:ring-[#7219B6]"
                >
                  {(artisanInfo?.deliveryOptions && artisanInfo.deliveryOptions.length > 0
                    ? artisanInfo.deliveryOptions
                    : [
                        { name: 'Envio Correios (PAC)', price: 25.0 },
                        { name: 'Envio Correios (SEDEX)', price: 42.0 },
                        { name: 'A Combinar Entrega pelo WhatsApp', price: 0 },
                        { name: 'Retirada no Ateliê (Sem custo)', price: 0 },
                      ]
                  ).map((opt: any) => (
                    <option key={opt.name} value={opt.name}>
                      {opt.name} — {opt.price === 0 ? 'Grátis / A combinar' : formatCurrency(opt.price)}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-stone-600">
                  {selectedShipping?.name?.toLowerCase().includes('retirada')
                    ? 'A artesã enviará o endereço do ateliê para você retirar no dia combinado.'
                    : selectedShipping?.name?.toLowerCase().includes('combinar')
                    ? 'O frete será calculado pela artesã no WhatsApp com desconto dos Correios / transportadora.'
                    : 'Envio seguro com código de rastreamento enviado diretamente no seu WhatsApp.'}
                </p>
              </div>

              {/* CAIXINHA EXCLUSIVA DE CEP E ENDEREÇO COM PREENCHIMENTO AUTOMÁTICO */}
              {selectedShipping?.name?.toLowerCase().includes('retirada') ? (
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block text-base text-emerald-950">
                      Retirada presencial no Ateliê
                    </span>
                    <p className="text-xs sm:text-sm text-emerald-800 mt-0.5">
                      Você não precisa preencher endereço para entrega. O endereço completo do ateliê e horário para retirada serão passados no WhatsApp!
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] border border-[#E8DEC8] space-y-3.5">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-sm sm:text-base text-stone-800 flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-[#E615A8]" />
                      <span>Endereço de Entrega das Peças</span>
                    </label>
                    <span className="text-xs text-stone-500 font-medium">Busca Automática Correios</span>
                  </div>

                  {/* Caixinha Exclusiva de CEP */}
                  <div>
                    <label className="font-bold text-xs sm:text-sm text-stone-700 block mb-1">
                      CEP da Residência / Entrega *
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          value={customerCep}
                          onChange={(e) => handleCepInputChange(e.target.value)}
                          placeholder="Ex: 01310-100"
                          maxLength={9}
                          className="w-full px-4 py-3 rounded-xl border border-[#D5C7B0] bg-white font-mono font-bold text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7219B6]"
                        />
                        {isSearchingCep && (
                          <div className="absolute right-3 top-3.5 flex items-center gap-1.5 text-xs text-[#7219B6] font-bold">
                            <Loader2 className="w-4 h-4 animate-spin text-[#7219B6]" />
                            <span>Buscando...</span>
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => searchCep(customerCep)}
                        disabled={isSearchingCep || customerCep.replace(/\D/g, '').length < 8}
                        className="px-4 py-3 rounded-xl bg-[#7219B6] hover:bg-[#58118f] text-white font-bold text-sm transition flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                      >
                        <Search className="w-4 h-4" />
                        <span>Buscar</span>
                      </button>
                    </div>

                    {cepError && (
                      <p className="text-xs text-rose-600 font-semibold mt-1.5">
                        {cepError}
                      </p>
                    )}
                    {cepFound && (
                      <p className="text-xs text-emerald-700 font-bold mt-1.5 flex items-center gap-1.5">
                        <CheckCircle className="w-4 h-4 text-emerald-600" />
                        Endereço localizado com sucesso!
                      </p>
                    )}
                  </div>

                  {/* Rua / Logradouro */}
                  <div>
                    <label className="font-bold text-xs sm:text-sm text-stone-700 block mb-1">
                      Rua / Avenida / Logradouro *
                    </label>
                    <input
                      type="text"
                      value={customerStreet}
                      onChange={(e) => setCustomerStreet(e.target.value)}
                      placeholder="Ex: Rua das Flores"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-white text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7219B6]"
                    />
                  </div>

                  {/* Número e Complemento */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-xs sm:text-sm text-stone-700 block mb-1">
                        Número *
                      </label>
                      <input
                        type="text"
                        value={customerNumber}
                        onChange={(e) => setCustomerNumber(e.target.value)}
                        placeholder="Ex: 142"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-white text-base font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7219B6]"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-xs sm:text-sm text-stone-700 block mb-1">
                        Complemento / Apto
                      </label>
                      <input
                        type="text"
                        value={customerComplement}
                        onChange={(e) => setCustomerComplement(e.target.value)}
                        placeholder="Ex: Apto 32 / Bloco B"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-white text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7219B6]"
                      />
                    </div>
                  </div>

                  {/* Bairro e Cidade/UF */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-xs sm:text-sm text-stone-700 block mb-1">
                        Bairro
                      </label>
                      <input
                        type="text"
                        value={customerNeighborhood}
                        onChange={(e) => setCustomerNeighborhood(e.target.value)}
                        placeholder="Ex: Jardim Paulista"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-white text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7219B6]"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-xs sm:text-sm text-stone-700 block mb-1">
                        Cidade / UF
                      </label>
                      <input
                        type="text"
                        value={customerCity && customerState ? `${customerCity} - ${customerState}` : customerCity || customerState}
                        onChange={(e) => {
                          const val = e.target.value;
                          setCustomerCity(val);
                        }}
                        placeholder="Ex: São Paulo - SP"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-[#D5C7B0] bg-white text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7219B6]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="font-bold text-sm sm:text-base text-stone-800 block mb-1.5">
                  Observações Adicionais (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  placeholder="Ex: Gostaria que as cores combinassem com o quarto do bebê..."
                  className="w-full px-4 py-3 rounded-2xl border border-[#D5C7B0] bg-[#FFFDF9] text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#7219B6] resize-none"
                />
              </div>

              {/* Box de Resumo com Fundo Creme */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#FFFDF9] border border-[#E8DEC8] space-y-2 text-base">
                <div className="flex justify-between text-stone-700">
                  <span>Itens ({totalItemsCount}):</span>
                  <span className="font-bold">{formatCurrency(cartSubtotal)}</span>
                </div>
                <div className="flex justify-between text-stone-700">
                  <span>Entrega:</span>
                  <span className="font-bold">{shippingCost === 0 ? 'Grátis' : formatCurrency(shippingCost)}</span>
                </div>
                <div
                  className="flex justify-between font-black text-lg sm:text-xl pt-2 border-t border-[#E8DEC8]"
                  style={{ color: theme.titleColor }}
                >
                  <span>Total do Pedido:</span>
                  <span style={{ color: theme.primaryColor }}>{formatCurrency(cartTotal)}</span>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCheckoutModal(false)}
                  className="px-5 py-3.5 rounded-2xl bg-[#EFE8D8] hover:bg-[#E2D8C0] text-stone-800 font-bold text-base transition cursor-pointer"
                >
                  Voltar
                </button>

                <button
                  type="submit"
                  disabled={submittingOrder}
                  className="px-6 py-4 rounded-2xl text-white font-black text-base sm:text-lg shadow-lg transition flex items-center gap-2.5 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: theme.buttonColor }}
                >
                  {submittingOrder ? (
                    <span>Registrando Pedido...</span>
                  ) : (
                    <>
                      <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6 fill-white" />
                      <span>Concluir & Abrir no WhatsApp</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRMAÇÃO DO PEDIDO (Sucesso com Fundo Creme & Fontes Confortáveis) */}
      {orderConfirmed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="bg-[#FAF7F2] rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-[#E8DEC8] text-center space-y-4 animate-in zoom-in-95 text-stone-800">
            <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-md">
              <CheckCircle className="w-8 h-8" />
            </div>

            <h3
              className="font-serif font-black text-2xl sm:text-3xl"
              style={{ color: theme.titleColor }}
            >
              Pedido Registrado com Sucesso!
            </h3>

            <div
              className="p-3.5 bg-[#FFFDF9] rounded-2xl font-mono font-bold text-base border border-[#E8DEC8]"
              style={{ color: theme.primaryColor }}
            >
              Código do Pedido: {orderConfirmed.orderId}
            </div>

            <p className="text-base sm:text-lg text-stone-700 leading-relaxed">
              Seu pedido já foi <strong>salvo com segurança</strong> no sistema da artesã! Agora clique no botão abaixo para conversar no WhatsApp e combinar os detalhes da encomenda:
            </p>

            <div className="pt-2 flex flex-col gap-3">
              <a
                href={orderConfirmed.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-base sm:text-lg shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-6 h-6 fill-white text-emerald-600" />
                <span>Conversar no WhatsApp com a Artesã</span>
              </a>

              <button
                onClick={() => setOrderConfirmed(null)}
                className="w-full py-3.5 rounded-2xl bg-[#EFE8D8] hover:bg-[#E2D8C0] text-stone-800 font-bold text-base transition cursor-pointer"
              >
                Continuar Navegando na Vitrine
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rodapé da Loja (100% Personalizado, Creme Acolhedor com Redes Sociais) */}
      <footer
        className="text-white py-12 px-4 mt-auto border-t border-black/10"
        style={{ backgroundColor: theme.primaryColor }}
      >
        <div className="max-w-6xl lg:max-w-7xl mx-auto space-y-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-left">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              {artisanInfo?.logo && (
                <img
                  src={artisanInfo.logo}
                  alt={artisanInfo.name}
                  className="w-14 h-14 rounded-2xl object-contain bg-[#FFFDF9] p-1.5 shadow-md border border-white/20"
                />
              )}
              <div>
                <div className="font-serif font-black text-xl sm:text-2xl text-white">
                  {artisanInfo?.name}
                </div>
                <div className="text-sm sm:text-base text-white/90 mt-0.5">
                  Por <strong>{artisanInfo?.artisanName}</strong> &bull; Peças Feitas à Mão com Amor
                </div>
              </div>
            </div>

            {/* Redes sociais no rodapé */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              {artisanInfo?.instagram && (
                <a
                  href={getSocialUrl('instagram', artisanInfo.instagram)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/20 hover:bg-white/30 backdrop-blur-xs text-white text-sm font-bold transition border border-white/25"
                  title="Instagram"
                >
                  <Instagram className="w-4 h-4 text-white" />
                  <span>Instagram</span>
                </a>
              )}

              {artisanInfo?.youtube && (
                <a
                  href={getSocialUrl('youtube', artisanInfo.youtube)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-red-600/90 hover:bg-red-600 text-white text-sm font-bold transition shadow-xs"
                  title="YouTube"
                >
                  <Youtube className="w-4 h-4 text-white" />
                  <span>YouTube</span>
                </a>
              )}

              {artisanInfo?.facebook && (
                <a
                  href={getSocialUrl('facebook', artisanInfo.facebook)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-600/90 hover:bg-blue-600 text-white text-sm font-bold transition shadow-xs"
                  title="Facebook"
                >
                  <Facebook className="w-4 h-4 text-white" />
                  <span>Facebook</span>
                </a>
              )}

              {artisanInfo?.phone && (
                <button
                  onClick={openArtisanWhatsAppDirect}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-600/90 hover:bg-emerald-600 text-white text-sm font-bold transition shadow-xs cursor-pointer"
                  title="WhatsApp"
                >
                  <MessageCircle className="w-4 h-4 text-white" />
                  <span>WhatsApp</span>
                </button>
              )}
            </div>
          </div>

          <div className="pt-6 border-t border-white/20 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm text-white/80">
            <div>
              {artisanInfo?.deliveryInfo && (
                <span>Envio & Retirada: {artisanInfo.deliveryInfo}</span>
              )}
            </div>
            <div>
              &copy; {new Date().getFullYear()} {artisanInfo?.name || 'Meu Ateliê'} &bull; Todos os direitos reservados
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
