import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = "https://cdvhvyonussbphftrcck.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_nPfxrD834WXzIidqTwcnsA_IMwQIght";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: typeof window !== 'undefined' ? localStorage : undefined,
    persistSession: true,
    autoRefreshToken: true,
  }
});

export type Projeto = {
  id: string;
  nome: string;
  categoria: string;
  descricao: string;
  imagem: string | null;
  link_molde: string | null;
  link_artes: string | null;
  link_divulgacao: string | null;
  link_video: string | null;
  criado_em: string;
};

export type Categoria = {
  id: string;
  nome: string;
  criado_em?: string;
};

export async function listarProjetos(): Promise<Projeto[]> {
  const { data, error } = await supabase
    .from("projetos")
    .select("*")
    .order("criado_em", { ascending: false });
  if (error) {
    console.error("Erro ao listar projetos:", error);
    return [];
  }
  return (data ?? []) as Projeto[];
}

export async function listarCategorias(): Promise<Categoria[]> {
  const { data, error } = await supabase
    .from("categorias")
    .select("id, nome")
    .order("nome", { ascending: true });
  if (error) {
    console.error("Erro ao listar categorias:", error);
    return [];
  }
  return (data ?? []) as Categoria[];
}
