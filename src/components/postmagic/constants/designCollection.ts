export type DesignStyleId =
  | 'pink_magic'
  | 'torn_paper'
  | 'luxury_magazine'
  | 'creative_scrapbook'
  | 'minimalist_premium'
  | 'glamour_3d'
  | 'fashion_collage'
  | 'vibrant_commercial';
export interface DesignStyleConfig {
  id: DesignStyleId;
  name: string;
  badge: string;
  description: string;
  defaultBg: string;
  defaultTitleColor: string;
  defaultSubtitleColor: string;
  defaultAccentColor: string;
  defaultFontFamily: string;
  promptStyleInstructions: string;
  samplePreviewBg: string;
}
export const DESIGN_STYLES: DesignStyleConfig[] = [
  {
    id: 'pink_magic',
    name: 'Pink Magic Premium',
    badge: 'Estilo Referência',
    description: 'Fundo escuro, cartões arredondados, contornos lilás, gradientes neon e tipografia branca/rosa.',
    defaultBg: '#17151B',
    defaultTitleColor: '#FFFFFF',
    defaultSubtitleColor: '#E78BCB',
    defaultAccentColor: '#B56BE8',
    defaultFontFamily: 'sans-serif',
    promptStyleInstructions: 'Premium advertising layout, dark graphite backdrop, rounded card containers with subtle neon purple borders, vibrant pink and lilac gradient accents, clean high-contrast white and pink bold commercial typography, agency quality.',
    samplePreviewBg: 'linear-gradient(135deg, #17151B 0%, #24212B 100%)',
  },
  {
    id: 'torn_paper',
    name: 'Torn Paper Magazine',
    badge: 'Papel Rasgado Editorial',
    description: 'Textura de revista artesanal, bordas de papel rasgado, camadas sobrepostas e tipografia editorial.',
    defaultBg: '#F4EFE6',
    defaultTitleColor: '#2B2319',
    defaultSubtitleColor: '#8C5A3C',
    defaultAccentColor: '#C25E38',
    defaultFontFamily: 'serif',
    promptStyleInstructions: 'Artisanal torn paper magazine collage layout, authentic aged paper textures, rough ripped torn paper edges, layered vintage newspaper cutouts, warm beige and ivory ivory parchment backdrop, elegant editorial serif typography, handmade craft aesthetic with realistic drop shadows between paper layers.',
    samplePreviewBg: 'linear-gradient(135deg, #F4EFE6 0%, #E8DEC8 100%)',
  },
  {
    id: 'luxury_magazine',
    name: 'Luxury Magazine',
    badge: 'Alta Costura',
    description: 'Inspirado em revistas de moda internacionais com fontes serifadas, iluminação dramática e ouro.',
    defaultBg: '#09090B',
    defaultTitleColor: '#F5F5F0',
    defaultSubtitleColor: '#D4AF37',
    defaultAccentColor: '#D4AF37',
    defaultFontFamily: 'serif',
    promptStyleInstructions: 'High-end Vogue magazine editorial layout, minimalist obsidian black backdrop, champagne gold accents, dramatic editorial lighting, elegant high-contrast serif typography, asymmetric haute couture composition.',
    samplePreviewBg: 'linear-gradient(135deg, #09090B 0%, #1C1917 100%)',
  },
  {
    id: 'creative_scrapbook',
    name: 'Scrapbook Criativo',
    badge: 'Colagem Artística',
    description: 'Álbum de recortes com fitas adesivas, adesivos, papeis coloridos e anotações artesanais.',
    defaultBg: '#FFFDF5',
    defaultTitleColor: '#1E293B',
    defaultSubtitleColor: '#DC2626',
    defaultAccentColor: '#F59E0B',
    defaultFontFamily: 'sans-serif',
    promptStyleInstructions: 'Creative scrapbook collage layout, masking tape, decorative stickers, craft paper cutouts, polaroid photo frames, playful handwritten notes, warm cream background, organized artistic composition.',
    samplePreviewBg: 'linear-gradient(135deg, #FFFDF5 0%, #FEF3C7 100%)',
  },
  {
    id: 'minimalist_premium',
    name: 'Minimalista Premium',
    badge: 'Clean & Sofisticado',
    description: 'Visual ultra limpo, fundo neutro, espaçamento amplo e foco absoluto no produto.',
    defaultBg: '#F8FAFC',
    defaultTitleColor: '#0F172A',
    defaultSubtitleColor: '#64748B',
    defaultAccentColor: '#4F46E5',
    defaultFontFamily: 'sans-serif',
    promptStyleInstructions: 'Ultra-clean minimalist advertisement layout, pure neutral backdrop, ample negative space, elegant refined sans-serif typography, crisp product focal point, understated luxury.',
    samplePreviewBg: 'linear-gradient(135deg, #F8FAFC 0%, #E2E8F0 100%)',
  },
  {
    id: 'glamour_3d',
    name: '3D Glamour',
    badge: 'Efeitos Tridimensionais',
    description: 'Objetos flutuantes, esferas 3D, sombras realistas, reflexos e profundidade de cena.',
    defaultBg: '#0F0B1E',
    defaultTitleColor: '#FFFFFF',
    defaultSubtitleColor: '#38BDF8',
    defaultAccentColor: '#818CF8',
    defaultFontFamily: 'sans-serif',
    promptStyleInstructions: 'Futuristic 3D glamour commercial campaign, floating abstract 3D spheres and shapes, dramatic studio depth of field, metallic reflections, vibrant neon glow, bold modern 3D title layout.',
    samplePreviewBg: 'linear-gradient(135deg, #0F0B1E 0%, #1E1B4B 100%)',
  },
  {
    id: 'fashion_collage',
    name: 'Fashion Collage',
    badge: 'Passarela Fashion',
    description: 'Recortes de revista de moda, formas geométricas, sobreposições e estética urbana chic.',
    defaultBg: '#18181B',
    defaultTitleColor: '#FAFAFA',
    defaultSubtitleColor: '#F43F5E',
    defaultAccentColor: '#E11D48',
    defaultFontFamily: 'sans-serif',
    promptStyleInstructions: 'Chic fashion collage editorial, cutout silhouettes, geometric photo frames, bold fashion typography, magazine print overlays, urban edgy aesthetic.',
    samplePreviewBg: 'linear-gradient(135deg, #18181B 0%, #27272A 100%)',
  },
  {
    id: 'vibrant_commercial',
    name: 'Comercial Vibrante',
    badge: 'Alto Impacto de Vendas',
    description: 'Cores marcantes, caixas de benefícios, selos de oferta e chamadas para ação imbatíveis.',
    defaultBg: '#1E1B4B',
    defaultTitleColor: '#FACC15',
    defaultSubtitleColor: '#FFFFFF',
    defaultAccentColor: '#22C55E',
    defaultFontFamily: 'sans-serif',
    promptStyleInstructions: 'Vibrant punchy retail ad campaign layout, bold high-contrast color blocking, promotional benefit badges, eye-catching sales headline typography, maximum conversion commercial design.',
    samplePreviewBg: 'linear-gradient(135deg, #1E1B4B 0%, #312E81 100%)',
  },
];
export interface ColorPalettePreset {
  id: string;
  name: string;
  bg: string;
  title: string;
  subtitle: string;
  accent: string;
}
export const PRESET_PALETTES: ColorPalettePreset[] = [
  { id: 'pink_magic', name: 'Pink Magic (Oficial)', bg: '#17151B', title: '#FFFFFF', subtitle: '#E78BCB', accent: '#B56BE8' },
  { id: 'torn_parchment', name: 'Papel Envelhecido', bg: '#F4EFE6', title: '#2B2319', subtitle: '#8C5A3C', accent: '#C25E38' },
  { id: 'obsidian_gold', name: 'Obsidiana & Ouro', bg: '#09090B', title: '#FFFFFF', subtitle: '#D4AF37', accent: '#D4AF37' },
  { id: 'cream_terracotta', name: 'Creme & Terracota', bg: '#FAF6F0', title: '#1F2937', subtitle: '#C25E38', accent: '#D97706' },
  { id: 'ocean_breeze', name: 'Azul Marinho & Cyan', bg: '#0F172A', title: '#FFFFFF', subtitle: '#38BDF8', accent: '#0284C7' },
  { id: 'emerald_luxury', name: 'Esmeralda VIP', bg: '#064E3B', title: '#F0FDF4', subtitle: '#34D399', accent: '#10B981' },
];
