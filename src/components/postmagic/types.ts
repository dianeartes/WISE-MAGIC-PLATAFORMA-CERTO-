export type Product = {
  id: string;
  name: string;
  description: string;
  targetAudience?: string;
  purpose?: string;
  originalMediaId: string;
  originalBase64: string;
  originalMimeType: string;
  createdAt: number;
  analysis?: ProductAnalysis;
  additionalReferences?: { mediaId: string; base64: string; mimeType: string }[];
};
export type ProductAnalysis = {
  productType: string;
  format: string;
  colors: string[];
  materials: string[];
  textures: string[];
  prints: string[];
  finishings: string[];
  details: string[];
  visualFeatures: string[];
  usageWays: string[];
};
export type NavSection =
  | 'home'
  | 'create-images'
  | 'product-photos'
  | 'product-video'
  | 'create-posts'
  | 'carousels'
  | 'design-collection'
  | 'pov-photos'
  | 'ad-campaigns'
  | 'my-gallery'
  | 'my-products'
  | 'history'
  | 'settings';
export type StudioCategory = 'studio' | 'lifestyle' | 'luxury' | 'catalog' | 'details';
export type PovOption =
  | 'hands_holding'
  | 'person_showing'
  | 'person_using'
  | 'unboxing'
  | 'table_placement'
  | 'camera_presentation'
  | 'real_environment'
  | 'first_person'
  | 'daily_life'
  | 'spontaneous_influencer';
export type PostType =
  | 'sale'
  | 'promo'
  | 'launch'
  | 'product_presentation'
  | 'news'
  | 'catalog'
  | 'offer'
  | 'institutional'
  | 'holiday'
  | 'testimonial'
  | 'benefits';
export type CarouselTemplate =
  | 'presentation'
  | 'sales'
  | 'benefits'
  | 'aida'
  | 'spin'
  | 'iap'
  | 'launch'
  | 'catalog'
  | 'promo'
  | 'storytelling'
  | 'demo';
export type CampaignTheme =
  | 'launch'
  | 'promo'
  | 'christmas'
  | 'mothers_day'
  | 'fathers_day'
  | 'valentines'
  | 'black_friday'
  | 'special_collection'
  | 'seasonal';
export type VisualStyle =
  | 'hyperrealistic'
  | 'minimalist'
  | 'luxurious'
  | 'editorial'
  | 'cinematic'
  | 'natural'
  | 'commercial'
  | 'sophisticated'
  | 'modern'
  | 'creative'
  | 'vintage'
  | 'fashion'
  | 'advertising'
  | 'artisan'
  | 'clean';
export type AspectRatioOption = '1:1' | '4:5' | '9:16' | '16:9' | '3:4';
export type GeneratedImageItem = {
  id: string;
  productId: string;
  productName: string;
  base64: string;
  mimeType: string;
  mediaId: string;
  prompt: string;
  section: NavSection;
  style: VisualStyle[];
  aspectRatio: AspectRatioOption;
  createdAt: number;
  isFavorite?: boolean;
  postText?: {
    title?: string;
    subtitle?: string;
    price?: string;
    cta?: string;
  };
};
export interface CarouselSlide {
  id: string;
  slideIndex: number;
  title: string;
  description: string;
  mediaId?: string;
  base64?: string;
  mimeType?: string;
}
export interface CarouselProject {
  id: string;
  productId: string;
  productName: string;
  template: CarouselTemplate;
  slides: CarouselSlide[];
  createdAt: number;
}
