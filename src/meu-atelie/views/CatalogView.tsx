import React, { useState, useRef } from 'react';
import { Product, ArtisanProfile, ProductVariation } from '../types';
import {
  ShoppingBag,
  Plus,
  Search,
  Copy,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Store,
  QrCode,
  Image as ImageIcon,
  Sparkles,
  Layers,
  Clock,
  Check,
  X,
  Palette,
  Upload,
  Star,
  ArrowLeft,
  ArrowRight,
  Info,
  Tag,
  BookOpen,
  FileDown,
  Download,
  CheckCircle2,
} from 'lucide-react';
import jsPDF from 'jspdf';
import { StoreCustomizerModal } from '../components/StoreCustomizerModal';
import { CriarBannerFotosModal } from '../components/CriarBannerFotosModal';
import { ConfirmDeleteModal } from '../components/ConfirmDeleteModal';

interface CatalogViewProps {
  products: Product[];
  profile: ArtisanProfile | null;
  onCreateProduct: (product: Partial<Product>) => Promise<void>;
  onUpdateProduct: (id: string, product: Partial<Product>) => Promise<void>;
  onDuplicateProduct: (id: string) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onUpdateProfile: (profile: Partial<ArtisanProfile>) => Promise<void>;
  onOpenStoreModal: () => void;
  onOpenStorefront: () => void;
  onOpenTutorial?: () => void;
}

// Foto do produto em 1200×1200 e JPEG de alta qualidade (0.92): a foto do
// catálogo fica viva e nítida na vitrine e no PDF, sem apagar a cor da peça
// e sem filtro que mude a cor real do produto.
const compressImageFile = (
  file: File,
  maxWidth = 1200,
  maxHeight = 1200,
  quality = 0.92
): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth || height > maxHeight) {
          if (width > height) {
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
        // Fundo branco antes de desenhar: foto PNG transparente não vira
        // fundo preto no JPEG. Suavização em alta qualidade na redução.
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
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

export const CatalogView: React.FC<CatalogViewProps> = ({
  products,
  profile,
  onCreateProduct,
  onUpdateProduct,
  onDuplicateProduct,
  onDeleteProduct,
  onUpdateProfile,
  onOpenStoreModal,
  onOpenStorefront,
  onOpenTutorial,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');

  // Modals
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showCustomizerModal, setShowCustomizerModal] = useState(false);
  const [showCriarBannerModal, setShowCriarBannerModal] = useState(false);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Product form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [category, setCategory] = useState('Costura Criativa');
  const [price, setPrice] = useState(0);
  const [promoPrice, setPromoPrice] = useState<number | ''>('');
  const [productionDays, setProductionDays] = useState(5);
  const [available, setAvailable] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [quantity, setQuantity] = useState(10);
  const [isCustomizable, setIsCustomizable] = useState(true);
  const [customizationPrompt, setCustomizationPrompt] = useState('Nome para bordar / Tema');
  
  // Múltiplas Variações (Cor, Tamanho, Modelo, Tema, etc.)
  const [variationItems, setVariationItems] = useState<Array<{ id: string; type: string; optionsStr: string }>>([
    { id: '1', type: 'Cor', optionsStr: '' },
  ]);
  const [isAddingNewCategory, setIsAddingNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // PDF Export states
  const [isGeneratingCatalogPdf, setIsGeneratingCatalogPdf] = useState(false);
  const [catalogPdfBlobUrl, setCatalogPdfBlobUrl] = useState<string | null>(null);
  const [catalogPdfSuccess, setCatalogPdfSuccess] = useState(false);

  const handleExportCatalogPdf = () => {
    try {
      setIsGeneratingCatalogPdf(true);
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const atelierName = profile?.name || 'Diane Artes';
      const artisanName = profile?.artisanName || 'Diane Rocha';
      const atelierPhone = profile?.phone || '(11) 98765-4321';
      const atelierPix = profile?.pixKey || profile?.email || '';

      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      let y = 18;

      // Header Banner (Plum/Wine tone)
      doc.setFillColor(49, 11, 72);
      doc.rect(0, 0, pageWidth, 26, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text('CATÁLOGO OFICIAL DE PRODUTOS & ENCOMENDAS', pageWidth / 2, 11, { align: 'center' });

      doc.setFontSize(9.5);
      doc.setFont('helvetica', 'normal');
      doc.text(
        `${atelierName}  •  Artesã: ${artisanName}  •  WhatsApp: ${atelierPhone}`,
        pageWidth / 2,
        18,
        { align: 'center' }
      );

      y = 34;

      doc.setTextColor(49, 11, 72);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text('PEÇAS ARTESANAIS PERSONALIZADAS DISPONÍVEIS', 14, y);
      y += 6;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(90, 90, 90);
      doc.text(
        `Catálogo gerado em ${new Date().toLocaleDateString('pt-BR')}  •  Chave Pix: ${atelierPix}  •  Preços sujeitos a confirmação`,
        14,
        y
      );
      y += 8;

      // Formato real da imagem (JPEG ou PNG) para o PDF embutir a foto sem
      // recomprimir nem apagar a cor: foto viva e nítida no catálogo.
      const imageFormat = (url: string): 'JPEG' | 'PNG' =>
        url.startsWith('data:image/png') ? 'PNG' : 'JPEG';

      // Iterate through products
      products.forEach((prod, idx) => {
        if (y > pageHeight - 54) {
          doc.addPage();
          y = 18;
        }

        const cardHeight = 44;

        // Product Card Box
        doc.setFillColor(250, 247, 242);
        doc.roundedRect(14, y, pageWidth - 28, cardHeight, 2, 2, 'F');

        // Foto principal grande à esquerda (38×38 mm) e as outras fotos do
        // produto em miniatura embaixo do texto — inclusive as fotos
        // criadas na ferramenta Criar Banner e Fotos e colocadas no
        // catálogo. A imagem entra no formato e na qualidade em que foi
        // salva (1200×1200, JPEG 0.92), sem véu nem filtro por cima.
        const allPhotos = prod.photos && prod.photos.length > 0 ? prod.photos : prod.photo ? [prod.photo] : [];
        const photoUrl = allPhotos[0];
        if (photoUrl) {
          try {
            doc.addImage(photoUrl, imageFormat(photoUrl), 17, y + 3, 38, 38);
            doc.setDrawColor(215, 205, 190);
            doc.rect(17, y + 3, 38, 38);
          } catch (imgErr) {
            console.warn('Could not embed product image in PDF:', imgErr);
          }
        }

        const textX = photoUrl ? 59 : 18;
        const textWidth = pageWidth - textX - 18;

        // Product Name & Price
        doc.setTextColor(33, 7, 47);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.text(`${idx + 1}. ${prod.name.toUpperCase()}`, textX, y + 7);

        doc.setTextColor(114, 25, 182);
        doc.setFontSize(11);
        const priceStr = prod.promoPrice
          ? `R$ ${Number(prod.promoPrice).toFixed(2)}`
          : `R$ ${Number(prod.price).toFixed(2)}`;
        doc.text(priceStr, pageWidth - 18, y + 7, { align: 'right' });

        // Category & Production Days
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 100, 100);
        doc.text(
          `Categoria: ${prod.category}  |  Prazo: ${prod.productionDays} dias úteis`,
          textX,
          y + 13
        );

        // Description
        doc.setTextColor(60, 60, 60);
        doc.setFontSize(8.5);
        const descText = prod.description || 'Peça artesanal feita sob encomenda com materiais de alta qualidade.';
        const splitDesc = doc.splitTextToSize(descText, textWidth);
        doc.text(splitDesc.slice(0, 2), textX, y + 18.5);

        // Miniaturas das outras fotos do produto (até 4), embaixo do texto
        allPhotos.slice(1, 5).forEach((extraPhoto, extraIdx) => {
          try {
            const thumbX = textX + extraIdx * 13;
            doc.addImage(extraPhoto, imageFormat(extraPhoto), thumbX, y + 29, 11, 11);
            doc.setDrawColor(215, 205, 190);
            doc.rect(thumbX, y + 29, 11, 11);
          } catch (imgErr) {
            console.warn('Could not embed extra product image in PDF:', imgErr);
          }
        });

        y += cardHeight + 4;
      });

      // Page numbers
      const totalPages = doc.getNumberOfPages();
      for (let i = 1; i <= totalPages; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(130, 130, 130);
        doc.text(
          `${atelierName}  •  Catálogo Oficial  •  Página ${i} de ${totalPages}  •  WhatsApp: ${atelierPhone}`,
          pageWidth / 2,
          pageHeight - 8,
          { align: 'center' }
        );
      }

      const fileName = `Catalogo_${atelierName.replace(/\s+/g, '_')}.pdf`;

      // Try direct doc.save
      try {
        doc.save(fileName);
      } catch (saveErr) {
        console.warn('Direct doc.save deferred to manual link:', saveErr);
      }

      // Safe Blob download
      const blob = doc.output('blob');
      const blobUrl = URL.createObjectURL(blob);

      try {
        const downloadLink = document.createElement('a');
        downloadLink.href = blobUrl;
        downloadLink.download = fileName;
        downloadLink.target = '_blank';
        downloadLink.rel = 'noopener noreferrer';
        document.body.appendChild(downloadLink);
        downloadLink.click();
        setTimeout(() => {
          if (document.body.contains(downloadLink)) {
            document.body.removeChild(downloadLink);
          }
        }, 800);
      } catch (linkErr) {
        console.warn('Programmatic click blocked by browser:', linkErr);
      }

      setCatalogPdfBlobUrl(blobUrl);
      setCatalogPdfSuccess(true);
    } catch (err) {
      console.error('Error exporting catalog PDF:', err);
    } finally {
      setIsGeneratingCatalogPdf(false);
    }
  };

  const DEFAULT_CATEGORIES = [
    'Costura Criativa',
    'Bordado Computadorizado',
    'Sublimação',
    'Papelaria Personalizada',
    'Feltro & Decoração',
    'Outros',
  ];

  // Combina categorias padrão, categorias personalizadas da artesã e categorias de peças já cadastradas (para formulários)
  const customCategories = profile?.customCategories || [];
  const productCategories = products.map((p) => p.category).filter(Boolean);
  const allAvailableCategories = Array.from(
    new Set([...DEFAULT_CATEGORIES, ...customCategories, ...productCategories])
  );

  // Categorias que REALMENTE possuem produtos para o filtro da tela (evita botões vazios sem peças)
  const existingProductCategories = Array.from(
    new Set(products.map((p) => p.category).filter(Boolean))
  );
  const filterCategories = ['all', ...existingProductCategories];

  const handleConfirmNewCategory = async () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    setCategory(trimmed);
    setIsAddingNewCategory(false);
    setNewCategoryName('');

    if (!allAvailableCategories.includes(trimmed)) {
      const updated = [...(profile?.customCategories || []), trimmed];
      await onUpdateProfile({ customCategories: updated });
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.description.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;
    if (categoryFilter === 'all') return true;
    return p.category === categoryFilter;
  });

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val || 0);

  const resetForm = () => {
    setName('');
    setDescription('');
    setPhotos([]);
    setPhotoError('');
    setPhotoUrlInput('');
    setCategory(allAvailableCategories[0] || 'Costura Criativa');
    setIsAddingNewCategory(false);
    setNewCategoryName('');
    setPrice(0);
    setPromoPrice('');
    setProductionDays(5);
    setAvailable(true);
    setIsFeatured(false);
    setQuantity(10);
    setIsCustomizable(true);
    setCustomizationPrompt('Nome para bordar / Tema');
    setVariationItems([{ id: '1', type: 'Cor', optionsStr: '' }]);
    setEditingProduct(null);
  };

  const openNewModal = () => {
    resetForm();
    setShowProductModal(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setDescription(p.description);

    const productPhotos = p.photos && p.photos.length > 0 ? [...p.photos] : (p.photo ? [p.photo] : []);
    setPhotos(productPhotos);
    setPhotoError('');
    setPhotoUrlInput('');

    setCategory(p.category);
    setIsAddingNewCategory(false);
    setNewCategoryName('');
    setPrice(p.price);
    setPromoPrice(p.promoPrice ?? '');
    setProductionDays(p.productionDays);
    setAvailable(p.available);
    setIsFeatured(Boolean(p.isFeatured));
    setQuantity(p.quantity);
    setIsCustomizable(p.isCustomizable);
    setCustomizationPrompt(p.customizationPrompt || '');

    if (p.variations && p.variations.length > 0) {
      setVariationItems(
        p.variations.map((v, i) => ({
          id: `${i}-${Date.now()}`,
          type: v.type,
          optionsStr: v.options.join(', '),
        }))
      );
    } else {
      setVariationItems([{ id: '1', type: 'Cor', optionsStr: '' }]);
    }
    setShowProductModal(true);
  };

  // Photo handlers for up to 5 photos (1200x1200px, alta qualidade)
  const handleAddPhotoFromUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setPhotoError('Por favor, selecione uma imagem PNG, JPG ou WebP.');
      return;
    }

    if (photos.length >= 5) {
      setPhotoError('Limite máximo de 5 fotografias atingido para esta peça.');
      return;
    }

    try {
      setUploadingPhoto(true);
      setPhotoError('');
      const compressed = await compressImageFile(file, 1200, 1200, 0.92);
      if (compressed) {
        setPhotos((prev) => [...prev, compressed].slice(0, 5));
      }
    } catch (err) {
      console.error('Erro ao comprimir foto:', err);
      setPhotoError('Erro ao carregar fotografia. Tente novamente.');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleAddPhotoFromUrl = () => {
    if (!photoUrlInput.trim()) return;
    if (photos.length >= 5) {
      setPhotoError('Limite máximo de 5 fotografias atingido para esta peça.');
      return;
    }
    setPhotos((prev) => [...prev, photoUrlInput.trim()].slice(0, 5));
    setPhotoUrlInput('');
  };

  const handleSetPrimaryPhoto = (index: number) => {
    if (index === 0) return;
    setPhotos((prev) => {
      const next = [...prev];
      const [chosen] = next.splice(index, 1);
      next.unshift(chosen);
      return next;
    });
  };

  const handleMovePhoto = (index: number, direction: 'left' | 'right') => {
    const targetIdx = direction === 'left' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= photos.length) return;
    setPhotos((prev) => {
      const next = [...prev];
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return next;
    });
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhotoError('');

    if (photos.length === 0) {
      setPhotoError('Por favor, envie pelo menos 1 foto da sua peça antes de cadastrar.');
      return;
    }

    const variations: ProductVariation[] = variationItems
      .filter((v) => v.optionsStr.trim().length > 0)
      .map((v) => ({
        type: v.type.trim() || 'Variação',
        options: v.optionsStr
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      }));

    const payload: Partial<Product> = {
      name,
      description,
      photo: photos[0],
      photos,
      category,
      price: Number(price),
      promoPrice: promoPrice !== '' ? Number(promoPrice) : undefined,
      productionDays: Number(productionDays),
      available,
      isFeatured,
      quantity: Number(quantity),
      variations,
      isCustomizable,
      customizationPrompt,
    };

    if (editingProduct) {
      await onUpdateProduct(editingProduct.id, payload);
    } else {
      await onCreateProduct(payload);
    }

    setShowProductModal(false);
    resetForm();
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-150">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-serif font-black text-2xl sm:text-3xl text-[#310B48] tracking-tight">
            Loja Online & Catálogo de Produtos
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Cadastre suas peças artesanais, personalize a vitrine com sua identidade e compartilhe seu catálogo exclusivo com as clientes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* CRITICAL BUTTON: "Personalizar Minha Loja" */}
          <button
            onClick={() => setShowCustomizerModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#7219B6] via-[#8219B8] to-[#E615A8] hover:opacity-95 text-white text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer"
          >
            <Palette className="w-4.5 h-4.5 text-white" />
            <span>Personalizar Minha Loja</span>
          </button>

          {/* Criar Banner e Fotos: banner da loja e foto de produto com IA */}
          <button
            onClick={() => setShowCriarBannerModal(true)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#E615A8] via-[#BA137A] to-[#7219B6] hover:opacity-95 text-white text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer"
          >
            <Sparkles className="w-4.5 h-4.5 text-white" />
            <span>Criar Banner e Fotos</span>
          </button>

          <button
            onClick={onOpenStorefront}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#F2E5FF] hover:bg-[#EBD6FF] text-[#7219B6] text-sm font-bold border border-[#BA66F2]/30 shadow-xs transition cursor-pointer"
          >
            <Store className="w-4 h-4 text-[#E615A8]" />
            <span>Ver Vitrine da Cliente</span>
          </button>

          <button
            onClick={onOpenStoreModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#310B48] hover:bg-[#21072F] text-white text-sm font-bold shadow-xs transition cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-[#BA66F2]" />
            <span>Link & QR Code</span>
          </button>

          <button
            onClick={openNewModal}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#E615A8] hover:bg-[#D10F98] text-white text-sm font-black shadow-md transition cursor-pointer"
          >
            <Plus className="w-4.5 h-4.5 stroke-[3]" />
            <span>+ Novo Produto</span>
          </button>

          <button
            onClick={handleExportCatalogPdf}
            disabled={isGeneratingCatalogPdf}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-stone-900 hover:bg-stone-800 text-white text-sm font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
            title="Baixar Catálogo Completo com Preços e Fotos em PDF"
          >
            <Download className="w-4 h-4 text-emerald-400" />
            <span>{isGeneratingCatalogPdf ? 'Gerando Catálogo...' : 'Exportar Catálogo (PDF)'}</span>
          </button>
        </div>
      </div>

      {/* Alerta de Download do Catálogo em PDF */}
      {catalogPdfSuccess && catalogPdfBlobUrl && (
        <div className="p-4 sm:p-5 rounded-3xl bg-emerald-700 text-white shadow-xl border border-emerald-500/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-white" />
            </div>
            <div>
              <h3 className="font-serif font-black text-base sm:text-lg">
                Catálogo em PDF Gerado com Sucesso!
              </h3>
              <p className="text-xs sm:text-sm text-emerald-100">
                Seu catálogo com nome oficial do ateliê, peças e valores está pronto para envio no WhatsApp.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            <a
              href={catalogPdfBlobUrl}
              download={`Catalogo_${(profile?.name || 'Diane_Artes').replace(/\s+/g, '_')}.pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-none justify-center px-4 py-2.5 rounded-xl bg-white text-emerald-950 hover:bg-emerald-50 font-black text-xs sm:text-sm shadow-md transition flex items-center gap-2 cursor-pointer transform active:scale-95"
            >
              <Download className="w-4 h-4 text-emerald-700" />
              <span>📥 Baixar Arquivo PDF</span>
            </a>

            <a
              href={catalogPdfBlobUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 sm:flex-none justify-center px-4 py-2.5 rounded-xl bg-emerald-900/60 hover:bg-emerald-900 text-white font-bold text-xs sm:text-sm border border-emerald-400/40 transition flex items-center gap-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>👁️ Abrir no Navegador</span>
            </a>

            <button
              onClick={() => setCatalogPdfSuccess(false)}
              className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-xl transition cursor-pointer"
              title="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* BANNER DA VITRINE DA LOJA (LÍMPIDO, SEM SOMBREADO ROXO) */}
      <div className="space-y-3">
        {/* Banner Image Container Limpo */}
        <div className="relative w-full aspect-[16/6] sm:aspect-[3.2/1] min-h-[180px] max-h-[320px] rounded-3xl overflow-hidden border border-stone-200 shadow-md bg-stone-100">
          <img
            src={profile?.banners?.[0]?.desktop || profile?.banner || 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1400&q=80'}
            alt="Banner da Loja"
            className="w-full h-full object-cover object-center"
          />

          {/* Quick Edit Overlay Button */}
          <button
            onClick={() => setShowCustomizerModal(true)}
            className="absolute top-3 right-3 px-3.5 py-1.5 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md text-white text-xs font-bold border border-white/30 flex items-center gap-1.5 shadow-md transition cursor-pointer"
          >
            <Palette className="w-3.5 h-3.5 text-[#E615A8]" />
            <span>Personalizar Loja & Banners</span>
          </button>
        </div>

        {/* Informações do Ateliê em Card Claro (Sem sombreado roxo) */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200/90 shadow-2xs flex flex-col sm:flex-row items-center sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 text-center sm:text-left">
            {profile?.logo ? (
              <img
                src={profile.logo}
                alt="Logo do Ateliê"
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-contain bg-white p-1 ring-2 ring-stone-200 shadow-xs shrink-0"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gradient-to-tr from-[#7219B6] to-[#E615A8] flex items-center justify-center text-white font-black text-xl ring-2 ring-stone-200 shadow-xs shrink-0">
                {profile?.name?.slice(0, 1) || 'A'}
              </div>
            )}
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#F2E5FF] text-[#7219B6] text-[11px] font-bold border border-[#BA66F2]/30 mb-0.5">
                <Sparkles className="w-3 h-3 text-[#E615A8]" />
                <span>Vitrine Exclusiva do Ateliê</span>
              </div>
              <h2 className="text-lg sm:text-xl font-bold font-serif text-stone-900">
                {profile?.name || 'Diane Artes'}
              </h2>
              <p className="text-xs text-stone-500 font-medium line-clamp-1">
                {profile?.bannerTagline || profile?.tagline || 'Peças Afetivas, Costura Criativa e Personalizados Exclusivos'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowCustomizerModal(true)}
              className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-[#F2E5FF] text-stone-700 hover:text-[#7219B6] text-xs font-bold border border-stone-300 hover:border-[#BA66F2]/50 flex items-center gap-1.5 transition cursor-pointer shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E615A8]" />
              <span>Ajustar Cores & Organização</span>
            </button>
          </div>
        </div>
      </div>


      {/* Search & Category Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-4 rounded-2xl border border-stone-200/90 shadow-2xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-stone-400" />
          <input
            type="text"
            placeholder="Buscar por nome ou descrição..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-[#7219B6]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 scrollbar-none">
          {filterCategories.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {cat === 'all' ? 'Todos os Produtos' : cat}
            </button>
          ))}

          <button
            type="button"
            onClick={() => {
              resetForm();
              setIsAddingNewCategory(true);
              setShowProductModal(true);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold text-[#7219B6] hover:bg-[#F2E5FF] border border-[#BA66F2]/40 transition whitespace-nowrap flex items-center gap-1 cursor-pointer shrink-0 shadow-2xs"
            title="Criar nova categoria de peças"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>+ Nova Categoria</span>
          </button>
        </div>
      </div>

      {/* Products Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {filteredProducts.length === 0 ? (
          <div className="col-span-full py-16 text-center bg-white rounded-3xl border border-stone-200 p-8">
            <ShoppingBag className="w-12 h-12 text-stone-300 mx-auto mb-3" />
            <h3 className="font-serif font-bold text-lg text-[#310B48]">
              Nenhum produto encontrado
            </h3>
            <p className="text-xs text-stone-500 max-w-sm mx-auto mt-1">
              Cadastre suas peças artesanais para criar sua vitrine e compartilhar com suas clientes.
            </p>
            <button
              onClick={openNewModal}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E615A8] text-white text-xs font-bold shadow-xs hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Primeiro Produto</span>
            </button>
          </div>
        ) : (
          filteredProducts.map((p) => {
            const photoCount = p.photos && p.photos.length > 0 ? p.photos.length : 1;
            return (
              <div
                key={p.id}
                className="bg-white rounded-3xl border border-stone-200/90 hover:border-[#BA66F2] shadow-2xs hover:shadow-md transition overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  {/* Photo Container */}
                  <div className="relative h-48 w-full bg-stone-100 overflow-hidden">
                    <img
                      src={p.photo}
                      alt={p.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />

                    {/* Featured Star Badge */}
                    {p.isFeatured && (
                      <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500 text-white shadow-sm flex items-center gap-1">
                        <Star className="w-3 h-3 fill-white" />
                        Destaque
                      </span>
                    )}

                    {/* Multiple Photos Badge */}
                    {photoCount > 1 && (
                      <span className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-black/60 text-white backdrop-blur-xs flex items-center gap-1">
                        <ImageIcon className="w-3 h-3" />
                        {photoCount} fotos
                      </span>
                    )}

                    {/* Availability Badge */}
                    <button
                      onClick={() => onUpdateProduct(p.id, { available: !p.available })}
                      className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold transition flex items-center gap-1 shadow-xs cursor-pointer ${
                        p.available
                          ? 'bg-emerald-600 text-white'
                          : 'bg-stone-800 text-stone-200'
                      }`}
                      title={p.available ? 'Disponível na loja' : 'Oculto na loja'}
                    >
                      {p.available ? (
                        <>
                          <Eye className="w-3 h-3" /> Disponível
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3 h-3" /> Oculto
                        </>
                      )}
                    </button>
                  </div>

                  {/* Info */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#7219B6] bg-[#F2E5FF] px-2 py-0.5 rounded-md">
                        {p.category}
                      </span>
                      <span className="text-xs text-stone-500 font-medium flex items-center gap-1">
                        <Clock className="w-3 h-3 text-stone-400" />
                        {p.productionDays}d úteis
                      </span>
                    </div>

                    <h3 className="font-serif font-bold text-base text-[#310B48] leading-snug line-clamp-1">
                      {p.name}
                    </h3>
                    <p className="text-xs text-stone-500 line-clamp-2">{p.description}</p>

                    {/* Price with promo support */}
                    <div className="pt-1 flex items-baseline gap-2">
                      <div className="font-extrabold text-lg text-[#310B48]">
                        {formatCurrency(p.promoPrice ?? p.price)}
                      </div>
                      {p.promoPrice && p.promoPrice < p.price && (
                        <div className="text-xs text-stone-400 line-through">
                          {formatCurrency(p.price)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Actions */}
                <div className="p-4 border-t border-stone-100 flex items-center justify-between gap-2 bg-stone-50/50">
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEditModal(p)}
                      title="Editar Peça"
                      className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 transition cursor-pointer"
                    >
                      <Edit className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => onDuplicateProduct(p.id)}
                      title="Duplicar Peça"
                      className="p-1.5 rounded-lg hover:bg-stone-200 text-stone-600 transition cursor-pointer"
                    >
                      <Copy className="w-4 h-4" />
                    </button>

                    <button
                      onClick={() => setProductToDelete(p)}
                      title="Excluir Peça"
                      className="p-1.5 rounded-lg hover:bg-rose-100 text-rose-600 transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    onClick={() => onUpdateProduct(p.id, { isFeatured: !p.isFeatured })}
                    className={`text-xs px-2.5 py-1 rounded-xl font-bold flex items-center gap-1 transition cursor-pointer ${
                      p.isFeatured
                        ? 'bg-amber-100 text-amber-800'
                        : 'text-stone-400 hover:text-amber-600 hover:bg-stone-100'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${p.isFeatured ? 'fill-amber-500' : ''}`} />
                    <span>{p.isFeatured ? 'Destaque' : 'Destacar'}</span>
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* MODAL: Cadastrar / Editar Produto com suporte a até 5 Fotos e 1200x1200px */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl border border-stone-200 animate-in fade-in zoom-in-95 overflow-hidden">
            <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between shrink-0 bg-[#21072F] text-white">
              <h3 className="font-serif font-bold text-lg text-white flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#E615A8]" />
                {editingProduct ? 'Editar Peça Artesanal' : 'Cadastrar Nova Peça'}
              </h3>
              <button
                onClick={() => setShowProductModal(false)}
                className="p-1 rounded-full text-stone-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4 text-xs overflow-y-auto flex-1">
              <div>
                <label className="font-bold text-stone-700 block mb-1">
                  Nome da Peça *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Bolsa Maternidade Térmica Personalizada"
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#7219B6] outline-none"
                />
              </div>

              <div>
                <label className="font-bold text-stone-700 block mb-1">
                  Descrição detalhada para a cliente *
                </label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descreva tecidos, forro, impermeabilidade, medidas, aviamentos e acabamentos com carinho..."
                  className="w-full text-sm px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-[#7219B6] outline-none resize-none"
                />
              </div>

              {/* SEÇÃO DE FOTOGRAFIAS (ATÉ 5 FOTOS, 1200x1200px) */}
              <div className="p-4 rounded-2xl bg-[#F2E5FF]/40 border border-[#BA66F2]/30 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="font-bold text-xs text-[#310B48] flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-[#E615A8]" />
                      <span>Fotografias do Produto</span>
                      <span className="text-[11px] font-extrabold text-[#7219B6] bg-[#F2E5FF] px-2 py-0.5 rounded-full border border-[#BA66F2]/30">
                        {photos.length} de 5 adicionadas
                      </span>
                    </label>
                    <p className="text-[11px] text-stone-600 mt-0.5">
                      <strong>Medida recomendada: 1200 × 1200 pixels</strong> (formato quadrado para não distorcer nem cortar as peças).
                    </p>
                  </div>

                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleAddPhotoFromUpload}
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                  />
                  {photos.length < 5 && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white text-xs font-bold shadow-xs hover:opacity-95 transition cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>+ Enviar Foto</span>
                    </button>
                  )}
                </div>

                {/* Galeria de miniaturas com controles de Foto Principal, Reordenação e Exclusão */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1">
                  {photos.map((imgUrl, idx) => (
                    <div
                      key={idx}
                      className="relative rounded-2xl overflow-hidden border-2 border-stone-200 bg-white shadow-2xs group flex flex-col justify-between"
                    >
                      <div className="h-28 w-full overflow-hidden bg-stone-100 relative">
                        <img
                          src={imgUrl}
                          alt={`Foto ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute top-1.5 left-1.5 bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white text-[9px] font-black px-1.5 py-0.5 rounded shadow-xs">
                            Capa Principal
                          </span>
                        )}
                        <span className="absolute bottom-1 right-1.5 bg-black/60 text-white text-[9px] px-1 rounded">
                          #{idx + 1}
                        </span>
                      </div>

                      {/* Mini-actions bar */}
                      <div className="p-1.5 bg-stone-50 flex items-center justify-between border-t border-stone-100">
                        {idx !== 0 ? (
                          <button
                            type="button"
                            onClick={() => handleSetPrimaryPhoto(idx)}
                            className="text-[10px] font-bold text-[#7219B6] hover:underline"
                            title="Tornar foto de capa"
                          >
                            Tornar Capa
                          </button>
                        ) : (
                          <span className="text-[10px] font-bold text-stone-400">Principal</span>
                        )}

                        <div className="flex items-center gap-1">
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => handleMovePhoto(idx, 'left')}
                              className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                              title="Mover foto para esquerda"
                            >
                              <ArrowLeft className="w-3 h-3" />
                            </button>
                          )}
                          {idx < photos.length - 1 && (
                            <button
                              type="button"
                              onClick={() => handleMovePhoto(idx, 'right')}
                              className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                              title="Mover foto para direita"
                            >
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(idx)}
                            className="p-1 text-rose-500 hover:text-rose-700 cursor-pointer"
                            title="Remover esta foto"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}

                  {/* Empty slots indicator up to 5 */}
                  {Array.from({ length: Math.max(0, 5 - photos.length) }).map((_, emptyIdx) => (
                    <button
                      key={`empty-${emptyIdx}`}
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-36 rounded-2xl border-2 border-dashed border-stone-300 hover:border-[#BA66F2] bg-white/60 p-2 flex flex-col items-center justify-center text-center text-stone-400 hover:text-[#7219B6] transition cursor-pointer"
                    >
                      <Plus className="w-5 h-5 mb-1" />
                      <span className="text-[10px] font-bold">Adicionar Foto</span>
                      <span className="text-[9px] text-stone-400">1200 × 1200 px</span>
                    </button>
                  ))}
                </div>

                {photoError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-750 text-xs font-bold text-rose-800">
                    ⚠️ {photoError}
                  </div>
                )}

                {uploadingPhoto && (
                  <div className="p-2.5 rounded-xl bg-purple-50 border border-purple-200 text-[#7219B6] text-xs font-bold flex items-center gap-2">
                    <div className="w-4 h-4 border-2 border-[#7219B6] border-t-transparent rounded-full animate-spin shrink-0" />
                    <span>Processando e otimizando sua foto real para a loja...</span>
                  </div>
                )}
              </div>

              {/* Preços e Promoção */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-stone-700 block">
                      Categoria *
                    </label>
                    {!isAddingNewCategory && (
                      <button
                        type="button"
                        onClick={() => setIsAddingNewCategory(true)}
                        className="text-[11px] font-bold text-[#7219B6] hover:text-[#BA66F2] flex items-center gap-1 cursor-pointer transition hover:underline"
                        title="Criar nova categoria para suas peças"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                        <span>+ Nova Categoria</span>
                      </button>
                    )}
                  </div>

                  {isAddingNewCategory ? (
                    <div className="p-2.5 bg-[#F2E5FF]/60 rounded-xl border border-[#BA66F2]/40 space-y-2 animate-in fade-in">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#310B48] flex items-center gap-1">
                          <Tag className="w-3 h-3 text-[#E615A8]" />
                          <span>Nova Categoria:</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsAddingNewCategory(false)}
                          className="text-stone-400 hover:text-stone-600 p-0.5"
                          title="Cancelar"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleConfirmNewCategory();
                            }
                          }}
                          placeholder="Ex: Panos de Prato / Cozinha"
                          className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-stone-300 bg-white focus:outline-none focus:ring-1 focus:ring-[#7219B6]"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleConfirmNewCategory}
                          className="px-3 py-1.5 text-xs font-bold bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white rounded-lg hover:opacity-95 shrink-0 shadow-2xs cursor-pointer"
                        >
                          Adicionar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <select
                      value={category}
                      onChange={(e) => {
                        if (e.target.value === '__NEW__') {
                          setIsAddingNewCategory(true);
                        } else {
                          setCategory(e.target.value);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 font-medium bg-white"
                    >
                      {allAvailableCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="__NEW__" className="font-bold text-[#7219B6]">
                        ➕ Criar / Adicionar Nova Categoria...
                      </option>
                    </select>
                  )}
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1">
                    Preço Normal (R$) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300 font-bold text-[#310B48]"
                  />
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1 flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-rose-500" />
                    Preço Promocional (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Opcional"
                    value={promoPrice}
                    onChange={(e) =>
                      setPromoPrice(e.target.value === '' ? '' : Number(e.target.value))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-rose-300 bg-rose-50/30 font-bold text-rose-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-stone-700 block mb-1">
                    Prazo de Produção (dias úteis)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={productionDays}
                    onChange={(e) => setProductionDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>

                <div>
                  <label className="font-bold text-stone-700 block mb-1">
                    Estoque / Quantidade Disponível
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={quantity}
                    onChange={(e) => setQuantity(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-stone-300"
                  />
                </div>
              </div>

              {/* Destaque Checkbox */}
              <label className="flex items-center gap-2 p-3 bg-amber-50/50 rounded-2xl border border-amber-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500"
                />
                <span className="font-bold text-amber-900 flex items-center gap-1.5">
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                  Destacar este produto no topo da vitrine da loja
                </span>
              </label>

              {/* Variações Múltiplas (Tamanho, Cor, Modelo, Tema, etc.) */}
              <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <div>
                    <span className="font-bold text-stone-800 block text-xs">
                      Variações da Peça (Cor, Tamanho, Modelo ou Tema)
                    </span>
                    <p className="text-[11px] text-stone-500">
                      Você pode cadastrar as 4 variações juntas na mesma peça (ex: Cor + Tamanho + Modelo + Tema).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setVariationItems((prev) => [
                        ...prev,
                        {
                          id: String(Date.now()),
                          type: prev.some((p) => p.type === 'Tamanho')
                            ? prev.some((p) => p.type === 'Modelo')
                              ? 'Tema'
                              : 'Modelo'
                            : 'Tamanho',
                          optionsStr: '',
                        },
                      ]);
                    }}
                    className="self-start sm:self-auto text-[11px] font-bold text-[#7219B6] hover:text-[#BA66F2] flex items-center gap-1 cursor-pointer transition hover:underline"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>+ Outra Variação</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {variationItems.map((item, index) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <select
                        value={item.type}
                        onChange={(e) => {
                          const val = e.target.value;
                          setVariationItems((prev) =>
                            prev.map((it, i) => (i === index ? { ...it, type: val } : it))
                          );
                        }}
                        className="w-32 px-2.5 py-2 rounded-xl border border-stone-300 bg-white font-semibold text-xs shrink-0"
                      >
                        <option value="Cor">Cor</option>
                        <option value="Tamanho">Tamanho</option>
                        <option value="Modelo">Modelo</option>
                        <option value="Tema">Tema</option>
                        <option value="Estampa">Estampa</option>
                        <option value="Tecido">Tecido</option>
                        <option value="Acabamento">Acabamento</option>
                      </select>
                      <input
                        type="text"
                        value={item.optionsStr}
                        onChange={(e) => {
                          const val = e.target.value;
                          setVariationItems((prev) =>
                            prev.map((it, i) => (i === index ? { ...it, optionsStr: val } : it))
                          );
                        }}
                        placeholder={
                          item.type === 'Cor'
                            ? 'Ex: Branco, Rosa Bebê, Bege Linho'
                            : item.type === 'Tamanho'
                            ? 'Ex: Pequeno, Médio, Grande ou 50x70cm'
                            : item.type === 'Modelo'
                            ? 'Ex: Com Renda Guipir, Tradicional'
                            : 'Ex: Floral, Safari, Ursinho'
                        }
                        className="flex-1 px-3 py-2 rounded-xl border border-stone-300 bg-white text-xs"
                      />
                      {variationItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            setVariationItems((prev) => prev.filter((_, i) => i !== index));
                          }}
                          className="p-2 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition cursor-pointer shrink-0"
                          title="Remover esta variação"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Personalização */}
              <div className="p-3 bg-[#F2E5FF]/40 rounded-2xl border border-[#BA66F2]/30 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isCustomizable}
                    onChange={(e) => setIsCustomizable(e.target.checked)}
                    className="w-4 h-4 rounded text-[#E615A8]"
                  />
                  <span className="font-bold text-[#310B48]">
                    Permitir que a cliente personalize este produto
                  </span>
                </label>

                {isCustomizable && (
                  <div>
                    <label className="text-[11px] font-semibold text-stone-700 block mb-1">
                      O que a cliente deve informar? (Pergunta / Campo no carrinho)
                    </label>
                    <input
                      type="text"
                      value={customizationPrompt}
                      onChange={(e) => setCustomizationPrompt(e.target.value)}
                      placeholder="Ex: Nome a bordar e cor da linha"
                      className="w-full px-3 py-2 rounded-xl border border-stone-300 bg-white"
                    />
                  </div>
                )}
              </div>

              <div className="pt-3 flex justify-end gap-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setShowProductModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7219B6] to-[#E615A8] text-white font-bold shadow-md hover:opacity-95 cursor-pointer"
                >
                  {editingProduct ? 'Salvar Alterações da Peça' : 'Cadastrar na Loja'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL COMPLETO: Personalizar Minha Loja (5 Abas, Paletas e Preview) */}
      <StoreCustomizerModal
        isOpen={showCustomizerModal}
        onClose={() => setShowCustomizerModal(false)}
        profile={profile}
        products={products}
        onSaveProfile={onUpdateProfile}
        onUpdateProduct={onUpdateProduct}
        onOpenStorefront={onOpenStorefront}
      />

      {/* Criar Banner e Fotos (banner da loja e foto de produto com IA) */}
      <CriarBannerFotosModal
        isOpen={showCriarBannerModal}
        onClose={() => setShowCriarBannerModal(false)}
        profile={profile}
        onUpdateProfile={onUpdateProfile}
        products={products}
        onUpdateProduct={onUpdateProduct}
      />

      {/* Modal Seguro de Confirmação de Exclusão de Peça */}
      <ConfirmDeleteModal
        isOpen={!!productToDelete}
        title="Excluir Peça do Catálogo"
        message="Tem certeza de que deseja remover esta peça do seu catálogo e da sua loja virtual?"
        itemName={productToDelete?.name}
        confirmLabel="Sim, Excluir Peça"
        onClose={() => setProductToDelete(null)}
        onConfirm={async () => {
          if (productToDelete) {
            await onDeleteProduct(productToDelete.id);
            setProductToDelete(null);
          }
        }}
      />
    </div>
  );
};
