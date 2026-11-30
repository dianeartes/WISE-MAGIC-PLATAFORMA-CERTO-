import React, { useState, useMemo } from 'react';
import {
  ClipboardList,
  AlertTriangle,
  Plus,
  Search,
  ExternalLink,
  Phone,
  MessageCircle,
  Package,
  Layers,
  ShoppingBag,
  DollarSign,
  Edit2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Printer,
  ChevronDown,
  Sparkles,
  X,
  Upload,
  Ruler,
  Scale,
  Palette,
  FileDown,
  ArrowRight,
  LayoutGrid,
  AlignJustify,
  ShieldCheck,
  Check,
  Image as ImageIcon,
} from 'lucide-react';
import jsPDF from 'jspdf';
import { TechSheetItem, Product, ArtisanProfile } from './types_ficha_tecnica';

interface TechSheetsViewProps {
  techSheets: TechSheetItem[];
  products: Product[];
  profile: ArtisanProfile | null;
  onAddMaterial: (material: Partial<TechSheetItem>) => Promise<void>;
  onUpdateMaterial: (id: string, material: Partial<TechSheetItem>) => Promise<void>;
  onAdjustStock: (id: string, delta?: number, newStock?: number) => Promise<void>;
  onDeleteMaterial: (id: string) => Promise<void>;
  onUpdateProduct?: (id: string, productData: Partial<Product>) => Promise<void>;
  onAddProduct?: (productData: Partial<Product>) => Promise<void>;
}

const CATEGORIES = [
  'Todos',
  'Tecidos',
  'Linhas & Fios',
  'Estamparia & DTF',
  'Aviamentos',
  'Estruturação',
  'Embalagens',
  'Outros',
];

// Helper to convert any image (URL, relative path, or base64) to a DataURL for jsPDF
async function getBase64Image(src: string): Promise<string | null> {
  if (!src) return null;
  if (src.startsWith('data:image')) {
    return src;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width || 400;
        canvas.height = img.naturalHeight || img.height || 400;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        resolve(dataUrl);
      } catch (err) {
        console.warn('Canvas toDataURL failed (CORS or canvas error):', err);
        resolve(null);
      }
    };
    img.onerror = () => {
      console.warn('Image load failed for URL:', src);
      resolve(null);
    };
    img.src = src;
  });
}

export const TechSheetsView: React.FC<TechSheetsViewProps> = ({
  techSheets,
  products,
  profile,
  onAddMaterial,
  onUpdateMaterial,
  onAdjustStock,
  onDeleteMaterial,
  onUpdateProduct,
  onAddProduct,
}) => {
  // Visual Mode Switcher (Linhas Horizontais vs Quadrinhos)
  const [layoutMode, setLayoutMode] = useState<'horizontal' | 'grid'>('horizontal');

  // Filter piece: "todos" or specific product name
  const [selectedProductFilter, setSelectedProductFilter] = useState<string>('todos');

  // Search input for filtering pieces
  const [pieceSearchTerm, setPieceSearchTerm] = useState<string>('');

  // Modal State for New Product (+ Nova Peça)
  const [isNewProductModalOpen, setIsNewProductModalOpen] = useState<boolean>(false);
  const [newProdName, setNewProdName] = useState<string>('');
  const [newProdCategory, setNewProdCategory] = useState<string>('Costura Criativa');
  const [newProdPrice, setNewProdPrice] = useState<number | ''>('');
  const [newProdPhoto, setNewProdPhoto] = useState<string>('');
  const [newProdLengthCm, setNewProdLengthCm] = useState<number | ''>('');
  const [newProdWidthCm, setNewProdWidthCm] = useState<number | ''>('');
  const [newProdHeightCm, setNewProdHeightCm] = useState<number | ''>('');
  const [newProdWeightGrams, setNewProdWeightGrams] = useState<number | ''>('');
  const [newProdCustomization, setNewProdCustomization] = useState<string>('');
  const [newProdCare, setNewProdCare] = useState<string>('');
  const [isSubmittingNewProduct, setIsSubmittingNewProduct] = useState<boolean>(false);

  // Modal State for Material
  const [isMaterialModalOpen, setIsMaterialModalOpen] = useState<boolean>(false);
  const [editingMaterial, setEditingMaterial] = useState<TechSheetItem | null>(null);

  // Modal State for Product Specs (Medidas, Peso, Foto da Peça, Personalizações)
  const [isProductSpecsModalOpen, setIsProductSpecsModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Material Form State
  const [formProductName, setFormProductName] = useState<string>('');
  const [formProductId, setFormProductId] = useState<string>('');
  const [formMaterialName, setFormMaterialName] = useState<string>('');
  const [formCategory, setFormCategory] = useState<string>('Tecidos');
  const [formSupplier, setFormSupplier] = useState<string>('');
  const [formSupplierPhone, setFormSupplierPhone] = useState<string>('');
  const [formSupplierLink, setFormSupplierLink] = useState<string>('');
  const [formStoreAddress, setFormStoreAddress] = useState<string>('');
  const [formUnit, setFormUnit] = useState<string>('un');
  const [formQuantityUsedPerPiece, setFormQuantityUsedPerPiece] = useState<number>(1);
  const [formQuantityPurchased, setFormQuantityPurchased] = useState<number>(10);
  const [formCurrentStock, setFormCurrentStock] = useState<number>(5);
  const [formMinStockAlert, setFormMinStockAlert] = useState<number>(5);
  const [formCostPrice, setFormCostPrice] = useState<number>(0);
  const [formPhoto, setFormPhoto] = useState<string>('');
  const [formNotes, setFormNotes] = useState<string>('');
  const [isSubmittingMaterial, setIsSubmittingMaterial] = useState<boolean>(false);

  // Product Specs Form State (Medidas, Peso, Preço de venda, Foto, Personalizações)
  const [specProductId, setSpecProductId] = useState<string>('');
  const [specProductName, setSpecProductName] = useState<string>('');
  const [specPhoto, setSpecPhoto] = useState<string>('');
  const [specLengthCm, setSpecLengthCm] = useState<number | ''>(70);
  const [specWidthCm, setSpecWidthCm] = useState<number | ''>(45);
  const [specHeightCm, setSpecHeightCm] = useState<number | ''>(0.5);
  const [specWeightGrams, setSpecWeightGrams] = useState<number | ''>(120);
  const [specPrice, setSpecPrice] = useState<number>(25);
  const [specCustomizationDetails, setSpecCustomizationDetails] = useState<string>('');
  const [specCareInstructions, setSpecCareInstructions] = useState<string>('');
  const [isSubmittingSpecs, setIsSubmittingSpecs] = useState<boolean>(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<string | null>(null);

  // Quick WhatsApp Supplier Link Generator
  const getWhatsAppLink = (phone?: string, material?: string, supplierName?: string) => {
    if (!phone) return null;
    const cleanPhone = phone.replace(/\D/g, '');
    const phoneWithCountry = cleanPhone.length <= 11 ? `55${cleanPhone}` : cleanPhone;
    const message = encodeURIComponent(
      `Olá ${supplierName || ''}! Sou cliente do ateliê. Gostaria de consultar disponibilidade e valor para reposição do material: "${material || 'insumo'}" que está no fim do meu estoque.`
    );
    return `https://wa.me/${phoneWithCountry}?text=${message}`;
  };

  // Distinct products list (derived directly from catalog products + any referenced in techSheets)
  const productList = useMemo(() => {
    const list: Array<{
      id: string;
      name: string;
      photo: string;
      category: string;
      price: number;
      lengthCm: number;
      widthCm: number;
      heightCm: number;
      weightGrams: number;
      customizationDetails: string;
      careInstructions: string;
      rawProduct?: Product;
    }> = [];

    const addedNames = new Set<string>();

    // 1. Registered products from catalog
    products.forEach((p) => {
      const cleanName = (p.name || '').trim();
      if (!cleanName) return;
      addedNames.add(cleanName.toLowerCase());
      list.push({
        id: p.id,
        name: cleanName,
        photo: p.photo || '/assets/aistudio/image_ce162554.png',
        category: p.category || 'Costura Criativa',
        price: p.price && p.price > 0 ? p.price : cleanName.toLowerCase().includes('pano') ? 25.0 : 0,
        lengthCm: p.lengthCm || (cleanName.toLowerCase().includes('pano') ? 70 : cleanName.toLowerCase().includes('bolsa') ? 40 : cleanName.toLowerCase().includes('necessaire') ? 24 : 15),
        widthCm: p.widthCm || (cleanName.toLowerCase().includes('pano') ? 45 : cleanName.toLowerCase().includes('bolsa') ? 30 : cleanName.toLowerCase().includes('necessaire') ? 16 : 10),
        heightCm: p.heightCm || (cleanName.toLowerCase().includes('pano') ? 0.5 : cleanName.toLowerCase().includes('bolsa') ? 18 : cleanName.toLowerCase().includes('necessaire') ? 8 : 10),
        weightGrams: p.weightGrams || (cleanName.toLowerCase().includes('pano') ? 120 : cleanName.toLowerCase().includes('bolsa') ? 850 : cleanName.toLowerCase().includes('necessaire') ? 320 : 250),
        customizationDetails: p.customizationDetails || p.customizationPrompt || 'Personalização sob encomenda exclusiva.',
        careInstructions: p.careInstructions || 'Limpar com carinho seguindo as instruções de conservação da peça artesanal.',
        rawProduct: p,
      });
    });

    // 2. Ensure Pano de Prato is present
    const panoFound = Array.from(addedNames).some((n) => n.includes('pano'));
    if (!panoFound) {
      addedNames.add('pano de prato');
      list.push({
        id: 'prod-pano-prato',
        name: 'Pano de Prato',
        photo: '/assets/aistudio/image_ce162554.png',
        category: 'Pano de Prato & Cozinha',
        price: 25.0,
        lengthCm: 70,
        widthCm: 45,
        heightCm: 0.5,
        weightGrams: 120,
        customizationDetails: 'Barrado em crochê manual, personalização em estampa DTF têxtil e bainha dupla.',
        careInstructions: 'Lavar à mão ou em ciclo suave com sabão neutro. Não usar cloro.',
      });
    }

    // 3. Any additional products referenced in techSheets (e.g. Bolsa Maternidade)
    techSheets.forEach((t) => {
      const pName = (t.productName || '').trim();
      if (pName && !addedNames.has(pName.toLowerCase())) {
        addedNames.add(pName.toLowerCase());
        const isBolsa = pName.toLowerCase().includes('bolsa');
        const isNecessaire = pName.toLowerCase().includes('necessaire');
        list.push({
          id: t.productId || `prod-ref-${pName.toLowerCase().replace(/\s+/g, '-')}`,
          name: pName,
          photo: isBolsa
            ? 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=500&q=80'
            : isNecessaire
            ? 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=500&q=80'
            : '/assets/aistudio/image_ce162554.png',
          category: isBolsa ? 'Bebê & Maternidade' : isNecessaire ? 'Acessórios & Kits' : 'Costura Criativa',
          price: isBolsa ? 180.0 : isNecessaire ? 45.0 : 35.0,
          lengthCm: isBolsa ? 40 : isNecessaire ? 24 : 20,
          widthCm: isBolsa ? 30 : isNecessaire ? 16 : 15,
          heightCm: isBolsa ? 18 : isNecessaire ? 8 : 10,
          weightGrams: isBolsa ? 850 : isNecessaire ? 320 : 200,
          customizationDetails: isBolsa
            ? 'Forro térmico impermeável, alça reforçada, bordado com nome do bebê.'
            : 'Personalização exclusiva com estampa digital e acabamento fino.',
          careInstructions: 'Limpar com pano úmido e sabão neutro. Deixar secar à sombra.',
        });
      }
    });

    return list;
  }, [products, techSheets]);

  // Filtered pieces by search term
  const filteredProductList = useMemo(() => {
    let list = productList;
    if (pieceSearchTerm.trim()) {
      const q = pieceSearchTerm.toLowerCase().trim();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
    }
    return list;
  }, [productList, pieceSearchTerm]);

  // Filtered pieces to display
  const displayedProducts = useMemo(() => {
    let list = filteredProductList;
    if (selectedProductFilter !== 'todos') {
      const target = selectedProductFilter.toLowerCase().trim();
      list = list.filter(
        (p) => p.name.toLowerCase().includes(target) || target.includes(p.name.toLowerCase())
      );
    }
    return list;
  }, [filteredProductList, selectedProductFilter]);

  // Materials helper for a specific product
  const getMaterialsForProduct = (prodName: string) => {
    const pLower = prodName.toLowerCase().trim();
    return techSheets.filter((item) => {
      const itemProd = (item.productName || '').toLowerCase().trim();
      return (
        itemProd.includes(pLower) ||
        pLower.includes(itemProd) ||
        (pLower.includes('pano') && itemProd.includes('pano')) ||
        (pLower.includes('bolsa') && itemProd.includes('bolsa')) ||
        (pLower.includes('necessaire') && itemProd.includes('necessaire'))
      );
    });
  };

  // Open modal for Product Specs Edit
  const handleOpenProductSpecsModal = (prod: any) => {
    setEditingProduct(prod.rawProduct || null);
    setSpecProductId(prod.id);
    setSpecProductName(prod.name);
    setSpecPhoto(prod.photo || '');
    setSpecLengthCm(prod.lengthCm || 70);
    setSpecWidthCm(prod.widthCm || 45);
    setSpecHeightCm(prod.heightCm || 0.5);
    setSpecWeightGrams(prod.weightGrams || 120);
    setSpecPrice(prod.price || 25);
    setSpecCustomizationDetails(prod.customizationDetails || '');
    setSpecCareInstructions(prod.careInstructions || '');
    setIsProductSpecsModalOpen(true);
  };

  // Save Product Specs (Medidas, Peso, Foto, Preço de venda, Personalizações)
  const handleSaveProductSpecs = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmittingSpecs(true);
    try {
      if (onUpdateProduct && specProductId) {
        await onUpdateProduct(specProductId, {
          name: specProductName,
          photo: specPhoto,
          price: Number(specPrice) || 0,
          lengthCm: Number(specLengthCm) || 0,
          widthCm: Number(specWidthCm) || 0,
          heightCm: Number(specHeightCm) || 0,
          weightGrams: Number(specWeightGrams) || 0,
          customizationDetails: specCustomizationDetails,
          careInstructions: specCareInstructions,
        });
      }
      setIsProductSpecsModalOpen(false);
    } catch (err) {
      console.error('Erro ao salvar especificações do produto:', err);
    } finally {
      setIsSubmittingSpecs(false);
    }
  };

  // Open modal for Material Create
  const handleOpenCreateMaterialModal = (presetProduct?: string) => {
    setEditingMaterial(null);
    const defaultProduct = presetProduct || (selectedProductFilter !== 'todos' ? selectedProductFilter : productList[0]?.name || 'Pano de Prato');
    setFormProductName(defaultProduct);
    const matched = productList.find((p) => p.name.toLowerCase().includes(defaultProduct.toLowerCase()));
    setFormProductId(matched ? matched.id : '');
    setFormMaterialName('');
    setFormCategory('Tecidos');
    setFormSupplier('');
    setFormSupplierPhone('');
    setFormSupplierLink('');
    setFormStoreAddress('');
    setFormUnit('un');
    setFormQuantityUsedPerPiece(1);
    setFormQuantityPurchased(10);
    setFormCurrentStock(5);
    setFormMinStockAlert(5);
    setFormCostPrice(0);
    setFormPhoto('');
    setFormNotes('');
    setIsMaterialModalOpen(true);
  };

  // Open modal for Material Edit
  const handleOpenEditMaterialModal = (item: TechSheetItem) => {
    setEditingMaterial(item);
    setFormProductName(item.productName || '');
    setFormProductId(item.productId || '');
    setFormMaterialName(item.materialName);
    setFormCategory(item.category || 'Tecidos');
    setFormSupplier(item.supplier || '');
    setFormSupplierPhone(item.supplierPhone || '');
    setFormSupplierLink(item.supplierLink || '');
    setFormStoreAddress(item.storeAddress || '');
    setFormUnit(item.unit || 'un');
    setFormQuantityUsedPerPiece(item.quantityUsedPerPiece || 1);
    setFormQuantityPurchased(item.quantityPurchased || 0);
    setFormCurrentStock(item.currentStock || 0);
    setFormMinStockAlert(item.minStockAlert || 5);
    setFormCostPrice(item.costPrice || 0);
    setFormPhoto(item.photo || '');
    setFormNotes(item.notes || '');
    setIsMaterialModalOpen(true);
  };

  // Save Material
  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formMaterialName.trim()) {
      alert('Por favor informe o nome do material.');
      return;
    }
    setIsSubmittingMaterial(true);
    try {
      const payload: Partial<TechSheetItem> = {
        productId: formProductId || undefined,
        productName: formProductName.trim() || 'Geral / Multiuso',
        materialName: formMaterialName.trim(),
        category: formCategory,
        supplier: formSupplier.trim() || 'Fornecedor Local',
        supplierPhone: formSupplierPhone.trim(),
        supplierLink: formSupplierLink.trim(),
        storeAddress: formStoreAddress.trim(),
        unit: formUnit,
        quantityUsedPerPiece: Number(formQuantityUsedPerPiece) || 1,
        quantityPurchased: Number(formQuantityPurchased) || 0,
        currentStock: Number(formCurrentStock) || 0,
        minStockAlert: Number(formMinStockAlert) || 5,
        costPrice: Number(formCostPrice) || 0,
        photo: formPhoto.trim(),
        notes: formNotes.trim(),
      };

      if (editingMaterial) {
        await onUpdateMaterial(editingMaterial.id, payload);
      } else {
        await onAddMaterial(payload);
      }
      setIsMaterialModalOpen(false);
    } catch (err) {
      console.error('Erro ao salvar material:', err);
    } finally {
      setIsSubmittingMaterial(false);
    }
  };

  // Photo Upload Handler for Material Insumo
  const handleMaterialPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('A foto deve ter menos de 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Photo Upload Handler for Product Specs
  const handleProductPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('A foto deve ter menos de 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setSpecPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Photo Upload Handler for New Product (+ Nova Peça)
  const handleNewProductPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('A foto deve ter menos de 5MB');
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setNewProdPhoto(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Save New Product (+ Nova Peça)
  const handleSaveNewProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim()) {
      alert('Informe o nome da nova peça.');
      return;
    }
    setIsSubmittingNewProduct(true);
    try {
      const payload: Partial<Product> = {
        name: newProdName.trim(),
        category: newProdCategory.trim() || 'Costura Criativa',
        price: Number(newProdPrice) || 0,
        photo: newProdPhoto.trim() || '/assets/aistudio/image_ce162554.png',
        lengthCm: Number(newProdLengthCm) || 0,
        widthCm: Number(newProdWidthCm) || 0,
        heightCm: Number(newProdHeightCm) || 0,
        weightGrams: Number(newProdWeightGrams) || 0,
        customizationDetails: newProdCustomization.trim() || 'Peça artesanal feita sob encomenda.',
        careInstructions: newProdCare.trim() || 'Lavar com carinho seguindo instruções de conservação.',
      };
      if (onAddProduct) {
        await onAddProduct(payload);
      }
      setSelectedProductFilter(newProdName.trim());
      setIsNewProductModalOpen(false);
      setNewProdName('');
      setNewProdPrice('');
      setNewProdPhoto('');
      setNewProdLengthCm('');
      setNewProdWidthCm('');
      setNewProdHeightCm('');
      setNewProdWeightGrams('');
      setNewProdCustomization('');
      setNewProdCare('');
    } catch (err) {
      console.error('Erro ao cadastrar nova peça:', err);
      alert('Erro ao cadastrar nova peça. Verifique os dados e tente novamente.');
    } finally {
      setIsSubmittingNewProduct(false);
    }
  };

  // GENERATE INDIVIDUAL PDF FOR A SPECIFIC PRODUCT (NO PRICING CALCULATION, EMBEDDED PHOTO, CENTERED, 180MM WIDTH)
  const handleDownloadProductTechSheetPdf = async (prodToExport: any) => {
    if (!prodToExport) return;
    setIsGeneratingPdf(prodToExport.id);
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const sanitize = (text: string) => {
        if (!text) return '';
        return text
          .replace(/[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}]/gu, '')
          .replace(/[^\x20-\x7E\xA0-\xFF\n\r]/g, '')
          .replace(/\s+/g, ' ')
          .trim();
      };

      const atelierName = sanitize(profile?.name || 'MEU ATELIÊ');
      const artisanName = sanitize(profile?.artisanName || 'Diane Artes');
      const atelierPhone = sanitize(profile?.phone || '');
      const prodName = sanitize(prodToExport.name);
      const prodCategory = sanitize(prodToExport.category || 'Costura Criativa');
      const sellingPrice = Number(prodToExport.price) || 0;

      // Page Margins: Left = 15mm, Right = 15mm -> Content Width = 180mm. Page Center = 105mm.
      const pageWidth = 210;
      const pageHeight = 297;
      const margin = 15;
      const contentWidth = 180;
      let y = 0;

      // 1. Top Header Banner (Full width across top)
      doc.setFillColor(49, 11, 72);
      doc.rect(0, 0, pageWidth, 26, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.text('FICHA TÉCNICA DO PRODUTO', pageWidth / 2, 11, { align: 'center' });

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(
        `${atelierName}   •   Artesã: ${artisanName}   •   WhatsApp: ${atelierPhone}`,
        pageWidth / 2,
        19,
        { align: 'center' }
      );

      y = 33;

      // 2. Product Box with Photo & Details (Centered: x = 15, width = 180)
      doc.setFillColor(250, 248, 255); // Soft Lavender
      doc.setDrawColor(221, 214, 254);
      doc.roundedRect(margin, y, contentWidth, 48, 3, 3, 'FD');

      // Convert & Embed Product Photo
      let hasEmbeddedPhoto = false;
      if (prodToExport.photo) {
        try {
          const photoBase64 = await getBase64Image(prodToExport.photo);
          if (photoBase64) {
            const format = photoBase64.includes('image/png') ? 'PNG' : 'JPEG';
            doc.addImage(photoBase64, format, margin + 4, y + 4, 40, 40);
            doc.setDrawColor(190, 180, 215);
            doc.rect(margin + 4, y + 4, 40, 40);
            hasEmbeddedPhoto = true;
          }
        } catch (imgErr) {
          console.warn('Erro ao embutir foto no PDF:', imgErr);
        }
      }

      const textStartX = hasEmbeddedPhoto ? margin + 48 : margin + 8;

      doc.setTextColor(49, 11, 72);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.text(prodName, textStartX, y + 10);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 100, 100);
      doc.text(`Categoria: ${prodCategory}`, textStartX, y + 17);

      // Preço de Venda Definido (No pricing calculations as explicitly requested!)
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(16, 120, 80);
      doc.text(`Preço de Venda: R$ ${sellingPrice.toFixed(2)}`, textStartX, y + 26);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(120, 120, 120);
      doc.text(`Data de Emissão: ${new Date().toLocaleDateString('pt-BR')}`, textStartX, y + 34);
      doc.text(`Ficha Técnica Individual de Produção`, textStartX, y + 40);

      y += 54;

      // 3. Physical Dimensions & Weight Box (Centered: x = 15, width = 180)
      doc.setFillColor(240, 253, 250); // Soft Cyan/Teal
      doc.setDrawColor(204, 251, 241);
      doc.roundedRect(margin, y, contentWidth, 18, 2, 2, 'FD');

      doc.setTextColor(17, 94, 89);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text('MEDIDAS FÍSICAS DA PEÇA & PESO APROXIMADO', margin + 6, y + 5.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);

      const lengthStr = `${prodToExport.lengthCm || 0} cm`;
      const widthStr = `${prodToExport.widthCm || 0} cm`;
      const depthStr = `${prodToExport.heightCm || 0} cm`;
      const weightStr = `${prodToExport.weightGrams || 0} g`;

      doc.text(`Comprimento: ${lengthStr}`, margin + 6, y + 13);
      doc.text(`Largura: ${widthStr}`, margin + 50, y + 13);
      doc.text(`Profundidade: ${depthStr}`, margin + 94, y + 13);
      doc.text(`Peso Aproximado: ${weightStr}`, margin + 138, y + 13);

      y += 24;

      // 4. Customization / Techniques Box (Centered: x = 15, width = 180)
      if (prodToExport.customizationDetails) {
        doc.setFillColor(254, 243, 199); // Soft Amber
        doc.setDrawColor(253, 230, 138);
        doc.roundedRect(margin, y, contentWidth, 16, 2, 2, 'FD');

        doc.setTextColor(146, 64, 14);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text('TÉCNICAS & PERSONALIZAÇÃO DA PEÇA:', margin + 6, y + 5.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(75, 85, 99);
        const customText = sanitize(prodToExport.customizationDetails);
        const splitCustom = doc.splitTextToSize(customText, contentWidth - 12);
        doc.text(splitCustom, margin + 6, y + 11);

        y += 21;
      }

      // 5. Materials Table (Centered: x = 15, width = 180, strictly within margins!)
      doc.setFillColor(6, 182, 212); // Vibrant Cyan
      doc.rect(margin, y, contentWidth, 7.5, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.text('MATÉRIA-PRIMA / INSUMO', 17, y + 5);
      doc.text('CATEGORIA', 68, y + 5);
      doc.text('FORNECEDOR & LOJA', 95, y + 5);
      doc.text('CONTATO', 134, y + 5);
      doc.text('GASTO P/ PEÇA', 168, y + 5);

      y += 7.5;

      const materials = getMaterialsForProduct(prodToExport.name);

      if (materials.length === 0) {
        doc.setTextColor(120, 120, 120);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.text('Nenhum material cadastrado para esta peça ainda.', margin + 6, y + 6);
        y += 10;
      } else {
        materials.forEach((mat, idx) => {
          if (y > pageHeight - 35) {
            doc.addPage();
            y = 16;
          }

          const isEven = idx % 2 === 0;
          doc.setFillColor(isEven ? 255 : 248, isEven ? 255 : 250, isEven ? 255 : 252);
          doc.rect(margin, y, contentWidth, 8, 'F');
          doc.setDrawColor(225, 230, 235);
          doc.line(margin, y + 8, margin + contentWidth, y + 8);

          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(30, 41, 59);
          const matName = sanitize(mat.materialName);
          doc.text(matName.length > 28 ? matName.slice(0, 26) + '...' : matName, 17, y + 5.5);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7);
          doc.setTextColor(80, 80, 80);
          const catStr = sanitize(mat.category || 'Geral');
          doc.text(catStr.length > 13 ? catStr.slice(0, 11) + '...' : catStr, 68, y + 5.5);

          const suppName = sanitize(mat.supplier || 'Fornecedor Local');
          doc.text(suppName.length > 20 ? suppName.slice(0, 18) + '...' : suppName, 95, y + 5.5);

          const phoneStr = sanitize(mat.supplierPhone || '-');
          doc.text(phoneStr.length > 15 ? phoneStr.slice(0, 14) : phoneStr, 134, y + 5.5);

          doc.setFont('helvetica', 'bold');
          const usageStr = `${mat.quantityUsedPerPiece || 1} ${mat.unit || 'un'}`;
          doc.text(usageStr.length > 12 ? usageStr.slice(0, 11) : usageStr, 168, y + 5.5);

          y += 8;
        });
      }

      y += 8;

      // 6. Care & Washing Instructions Box (Centered: x = 15, width = 180)
      if (prodToExport.careInstructions) {
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, y, contentWidth, 15, 2, 2, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(71, 85, 105);
        doc.text('CUIDADOS & CONSERVAÇÃO DA PEÇA:', margin + 6, y + 5.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.setTextColor(100, 116, 139);
        const careText = sanitize(prodToExport.careInstructions);
        const splitCare = doc.splitTextToSize(careText, contentWidth - 12);
        doc.text(splitCare, margin + 6, y + 10.5);

        y += 20;
      }

      // 7. Footer (Centered at 105mm)
      const footerY = pageHeight - 12;
      doc.setDrawColor(220, 220, 220);
      doc.line(margin, footerY - 3, margin + contentWidth, footerY - 3);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(140, 140, 140);
      doc.text(
        `Ficha Técnica Individual gerada pelo sistema Meu Ateliê • Documento confidencial de controle interno`,
        pageWidth / 2,
        footerY + 2,
        { align: 'center' }
      );

      // Save PDF with sanitized product name
      const safeFileName = prodName.replace(/[^a-zA-Z0-9_-]/g, '_');
      doc.save(`Ficha_Tecnica_${safeFileName}.pdf`);
    } catch (err) {
      console.error('Erro ao gerar PDF da ficha técnica:', err);
      alert('Houve um erro ao gerar o PDF. Verifique os dados e tente novamente.');
    } finally {
      setIsGeneratingPdf(null);
    }
  };

  return (
    <div className="space-y-6 pb-16 animate-fadeIn">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-3xl shadow-sm border border-purple-100">
        <div>
          <div className="flex items-center gap-2 text-cyan-600 font-bold text-xs uppercase tracking-wider">
            <ClipboardList className="w-5 h-5" />
            <span>Ficha Técnica do Produto & Produção</span>
          </div>
          <h1 className="text-2xl md:text-3xl font-black text-gray-900 mt-1">
            Ficha Técnica por Peça
          </h1>
          <p className="text-gray-600 text-sm mt-1 max-w-2xl">
            Cada peça tem sua ficha técnica exclusiva com foto do produto, medidas (comprimento, largura, profundidade), peso aproximado, técnicas e controle de fornecedores.
          </p>
        </div>

        {/* Action Controls & Layout Switcher (Linhas Horizontais vs Quadrinhos) */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Seletor Visual Idêntico à imagem enviada pela artesã */}
          <div className="flex items-center bg-gray-100 p-1 rounded-2xl border border-gray-200 shadow-inner">
            <button
              onClick={() => setLayoutMode('horizontal')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all ${
                layoutMode === 'horizontal'
                  ? 'bg-white text-orange-600 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
              title="Exibir em Linhas Horizontais"
            >
              <AlignJustify className="w-4 h-4 text-orange-600" />
              <span>Linhas Horizontais</span>
            </button>

            <button
              onClick={() => setLayoutMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black transition-all ${
                layoutMode === 'grid'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
              title="Exibir em Quadrinhos / Grade"
            >
              <LayoutGrid className="w-4 h-4 text-gray-700" />
              <span>Quadrinhos</span>
            </button>
          </div>

          {/* Botão + Nova Peça com Ficha Técnica */}
          <button
            onClick={() => {
              setNewProdName('');
              setNewProdCategory('Costura Criativa');
              setNewProdPrice('');
              setNewProdPhoto('');
              setNewProdLengthCm('');
              setNewProdWidthCm('');
              setNewProdHeightCm('');
              setNewProdWeightGrams('');
              setNewProdCustomization('');
              setNewProdCare('');
              setIsNewProductModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-md transition-all active:scale-95"
            title="Cadastrar uma nova peça com foto, medidas e ficha técnica"
          >
            <Plus className="w-4 h-4" />
            <span>+ Nova Peça</span>
          </button>

          {/* Botão Novo Insumo */}
          <button
            onClick={() => handleOpenCreateMaterialModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 text-white font-bold text-xs shadow-md transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>+ Novo Insumo</span>
          </button>

          {/* Botão Baixar ZIP Completo da Ficha Técnica */}
          <a
            href="/ficha_tecnica_completa.zip"
            download="ficha_tecnica_completa.zip"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition-all active:scale-95"
            title="Baixar arquivo ZIP com todo o código da Ficha Técnica (Componente, Tipos, Rotas e Manual)"
          >
            <FileDown className="w-4 h-4" />
            <span>Baixar ZIP (Módulo)</span>
          </a>
        </div>
      </div>

      {/* SELETOR DE PEÇAS NO CARROSSEL ("Cada peça uma ficha diferente") */}
      <div className="bg-white p-4 sm:p-5 rounded-3xl border border-gray-100 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-black text-gray-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-600" />
              <span>Filtrar por Peça:</span>
            </h2>
            <p className="text-xs text-gray-500">
              Escolha uma peça para focar em sua ficha técnica exclusiva ou clique em "Todas as Peças".
            </p>
          </div>

          <div className="text-xs text-gray-400 font-semibold">
            Modo Atual: <strong className="text-purple-900">{layoutMode === 'horizontal' ? 'Linhas Horizontais' : 'Quadrinhos'}</strong>
          </div>
        </div>

        {/* Barra de Busca com Campo de Texto e Dropdown com Setinha */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          {/* Campo de Busca por Texto */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-purple-600 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={pieceSearchTerm}
              onChange={(e) => setPieceSearchTerm(e.target.value)}
              placeholder="Digite o nome da peça para buscar..."
              className="w-full pl-9 pr-8 py-2 border border-gray-200 rounded-xl text-xs font-medium focus:ring-2 focus:ring-purple-400 focus:outline-none bg-stone-50/50"
            />
            {pieceSearchTerm && (
              <button
                onClick={() => setPieceSearchTerm('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Seletor Dropdown com Setinha de Busca (ChevronDown) */}
          <div className="relative sm:w-64">
            <select
              value={selectedProductFilter}
              onChange={(e) => setSelectedProductFilter(e.target.value)}
              className="w-full appearance-none bg-white border border-purple-200 hover:border-purple-400 text-purple-900 text-xs font-bold py-2 pl-3 pr-8 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-400 cursor-pointer"
            >
              <option value="todos">📦 Todas as Peças ({productList.length})</option>
              {productList.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-purple-700 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* Product Pills Carousel */}
        <div className="flex items-center gap-2.5 overflow-x-auto pb-2 pt-1 scrollbar-thin">
          <button
            onClick={() => setSelectedProductFilter('todos')}
            className={`px-4 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition-all border ${
              selectedProductFilter === 'todos'
                ? 'bg-purple-700 text-white border-purple-800 shadow-md'
                : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
            }`}
          >
            📦 Todas as Peças ({productList.length})
          </button>

          {filteredProductList.map((p) => {
            const isSelected = selectedProductFilter.toLowerCase() === p.name.toLowerCase();
            return (
              <button
                key={p.id}
                onClick={() => setSelectedProductFilter(p.name)}
                className={`flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all border ${
                  isSelected
                    ? 'bg-gradient-to-r from-purple-700 to-indigo-800 text-white border-purple-800 shadow-md scale-[1.02]'
                    : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
                }`}
              >
                <img
                  src={p.photo}
                  alt={p.name}
                  className="w-6 h-6 rounded-lg object-cover border border-white/40"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/assets/aistudio/image_ce162554.png';
                  }}
                />
                <span>{p.name}</span>
                {isSelected && <Check className="w-3.5 h-3.5 text-emerald-300" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* MODO 1: LINHAS HORIZONTAIS */}
      {layoutMode === 'horizontal' && (
        <div className="space-y-6 animate-fadeIn">
          {displayedProducts.map((prod) => {
            const materials = getMaterialsForProduct(prod.name);
            const hasLowStockMat = materials.some((m) => m.currentStock <= m.minStockAlert);
            const isPdfLoading = isGeneratingPdf === prod.id;

            return (
              <div
                key={prod.id}
                className="bg-white rounded-3xl border border-gray-200 hover:border-cyan-200 shadow-sm overflow-hidden p-6 space-y-5 transition"
              >
                {/* Linha Superior: Foto do Produto + Dados Físicos + Preço + Ações */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Foto do Produto Pronto */}
                  <div className="lg:col-span-3 flex flex-col items-center">
                    <div className="relative group w-full max-w-[200px] aspect-square rounded-2xl overflow-hidden border-2 border-purple-100 shadow-sm bg-stone-100">
                      <img
                        src={prod.photo}
                        alt={prod.name}
                        className="w-full h-full object-cover transition duration-300 group-hover:scale-105"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src = '/assets/aistudio/image_ce162554.png';
                        }}
                      />
                      <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm text-white px-2 py-0.5 rounded-lg text-[10px] font-bold">
                        Foto da Peça
                      </div>
                    </div>

                    <button
                      onClick={() => handleOpenProductSpecsModal(prod)}
                      className="mt-2.5 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-900 font-bold text-xs transition"
                    >
                      <Edit2 className="w-3 h-3 text-purple-600" />
                      <span>Editar Medidas & Foto</span>
                    </button>
                  </div>

                  {/* Informações Centrais da Peça */}
                  <div className="lg:col-span-6 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-purple-100 text-purple-800">
                        {prod.category}
                      </span>
                      {hasLowStockMat && (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-black uppercase tracking-wider bg-rose-500 text-white animate-pulse">
                          ⚠️ Insumo no Fim
                        </span>
                      )}
                    </div>

                    <h3 className="text-xl sm:text-2xl font-black text-gray-900">
                      {prod.name}
                    </h3>

                    {/* Medidas Físicas: Comprimento, Largura, Profundidade e Peso */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 bg-gradient-to-r from-cyan-50/80 to-teal-50/80 p-3 rounded-2xl border border-cyan-100">
                      <div className="bg-white p-2 rounded-xl border border-cyan-100 text-center">
                        <span className="text-[10px] text-cyan-800 font-bold block">Comprimento</span>
                        <span className="text-sm font-black text-gray-900">{prod.lengthCm} cm</span>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-cyan-100 text-center">
                        <span className="text-[10px] text-cyan-800 font-bold block">Largura</span>
                        <span className="text-sm font-black text-gray-900">{prod.widthCm} cm</span>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-cyan-100 text-center">
                        <span className="text-[10px] text-cyan-800 font-bold block">Profundidade</span>
                        <span className="text-sm font-black text-gray-900">{prod.heightCm} cm</span>
                      </div>
                      <div className="bg-white p-2 rounded-xl border border-cyan-100 text-center">
                        <span className="text-[10px] text-cyan-800 font-bold block">Peso Aprox.</span>
                        <span className="text-sm font-black text-gray-900">{prod.weightGrams} g</span>
                      </div>
                    </div>

                    {/* Personalizações */}
                    {prod.customizationDetails && (
                      <p className="text-xs text-amber-900 bg-amber-50/80 p-2.5 rounded-xl border border-amber-200">
                        <strong>Técnicas / Personalizações:</strong> {prod.customizationDetails}
                      </p>
                    )}
                  </div>

                  {/* Preço de Venda Definido & Botões */}
                  <div className="lg:col-span-3 flex flex-col items-start lg:items-end justify-between space-y-4 pt-2 lg:pt-0">
                    <div className="bg-emerald-50 p-3 rounded-2xl border border-emerald-200 text-left lg:text-right w-full">
                      <span className="text-xs text-emerald-800 font-bold block">Preço de Venda:</span>
                      <span className="text-2xl font-black text-emerald-700">
                        {(prod.price || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2 w-full">
                      <button
                        onClick={() => handleDownloadProductTechSheetPdf(prod)}
                        disabled={isPdfLoading}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-md transition disabled:opacity-50"
                      >
                        <FileDown className="w-4 h-4" />
                        <span>{isPdfLoading ? 'Gerando PDF...' : 'Baixar PDF Desta Peça'}</span>
                      </button>

                      <button
                        onClick={() => handleOpenCreateMaterialModal(prod.name)}
                        className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-cyan-300 bg-cyan-50 hover:bg-cyan-100 text-cyan-900 font-bold text-xs transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>+ Insumo Nesta Peça</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Tabela de Insumos da Peça (Linhas Horizontais) */}
                <div className="border-t border-gray-100 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-black text-gray-700 uppercase tracking-wider flex items-center gap-1.5">
                      <Package className="w-4 h-4 text-cyan-600" />
                      <span>Matérias-Primas Utilizadas ({materials.length})</span>
                    </h4>
                  </div>

                  {materials.length === 0 ? (
                    <p className="text-xs text-gray-400 italic">Nenhum insumo cadastrado para esta peça ainda.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-gray-100 text-gray-400 font-bold uppercase tracking-wider text-[10px] bg-gray-50/50">
                            <th className="py-2 px-3">Material</th>
                            <th className="py-2 px-2">Categoria</th>
                            <th className="py-2 px-2">Gasto p/ Peça</th>
                            <th className="py-2 px-2">Estoque</th>
                            <th className="py-2 px-2">Alerta Mín.</th>
                            <th className="py-2 px-3">Fornecedor</th>
                            <th className="py-2 px-3 text-right">Ações</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {materials.map((mat) => {
                            const isLow = mat.currentStock <= mat.minStockAlert;
                            const waLink = getWhatsAppLink(mat.supplierPhone, mat.materialName, mat.supplier);

                            return (
                              <tr key={mat.id} className={isLow ? 'bg-rose-50/30' : ''}>
                                <td className="py-2 px-3 font-bold text-gray-900">{mat.materialName}</td>
                                <td className="py-2 px-2 text-gray-500">{mat.category}</td>
                                <td className="py-2 px-2 font-semibold text-gray-800">
                                  {mat.quantityUsedPerPiece} {mat.unit}
                                </td>
                                <td className="py-2 px-2">
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => onAdjustStock(mat.id, -1)}
                                      disabled={mat.currentStock <= 0}
                                      className="w-4 h-4 rounded bg-gray-100 text-gray-700 font-bold flex items-center justify-center disabled:opacity-30"
                                    >
                                      -
                                    </button>
                                    <span className={`px-1.5 py-0.5 rounded font-black ${isLow ? 'bg-rose-100 text-rose-700' : 'bg-gray-100'}`}>
                                      {mat.currentStock} {mat.unit}
                                    </span>
                                    <button
                                      onClick={() => onAdjustStock(mat.id, 1)}
                                      className="w-4 h-4 rounded bg-gray-100 text-gray-700 font-bold flex items-center justify-center"
                                    >
                                      +
                                    </button>
                                  </div>
                                </td>
                                <td className="py-2 px-2 font-bold text-gray-500">{mat.minStockAlert} {mat.unit}</td>
                                <td className="py-2 px-3">
                                  <span className="font-bold text-gray-800">{mat.supplier}</span>
                                  {waLink && (
                                    <a
                                      href={waLink}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="text-emerald-600 hover:text-emerald-700 ml-2 font-bold text-[11px]"
                                    >
                                      WhatsApp
                                    </a>
                                  )}
                                </td>
                                <td className="py-2 px-3 text-right">
                                  <button
                                    onClick={() => handleOpenEditMaterialModal(mat)}
                                    className="p-1 text-gray-400 hover:text-cyan-700"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      if (confirm(`Remover "${mat.materialName}"?`)) onDeleteMaterial(mat.id);
                                    }}
                                    className="p-1 text-gray-400 hover:text-red-600 ml-1"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODO 2: QUADRINHOS (Cards em Grade com foto grande) */}
      {layoutMode === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-fadeIn">
          {displayedProducts.map((prod) => {
            const materials = getMaterialsForProduct(prod.name);
            const hasLowStockMat = materials.some((m) => m.currentStock <= m.minStockAlert);
            const isPdfLoading = isGeneratingPdf === prod.id;

            return (
              <div
                key={prod.id}
                className="bg-white rounded-3xl border border-gray-200 hover:border-cyan-300 shadow-sm overflow-hidden flex flex-col justify-between transition hover:shadow-md"
              >
                <div>
                  {/* Foto Grande em Quadrinho */}
                  <div className="relative aspect-video w-full bg-stone-100 overflow-hidden">
                    <img
                      src={prod.photo}
                      alt={prod.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/assets/aistudio/image_ce162554.png';
                      }}
                    />
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-black/60 backdrop-blur-sm text-white">
                      {prod.category}
                    </div>
                    {hasLowStockMat && (
                      <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-500 text-white animate-pulse">
                        ⚠️ Insumos Baixos
                      </div>
                    )}
                  </div>

                  {/* Conteúdo do Quadrinho */}
                  <div className="p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-extrabold text-gray-900 text-base line-clamp-1">{prod.name}</h4>
                      <button
                        onClick={() => handleOpenProductSpecsModal(prod)}
                        className="p-1 text-gray-400 hover:text-purple-700 flex-shrink-0"
                        title="Editar medidas e foto"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Preço de Venda Definido */}
                    <div className="bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 flex items-center justify-between">
                      <span className="text-xs text-emerald-800 font-bold">Preço de Venda:</span>
                      <span className="text-base font-black text-emerald-700">
                        {(prod.price || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                      </span>
                    </div>

                    {/* Badges de Medidas e Peso */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-gray-50 p-2 rounded-xl border border-gray-100">
                        <span className="text-gray-400 block text-[10px] font-semibold">Dimensões (CxLxP)</span>
                        <span className="font-black text-gray-800">
                          {prod.lengthCm}x{prod.widthCm}x{prod.heightCm}cm
                        </span>
                      </div>
                      <div className="bg-gray-50 p-2 rounded-xl border border-gray-100">
                        <span className="text-gray-400 block text-[10px] font-semibold">Peso Aprox.</span>
                        <span className="font-black text-gray-800">{prod.weightGrams}g</span>
                      </div>
                    </div>

                    {/* Resumo dos Insumos */}
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-gray-500 block">
                        Materiais da Peça ({materials.length}):
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {materials.slice(0, 3).map((m) => (
                          <span
                            key={m.id}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              m.currentStock <= m.minStockAlert
                                ? 'bg-rose-100 text-rose-700'
                                : 'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {m.materialName} ({m.currentStock} {m.unit})
                          </span>
                        ))}
                        {materials.length > 3 && (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-500">
                            +{materials.length - 3} mais
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Botões de Ação do Quadrinho */}
                <div className="p-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => handleDownloadProductTechSheetPdf(prod)}
                    disabled={isPdfLoading}
                    className="flex-1 py-2 px-3 bg-purple-700 hover:bg-purple-800 text-white rounded-xl text-xs font-bold text-center transition flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>{isPdfLoading ? 'Gerando...' : 'Baixar PDF'}</span>
                  </button>

                  <button
                    onClick={() => handleOpenCreateMaterialModal(prod.name)}
                    className="p-2 bg-white border border-gray-300 hover:bg-gray-100 text-cyan-700 rounded-xl transition"
                    title="+ Insumo nesta peça"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: EDITAR MEDIDAS, PESO, PREÇO & FOTO DA PEÇA */}
      {isProductSpecsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-purple-100 animate-scaleUp my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-100 text-purple-700 rounded-xl">
                  <Ruler className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-gray-900">
                    Medidas, Peso & Foto da Peça
                  </h3>
                  <p className="text-xs text-gray-500">
                    Atualize comprimento, largura, profundidade, peso, preço de venda e foto.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsProductSpecsModalOpen(false)}
                className="p-2 text-gray-400 hover:text-gray-700 rounded-xl hover:bg-gray-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProductSpecs} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nome do Produto *
                </label>
                <input
                  type="text"
                  required
                  value={specProductName}
                  onChange={(e) => setSpecProductName(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm font-bold"
                />
              </div>

              {/* Foto da Peça Pronta */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Foto do Produto Pronto (Peça Final) *
                </label>
                <div className="flex items-center gap-3">
                  {specPhoto ? (
                    <img
                      src={specPhoto}
                      alt="Preview Peça"
                      className="w-16 h-16 rounded-xl object-cover border border-purple-200 shadow-sm"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/assets/aistudio/image_ce162554.png';
                      }}
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400">
                      <ShoppingBag className="w-6 h-6" />
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold shadow-sm">
                      <Upload className="w-3.5 h-3.5 text-purple-600" />
                      <span>Enviar Foto da Peça</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleProductPhotoUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      value={specPhoto}
                      onChange={(e) => setSpecPhoto(e.target.value)}
                      placeholder="Ou cole a URL da foto da peça"
                      className="w-full px-3 py-1.5 border border-gray-200 rounded-xl text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Medidas: Comprimento, Largura, Profundidade e Peso */}
              <div className="bg-cyan-50/60 p-4 rounded-2xl border border-cyan-100 space-y-3">
                <div className="flex items-center gap-1.5 text-cyan-900 text-xs font-black uppercase tracking-wider">
                  <Ruler className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Dimensões Físicas & Peso (cm / g)</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Comprimento (cm)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={specLengthCm}
                      onChange={(e) => setSpecLengthCm(parseFloat(e.target.value) || '')}
                      placeholder="Ex: 70"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Largura (cm)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={specWidthCm}
                      onChange={(e) => setSpecWidthCm(parseFloat(e.target.value) || '')}
                      placeholder="Ex: 45"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Profundidade (cm)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={specHeightCm}
                      onChange={(e) => setSpecHeightCm(parseFloat(e.target.value) || '')}
                      placeholder="Ex: 0.5"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Peso Aprox. (g)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={specWeightGrams}
                      onChange={(e) => setSpecWeightGrams(parseFloat(e.target.value) || '')}
                      placeholder="Ex: 120"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Preço de Venda Definido */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Preço de Venda da Peça (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={specPrice}
                  onChange={(e) => setSpecPrice(parseFloat(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm font-black text-emerald-700"
                  placeholder="Ex: 25.00"
                />
                <span className="text-[11px] text-gray-400 block mt-0.5">
                  Preço oficial que você cobra na venda da peça.
                </span>
              </div>

              {/* Personalizações */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Técnicas & Personalizações Desta Peça
                </label>
                <textarea
                  rows={2}
                  value={specCustomizationDetails}
                  onChange={(e) => setSpecCustomizationDetails(e.target.value)}
                  placeholder="Ex: Barradinho em crochê manual, aplicação de estampa DTF têxtil..."
                  className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs"
                />
              </div>

              {/* Cuidados e Lavagem */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Cuidados & Instruções de Lavagem
                </label>
                <textarea
                  rows={2}
                  value={specCareInstructions}
                  onChange={(e) => setSpecCareInstructions(e.target.value)}
                  placeholder="Ex: Lavar à mão com sabão neutro. Não usar alvejante clorado. Passar pelo avesso."
                  className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs"
                />
              </div>

              {/* Botões do Formulário */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsProductSpecsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingSpecs}
                  className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold shadow-md transition disabled:opacity-50"
                >
                  {isSubmittingSpecs ? 'Salvando...' : 'Salvar Especificações'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: CADASTRAR / EDITAR INSUMO / MATERIAL */}
      {isMaterialModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-purple-100 animate-scaleUp my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-cyan-100 text-cyan-700 rounded-xl">
                  <ClipboardList className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-gray-900">
                    {editingMaterial ? 'Editar Insumo da Peça' : 'Novo Insumo para a Peça'}
                  </h3>
                  <p className="text-xs text-gray-500">
                    Cadastre o material, fornecedor, quantidade gasta por peça e alerta de estoque mínimo.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsMaterialModalOpen(false)}
                className="p-2 text-gray-400 hover:text-gray-700 rounded-xl hover:bg-gray-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMaterial} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Peça Vinculada *
                  </label>
                  <select
                    value={formProductName}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '__NEW_PRODUCT__') {
                        setIsMaterialModalOpen(false);
                        setIsNewProductModalOpen(true);
                      } else {
                        setFormProductName(val);
                        const matched = productList.find((p) => p.name.toLowerCase() === val.toLowerCase());
                        setFormProductId(matched ? matched.id : '');
                      }
                    }}
                    className="w-full px-3.5 py-2.5 border border-purple-200 bg-white rounded-xl text-sm font-bold text-gray-900 focus:ring-2 focus:ring-purple-400 cursor-pointer"
                  >
                    {productList.map((p) => (
                      <option key={p.id} value={p.name}>
                        {p.name}
                      </option>
                    ))}
                    <option value="__NEW_PRODUCT__">✨ + Cadastrar Nova Peça Diferente...</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Categoria do Insumo *
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm font-bold bg-white"
                  >
                    {CATEGORIES.filter((c) => c !== 'Todos').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Nome do Material / Insumo *
                </label>
                <input
                  type="text"
                  required
                  value={formMaterialName}
                  onChange={(e) => setFormMaterialName(e.target.value)}
                  placeholder="Ex: Pano de Sacaria Pé de Galinha, Linha de Crochê Anne, Estampa DTF..."
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm font-bold"
                />
              </div>

              {/* Foto do Insumo / Material */}
              <div className="bg-cyan-50/40 p-3.5 rounded-2xl border border-cyan-100">
                <label className="block text-xs font-bold text-cyan-900 mb-1.5 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Foto do Insumo / Material (Opcional)</span>
                </label>
                <div className="flex items-center gap-3">
                  {formPhoto ? (
                    <img
                      src={formPhoto}
                      alt="Preview Insumo"
                      className="w-14 h-14 rounded-xl object-cover border border-cyan-200 shadow-sm bg-white"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/assets/aistudio/image_ce162554.png';
                      }}
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-white border border-dashed border-cyan-300 flex items-center justify-center text-cyan-400">
                      <ImageIcon className="w-5 h-5 text-cyan-400" />
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan-300 bg-white hover:bg-cyan-50 text-cyan-800 text-xs font-bold shadow-sm transition">
                      <Upload className="w-3.5 h-3.5 text-cyan-600" />
                      <span>Enviar Foto do Insumo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleMaterialPhotoUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      value={formPhoto}
                      onChange={(e) => setFormPhoto(e.target.value)}
                      placeholder="Ou cole a URL da imagem do insumo"
                      className="w-full px-3 py-1.5 border border-gray-200 rounded-xl text-xs bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Dados do Fornecedor */}
              <div className="bg-gray-50 p-4 rounded-2xl border border-gray-200 space-y-3">
                <div className="flex items-center gap-1.5 text-cyan-800 text-xs font-black uppercase tracking-wider">
                  <Phone className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Fornecedor & Contatos</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Nome do Fornecedor / Loja *
                    </label>
                    <input
                      type="text"
                      required
                      value={formSupplier}
                      onChange={(e) => setFormSupplier(e.target.value)}
                      placeholder="Ex: Armarinho São José, Bazar Horizonte..."
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Telefone / WhatsApp Comercial
                    </label>
                    <input
                      type="text"
                      value={formSupplierPhone}
                      onChange={(e) => setFormSupplierPhone(e.target.value)}
                      placeholder="Ex: (11) 98765-4321"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Link da Loja Virtual / Produto
                    </label>
                    <input
                      type="text"
                      value={formSupplierLink}
                      onChange={(e) => setFormSupplierLink(e.target.value)}
                      placeholder="https://lojadofornecedor.com.br/produto"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Endereço da Loja Física / Cidade
                    </label>
                    <input
                      type="text"
                      value={formStoreAddress}
                      onChange={(e) => setFormStoreAddress(e.target.value)}
                      placeholder="Ex: Rua 25 de Março, 850 ou Loja Virtual"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Quantidades e Estoque Mínimo */}
              <div className="bg-cyan-50/60 p-4 rounded-2xl border border-cyan-100 space-y-3">
                <div className="flex items-center gap-1.5 text-cyan-900 text-xs font-black uppercase tracking-wider">
                  <Package className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Gasto por Peça, Estoque & Alerta Mínimo</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Unidade de Medida
                    </label>
                    <select
                      value={formUnit}
                      onChange={(e) => setFormUnit(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    >
                      <option value="un">un (unidade)</option>
                      <option value="metro">metro (m)</option>
                      <option value="novelo">novelo</option>
                      <option value="rolo">rolo</option>
                      <option value="folha">folha (estampa)</option>
                      <option value="pct">pct (pacote)</option>
                      <option value="kg">kg (quilo)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1" title="Quanto gasta para fazer 1 peça">
                      Gasto p/ Peça *
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={formQuantityUsedPerPiece}
                      onChange={(e) => setFormQuantityUsedPerPiece(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Estoque Atual *
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={formCurrentStock}
                      onChange={(e) => setFormCurrentStock(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold text-gray-900"
                    />
                  </div>

                  <div className="bg-rose-50 p-2 rounded-xl border border-rose-200">
                    <label className="block text-[11px] font-black text-rose-800 mb-1 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3 text-rose-600" />
                      Alerta Mínimo *
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={formMinStockAlert}
                      onChange={(e) => setFormMinStockAlert(parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1 border border-rose-300 rounded-lg text-xs bg-white font-black text-rose-700"
                    />
                    <span className="text-[10px] text-rose-600 block mt-0.5">
                      Avisa quando restar ≤ este valor!
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Quantidade Comprada (Última Compra)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={formQuantityPurchased}
                      onChange={(e) => setFormQuantityPurchased(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white"
                      placeholder="Ex: 20 ou 50"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Custo Unitário (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formCostPrice}
                      onChange={(e) => setFormCostPrice(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold text-emerald-700"
                      placeholder="Ex: 8.50"
                    />
                  </div>
                </div>
              </div>

              {/* Observações */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Observações Técnicas / Aplicação
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Ex: Prensagem da estampa DTF a 160°C por 15 segundos..."
                  className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs"
                />
              </div>

              {/* Botões do Formulário */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsMaterialModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingMaterial}
                  className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-bold shadow-md transition disabled:opacity-50"
                >
                  {isSubmittingMaterial ? 'Salvando...' : editingMaterial ? 'Salvar Alterações' : 'Cadastrar Insumo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: CADASTRAR NOVA PEÇA COM FICHA TÉCNICA */}
      {isNewProductModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl border border-purple-100 animate-scaleUp my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-purple-100 text-purple-700 rounded-xl">
                  <ShoppingBag className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-gray-900">
                    Cadastrar Nova Peça no Ateliê
                  </h3>
                  <p className="text-xs text-gray-500">
                    Adicione uma nova peça com foto, medidas físicas, peso aproximado e especificações técnicas.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsNewProductModalOpen(false)}
                className="p-2 text-gray-400 hover:text-gray-700 rounded-xl hover:bg-gray-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewProduct} className="space-y-4 mt-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Nome da Peça *
                  </label>
                  <input
                    type="text"
                    required
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    placeholder="Ex: Bolsa Maternidade Térmica, Kit Necessaire..."
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm font-bold"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">
                    Categoria da Peça *
                  </label>
                  <input
                    type="text"
                    required
                    value={newProdCategory}
                    onChange={(e) => setNewProdCategory(e.target.value)}
                    placeholder="Ex: Bebê & Maternidade, Cozinha, Acessórios..."
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm font-bold"
                  />
                </div>
              </div>

              {/* Foto da Peça */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Foto da Peça (Pronta ou Modelo)
                </label>
                <div className="flex items-center gap-3">
                  {newProdPhoto ? (
                    <img
                      src={newProdPhoto}
                      alt="Preview Nova Peça"
                      className="w-16 h-16 rounded-xl object-cover border border-purple-200 shadow-sm"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = '/assets/aistudio/image_ce162554.png';
                      }}
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400">
                      <ShoppingBag className="w-6 h-6" />
                    </div>
                  )}

                  <div className="flex-1 space-y-1.5">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold shadow-sm">
                      <Upload className="w-3.5 h-3.5 text-purple-600" />
                      <span>Enviar Foto da Peça</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleNewProductPhotoUpload}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      value={newProdPhoto}
                      onChange={(e) => setNewProdPhoto(e.target.value)}
                      placeholder="Ou cole a URL da foto da peça"
                      className="w-full px-3 py-1.5 border border-gray-200 rounded-xl text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Dimensões e Peso */}
              <div className="bg-cyan-50/60 p-4 rounded-2xl border border-cyan-100 space-y-3">
                <div className="flex items-center gap-1.5 text-cyan-900 text-xs font-black uppercase tracking-wider">
                  <Ruler className="w-3.5 h-3.5 text-cyan-600" />
                  <span>Dimensões Físicas & Peso (cm / g)</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Comprimento (cm)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={newProdLengthCm}
                      onChange={(e) => setNewProdLengthCm(parseFloat(e.target.value) || '')}
                      placeholder="Ex: 40"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Largura (cm)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={newProdWidthCm}
                      onChange={(e) => setNewProdWidthCm(parseFloat(e.target.value) || '')}
                      placeholder="Ex: 30"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Profundidade (cm)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={newProdHeightCm}
                      onChange={(e) => setNewProdHeightCm(parseFloat(e.target.value) || '')}
                      placeholder="Ex: 18"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Peso Aprox. (g)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={newProdWeightGrams}
                      onChange={(e) => setNewProdWeightGrams(parseFloat(e.target.value) || '')}
                      placeholder="Ex: 850"
                      className="w-full px-3 py-2 border border-gray-200 rounded-xl text-xs bg-white font-bold"
                    />
                  </div>
                </div>
              </div>

              {/* Preço de Venda Definido */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Preço de Venda da Peça (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(parseFloat(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-sm font-black text-emerald-700"
                  placeholder="Ex: 180.00"
                />
              </div>

              {/* Personalizações */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Técnicas & Personalizações Desta Peça
                </label>
                <textarea
                  rows={2}
                  value={newProdCustomization}
                  onChange={(e) => setNewProdCustomization(e.target.value)}
                  placeholder="Ex: Forro térmico impermeável, bordado do nome, alças reforçadas..."
                  className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs"
                />
              </div>

              {/* Cuidados */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Cuidados & Instruções de Conservação
                </label>
                <textarea
                  rows={2}
                  value={newProdCare}
                  onChange={(e) => setNewProdCare(e.target.value)}
                  placeholder="Ex: Limpar com pano úmido e sabão neutro. Não lavar na máquina..."
                  className="w-full px-3.5 py-2 border border-gray-200 rounded-xl text-xs"
                />
              </div>

              {/* Botões do Formulário */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsNewProductModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingNewProduct}
                  className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-bold shadow-md transition disabled:opacity-50"
                >
                  {isSubmittingNewProduct ? 'Cadastrando...' : 'Cadastrar Peça'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
