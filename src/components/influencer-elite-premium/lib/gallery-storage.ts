/**
 * Galeria do Influencer Elite Premium — guardada no navegador.
 *
 * Separada por conta: a chave do histórico e o banco de imagens levam o
 * e-mail da conta logada, então a galeria de uma cliente nunca aparece na
 * conta de outra. Sem e-mail (não deveria acontecer, o app só abre logado),
 * usa a chave 'anon'.
 */

function safeKey(email?: string | null): string {
  const clean = (email ?? '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  return clean || 'anon';
}

function dbName(userKey: string): string {
  return `InfluencerElitePremiumDB_${userKey}`;
}

function historyKey(userKey: string): string {
  return `influencer_elite_premium_history_${userKey}`;
}

const STORE = 'images';

function openDB(userKey: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName(userKey), 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveImage(userKey: string, id: string, dataUrl: string): Promise<boolean> {
  try {
    const db = await openDB(userKey);
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(dataUrl, id);
    return await new Promise((resolve) => {
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function getImage(userKey: string, id: string): Promise<string | null> {
  try {
    const db = await openDB(userKey);
    const tx = db.transaction(STORE, 'readonly');
    const req = tx.objectStore(STORE).get(id);
    return await new Promise((resolve) => {
      req.onsuccess = () => resolve((req.result as string) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function deleteImage(userKey: string, id: string): Promise<void> {
  try {
    const db = await openDB(userKey);
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).delete(id);
  } catch {
    /* ignore */
  }
}

export type HistoryItem = {
  id: string;
  prompt: string;
  variation: string;
  ratio: string;
  thumbnail: string;
  createdAt: number;
};

/** Chave de armazenamento da conta (e-mail limpo). Exposta para o app montar a galeria. */
export function storageKeyFor(email?: string | null): string {
  return safeKey(email);
}

export function loadHistory(userKey: string): HistoryItem[] {
  try {
    const raw = localStorage.getItem(historyKey(userKey));
    return raw ? (JSON.parse(raw) as HistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function persistHistory(userKey: string, items: HistoryItem[]) {
  try {
    localStorage.setItem(historyKey(userKey), JSON.stringify(items));
  } catch {
    /* quota */
  }
}
