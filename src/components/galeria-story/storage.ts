import { openDB, type IDBPDatabase } from 'idb';
import type { Categoria, DownloadLog, Figurinha, Ideia, VideoItem } from './types';

const DB_NAME = 'story-criativo-galeria-db';
const DB_VERSION = 1;

interface StoredAsset {
  id: string;
  blob: Blob;
  mimeType: string;
  fileName: string;
  created_at: string;
}

interface StoredFavorito {
  figurinha_id: string;
  created_at: string;
}

const INITIAL_CATEGORIES: Array<{ nome: string; slug: string; ordem: number }> = [
  { nome: 'Bom Dia', slug: 'bom-dia', ordem: 1 },
  { nome: 'Boa Tarde', slug: 'boa-tarde', ordem: 2 },
  { nome: 'Boa Noite', slug: 'boa-noite', ordem: 3 },
  { nome: 'Costura Criativa', slug: 'costura-criativa', ordem: 4 },
  { nome: 'Sublimação', slug: 'sublimacao', ordem: 5 },
  { nome: 'Frases Motivacionais', slug: 'frases-motivacionais', ordem: 6 },
  { nome: 'Vendas', slug: 'vendas', ordem: 7 },
  { nome: 'Promoções', slug: 'promocoes', ordem: 8 },
  { nome: 'Encomendas', slug: 'encomendas', ordem: 9 },
  { nome: 'Bastidores', slug: 'bastidores', ordem: 10 },
  { nome: 'Cristã', slug: 'crista', ordem: 11 },
  { nome: 'Gratidão', slug: 'gratidao', ordem: 12 },
  { nome: 'Empreendedorismo', slug: 'empreendedorismo', ordem: 13 },
  { nome: 'Datas Comemorativas', slug: 'datas-comemorativas', ordem: 14 },
  { nome: 'Natal', slug: 'natal', ordem: 15 },
  { nome: 'Páscoa', slug: 'pascoa', ordem: 16 },
  { nome: 'Dia das Mães', slug: 'dia-das-maes', ordem: 17 },
  { nome: 'Dia dos Pais', slug: 'dia-dos-pais', ordem: 18 },
  { nome: 'Dia dos Namorados', slug: 'dia-dos-namorados', ordem: 19 },
  { nome: 'Aniversário', slug: 'aniversario', ordem: 20 },
];

const objectUrlCache = new Map<string, string>();
let dbPromise: Promise<IDBPDatabase> | null = null;
let seeded = false;

export function slugify(text: string): string {
  return (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

async function getDB(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('categorias')) {
          db.createObjectStore('categorias', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('figurinhas')) {
          db.createObjectStore('figurinhas', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('ideias')) {
          db.createObjectStore('ideias', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('videos')) {
          db.createObjectStore('videos', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('favoritos')) {
          db.createObjectStore('favoritos', { keyPath: 'figurinha_id' });
        }
        if (!db.objectStoreNames.contains('downloads')) {
          db.createObjectStore('downloads', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('assets')) {
          db.createObjectStore('assets', { keyPath: 'id' });
        }
      },
    });
  }
  const db = await dbPromise;
  if (!seeded) {
    seeded = true;
    const count = await db.count('categorias');
    if (count === 0) {
      const tx = db.transaction('categorias', 'readwrite');
      const now = new Date().toISOString();
      for (const cat of INITIAL_CATEGORIES) {
        const record: Categoria = {
          id: `cat-${cat.slug}`,
          nome: cat.nome,
          slug: cat.slug,
          capa_url: null,
          capa_asset_id: null,
          ordem: cat.ordem,
          created_at: now,
        };
        await tx.store.put(record);
      }
      await tx.done;
    }
  }
  return db;
}

async function saveAsset(file: File): Promise<{ assetId: string; url: string }> {
  const db = await getDB();
  const assetId = makeId('asset');
  const record: StoredAsset = {
    id: assetId,
    blob: file,
    mimeType: file.type || 'application/octet-stream',
    fileName: file.name,
    created_at: new Date().toISOString(),
  };
  await db.put('assets', record);
  const url = URL.createObjectURL(file);
  objectUrlCache.set(assetId, url);
  return { assetId, url };
}

async function deleteAsset(assetId?: string | null): Promise<void> {
  if (!assetId) return;
  const cached = objectUrlCache.get(assetId);
  if (cached) {
    URL.revokeObjectURL(cached);
    objectUrlCache.delete(assetId);
  }
  const db = await getDB();
  await db.delete('assets', assetId);
}

async function resolveAssetUrl(assetId?: string | null, fallbackUrl?: string | null): Promise<string> {
  if (!assetId) return fallbackUrl || '';
  const cached = objectUrlCache.get(assetId);
  if (cached) return cached;
  const db = await getDB();
  const stored = (await db.get('assets', assetId)) as StoredAsset | undefined;
  if (!stored?.blob) return fallbackUrl || '';
  const url = URL.createObjectURL(stored.blob);
  objectUrlCache.set(assetId, url);
  return url;
}

// Categorias
export async function listCategorias(): Promise<Categoria[]> {
  const db = await getDB();
  const rows = (await db.getAll('categorias')) as Categoria[];
  const resolved = await Promise.all(
    rows.map(async (c) => ({
      ...c,
      capa_url: c.capa_asset_id ? await resolveAssetUrl(c.capa_asset_id, c.capa_url) : c.capa_url,
    }))
  );
  return resolved.sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
}

export async function createCategoria(input: {
  nome: string;
  capaFile?: File | null;
  capaUrl?: string;
}): Promise<Categoria> {
  const db = await getDB();
  const existing = await db.getAll('categorias');
  let slug = slugify(input.nome) || `categoria-${Date.now()}`;
  if (existing.some((c: Categoria) => c.slug === slug)) {
    slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
  }

  let capa_asset_id: string | null = null;
  let capa_url: string | null = input.capaUrl?.trim() || null;

  if (input.capaFile) {
    const saved = await saveAsset(input.capaFile);
    capa_asset_id = saved.assetId;
    capa_url = saved.url;
  }

  const record: Categoria = {
    id: makeId('cat'),
    nome: input.nome.trim(),
    slug,
    capa_url: capa_asset_id ? '' : capa_url,
    capa_asset_id,
    ordem: existing.length + 1,
    created_at: new Date().toISOString(),
  };
  await db.put('categorias', record);
  return { ...record, capa_url };
}

export async function updateCategoriaNome(id: string, nome: string): Promise<void> {
  const db = await getDB();
  const cat = (await db.get('categorias', id)) as Categoria | undefined;
  if (!cat) return;
  const trimmed = nome.trim();
  if (!trimmed) return;
  await db.put('categorias', {
    ...cat,
    nome: trimmed,
    slug: slugify(trimmed) || cat.slug,
  });
}

export async function updateCategoriaCapa(id: string, file: File): Promise<void> {
  const db = await getDB();
  const cat = (await db.get('categorias', id)) as Categoria | undefined;
  if (!cat) return;
  if (cat.capa_asset_id) {
    await deleteAsset(cat.capa_asset_id);
  }
  const saved = await saveAsset(file);
  await db.put('categorias', {
    ...cat,
    capa_asset_id: saved.assetId,
    capa_url: '',
  });
}

export async function deleteCategoria(id: string): Promise<void> {
  const db = await getDB();
  const cat = (await db.get('categorias', id)) as Categoria | undefined;
  if (cat?.capa_asset_id) {
    await deleteAsset(cat.capa_asset_id);
  }
  // Unlink figurinhas pointing to this category (preserve the stickers)
  const figs = (await db.getAll('figurinhas')) as Figurinha[];
  const tx = db.transaction('figurinhas', 'readwrite');
  for (const f of figs) {
    if (f.categoria_id === id) {
      await tx.store.put({ ...f, categoria_id: null });
    }
  }
  await tx.done;
  await db.delete('categorias', id);
}

// Figurinhas
export async function listFigurinhas(): Promise<Figurinha[]> {
  const db = await getDB();
  const rows = (await db.getAll('figurinhas')) as Figurinha[];
  const resolved = await Promise.all(
    rows.map(async (f) => ({
      ...f,
      imagem_url: f.asset_id ? await resolveAssetUrl(f.asset_id, f.imagem_url) : f.imagem_url,
    }))
  );
  return resolved.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function uploadFigurinha(file: File, categoriaId: string): Promise<Figurinha> {
  const db = await getDB();
  const baseName = file.name.replace(/\.[^.]+$/, '').trim() || 'Figurinha';
  const saved = await saveAsset(file);
  const record: Figurinha = {
    id: makeId('fig'),
    categoria_id: categoriaId,
    nome: baseName,
    imagem_url: '',
    asset_id: saved.assetId,
    destaque: false,
    novidade: true,
    em_alta: false,
    total_downloads: 0,
    created_at: new Date().toISOString(),
  };
  await db.put('figurinhas', record);
  return { ...record, imagem_url: saved.url };
}

export async function updateFigurinha(
  id: string,
  patch: Partial<Pick<Figurinha, 'nome' | 'categoria_id' | 'destaque' | 'novidade' | 'em_alta'>>
): Promise<void> {
  const db = await getDB();
  const current = (await db.get('figurinhas', id)) as Figurinha | undefined;
  if (!current) return;
  await db.put('figurinhas', { ...current, ...patch });
}

export async function duplicateFigurinha(id: string): Promise<void> {
  const db = await getDB();
  const current = (await db.get('figurinhas', id)) as Figurinha | undefined;
  if (!current) return;
  let newAssetId = current.asset_id ?? null;
  if (current.asset_id) {
    const origAsset = (await db.get('assets', current.asset_id)) as StoredAsset | undefined;
    if (origAsset) {
      newAssetId = makeId('asset');
      await db.put('assets', {
        ...origAsset,
        id: newAssetId,
        created_at: new Date().toISOString(),
      });
    }
  }
  const copy: Figurinha = {
    ...current,
    id: makeId('fig'),
    nome: `${current.nome} (cópia)`,
    asset_id: newAssetId,
    total_downloads: 0,
    created_at: new Date().toISOString(),
  };
  await db.put('figurinhas', copy);
}

export async function deleteFigurinha(id: string): Promise<void> {
  const db = await getDB();
  const current = (await db.get('figurinhas', id)) as Figurinha | undefined;
  if (current?.asset_id) {
    await deleteAsset(current.asset_id);
  }
  await db.delete('figurinhas', id);
  await db.delete('favoritos', id);
}

// Ideias
export async function listIdeias(): Promise<Ideia[]> {
  const db = await getDB();
  const rows = (await db.getAll('ideias')) as Ideia[];
  const resolved = await Promise.all(
    rows.map(async (i) => ({
      ...i,
      imagem_url: i.asset_id ? await resolveAssetUrl(i.asset_id, i.imagem_url) : i.imagem_url,
    }))
  );
  return resolved.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function createIdeia(input: {
  titulo: string;
  descricao?: string;
  file: File;
}): Promise<Ideia> {
  const db = await getDB();
  const saved = await saveAsset(input.file);
  const existing = await db.getAll('ideias');
  const record: Ideia = {
    id: makeId('ideia'),
    titulo: input.titulo.trim(),
    descricao: input.descricao?.trim() || null,
    imagem_url: '',
    asset_id: saved.assetId,
    ordem: existing.length + 1,
    created_at: new Date().toISOString(),
  };
  await db.put('ideias', record);
  return { ...record, imagem_url: saved.url };
}

export async function updateIdeia(
  id: string,
  patch: { titulo: string; descricao: string | null }
): Promise<void> {
  const db = await getDB();
  const current = (await db.get('ideias', id)) as Ideia | undefined;
  if (!current) return;
  await db.put('ideias', { ...current, ...patch });
}

export async function deleteIdeia(id: string): Promise<void> {
  const db = await getDB();
  const current = (await db.get('ideias', id)) as Ideia | undefined;
  if (current?.asset_id) {
    await deleteAsset(current.asset_id);
  }
  await db.delete('ideias', id);
}

// Vídeos
export async function listVideos(): Promise<VideoItem[]> {
  const db = await getDB();
  const rows = (await db.getAll('videos')) as VideoItem[];
  const resolved = await Promise.all(
    rows.map(async (v) => ({
      ...v,
      video_url: v.asset_id ? await resolveAssetUrl(v.asset_id, v.video_url) : v.video_url,
    }))
  );
  return resolved.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

export async function createVideo(input: {
  titulo: string;
  descricao?: string;
  file: File;
}): Promise<VideoItem> {
  const db = await getDB();
  const saved = await saveAsset(input.file);
  const ext = (input.file.name.split('.').pop() || 'mp4').toLowerCase();
  const record: VideoItem = {
    id: makeId('vid'),
    titulo: input.titulo.trim(),
    descricao: input.descricao?.trim() || null,
    video_url: '',
    asset_id: saved.assetId,
    file_ext: ext,
    created_at: new Date().toISOString(),
  };
  await db.put('videos', record);
  return { ...record, video_url: saved.url };
}

export async function updateVideo(
  id: string,
  patch: { titulo: string; descricao: string | null }
): Promise<void> {
  const db = await getDB();
  const current = (await db.get('videos', id)) as VideoItem | undefined;
  if (!current) return;
  await db.put('videos', { ...current, ...patch });
}

export async function deleteVideo(id: string): Promise<void> {
  const db = await getDB();
  const current = (await db.get('videos', id)) as VideoItem | undefined;
  if (current?.asset_id) {
    await deleteAsset(current.asset_id);
  }
  await db.delete('videos', id);
}

// Favoritos
export async function listFavoriteIds(): Promise<Set<string>> {
  const db = await getDB();
  const rows = (await db.getAll('favoritos')) as StoredFavorito[];
  return new Set(rows.map((r) => r.figurinha_id));
}

export async function toggleFavorite(figurinhaId: string): Promise<boolean> {
  const db = await getDB();
  const existing = await db.get('favoritos', figurinhaId);
  if (existing) {
    await db.delete('favoritos', figurinhaId);
    return false;
  }
  await db.put('favoritos', {
    figurinha_id: figurinhaId,
    created_at: new Date().toISOString(),
  });
  return true;
}

// Downloads
export async function recordDownload(figurinha: Figurinha): Promise<void> {
  const db = await getDB();
  const log: DownloadLog = {
    id: makeId('dl'),
    figurinha_id: figurinha.id,
    figurinha_nome: figurinha.nome,
    created_at: new Date().toISOString(),
  };
  await db.put('downloads', log);
  const current = (await db.get('figurinhas', figurinha.id)) as Figurinha | undefined;
  if (current) {
    await db.put('figurinhas', {
      ...current,
      total_downloads: (current.total_downloads || 0) + 1,
    });
  }
}

export async function listDownloads(): Promise<DownloadLog[]> {
  const db = await getDB();
  const rows = (await db.getAll('downloads')) as DownloadLog[];
  return rows
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 500);
}

export async function downloadMediaUrl(url: string, fileName: string): Promise<void> {
  const res = await fetch(url);
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objUrl);
}
