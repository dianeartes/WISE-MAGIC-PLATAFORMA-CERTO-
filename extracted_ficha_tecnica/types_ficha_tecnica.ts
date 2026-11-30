// Tipos e Interfaces do Modulo de Ficha Tecnica & Producao Artesanal

export interface ProductVariation {
  type: string;
  options: string[];
}

export interface Product {
  id: string;
  artisanId: string;
  name: string;
  description?: string;
  photo: string;
  category: string;
  price: number;
  lengthCm?: number; // Comprimento em cm
  widthCm?: number;  // Largura em cm
  heightCm?: number; // Profundidade / Altura em cm
  weightGrams?: number; // Peso aproximado em gramas
  customizationDetails?: string; // Tecnicas (croche, DTF textil, bordado...)
  customizationPrompt?: string; // Orientacao de personalizacao
  careInstructions?: string; // Cuidados e conservacao
  createdAt?: string;
}

export interface TechSheetItem {
  id: string;
  artisanId: string;
  productId?: string; // ID da peca vinculada
  productName?: string; // Nome da peca vinculada (ex: Pano de Prato, Bolsa Maternidade)
  materialName: string; // Nome do insumo (ex: Linha Anne, Tecido Linho, Estampa DTF)
  category: string; // Tecidos, Linhas & Fios, Estamparia & DTF, Aviamentos, Estruturacao, Embalagens, Outros
  supplier: string; // Nome do fornecedor / loja
  supplierPhone?: string; // Telefone / WhatsApp comercial
  supplierLink?: string; // Link direto do produto ou da loja virtual
  storeAddress?: string; // Endereco da loja fisica ou 'Loja Virtual'
  unit: string; // un, metro, novelo, rolo, folha, pct, kg
  quantityUsedPerPiece: number; // Quantidade consumida por peca produzida
  quantityPurchased: number; // Quantidade comprada no ultimo pedido
  currentStock: number; // Estoque atual
  minStockAlert: number; // Alerta de estoque minimo (ex: 3 ou 5)
  costPrice: number; // Custo unitario em R$
  photo?: string; // Foto do material / insumo
  notes?: string; // Observacoes tecnicas
  createdAt: string;
  updatedAt?: string;
}

export interface ArtisanProfile {
  id: string;
  name: string;
  artisanName?: string;
  phone?: string;
  address?: string;
  logo?: string;
}
