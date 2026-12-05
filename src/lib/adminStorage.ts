/**
 * Admin CMS Storage & State Manager for Wise Magic
 * Handles Figurinhas, Drive de Arquivos, Biblioteca Premium, Minha Loja (Meu Ateliê), and AI API Keys.
 */

export interface AdminSticker {
  id: string;
  title: string;
  category: string;
  imageUrl: string;
  downloadsCount: number;
  published: boolean;
  createdAt: string;
  destaque?: boolean;
  novidade?: boolean;
  em_alta?: boolean;
}

export interface AdminDriveFile {
  id: string;
  name: string;
  category: string; // 'artes', 'fundos', 'elementos', 'digitais'
  folder: string;
  fileUrl: string;
  fileSize: string;
  fileType: string;
  downloadsCount: number;
  published: boolean;
  createdAt: string;
}

export interface AdminLibraryProject {
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  imagem: string | null;
  link_molde: string | null;
  link_artes: string | null;
  link_divulgacao: string | null;
  link_video: string | null;
  status: 'publicado' | 'rascunho';
  criado_em: string;
}

export interface AdminAtelieProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  image: string;
  description: string;
  stock: number;
  active: boolean;
}

export interface AiApiConfig {
  geminiApiKey: string;
  imageGenApiKey: string;
  modelSelection: string;
  enableSafetyFilters: boolean;
}

const STORAGE_KEYS = {
  stickers: 'wisemagic_admin_stickers_v1',
  driveFiles: 'wisemagic_admin_drive_v1',
  libraryProjects: 'wisemagic_admin_library_v1',
  atelieProducts: 'wisemagic_admin_atelie_v1',
  aiApiConfig: 'wisemagic_admin_ai_api_v1',
};

// Default initial mock data if none exists
const DEFAULT_STICKERS: AdminSticker[] = [
  { id: 'st-1', title: 'Selo Frete Grátis Neon', category: 'Selos e Vendas', imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400', downloadsCount: 342, published: true, createdAt: new Date().toISOString() },
  { id: 'st-2', title: 'Caixinha de Perguntas Fofinha', category: 'Stories Interativos', imageUrl: 'https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?w=400', downloadsCount: 512, published: true, createdAt: new Date().toISOString() },
  { id: 'st-3', title: 'Selo Coleção Nova', category: 'Lançamentos', imageUrl: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=400', downloadsCount: 189, published: true, createdAt: new Date().toISOString() },
];

const DEFAULT_DRIVE_FILES: AdminDriveFile[] = [
  { id: 'df-1', name: 'Background Floral Aquarela Rosa.png', category: 'Fundos', folder: 'Fundos para Estampas', fileUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=600', fileSize: '4.2 MB', fileType: 'image/png', downloadsCount: 124, published: true, createdAt: new Date().toISOString() },
  { id: 'df-2', name: 'Elemento Borboleta Neon.png', category: 'Elementos', folder: 'Elementos Vetorizados', fileUrl: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=600', fileSize: '1.8 MB', fileType: 'image/png', downloadsCount: 98, published: true, createdAt: new Date().toISOString() },
];

const DEFAULT_LIBRARY_PROJECTS: AdminLibraryProject[] = [
  { id: 'lp-1', nome: 'Bolsa Necessaire Mágica 3 em 1', categoria: 'Bolsas e Necessaires', descricao: 'Molde em tamanho real com passo a passo em vídeo e artes exclusivas para sublimação.', imagem: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=600', link_molde: '#', link_artes: '#', link_divulgacao: '#', link_video: '#', status: 'publicado', criado_em: new Date().toISOString() },
  { id: 'lp-2', nome: 'Estojo Box Personalizado', categoria: 'Papelaria & Costura', descricao: 'Projeto completo com gabaritos editáveis e matrizes.', imagem: 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=600', link_molde: '#', link_artes: '#', link_divulgacao: null, link_video: '#', status: 'publicado', criado_em: new Date().toISOString() },
];

const DEFAULT_ATELIE_PRODUCTS: AdminAtelieProduct[] = [
  { id: 'ap-1', name: 'Necessaire Box Luxo Costurada à Mão', category: 'Costura Criativa', price: 69.90, image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=600', description: 'Feita com tecido impermeável de alta durabilidade e zíper personalizado.', stock: 15, active: true },
  { id: 'ap-2', name: 'Bolsa Térmica Artesanal', category: 'Bolsas', price: 119.90, image: 'https://images.unsplash.com/photo-1583847268964-b28dc8f51f92?w=600', description: 'Mantém seus alimentos frescos com muito estilo e estampa exclusiva Wise Magic.', stock: 8, active: true },
];

const DEFAULT_AI_CONFIG: AiApiConfig = {
  geminiApiKey: '',
  imageGenApiKey: '',
  modelSelection: 'gemini-2.5-flash',
  enableSafetyFilters: true,
};

export const adminStorage = {
  getStickers: (): AdminSticker[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.stickers);
      return data ? JSON.parse(data) : DEFAULT_STICKERS;
    } catch {
      return DEFAULT_STICKERS;
    }
  },
  saveStickers: (items: AdminSticker[]) => {
    localStorage.setItem(STORAGE_KEYS.stickers, JSON.stringify(items));
    window.dispatchEvent(new Event('wisemagic_admin_updated'));
  },

  getDriveFiles: (): AdminDriveFile[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.driveFiles);
      return data ? JSON.parse(data) : DEFAULT_DRIVE_FILES;
    } catch {
      return DEFAULT_DRIVE_FILES;
    }
  },
  saveDriveFiles: (items: AdminDriveFile[]) => {
    localStorage.setItem(STORAGE_KEYS.driveFiles, JSON.stringify(items));
    window.dispatchEvent(new Event('wisemagic_admin_updated'));
  },

  getLibraryProjects: (): AdminLibraryProject[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.libraryProjects);
      return data ? JSON.parse(data) : DEFAULT_LIBRARY_PROJECTS;
    } catch {
      return DEFAULT_LIBRARY_PROJECTS;
    }
  },
  saveLibraryProjects: (items: AdminLibraryProject[]) => {
    localStorage.setItem(STORAGE_KEYS.libraryProjects, JSON.stringify(items));
    window.dispatchEvent(new Event('wisemagic_admin_updated'));
  },

  getAtelieProducts: (): AdminAtelieProduct[] => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.atelieProducts);
      return data ? JSON.parse(data) : DEFAULT_ATELIE_PRODUCTS;
    } catch {
      return DEFAULT_ATELIE_PRODUCTS;
    }
  },
  saveAtelieProducts: (items: AdminAtelieProduct[]) => {
    localStorage.setItem(STORAGE_KEYS.atelieProducts, JSON.stringify(items));
    window.dispatchEvent(new Event('wisemagic_admin_updated'));
  },

  getAiConfig: (): AiApiConfig => {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.aiApiConfig);
      return data ? JSON.parse(data) : DEFAULT_AI_CONFIG;
    } catch {
      return DEFAULT_AI_CONFIG;
    }
  },
  saveAiConfig: (config: AiApiConfig) => {
    localStorage.setItem(STORAGE_KEYS.aiApiConfig, JSON.stringify(config));
    window.dispatchEvent(new Event('wisemagic_admin_updated'));
  }
};
