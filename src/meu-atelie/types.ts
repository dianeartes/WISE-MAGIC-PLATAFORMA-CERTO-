export interface StoreTheme {
  primaryColor: string; // Cor principal
  secondaryColor: string; // Cor secundária
  buttonColor: string; // Cor dos botões
  accentColor: string; // Cor de destaque
  backgroundColor: string; // Cor do fundo da vitrine
  titleColor: string; // Cor dos títulos
  textColor: string; // Cor dos textos
}

export interface StoreSettings {
  showPromotions: boolean;
  hideUnavailable: boolean;
  featuredProductIds: string[];
  productOrder: string[];
}

export interface StoreBanner {
  id: string;
  desktop: string;
  mobile?: string;
  title?: string;
  subtitle?: string;
  link?: string;
}

export interface SavedBannerFoto {
  id: string;
  kind: 'computador' | 'celular' | 'produto';
  label: string;
  image: string; // JPEG no tamanho certo, salvo na conta da artesã
  subtitle?: string;
  createdAt: string;
}

export interface ArtisanProfile {
  id: string;
  name: string; // Nome comercial do ateliê
  artisanName: string;
  email: string;
  phone: string; // WhatsApp comercial
  slug?: string; // Link curto e amigável da loja (ex: mariana-bordados ou diane-arts)
  instagram?: string; // Instagram comercial
  youtube?: string; // Canal do YouTube
  facebook?: string; // Página ou perfil do Facebook
  tiktok?: string; // Perfil do TikTok
  pinterest?: string; // Perfil do Pinterest
  otherSocial?: string; // Outro link / site / catálogo externo
  otherSocialLabel?: string; // Rótulo do outro link
  pixKey: string;
  address: string; // Endereço comercial
  deliveryInfo?: string; // Informações de entrega e retirada
  tagline?: string; // Frase de apresentação curta
  bio: string; // Descrição do negócio
  logo: string; // Logomarca própria da artesã (500x500px)
  banner?: string; // Banner principal para computador (1920x600px)
  mobileBanner?: string; // Banner principal para celular (750x900px)
  bannerTagline?: string; // Frase em destaque no banner
  banners?: StoreBanner[]; // Carrossel de banners (até 5 banners para deslizar para os lados)
  savedBannerFotos?: SavedBannerFoto[]; // Banners e fotos criados na ferramenta Criar Banner e Fotos (só na conta dela)
  fontSizePreference?: 'normal' | 'large' | 'xlarge'; // Tamanho de fonte ampliado para facilitar leitura
  primaryColor: string;
  storeTheme?: StoreTheme;
  storeSettings?: StoreSettings;
  reminderDaysBefore: number; // 1, 2, 3, or 7 days
  deliveryOptions: Array<{ name: string; price: number }>;
  customCategories?: string[]; // Categorias personalizadas criadas pela artesã para produtos
  customTaskCategories?: string[]; // Categorias personalizadas para tarefas da agenda
}

export interface ProductVariation {
  type: string;
  options: string[];
}

export interface Product {
  id: string;
  artisanId: string;
  name: string;
  description: string;
  photo: string; // Foto principal de capa
  photos?: string[]; // Até 5 fotografias por produto (1200x1200px)
  category: string;
  price: number;
  promoPrice?: number; // Preço promocional opcional
  productionDays: number;
  available: boolean;
  isFeatured?: boolean; // Produto em destaque na vitrine
  displayOrder?: number;
  quantity: number;
  variations: ProductVariation[];
  isCustomizable: boolean;
  customizationPrompt: string;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  weightGrams?: number;
  customizationDetails?: string;
  careInstructions?: string;
  createdAt: string;
}

export interface TechSheetItem {
  id: string;
  artisanId: string;
  productId?: string;
  productName?: string;
  materialName: string;
  category: string;
  supplier: string;
  supplierPhone?: string;
  supplierLink?: string;
  storeAddress?: string;
  unit: string;
  quantityUsedPerPiece: number;
  quantityPurchased: number;
  currentStock: number;
  minStockAlert: number;
  costPrice: number;
  photo?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Client {
  id: string;
  artisanId: string;
  name: string;
  phone: string;
  email?: string;
  city?: string; // Cidade e Estado / UF da cliente (ex: Teresina - PI)
  birthday?: string; // Data de aniversário / nascimento (ex: 15/04 ou 1990-04-15)
  address: string;
  notes?: string;
  createdAt: string;
}

export interface OrderItem {
  productId?: string;
  name: string;
  photo?: string;
  quantity: number;
  unitPrice: number;
  selectedVariation?: string;
  customizationNotes?: string;
  notes?: string;
}

export interface OrderPayment {
  id: string;
  date: string;
  amount: number;
  method: 'Pix' | 'Cartão de Crédito' | 'Cartão de Débito' | 'Dinheiro' | 'Boleto' | 'Transferência';
  note?: string;
}

export type ProductionStatus =
  | 'Aguardando confirmação'
  | 'Encomenda confirmada'
  | 'Em produção'
  | 'Pronto para entrega'
  | 'Pronto'
  | 'Entregue'
  | 'Cancelado'
  | 'Novo pedido'
  | 'Aguardando pagamento'
  | 'Aguardando produção';

export type PaymentStatus = 'Pendente' | 'Sinal pago' | 'Pago total';

export interface Order {
  id: string;
  artisanId: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  clientAddress: string;
  photo?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  depositPaid: number;
  balanceDue: number;
  payments: OrderPayment[];
  orderDate: string;
  deliveryDate: string;
  productionStatus: ProductionStatus;
  paymentStatus: PaymentStatus;
  notes?: string;
  source: 'Loja Online' | 'Manual' | 'Orçamento Convertido';
  reminderDismissed?: boolean;
  reminderSnoozeUntil?: string;
  history: Array<{ timestamp: string; action: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface AgendaTask {
  id: string;
  artisanId: string;
  title: string;
  date: string;
  time?: string;
  category: 'Produção' | 'Compras' | 'Entrega' | 'Geral' | string;
  completed: boolean;
  notes?: string;
  orderId?: string;
  createdAt: string;
}

export interface Quote {
  id: string;
  artisanId: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  clientAddress: string;
  photo?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  validityDays: number;
  estimatedDeliveryDays: number;
  paymentTerms: string;
  notes?: string;
  status: 'Pendente' | 'Aprovado' | 'Convertido' | 'Recusado';
  convertedOrderId?: string;
  createdAt: string;
}

export interface FinanceEntry {
  id: string;
  artisanId: string;
  type: 'Despesa' | 'Receita';
  category: string;
  description: string;
  amount: number;
  date: string;
  paymentMethod: string;
  orderId?: string;
  createdAt: string;
}

export interface FinanceSummary {
  totalSalesBilled: number;
  totalPaymentsReceived: number;
  totalPendingReceivable: number;
  totalExpenses: number;
  netProfit: number;
  expenseByCategory: Record<string, number>;
  paymentBreakdown: Record<string, number>;
  entries: FinanceEntry[];
}

export interface DeliveryAlert {
  id: string;
  orderId: string;
  clientName: string;
  productName: string;
  deliveryDate: string;
  daysDiff: number;
  type: 'critical_2_days' | 'today' | 'overdue' | 'upcoming';
  title: string;
  message: string;
  productionStatus: string;
  depositPaid: number;
  total: number;
}
