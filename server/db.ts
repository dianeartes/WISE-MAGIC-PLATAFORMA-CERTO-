import fs from 'fs';
import path from 'path';

export interface StoreTheme {
  primaryColor: string;
  secondaryColor: string;
  buttonColor: string;
  accentColor: string;
  backgroundColor: string;
  titleColor: string;
  textColor: string;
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

export interface ArtisanProfile {
  id: string;
  name: string;
  artisanName: string;
  email: string;
  phone: string;
  slug?: string;
  instagram?: string;
  youtube?: string;
  facebook?: string;
  tiktok?: string;
  pinterest?: string;
  otherSocial?: string;
  otherSocialLabel?: string;
  pixKey: string;
  address: string;
  deliveryInfo?: string;
  tagline?: string;
  bio: string;
  logo: string;
  banner?: string;
  mobileBanner?: string;
  bannerTagline?: string;
  banners?: StoreBanner[];
  fontSizePreference?: 'normal' | 'large' | 'xlarge';
  primaryColor: string;
  storeTheme?: StoreTheme;
  storeSettings?: StoreSettings;
  reminderDaysBefore: number; // 1, 2, 3, or 7 days (default 2)
  deliveryOptions: Array<{ name: string; price: number }>;
  customCategories?: string[];
  customTaskCategories?: string[];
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
  photo: string;
  photos?: string[];
  category: string;
  price: number;
  promoPrice?: number;
  productionDays: number;
  available: boolean;
  isFeatured?: boolean;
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

export interface Client {
  id: string;
  artisanId: string;
  name: string;
  phone: string;
  email?: string;
  city?: string;
  birthday?: string;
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
  items: OrderItem[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  depositPaid: number;
  balanceDue: number;
  payments: OrderPayment[];
  orderDate: string; // YYYY-MM-DD
  deliveryDate: string; // YYYY-MM-DD
  productionStatus: ProductionStatus;
  paymentStatus: PaymentStatus;
  notes?: string;
  source: 'Loja Online' | 'Manual' | 'Orçamento Convertido';
  reminderDismissed?: boolean;
  reminderSnoozeUntil?: string; // YYYY-MM-DD
  history: Array<{ timestamp: string; action: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface AgendaTask {
  id: string;
  artisanId: string;
  title: string;
  date: string; // YYYY-MM-DD
  time?: string;
  category: 'Produção' | 'Compras' | 'Entrega' | 'Geral';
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
  date: string; // YYYY-MM-DD
  paymentMethod: string;
  orderId?: string;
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

export interface ArtisanData {
  profile: ArtisanProfile;
  products: Product[];
  clients: Client[];
  orders: Order[];
  tasks: AgendaTask[];
  quotes: Quote[];
  financeEntries: FinanceEntry[];
  techSheets?: TechSheetItem[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function slugify(text: string): string {
  return (text || '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getArtisanFilePath(artisanId: string): string {
  const safe = sanitizeId(artisanId);
  if (!safe) throw new Error('Identificação da artesã ausente.');
  return path.join(DATA_DIR, `artisan_${safe}.json`);
}

function createDefaultData(artisanId: string): ArtisanData {
  const isDiane = artisanId.includes('diane') || artisanId === 'default' || artisanId === 'diane-arts';

  // Artesã nova (cliente que acabou de assinar): começa com o ateliê vazio
  // e o perfil neutro com os dados dela — sem nome, produtos, clientes ou
  // pedidos de demonstração de outra artesã.
  if (!isDiane) {
    const prefix = (artisanId.split('@')[0] || 'atelie').replace(/[^a-zA-Z0-9._-]/g, '');
    const displayName = prefix
      ? prefix.charAt(0).toUpperCase() + prefix.slice(1)
      : 'Meu Ateliê';
    const profile: ArtisanProfile = {
      id: artisanId,
      name: displayName,
      artisanName: displayName,
      email: artisanId.includes('@') ? artisanId : '',
      phone: '',
      slug: slugify(prefix || 'atelie'),
      instagram: '',
      youtube: '',
      facebook: '',
      pixKey: '',
      address: '',
      bio: 'Meu ateliê na WiseMagic.',
      logo: '',
      banner: '',
      bannerTagline: '',
      banners: [],
      fontSizePreference: 'large',
      primaryColor: '#7219B6',
      storeTheme: {
        primaryColor: '#7219B6',
        secondaryColor: '#E615A8',
        buttonColor: '#E615A8',
        accentColor: '#BA66F2',
        backgroundColor: '#FAF7F2',
        titleColor: '#310B48',
        textColor: '#33243E',
      },
      reminderDaysBefore: 2,
      deliveryOptions: [
        { name: 'Retirada no Ateliê (Sem custo)', price: 0 },
        { name: 'Entrega Expressa / Motoboy (Grande SP)', price: 18.0 },
        { name: 'Envio Correios (PAC / Sedex)', price: 28.5 },
      ],
    };
    return {
      profile,
      products: [],
      clients: [],
      orders: [],
      tasks: [],
      quotes: [],
      financeEntries: [],
      techSheets: [],
    };
  }

  const defaultSlug = isDiane ? 'diane-artes' : 'mariana-bordados';

  const defaultBanners: StoreBanner[] = isDiane
    ? [
        {
          id: 'banner-1',
          desktop: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1400&q=80',
          mobile: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=750&q=80',
          title: 'Peças Afetivas Feitas com Amor',
          subtitle: 'Enxovais, nécessaires e personalizados exclusivos',
        },
      ]
    : [];

  const profile: ArtisanProfile = {
    id: artisanId,
    name: isDiane ? 'Diane Artes' : 'Mariana Bordados Criativos',
    artisanName: isDiane ? 'Diane Rocha' : 'Mariana Souza',
    email: isDiane ? 'dianearts58@gmail.com' : 'mariana@wisemagic.com',
    phone: isDiane ? '(11) 98765-4321' : '(11) 97123-9988',
    slug: defaultSlug,
    instagram: isDiane ? '@dianearts.atelie' : '@mariana_bordados',
    youtube: isDiane ? 'https://youtube.com/@dianearts.atelie' : 'https://youtube.com/@mariana_bordados',
    facebook: isDiane ? 'https://facebook.com/dianearts58' : '',
    pixKey: isDiane ? 'dianearts58@gmail.com' : '11971239988',
    address: isDiane ? 'Rua das Flores, 142 - São Paulo, SP' : 'Av. Paulista, 1000 - São Paulo, SP',
    bio: isDiane
      ? 'Peças artesanais exclusivas feitas à mão com muito amor e carinho. Enxovais para bebês, nécessaires, papelaria afetiva e sublimação personalizada.'
      : 'Especialista em toalhas bordadas e kits para maternidade personalizados.',
    logo: isDiane
      ? 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=300&q=80'
      : 'https://images.unsplash.com/photo-1584992236310-6edddc08acff?auto=format&fit=crop&w=300&q=80',
    banner: isDiane
      ? 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1400&q=80'
      : 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1400&q=80',
    bannerTagline: isDiane
      ? 'Costura Criativa, Sublimação & Peças Afetivas Feitas com Amor'
      : 'Bordados Finos & Enxovais Personalizados com Dedicação',
    banners: defaultBanners,
    fontSizePreference: 'large',
    primaryColor: '#7219B6',
    storeTheme: {
      primaryColor: '#7219B6',
      secondaryColor: '#E615A8',
      buttonColor: '#E615A8',
      accentColor: '#BA66F2',
      backgroundColor: '#FAF7F2', // Tom creme suave e acolhedor solicitado
      titleColor: '#310B48',
      textColor: '#33243E',
    },
    reminderDaysBefore: 2,
    deliveryOptions: [
      { name: 'Retirada no Ateliê (Sem custo)', price: 0 },
      { name: 'Entrega Expressa / Motoboy (Grande SP)', price: 18.0 },
      { name: 'Envio Correios (PAC / Sedex)', price: 28.5 },
    ],
  };

  const products: Product[] = isDiane
    ? [
        {
          id: 'prod-1',
          artisanId,
          name: 'Bolsa Maternidade Térmica Personalizada',
          description: 'Bolsa espaçosa e impermeável com forro térmico, bolso frontal bordado com o nome do bebê e alça transversal removível.',
          photo: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80',
          category: 'Costura Criativa',
          price: 195.0,
          productionDays: 7,
          available: true,
          quantity: 10,
          variations: [
            { type: 'Tamanho', options: ['Média (32x24cm)', 'Grande (40x30cm)'] },
            { type: 'Cor do Tecido', options: ['Rosa Bebê', 'Azul Marinho', 'Verde Oliva', 'Bege Linho'] },
          ],
          isCustomizable: true,
          customizationPrompt: 'Nome do bebê e tema a bordar (ex: Ursinho, Coroa, Safari)',
          createdAt: '2026-10-01T10:00:00Z',
        },
        {
          id: 'prod-2',
          artisanId,
          name: 'Kit Necessaire Luxo 3 Peças (Bordada)',
          description: 'Trio de nécessaires organizadoras em tecido impermeável de alta densidade com monograma bordado e zíper com cursor dourado.',
          photo: 'https://images.unsplash.com/photo-1584992236310-6edddc08acff?auto=format&fit=crop&w=600&q=80',
          category: 'Bordado Computadorizado',
          price: 120.0,
          productionDays: 5,
          available: true,
          quantity: 15,
          variations: [
            { type: 'Cor', options: ['Caramelo', 'Off-White', 'Rosa Seco', 'Preto Clássico'] },
          ],
          isCustomizable: true,
          customizationPrompt: 'Iniciais para o bordado (ex: "M.S" ou nome simples)',
          createdAt: '2026-10-02T11:00:00Z',
        },
        {
          id: 'prod-3',
          artisanId,
          name: 'Caneca Porcelana Sublimada com Caixa Cartonada',
          description: 'Caneca classe AAA importada com estampa em alta resolução e acabamento brilhante. Acompanha caixa cartonada personalizada de presente.',
          photo: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80',
          category: 'Sublimação',
          price: 48.0,
          productionDays: 3,
          available: true,
          quantity: 25,
          variations: [
            { type: 'Modelo', options: ['Caneca Branca Clássica', 'Caneca com Alça e Interior Rosa', 'Caneca Alça Dourada'] },
          ],
          isCustomizable: true,
          customizationPrompt: 'Frase, foto ou nome para a personalização',
          createdAt: '2026-10-03T14:30:00Z',
        },
        {
          id: 'prod-4',
          artisanId,
          name: 'Kit Papelaria Personalizada Jardim Encantado (30 itens)',
          description: 'Kit de lembrancinhas de luxo contendo caixas milk, pirâmide e porta-bis com apliques em camadas 3D e fitas de cetim.',
          photo: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=600&q=80',
          category: 'Papelaria Personalizada',
          price: 180.0,
          productionDays: 10,
          available: true,
          quantity: 8,
          variations: [
            { type: 'Tema', options: ['Jardim Encantado', 'Bosque dos Animais', 'Princesas', 'Fundo do Mar'] },
          ],
          isCustomizable: true,
          customizationPrompt: 'Nome do aniversariante e idade a comemorar',
          createdAt: '2026-10-04T09:15:00Z',
        },
      ]
    : [
        {
          id: 'prod-mariana-1',
          artisanId,
          name: 'Toalha de Banho com Barra em Renda e Bordado Inglês',
          description: 'Toalha aveludada 100% algodão com bordado em relevo.',
          photo: 'https://images.unsplash.com/photo-1584992236310-6edddc08acff?auto=format&fit=crop&w=600&q=80',
          category: 'Bordado',
          price: 85.0,
          productionDays: 4,
          available: true,
          quantity: 12,
          variations: [{ type: 'Cor', options: ['Branca', 'Bege'] }],
          isCustomizable: true,
          customizationPrompt: 'Nome para bordar',
          createdAt: '2026-10-01T10:00:00Z',
        },
      ];

  const clients: Client[] = isDiane
    ? [
        {
          id: 'cli-1',
          artisanId,
          name: 'Maria Silva Oliveira',
          phone: '(11) 99887-1122',
          email: 'maria.silva@email.com',
          address: 'Av. Ipiranga, 450, Apto 82 - Centro, São Paulo - SP',
          notes: 'Cliente fiel. Gosta de tons pastel e acabamentos delicados.',
          createdAt: '2026-10-01T10:00:00Z',
        },
        {
          id: 'cli-2',
          artisanId,
          name: 'Camila Fernandes',
          phone: '(11) 98112-3344',
          email: 'camila.fernandes@email.com',
          address: 'Rua Augusta, 1200 - Consolação, São Paulo - SP',
          notes: 'Encomendou kit para presente de chá de bebê.',
          createdAt: '2026-10-03T11:00:00Z',
        },
        {
          id: 'cli-3',
          artisanId,
          name: 'Juliana Costa e Ramos',
          phone: '(11) 97654-3210',
          email: 'juliana.costa@email.com',
          address: 'Rua Vergueiro, 890 - Vila Mariana, São Paulo - SP',
          notes: 'Aniversário da filha marcado para o final de outubro.',
          createdAt: '2026-10-05T14:00:00Z',
        },
        {
          id: 'cli-4',
          artisanId,
          name: 'Patrícia Duarte',
          phone: '(11) 98456-7890',
          email: 'patricia.duarte@email.com',
          address: 'Rua Domingos de Morais, 340 - São Paulo - SP',
          notes: 'Solicitou entrega urgente para evento da empresa.',
          createdAt: '2026-10-07T09:00:00Z',
        },
      ]
    : [
        {
          id: 'cli-m-1',
          artisanId,
          name: 'Beatriz Lima',
          phone: '(11) 96655-4433',
          email: 'beatriz@email.com',
          address: 'Rua Haddock Lobo, 500 - SP',
          notes: 'Cliente teste de Mariana',
          createdAt: '2026-10-02T10:00:00Z',
        },
      ];

  // We set real dates relative to 2026-10-12
  // Notice: Delivery on 2026-10-14 is EXACTLY 2 DAYS AWAY!
  // This triggers the delivery alert: "ATENÇÃO! FALTAM 2 DIAS PARA ESTA ENTREGA!"
  const orders: Order[] = isDiane
    ? [
        {
          id: 'ENC-1001',
          artisanId,
          clientId: 'cli-1',
          clientName: 'Maria Silva Oliveira',
          clientPhone: '(11) 99887-1122',
          clientAddress: 'Av. Ipiranga, 450, Apto 82 - Centro, São Paulo - SP',
          items: [
            {
              productId: 'prod-1',
              name: 'Bolsa Maternidade Térmica Personalizada',
              photo: 'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=600&q=80',
              quantity: 1,
              unitPrice: 195.0,
              selectedVariation: 'Tamanho: Grande (40x30cm) | Cor: Bege Linho',
              customizationNotes: 'Nome a bordar: "Helena" com raminho floral dourado',
            },
          ],
          subtotal: 195.0,
          discount: 0,
          shipping: 18.0,
          total: 213.0,
          depositPaid: 100.0,
          balanceDue: 113.0,
          payments: [
            {
              id: 'pay-1',
              date: '2026-10-05',
              amount: 100.0,
              method: 'Pix',
              note: 'Sinal de 50% pago na confirmação do pedido',
            },
          ],
          orderDate: '2026-10-05',
          deliveryDate: '2026-10-14', // EXACTLY 2 DAYS FROM 2026-10-12! Triggers the 2-day alarm!
          productionStatus: 'Em produção',
          paymentStatus: 'Sinal pago',
          notes: 'Bordado já foi aprovado por WhatsApp. Tecido cortado.',
          source: 'Manual',
          reminderDismissed: false,
          history: [
            { timestamp: '2026-10-05T10:30:00Z', action: 'Pedido criado com sinal de R$ 100,00' },
            { timestamp: '2026-10-08T15:00:00Z', action: 'Status alterado para "Em produção"' },
          ],
          createdAt: '2026-10-05T10:30:00Z',
          updatedAt: '2026-10-08T15:00:00Z',
        },
        {
          id: 'ENC-1002',
          artisanId,
          clientId: 'cli-2',
          clientName: 'Camila Fernandes',
          clientPhone: '(11) 98112-3344',
          clientAddress: 'Rua Augusta, 1200 - Consolação, São Paulo - SP',
          items: [
            {
              productId: 'prod-2',
              name: 'Kit Necessaire Luxo 3 Peças (Bordada)',
              photo: 'https://images.unsplash.com/photo-1584992236310-6edddc08acff?auto=format&fit=crop&w=600&q=80',
              quantity: 2,
              unitPrice: 120.0,
              selectedVariation: 'Cor: Off-White',
              customizationNotes: 'Monograma "C.F" em linha metalizada dourada',
            },
          ],
          subtotal: 240.0,
          discount: 10.0,
          shipping: 0,
          total: 230.0,
          depositPaid: 230.0,
          balanceDue: 0.0,
          payments: [
            {
              id: 'pay-2',
              date: '2026-10-06',
              amount: 230.0,
              method: 'Pix',
              note: 'Pagamento total antecipado via Pix',
            },
          ],
          orderDate: '2026-10-06',
          deliveryDate: '2026-10-12', // DELIVERY TODAY! (Priority alert)
          productionStatus: 'Pronto',
          paymentStatus: 'Pago total',
          notes: 'Cliente irá retirar às 17h no ateliê.',
          source: 'Loja Online',
          reminderDismissed: false,
          history: [
            { timestamp: '2026-10-06T14:15:00Z', action: 'Pedido realizado pela Loja Online' },
            { timestamp: '2026-10-10T11:20:00Z', action: 'Status alterado para "Pronto"' },
          ],
          createdAt: '2026-10-06T14:15:00Z',
          updatedAt: '2026-10-10T11:20:00Z',
        },
        {
          id: 'ENC-1003',
          artisanId,
          clientId: 'cli-3',
          clientName: 'Juliana Costa e Ramos',
          clientPhone: '(11) 97654-3210',
          clientAddress: 'Rua Vergueiro, 890 - Vila Mariana, São Paulo - SP',
          items: [
            {
              productId: 'prod-4',
              name: 'Kit Papelaria Personalizada Jardim Encantado (30 itens)',
              photo: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=600&q=80',
              quantity: 1,
              unitPrice: 180.0,
              selectedVariation: 'Tema: Jardim Encantado',
              customizationNotes: 'Aniversariante: "Melissa - 4 Anos"',
            },
          ],
          subtotal: 180.0,
          discount: 0,
          shipping: 18.0,
          total: 198.0,
          depositPaid: 100.0,
          balanceDue: 98.0,
          payments: [
            {
              id: 'pay-3',
              date: '2026-10-07',
              amount: 100.0,
              method: 'Cartão de Crédito',
              note: 'Entrada no cartão',
            },
          ],
          orderDate: '2026-10-07',
          deliveryDate: '2026-10-18', // In 6 days
          productionStatus: 'Aguardando produção',
          paymentStatus: 'Sinal pago',
          notes: 'Aguardando chegada do papel fotográfico especial.',
          source: 'Orçamento Convertido',
          reminderDismissed: false,
          history: [
            { timestamp: '2026-10-07T16:00:00Z', action: 'Convertido a partir do Orçamento #ORC-2001' },
          ],
          createdAt: '2026-10-07T16:00:00Z',
          updatedAt: '2026-10-07T16:00:00Z',
        },
        {
          id: 'ENC-1004',
          artisanId,
          clientId: 'cli-4',
          clientName: 'Patrícia Duarte',
          clientPhone: '(11) 98456-7890',
          clientAddress: 'Rua Domingos de Morais, 340 - São Paulo - SP',
          items: [
            {
              productId: 'prod-3',
              name: 'Caneca Porcelana Sublimada com Caixa Cartonada',
              photo: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80',
              quantity: 4,
              unitPrice: 48.0,
              selectedVariation: 'Modelo: Caneca Alça Dourada',
              customizationNotes: 'Logo corporativo com nome de cada colaboradora',
            },
          ],
          subtotal: 192.0,
          discount: 12.0,
          shipping: 0,
          total: 180.0,
          depositPaid: 180.0,
          balanceDue: 0.0,
          payments: [
            {
              id: 'pay-4',
              date: '2026-10-02',
              amount: 180.0,
              method: 'Pix',
              note: 'Pago integralmente via Pix',
            },
          ],
          orderDate: '2026-10-02',
          deliveryDate: '2026-10-09',
          productionStatus: 'Entregue',
          paymentStatus: 'Pago total',
          notes: 'Entregue com sucesso. Cliente enviou feedback elogiando.',
          source: 'Manual',
          reminderDismissed: true,
          history: [
            { timestamp: '2026-10-02T09:00:00Z', action: 'Pedido criado' },
            { timestamp: '2026-10-09T14:00:00Z', action: 'Pedido entregue com sucesso' },
          ],
          createdAt: '2026-10-02T09:00:00Z',
          updatedAt: '2026-10-09T14:00:00Z',
        },
      ]
    : [];

  const tasks: AgendaTask[] = isDiane
    ? [
        {
          id: 'task-1',
          artisanId,
          title: 'Finalizar bordado da Bolsa Maternidade (Helena)',
          date: '2026-10-12',
          time: '14:00',
          category: 'Produção',
          completed: false,
          notes: 'Trocar linha para dourado metalizado na máquina',
          orderId: 'ENC-1001',
          createdAt: '2026-10-08T10:00:00Z',
        },
        {
          id: 'task-2',
          artisanId,
          title: 'Comprar zíper tratorado e papel kraft no Brás',
          date: '2026-10-13',
          time: '09:30',
          category: 'Compras',
          completed: false,
          notes: 'Comprar 10m de zíper bege e 5 rolos de fita de cetim 22mm',
          createdAt: '2026-10-09T11:00:00Z',
        },
        {
          id: 'task-3',
          artisanId,
          title: 'Embalar Kit Necessaire para entrega da Camila',
          date: '2026-10-12',
          time: '16:00',
          category: 'Entrega',
          completed: true,
          notes: 'Colocar papel de seda e cheirinho de ateliê',
          orderId: 'ENC-1002',
          createdAt: '2026-10-10T12:00:00Z',
        },
      ]
    : [];

  const quotes: Quote[] = isDiane
    ? [
        {
          id: 'ORC-2001',
          artisanId,
          clientId: 'cli-3',
          clientName: 'Juliana Costa e Ramos',
          clientPhone: '(11) 97654-3210',
          clientAddress: 'Rua Vergueiro, 890 - Vila Mariana, São Paulo - SP',
          items: [
            {
              productId: 'prod-4',
              name: 'Kit Papelaria Personalizada Jardim Encantado (30 itens)',
              photo: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=600&q=80',
              quantity: 1,
              unitPrice: 180.0,
              notes: 'Tema Jardim Encantado com apliques 3D',
            },
          ],
          subtotal: 180.0,
          discount: 0,
          shipping: 18.0,
          total: 198.0,
          validityDays: 10,
          estimatedDeliveryDays: 10,
          paymentTerms: '50% de sinal no pedido e 50% na retirada ou envio',
          notes: 'Amostra digital da arte enviada antes da confecção.',
          status: 'Convertido',
          convertedOrderId: 'ENC-1003',
          createdAt: '2026-10-06T15:00:00Z',
        },
        {
          id: 'ORC-2002',
          artisanId,
          clientId: 'cli-2',
          clientName: 'Camila Fernandes',
          clientPhone: '(11) 98112-3344',
          clientAddress: 'Rua Augusta, 1200 - Consolação, São Paulo - SP',
          items: [
            {
              productId: 'prod-3',
              name: 'Caneca Porcelana Sublimada com Caixa Cartonada',
              photo: 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=600&q=80',
              quantity: 10,
              unitPrice: 42.0,
              notes: 'Preço promocional para lote acima de 10 unidades',
            },
          ],
          subtotal: 420.0,
          discount: 20.0,
          shipping: 25.0,
          total: 425.0,
          validityDays: 7,
          estimatedDeliveryDays: 5,
          paymentTerms: 'Pix (5% desc.) ou até 3x no cartão',
          notes: 'Orçamento para lembrança de padrinhos de batizado.',
          status: 'Pendente',
          createdAt: '2026-10-11T16:00:00Z',
        },
      ]
    : [];

  const financeEntries: FinanceEntry[] = [];

  return {
    profile,
    products,
    clients,
    orders,
    tasks,
    quotes,
    financeEntries,
    techSheets: isDiane ? getDefaultTechSheets(artisanId) : [],
  };
}

function getDefaultTechSheets(artisanId: string): TechSheetItem[] {
  return [
    {
      id: 'mat-1',
      artisanId,
      productName: 'Pano de Prato',
      materialName: 'Tecido Sacaria 100% Algodão Premium (Trama Penteada)',
      category: 'Tecidos',
      supplier: 'Tecidos & Cia São Paulo',
      supplierPhone: '(11) 97654-3210',
      supplierLink: '',
      storeAddress: 'Av. Rangel Pestana, 890 - SP',
      unit: 'metro',
      quantityUsedPerPiece: 0.75,
      quantityPurchased: 30,
      currentStock: 18,
      minStockAlert: 5,
      costPrice: 12.0,
      photo: '/assets/aistudio/image_ce162554.png',
      notes: 'Alta absorção, não solta fiapos no processo de bordado e barrado.',
      createdAt: '2026-10-01T10:00:00Z',
      updatedAt: '2026-10-01T10:00:00Z',
    },
    {
      id: 'mat-2',
      artisanId,
      productName: 'Pano de Prato',
      materialName: 'Linha de Crochê / Fio 100% Algodão Mercerizado',
      category: 'Linhas & Fios',
      supplier: 'Bazar Central Aviamentos',
      supplierPhone: '(11) 99876-5432',
      supplierLink: '',
      storeAddress: 'Rua 25 de Março, 450 - SP',
      unit: 'un',
      quantityUsedPerPiece: 1,
      quantityPurchased: 50,
      currentStock: 35,
      minStockAlert: 10,
      costPrice: 4.8,
      photo: '/assets/aistudio/image_ce162554.png',
      notes: 'Fio macio e brilhante para acabamento do barrado manual.',
      createdAt: '2026-10-02T11:00:00Z',
      updatedAt: '2026-10-02T11:00:00Z',
    },
    {
      id: 'mat-3',
      artisanId,
      productName: 'Pano de Prato',
      materialName: 'Tricoline 100% Algodão Estampado Floral para Barrado',
      category: 'Tecidos',
      supplier: 'Estilotéx Distribuidora',
      supplierPhone: '(11) 98765-4321',
      supplierLink: '',
      storeAddress: 'Brás - São Paulo, SP',
      unit: 'metro',
      quantityUsedPerPiece: 0.2,
      quantityPurchased: 25,
      currentStock: 15,
      minStockAlert: 5,
      costPrice: 5.5,
      photo: '/assets/aistudio/image_ce162554.png',
      notes: 'Estampa delicada combinando perfeitamente com a cozinha.',
      createdAt: '2026-10-03T09:00:00Z',
      updatedAt: '2026-10-03T09:00:00Z',
    },
    {
      id: 'mat-4',
      artisanId,
      productName: 'Pano de Prato',
      materialName: 'Embalagem Kraft com Visor e Cheirinho Afetivo de Ateliê',
      category: 'Embalagens',
      supplier: 'Papelaria & Embalagens Nobre',
      supplierPhone: '(11) 98123-4567',
      supplierLink: '',
      storeAddress: 'Loja Virtual',
      unit: 'un',
      quantityUsedPerPiece: 1,
      quantityPurchased: 100,
      currentStock: 64,
      minStockAlert: 20,
      costPrice: 2.9,
      photo: '',
      notes: 'Encantar a cliente na entrega com tag personalizada e laço de ráfia.',
      createdAt: '2026-10-03T10:00:00Z',
      updatedAt: '2026-10-03T10:00:00Z',
    },
  ];
}

function enrichOrderPhotos(data: ArtisanData): void {
  for (const order of data.orders || []) {
    for (const item of order.items || []) {
      if (!item.photo || item.photo.includes('photo-1544816155-12df9643f363')) {
        const matchById = item.productId
          ? (data.products || []).find((p) => p.id === item.productId)
          : null;
        const matchByName = item.name
          ? (data.products || []).find((p) => {
              const cleanProd = p.name.trim().toLowerCase();
              const cleanItem = item.name.trim().toLowerCase();
              return (
                cleanProd === cleanItem ||
                cleanProd.includes(cleanItem) ||
                cleanItem.includes(cleanProd)
              );
            })
          : null;
        const foundPhoto =
          matchById?.photo ||
          (matchById?.photos && matchById.photos[0]) ||
          matchByName?.photo ||
          (matchByName?.photos && matchByName.photos[0]);
        if (foundPhoto) {
          item.photo = foundPhoto;
        }
      }
    }
  }
}

/**
 * Procura o arquivo da artesã SEM criar nada e SEM cair em outro arquivo.
 * Devolve null quando não existe artesã com esse id/slug/e-mail — a vitrine
 * pública usa isso para responder 404 em vez de mostrar a loja da dona.
 */
export function findArtisanData(artisanId: string): ArtisanData | null {
  const normalizedId = (artisanId || "").trim();
  if (!normalizedId) return null;

  const filePath = getArtisanFilePath(normalizedId);
  if (fs.existsSync(filePath)) {
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const data = JSON.parse(raw) as ArtisanData;
      if (!data.profile.slug) {
        data.profile.slug = slugify(data.profile.name || data.profile.id);
      }
      if (!data.techSheets || data.techSheets.length === 0) {
        data.techSheets = getDefaultTechSheets(normalizedId);
      }
      enrichOrderPhotos(data);
      return data;
    } catch (err) {
      console.error(`Error reading direct file for ${normalizedId}:`, err);
    }
  }

  // Busca por slug, e-mail ou nome do ateliê entre os arquivos existentes.
  try {
    const files = fs.readdirSync(DATA_DIR).filter((f) => f.startsWith('artisan_') && f.endsWith('.json'));
    const targetSlug = slugify(normalizedId);

    for (const file of files) {
      const fullPath = path.join(DATA_DIR, file);
      const raw = fs.readFileSync(fullPath, 'utf-8');
      const data = JSON.parse(raw) as ArtisanData;
      const profile = data.profile;

      const profileSlug = profile.slug ? slugify(profile.slug) : slugify(profile.name);
      const nameSlug = slugify(profile.name || '');
      const artisanNameSlug = slugify(profile.artisanName || '');
      const emailPrefix = slugify(profile.email ? profile.email.split('@')[0] : '');

      if (
        profile.id === normalizedId ||
        profileSlug === targetSlug ||
        nameSlug === targetSlug ||
        artisanNameSlug === targetSlug ||
        emailPrefix === targetSlug ||
        file.includes(targetSlug)
      ) {
        enrichOrderPhotos(data);
        return data;
      }
    }
  } catch (scanErr) {
    console.error('Error scanning artisan files for slug match:', scanErr);
  }

  return null;
}

export function readArtisanData(artisanId: string): ArtisanData {
  const normalizedId = (artisanId || "").trim();
  if (!normalizedId) {
    throw new Error('Identificação da artesã ausente.');
  }
  const found = findArtisanData(normalizedId);
  if (found) return found;

  // Artesã nova (ex.: cliente que acabou de assinar): cria o arquivo DELA,
  // vazio, com o perfil neutro — nunca o arquivo da dona.
  const defaultData = createDefaultData(normalizedId);
  saveArtisanData(normalizedId, defaultData);
  return defaultData;
}

export function saveArtisanData(artisanId: string, data: ArtisanData): void {
  const targetId = (artisanId || "").trim();
  if (!targetId) {
    throw new Error('Identificação da artesã ausente.');
  }
  const filePath = getArtisanFilePath(targetId);
  const tempPath = `${filePath}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tempPath, filePath);
}

// ---------------------------------------------------------------------------
// Autenticação e assinaturas (portagem do Login WiseMesk).
//
// Os dados de contas vivem em data/auth.json — o mesmo arquivo que o módulo
// de login (server/apps/login) lê e escreve pela camada de compatibilidade
// (server/space-compat.ts). As chaves do objeto são os nomes das tabelas do
// esquema de login, para os dois lados lerem o mesmo arquivo sem conversão.
// Nada aqui toca nos arquivos data/artisan_*.json nem nas funções acima.
// ---------------------------------------------------------------------------

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  passwordHash: string | null;
  passwordSalt: string | null;
  googleSub: string | null;
  /** WhatsApp da cliente (opcional; contas antigas não têm — tratar como ""). */
  telefone?: string;
  role: "owner" | "member";
  createdAt: number;
}

export interface AuthSession {
  id: number;
  tokenHash: string;
  userId: number;
  expiresAt: number;
  createdAt: number;
}

export interface AuthRecoveryCode {
  id: number;
  userId: number;
  codeHash: string;
  purpose: "password_reset" | "backup";
  expiresAt: number | null;
  usedAt: number | null;
  createdAt: number;
}

export interface AuthSubscription {
  id: number;
  userId: number;
  plan: string;
  priceCents: number;
  status: "none" | "pending" | "active" | "expired";
  currentPeriodEnd: number | null;
  createdAt: number;
  updatedAt: number;
}

/** Configurações do dono (Mercado Pago, Resend, Google) — só o dono vê. */
export interface AdminSettings {
  id: number;
  googleClientId: string;
  mercadoPagoLink: string;
  mercadoPagoAccessToken: string;
  emailApiKey: string;
  emailFrom: string;
}

export interface AuthStore {
  users: AuthUser[];
  sessions: AuthSession[];
  recovery_codes: AuthRecoveryCode[];
  subscriptions: AuthSubscription[];
  settings: AdminSettings[];
}

const AUTH_FILE = path.join(DATA_DIR, "auth.json");

function emptyAuthStore(): AuthStore {
  return {
    users: [],
    sessions: [],
    recovery_codes: [],
    subscriptions: [],
    settings: [],
  };
}

export function readAuthStore(): AuthStore {
  try {
    if (!fs.existsSync(AUTH_FILE)) return emptyAuthStore();
    const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, "utf-8")) as Partial<AuthStore>;
    return { ...emptyAuthStore(), ...parsed };
  } catch {
    return emptyAuthStore();
  }
}

export function saveAuthStore(store: AuthStore): void {
  const tempPath = `${AUTH_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), "utf-8");
  fs.renameSync(tempPath, AUTH_FILE);
}

/**
 * Configurações efetivas do dono: o que foi salvo na tela de Configurações
 * do login, com as variáveis de ambiente por cima (o .env da VPS manda
 * quando existir). Valores vazios significam "não configurado".
 */
export function getEffectiveSettings(): AdminSettings {
  const store = readAuthStore();
  const row = store.settings[0] ?? {
    id: 1,
    googleClientId: "",
    mercadoPagoLink: "",
    mercadoPagoAccessToken: "",
    emailApiKey: "",
    emailFrom: "",
  };
  return {
    id: row.id,
    googleClientId: process.env.GOOGLE_CLIENT_ID || row.googleClientId,
    mercadoPagoLink: process.env.MERCADO_PAGO_PLAN_LINK || row.mercadoPagoLink,
    mercadoPagoAccessToken:
      process.env.MERCADO_PAGO_ACCESS_TOKEN || row.mercadoPagoAccessToken,
    emailApiKey: process.env.RESEND_API_KEY || row.emailApiKey,
    emailFrom: process.env.RESEND_FROM || row.emailFrom,
  };
}
