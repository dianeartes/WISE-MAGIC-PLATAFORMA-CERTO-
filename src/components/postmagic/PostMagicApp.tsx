// POSTMAGIC AI — estúdio de IA publicitário feito pela dona no Google Flow,
// portado para dentro da WiseMagic (Design e Divulgação).
// Geração pelo SERVIDOR com a chave do Gemini já salva no Admin API;
// produtos e galeria salvos no navegador, separados por cliente.
import React, { useState } from 'react';
import {
  Sparkles,
  Home,
  Camera,
  Type,
  Layers,
  User,
  Megaphone,
  Images,
  Package,
  Settings,
  PlusCircle,
  Menu,
  X,
  Wand2,
  ArrowLeft,
  ArrowRight,
  Film,
  Palette,
} from 'lucide-react';
import type { NavSection, Product, GeneratedImageItem } from './types.ts';
import './postmagic.css';
import { ImageUploader } from './components/ImageUploader.tsx';
import { ProductStudio } from './components/ProductStudio.tsx';
import { PovModule } from './components/PovModule.tsx';
import { PostCreator } from './components/PostCreator.tsx';
import { CarouselModule } from './components/CarouselModule.tsx';
import { AdCampaigns } from './components/AdCampaigns.tsx';
import { Gallery } from './components/Gallery.tsx';
import { ProductLibrary } from './components/ProductLibrary.tsx';
import { ProductVideo } from './components/ProductVideo.tsx';
import { MagicDesignCollection } from './components/MagicDesignCollection.tsx';
import { ImageEditor } from './components/ImageEditor.tsx';
import { analyzeProductImage } from './services/analyzer.ts';
import { compressImageBase64 } from './services/generate.ts';
import { usePostMagicState } from './hooks/usePostMagicState.ts';

interface PostMagicAppProps {
  onClose: () => void;
  userEmail?: string;
}

export function PostMagicApp({ onClose, userEmail }: PostMagicAppProps) {
  const [currentSection, setCurrentSection] = useState<NavSection>('home');
  const [products, setProducts] = usePostMagicState<Product[]>(
    'products_v2',
    [],
    (raw): raw is Product[] => Array.isArray(raw),
    userEmail,
  );
  const [currentProduct, setCurrentProduct] = usePostMagicState<Product | null>(
    'current_product_v2',
    null,
    (raw): raw is Product | null => raw === null || (typeof raw === 'object' && raw !== null && 'id' in raw),
    userEmail,
  );
  const [generatedImages, setGeneratedImages] = usePostMagicState<GeneratedImageItem[]>(
    'gallery_v2',
    [],
    (raw): raw is GeneratedImageItem[] => Array.isArray(raw),
    userEmail,
  );
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [editingImage, setEditingImage] = useState<GeneratedImageItem | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const handleProductCreated = (product: Product) => {
    const exists = products.find((p) => p.id === product.id);
    if (exists) {
      setProducts(products.map((p) => (p.id === product.id ? product : p)));
    } else {
      setProducts([product, ...products]);
    }
    setCurrentProduct(product);
  };
  const handleNewProject = () => {
    setCurrentProduct(null);
    setCurrentSection('create-images');
  };
  const handleAnalyzeProduct = async (product: Product) => {
    setIsAnalyzing(true);
    try {
      const analysis = await analyzeProductImage(product.originalBase64, product.originalMimeType);
      const updatedProduct = { ...product, analysis };
      handleProductCreated(updatedProduct);
    } catch (err) {
      console.error('Erro na análise:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };
  // A galeria guarda cópias comprimidas (no máximo 1024 px) para caber no
  // navegador; a cópia em tamanho original continua na tela do módulo,
  // de onde a pessoa baixa em qualidade total.
  const handleGenerateSuccess = (newImages: GeneratedImageItem[]) => {
    void (async () => {
      const compressed = await Promise.all(
        newImages.map(async (img) => {
          const c = await compressImageBase64(img.base64, img.mimeType);
          return c === img.base64 ? img : { ...img, base64: c, mimeType: 'image/jpeg' };
        }),
      );
      setGeneratedImages((prev) => [...compressed, ...prev]);
    })();
  };
  const handleToggleFavorite = (imageId: string) => {
    setGeneratedImages((prev) =>
      prev.map((img) => (img.id === imageId ? { ...img, isFavorite: !img.isFavorite } : img)),
    );
  };
  const handleDeleteImage = (imageId: string) => {
    setGeneratedImages((prev) => prev.filter((img) => img.id !== imageId));
  };
  const handleSaveEditedCopy = (editedCopy: GeneratedImageItem) => {
    setGeneratedImages((prev) => [editedCopy, ...prev]);
  };
  const navItems: { id: NavSection; label: string; icon: any }[] = [
    { id: 'home', label: 'Início', icon: Home },
    { id: 'create-images', label: 'Criar Imagens', icon: PlusCircle },
    { id: 'product-photos', label: 'Fotos de Produtos', icon: Camera },
    { id: 'product-video', label: 'Vídeo Publicitário (Cinematic)', icon: Film },
    { id: 'create-posts', label: 'Criar Posts', icon: Type },
    { id: 'carousels', label: 'Carrosséis', icon: Layers },
    { id: 'design-collection', label: 'Magic Design Collection', icon: Palette },
    { id: 'pov-photos', label: 'Fotos POV', icon: User },
    { id: 'ad-campaigns', label: 'Campanhas Publicitárias', icon: Megaphone },
    { id: 'my-gallery', label: 'Minha Galeria', icon: Images },
    { id: 'my-products', label: 'Meus Produtos', icon: Package },
    { id: 'settings', label: 'Configurações', icon: Settings },
  ];
  return (
    <div className="postmagic-app flex h-screen w-full bg-[#17151B] text-[#F5F0F7] overflow-hidden font-sans select-none">
      {/* Menu Lateral Fixo / Drawer Responsivo */}
      <aside
        className={`fixed md:relative z-40 h-full w-64 bg-[#24212B] border-r border-[#303038] flex flex-col justify-between transition-transform duration-300 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-5 space-y-6 overflow-y-auto">
          {/* Logo POSTMAGIC AI */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#B56BE8] via-[#D477D7] to-[#E78BCB] p-0.5 flex items-center justify-center shadow-lg shadow-[#7541A0]/30">
              <div className="w-full h-full bg-[#17151B] rounded-[10px] flex items-center justify-center">
                <Wand2 className="text-[#B56BE8]" size={20} />
              </div>
            </div>
            <div>
              <h1 className="font-extrabold text-base tracking-wider bg-gradient-to-r from-[#B56BE8] via-[#D477D7] to-[#E78BCB] bg-clip-text text-transparent">
                POSTMAGIC AI
              </h1>
              <p className="text-[9px] text-gray-400 font-semibold tracking-tight">ESTÚDIO DE IA PUBLICITÁRIO</p>
            </div>
          </div>
          {/* Navegação Principal */}
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentSection === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    setCurrentSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-gradient-to-r from-[#7541A0] to-[#B56BE8] text-white shadow-md'
                      : 'text-gray-400 hover:text-white hover:bg-[#303038]/50'
                  }`}
                >
                  <Icon size={16} className={isActive ? 'text-white' : 'text-[#B56BE8]'} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
        {/* Rodapé do Menu */}
        <div className="p-4 border-t border-[#303038] bg-[#17151B]/40 text-left">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span className="text-[10px] font-bold text-gray-300">WISE MAGIC ENGINE READY</span>
          </div>
          <p className="text-[9px] text-gray-400 mt-1">Preservação visual ativa de produto</p>
        </div>
      </aside>
      {/* Conteúdo Principal */}
      <div className="flex-1 flex flex-col h-full min-w-0 overflow-hidden">
        {/* Cabeçalho do Aplicativo */}
        <header className="h-16 border-b border-[#303038] bg-[#24212B]/80 backdrop-blur-md px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="flex items-center gap-2 px-3 py-1.5 bg-[#17151B] border border-[#303038] hover:border-[#B56BE8] rounded-lg text-gray-300 hover:text-white transition-colors text-xs font-semibold shrink-0"
              title="Voltar para a WiseMagic"
            >
              <ArrowLeft size={16} /> <span className="hidden sm:inline">Voltar para WiseMagic</span>
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden text-gray-300 hover:text-white p-1"
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
            <span className="text-xs font-bold text-gray-300 tracking-wider uppercase">
              {navItems.find((n) => n.id === currentSection)?.label}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {currentProduct && (
              <div className="hidden sm:flex items-center gap-2 bg-[#17151B] px-3 py-1.5 rounded-full border border-[#7541A0]/40">
                <span className="w-2 h-2 rounded-full bg-[#B56BE8]"></span>
                <span className="font-semibold text-gray-200 truncate max-w-[150px]">{currentProduct.name}</span>
              </div>
            )}
            <button
              onClick={handleNewProject}
              className="px-3.5 py-1.5 bg-gradient-to-r from-[#B56BE8] via-[#D477D7] to-[#E78BCB] text-white font-bold rounded-lg shadow-md hover:opacity-95 text-xs flex items-center gap-1.5"
            >
              <PlusCircle size={14} /> Novo Produto
            </button>
            <button
              onClick={onClose}
              className="p-2 bg-[#17151B] hover:bg-[#303038] text-gray-300 hover:text-white rounded-lg border border-[#303038] transition-colors"
              title="Voltar"
            >
              <X size={16} />
            </button>
          </div>
        </header>
        {/* Área de Trabalho Scrollável */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-6">
          {/* Módulo Inteligente de Envio de Produto (Sempre visível nos módulos de criação) */}
          {['create-images', 'product-photos', 'product-video', 'pov-photos', 'create-posts', 'carousels', 'design-collection', 'ad-campaigns'].includes(
            currentSection,
          ) && (
            <ImageUploader
              currentProduct={currentProduct}
              onProductCreated={handleProductCreated}
              onAnalyzeProduct={handleAnalyzeProduct}
              isAnalyzing={isAnalyzing}
            />
          )}
          {/* Renderização Condicional de Telas */}
          {currentSection === 'home' && (
            <div className="space-y-6 text-left">
              {/* Hero Banner Home */}
              <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-[#7541A0] via-[#303038] to-[#17151B] p-8 border border-[#7541A0]/40 shadow-2xl">
                <div className="relative z-10 space-y-3 max-w-xl lg:max-w-3xl">
                  <span className="px-3 py-1 bg-[#B56BE8]/20 border border-[#B56BE8]/40 text-[#D477D7] rounded-full text-[10px] font-extrabold uppercase tracking-widest">
                    POSTMAGIC AI ESTÚDIO
                  </span>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                    Transforme fotos simples em anúncios profissionais com IA.
                  </h1>
                  <p className="text-xs text-gray-300">
                    Crie ensaios comerciais de estúdio, lifestyle, posts de venda e carrosséis mantendo 100% da identidade original do seu produto.
                  </p>
                  <div className="pt-2">
                    <button
                      onClick={() => setCurrentSection('create-images')}
                      className="px-6 py-3 bg-gradient-to-r from-[#B56BE8] via-[#D477D7] to-[#E78BCB] text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-2 hover:opacity-95 transition-all"
                    >
                      <Sparkles size={16} /> Começar Agora <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
              {/* Grid de Acesso Rápido aos Módulos */}
              <div>
                <h2 className="text-sm font-bold text-gray-200 mb-3 uppercase tracking-wider">Módulos Inteligentes</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {[
                    {
                      id: 'product-photos',
                      title: 'Product Photo Studio',
                      desc: 'Ensaios de estúdio, lifestyle, luxo e catálogo',
                      icon: Camera,
                    },
                    {
                      id: 'pov-photos',
                      title: 'POV Product Experience',
                      desc: 'Pessoas e mãos interagindo com o produto em tempo real',
                      icon: User,
                    },
                    {
                      id: 'create-posts',
                      title: 'Post Magic Creator',
                      desc: 'Posts de venda, promoções e lançamentos com tipografia',
                      icon: Type,
                    },
                    {
                      id: 'carousels',
                      title: 'Magic Carousel',
                      desc: 'Sequências visuais narrativas de 5 a 10 slides',
                      icon: Layers,
                    },
                    {
                      id: 'ad-campaigns',
                      title: 'Magic Ads Studio',
                      desc: 'Campanhas publicitárias para datas comemorativas e Black Friday',
                      icon: Megaphone,
                    },
                    {
                      id: 'my-gallery',
                      title: 'Minha Galeria',
                      desc: 'Gerencie e baixe suas imagens geradas em alta resolução',
                      icon: Images,
                    },
                  ].map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <div
                        key={mod.id}
                        onClick={() => setCurrentSection(mod.id as NavSection)}
                        className="bg-[#24212B] p-5 rounded-2xl border border-[#303038] hover:border-[#7541A0] cursor-pointer group transition-all space-y-3"
                      >
                        <div className="w-10 h-10 rounded-xl bg-[#17151B] border border-[#7541A0]/40 flex items-center justify-center text-[#B56BE8] group-hover:scale-110 transition-transform">
                          <Icon size={20} />
                        </div>
                        <div>
                          <h3 className="font-bold text-sm text-gray-100 group-hover:text-[#D477D7] transition-colors">
                            {mod.title}
                          </h3>
                          <p className="text-xs text-gray-400 mt-1">{mod.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          {currentSection === 'create-images' && (
            <div className="bg-[#24212B] p-6 rounded-2xl border border-[#303038] text-left space-y-4">
              <h2 className="text-lg font-bold text-white">Criar Novas Imagens Publicitárias</h2>
              <p className="text-xs text-gray-400">
                Selecione um dos módulos abaixo para iniciar a geração visual com o produto ativo.
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  onClick={() => setCurrentSection('product-photos')}
                  className="px-4 py-2.5 bg-[#7541A0] text-white text-xs font-bold rounded-xl flex items-center gap-2"
                >
                  <Camera size={15} /> Abrir Product Studio
                </button>
                <button
                  onClick={() => setCurrentSection('pov-photos')}
                  className="px-4 py-2.5 bg-[#303038] hover:bg-[#3d3d47] text-white text-xs font-bold rounded-xl flex items-center gap-2"
                >
                  <User size={15} /> Abrir POV Experience
                </button>
              </div>
            </div>
          )}
          {currentSection === 'product-photos' && (
            <ProductStudio product={currentProduct} onGenerateSuccess={handleGenerateSuccess} />
          )}
          {currentSection === 'product-video' && <ProductVideo product={currentProduct} />}
          {currentSection === 'pov-photos' && (
            <PovModule product={currentProduct} onGenerateSuccess={handleGenerateSuccess} />
          )}
          {currentSection === 'create-posts' && (
            <PostCreator product={currentProduct} onGenerateSuccess={handleGenerateSuccess} />
          )}
          {currentSection === 'carousels' && (
            <CarouselModule product={currentProduct} onGenerateSuccess={handleGenerateSuccess} />
          )}
          {currentSection === 'design-collection' && (
            <MagicDesignCollection product={currentProduct} onGenerateSuccess={handleGenerateSuccess} />
          )}
          {currentSection === 'ad-campaigns' && (
            <AdCampaigns product={currentProduct} onGenerateSuccess={handleGenerateSuccess} />
          )}
          {currentSection === 'my-gallery' && (
            <Gallery
              images={generatedImages}
              onToggleFavorite={handleToggleFavorite}
              onDeleteImage={handleDeleteImage}
              onOpenEditor={(img) => setEditingImage(img)}
            />
          )}
          {currentSection === 'my-products' && (
            <ProductLibrary
              products={products}
              currentProduct={currentProduct}
              onSelectProduct={setCurrentProduct}
              onNavigate={setCurrentSection}
              generatedImages={generatedImages}
            />
          )}
          {currentSection === 'settings' && (
            <div className="bg-[#24212B] p-6 rounded-2xl border border-[#303038] text-left space-y-4 max-w-xl lg:max-w-3xl">
              <h2 className="text-lg font-bold text-white">Configurações da Plataforma</h2>
              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-gray-400 block mb-1">Modelo Padrão de IA</label>
                  <input
                    type="text"
                    disabled
                    value="Nano Banana 2.1 via WiseMagic (Ativo e Otimizado)"
                    className="w-full bg-[#17151B] border border-[#303038] text-gray-300 p-2 rounded-lg"
                  />
                </div>
                <div>
                  <label className="text-gray-400 block mb-1">Preservação Visual de Produto</label>
                  <span className="px-2.5 py-1 bg-emerald-500/20 text-emerald-400 rounded-md font-semibold">
                    100% Ativa (Fidelidade visual garantida)
                  </span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
      {/* Editor Modal */}
      {editingImage && (
        <ImageEditor
          image={editingImage}
          onSaveCopy={handleSaveEditedCopy}
          onClose={() => setEditingImage(null)}
        />
      )}
    </div>
  );
}
export default PostMagicApp;
