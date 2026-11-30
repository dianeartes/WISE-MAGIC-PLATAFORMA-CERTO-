export type ScreenId =
  | 'inicio'
  | 'tutoriais'
  | 'meu-atelie'
  | 'criar-moldes'
  | 'criar-estampas'
  | 'calcular-preco'
  | 'criar-com-ia'
  | 'design-divulgacao'
  | 'papelaria'
  | 'drive-arquivos'
  | 'biblioteca-premium'
  | 'meus-favoritos'
  | 'ajuda-suporte';

export interface MenuItem {
  id: ScreenId;
  label: string;
  iconName: string;
  badge?: string;
}

export interface BannerSlide {
  id: number;
  title: string;
  subtitle?: string;
  theme: 'purple-magic' | 'pink-atelie' | 'purple-laptop' | 'purple-panoramic';
  tagline?: string;
}

export interface ToolItem {
  id: string;
  title: string;
  category?: string;
  gradient: string;
  description?: string;
  badge?: string;
  isFavorite?: boolean;
}
