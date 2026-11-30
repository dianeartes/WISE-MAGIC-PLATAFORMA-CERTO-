export interface DriveItem {
  id: string;
  title: string;
  category: string;
  format: 'PNG' | 'JPG' | 'WEBP' | 'PDF';
  url: string;
  description: string;
  dateAdded: string;
}

const STORAGE_KEY = 'wisemagic_drive_items_v7';
const LEGACY_STORAGE_KEYS = ['wisemagic_drive_items_v6', 'wisemagic_drive_items_v5', 'wisemagic_drive_items_v4', 'wisemagic_drive_items_v3', 'wisemagic_drive_items_v2', 'wisemagic_drive_items_v1'];

export const FIXED_CATEGORIES = [
  'Tudo',
  'ARTES PARA CANECAS',
  'PAPÉIS FLORAIS',
  'PAPÉIS POÁ',
  'PAPÉIS QUADRICULADOS & XADREZ',
  'PAPÉIS LISTRADOS & TEXTURAS',
  'ILUSTRAÇÕES CORUJINHAS',
  'ELEMENTOS & CLIPARTS',
  'FRASES MOTIVACIONAIS',
  'FRASES PARA PROFESSORES',
];

// Normalize any category variation into canonical forms
export function canonicalCategory(cat: string): string {
  const norm = (cat || '')
    .trim()
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (norm.includes('CANECA') || norm.includes('ARTE PRONTA')) return 'ARTES PARA CANECAS';
  if (norm.includes('CORUJINH')) return 'ILUSTRAÇÕES CORUJINHAS';
  if (norm.includes('FLORAL') || norm.includes('FLORAIS') || norm.includes('MARGARIDA')) return 'PAPÉIS FLORAIS';
  if (norm.includes('POA') || norm.includes('BOLINHA')) return 'PAPÉIS POÁ';
  if (norm.includes('XADREZ') || norm.includes('QUADRICULAD')) return 'PAPÉIS QUADRICULADOS & XADREZ';
  if (norm.includes('LISTR') || norm.includes('TEXTURA') || norm.includes('KRAFT') || norm.includes('ESTRELA')) return 'PAPÉIS LISTRADOS & TEXTURAS';
  if (norm.includes('FUNDO') || norm.includes('PAPEL') || norm.includes('PAPEIS')) return 'PAPÉIS FLORAIS';
  if (norm.includes('PROFESSOR')) return 'FRASES PARA PROFESSORES';
  if (norm.includes('MOTIVAC') || norm.includes('FRASE')) return 'FRASES MOTIVACIONAIS';
  if (norm.includes('ELEMENTO') || norm.includes('CLIPART') || norm.includes('FIGURINHA')) return 'ELEMENTOS & CLIPARTS';
  return cat.trim().toUpperCase();
}

// Pre-seeded collection: ONLY digital kits and transparent PNG elements - NO product mockups
const DEFAULT_DRIVE_ITEMS: DriveItem[] = [
  {
    id: 'corujinha-sabedoria',
    title: 'Corujinha Sabedoria Encantada PNG',
    category: 'ILUSTRAÇÕES CORUJINHAS',
    format: 'PNG',
    url: '/assets/drive/corujinha-sabedoria.png',
    description: 'Clipart em PNG com fundo transparente.',
    dateAdded: '2026-10-28',
  },
  {
    id: 'corujinha-encantada',
    title: 'Corujinha Colorida com Flores PNG',
    category: 'ILUSTRAÇÕES CORUJINHAS',
    format: 'PNG',
    url: '/assets/drive/corujinha-encantada.png',
    description: 'Clipart em PNG com fundo transparente.',
    dateAdded: '2026-10-28',
  },
  {
    id: 'ursinho-fofo',
    title: 'Ursinho Infantil com Balão e Flores',
    category: 'ELEMENTOS & CLIPARTS',
    format: 'PNG',
    url: '/assets/drive/ursinho-fofo.png',
    description: '',
    dateAdded: '2026-10-29',
  },
  {
    id: 'ursinho-clipart',
    title: 'Ursinho Carinhoso Clipart',
    category: 'ELEMENTOS & CLIPARTS',
    format: 'PNG',
    url: '/assets/drive/ursinho-clipart.png',
    description: '',
    dateAdded: '2026-10-29',
  },
  {
    id: 'bonequinha-artesa',
    title: 'Bonequinha Artesã Encantada',
    category: 'ELEMENTOS & CLIPARTS',
    format: 'PNG',
    url: '/assets/drive/bonequinha-artesa.png',
    description: '',
    dateAdded: '2026-10-30',
  },
  {
    id: 'buque-floral',
    title: 'Buquê Floral Delicado',
    category: 'ELEMENTOS & CLIPARTS',
    format: 'PNG',
    url: '/assets/drive/buque-floral.png',
    description: '',
    dateAdded: '2026-10-30',
  },
  {
    id: 'moldura-guirlanda',
    title: 'Moldura Guirlanda Floral',
    category: 'ELEMENTOS & CLIPARTS',
    format: 'PNG',
    url: '/assets/drive/moldura-guirlanda.png',
    description: '',
    dateAdded: '2026-10-30',
  },
  {
    id: 'coracao-maes',
    title: 'Coração Floral Especial Dia das Mães',
    category: 'ELEMENTOS & CLIPARTS',
    format: 'PNG',
    url: '/assets/drive/coracao-maes.png',
    description: '',
    dateAdded: '2026-10-31',
  },
  {
    id: 'professor-maca',
    title: 'Maçã & Lápis Especial Professores',
    category: 'FRASES PARA PROFESSORES',
    format: 'PNG',
    url: '/assets/drive/professor-maca.png',
    description: '',
    dateAdded: '2026-10-31',
  },
  {
    id: 'arvore-natal',
    title: 'Árvore de Natal Ilustrada',
    category: 'ELEMENTOS & CLIPARTS',
    format: 'PNG',
    url: '/assets/drive/arvore-natal.png',
    description: '',
    dateAdded: '2026-11-01',
  },
  {
    id: 'pomba-paz',
    title: 'Pomba da Paz Sacra & Delicada',
    category: 'ELEMENTOS & CLIPARTS',
    format: 'PNG',
    url: '/assets/drive/pomba-paz.png',
    description: '',
    dateAdded: '2026-11-01',
  },
  {
    id: 'pais-gravata',
    title: 'Gravata Estilizada Dia dos Pais',
    category: 'ELEMENTOS & CLIPARTS',
    format: 'PNG',
    url: '/assets/drive/pais-gravata.png',
    description: '',
    dateAdded: '2026-11-01',
  },
  {
    id: 'papel-floral-rosa',
    title: 'Papel Floral Rosa Romântico',
    category: 'PAPÉIS FLORAIS',
    format: 'JPG',
    url: '/assets/drive/papel-floral-rosa.jpg',
    description: '',
    dateAdded: '2026-10-30',
  },
  {
    id: 'papel-margaridas',
    title: 'Papel Digital Margaridas Amarelas',
    category: 'PAPÉIS FLORAIS',
    format: 'JPG',
    url: '/assets/drive/papel-margaridas.jpg',
    description: '',
    dateAdded: '2026-10-31',
  },
  {
    id: 'papel-poa-lilas',
    title: 'Papel Poá Lilás Candy',
    category: 'PAPÉIS POÁ',
    format: 'JPG',
    url: '/assets/drive/papel-poa-lilas.jpg',
    description: '',
    dateAdded: '2026-10-30',
  },
  {
    id: 'papel-xadrez-rosa',
    title: 'Papel Xadrez Rosa Charmoso',
    category: 'PAPÉIS QUADRICULADOS & XADREZ',
    format: 'JPG',
    url: '/assets/drive/papel-xadrez-rosa.jpg',
    description: '',
    dateAdded: '2026-10-30',
  },
  {
    id: 'papel-xadrez-lilas',
    title: 'Papel Xadrez Lilás Delicado',
    category: 'PAPÉIS QUADRICULADOS & XADREZ',
    format: 'JPG',
    url: '/assets/drive/papel-xadrez-lilas.jpg',
    description: '',
    dateAdded: '2026-10-31',
  },
  {
    id: 'papel-estrelas',
    title: 'Papel Estrelas & Textura Mágica',
    category: 'PAPÉIS LISTRADOS & TEXTURAS',
    format: 'JPG',
    url: '/assets/drive/papel-estrelas.jpg',
    description: '',
    dateAdded: '2026-10-31',
  },
  {
    id: 'papel-nuvens',
    title: 'Papel Digital Nuvens Infantil',
    category: 'PAPÉIS LISTRADOS & TEXTURAS',
    format: 'JPG',
    url: '/assets/drive/papel-nuvens.jpg',
    description: '',
    dateAdded: '2026-11-01',
  },
  {
    id: 'papel-natalino',
    title: 'Papel Digital Ramos Natalinos',
    category: 'PAPÉIS LISTRADOS & TEXTURAS',
    format: 'JPG',
    url: '/assets/drive/papel-natalino.jpg',
    description: '',
    dateAdded: '2026-11-01',
  },
];

// Helper para sanitizar e deduplicar itens sem arquivos de teste ou repetidos
function cleanAndDeduplicateItems(items: DriveItem[]): DriveItem[] {
  const seenTitles = new Set<string>();
  const seenUrls = new Set<string>();
  const cleanList: DriveItem[] = [];

  for (const item of items) {
    if (!item.url) continue;
    // Remove links externos do Unsplash, fotos de mockups ou capas de teste de caneca
    if (
      item.url.includes('unsplash.com') ||
      item.url.includes('coruja_feed') ||
      (item.url.includes('corujinha') && item.url.endsWith('.jpg')) ||
      item.url.includes('arte-caneca-floral') ||
      item.url.includes('arte-caneca-professora') ||
      item.id === 'arte-caneca-floral' ||
      item.id === 'arte-caneca-professora'
    ) {
      continue;
    }

    let cleanTitle = (item.title || '').trim();
    if (
      cleanTitle === 'figurinha 001 (3)' ||
      cleanTitle === 'figurinha 001' ||
      cleanTitle === '3' ||
      cleanTitle.toLowerCase() === 'teste' ||
      cleanTitle.toLowerCase() === 'test'
    ) {
      continue;
    }

    const key = cleanTitle.toLowerCase();
    const urlKey = item.url.trim();

    if (seenTitles.has(key) || seenUrls.has(urlKey)) {
      continue; // Evita nomes repetidos e URLs duplicadas
    }

    seenTitles.add(key);
    seenUrls.add(urlKey);

    const desc = item.description === 'Arquivo disponivel no Drive do cliente.' ? '' : (item.description || '');

    cleanList.push({
      ...item,
      title: cleanTitle,
      description: desc,
      category: canonicalCategory(item.category),
    });
  }

  if (cleanList.length < 5) {
    return DEFAULT_DRIVE_ITEMS;
  }

  return cleanList;
}

export function getDriveItems(): DriveItem[] {
  if (typeof window === 'undefined') return DEFAULT_DRIVE_ITEMS;
  try {
    // Purga storage legados com dados de teste
    for (const legacyKey of LEGACY_STORAGE_KEYS) {
      try { localStorage.removeItem(legacyKey); } catch {}
    }

    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initialClean = cleanAndDeduplicateItems(DEFAULT_DRIVE_ITEMS);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initialClean));
      return initialClean;
    }

    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const cleaned = cleanAndDeduplicateItems(parsed);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
      return cleaned;
    }
    return DEFAULT_DRIVE_ITEMS;
  } catch {
    return DEFAULT_DRIVE_ITEMS;
  }
}

export function saveDriveItems(items: DriveItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanItems = items.map((it) => ({
      ...it,
      category: canonicalCategory(it.category),
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanItems));
    window.dispatchEvent(new Event('wisemagic_drive_updated'));
  } catch (e) {
    console.error('Erro ao salvar no Drive:', e);
  }
}

export function addDriveItem(item: Omit<DriveItem, 'id' | 'dateAdded'>): DriveItem {
  const current = getDriveItems();
  const newItem: DriveItem = {
    ...item,
    category: canonicalCategory(item.category),
    id: `item-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    dateAdded: new Date().toISOString().split('T')[0],
  };
  const updated = [newItem, ...current];
  saveDriveItems(updated);
  return newItem;
}

export function removeDriveItem(id: string): void {
  const current = getDriveItems();
  const updated = current.filter((it) => it.id !== id);
  saveDriveItems(updated);
}

export function getDriveCategories(): { name: string; count: number }[] {
  const items = getDriveItems();
  const countsMap = new Map<string, number>();

  // Initialize known fixed categories in exact order
  for (const cat of FIXED_CATEGORIES) {
    if (cat !== 'Tudo') {
      countsMap.set(cat, 0);
    }
  }

  // Count items with canonical names
  for (const item of items) {
    const cat = canonicalCategory(item.category);
    countsMap.set(cat, (countsMap.get(cat) || 0) + 1);
  }

  const result: { name: string; count: number }[] = [
    { name: 'Tudo', count: items.length },
  ];

  for (const [name, count] of countsMap.entries()) {
    result.push({ name, count });
  }

  return result;
}
