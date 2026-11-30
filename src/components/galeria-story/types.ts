export interface Categoria {
  id: string;
  nome: string;
  slug: string;
  capa_url: string | null;
  capa_asset_id?: string | null;
  ordem: number;
  created_at: string;
}

export interface Figurinha {
  id: string;
  categoria_id: string | null;
  nome: string;
  imagem_url: string;
  asset_id?: string | null;
  destaque: boolean;
  novidade: boolean;
  em_alta: boolean;
  total_downloads: number;
  created_at: string;
}

export interface Ideia {
  id: string;
  titulo: string;
  descricao: string | null;
  imagem_url: string;
  asset_id?: string | null;
  ordem: number;
  created_at: string;
}

export interface VideoItem {
  id: string;
  titulo: string;
  descricao: string | null;
  video_url: string;
  asset_id?: string | null;
  file_ext?: string;
  created_at: string;
}

export interface DownloadLog {
  id: string;
  figurinha_id: string;
  figurinha_nome: string;
  created_at: string;
}

export type StoryTab =
  | 'inicio'
  | 'categorias'
  | 'ideias'
  | 'videos'
  | 'favoritas'
  | 'admin';

export type AdminSection =
  | 'dashboard'
  | 'figurinhas'
  | 'categorias'
  | 'ideias'
  | 'videos'
  | 'downloads'
  | 'configuracoes';
