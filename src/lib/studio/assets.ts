import { useSyncExternalStore } from "react";
import { assetsDb } from "./db";
import { uid } from "./id";
import type { StoredAsset } from "./types";
import { BUILTIN_ASSETS } from "./library";

const cache = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<HTMLImageElement | null>>();
const failed = new Set<string>();
const objectUrls = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;

function bump() {
  version++;
  listeners.forEach((l) => l());
}

export function subscribeAssets(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Re-renders a component whenever a new image finishes loading. */
export function useAssetsVersion() {
  return useSyncExternalStore(
    subscribeAssets,
    () => version,
    () => 0,
  );
}

function decode(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Não foi possível abrir a imagem"));
    img.src = url;
  });
}

export function assetUrl(id: string): string | null {
  if (BUILTIN_ASSETS[id]) return BUILTIN_ASSETS[id].url;
  return objectUrls.get(id) ?? null;
}

export function loadImage(id: string): Promise<HTMLImageElement | null> {
  const hit = cache.get(id);
  if (hit) return Promise.resolve(hit);
  if (failed.has(id)) return Promise.resolve(null);
  const p = pending.get(id);
  if (p) return p;
  const job = (async () => {
    try {
      let url = BUILTIN_ASSETS[id]?.url;
      if (!url) {
        const rec = await assetsDb.get(id);
        if (!rec) throw new Error("missing");
        url = URL.createObjectURL(rec.blob);
        objectUrls.set(id, url);
      }
      const img = await decode(url);
      cache.set(id, img);
      bump();
      return img;
    } catch {
      failed.add(id);
      return null;
    } finally {
      pending.delete(id);
    }
  })();
  pending.set(id, job);
  return job;
}

/** Synchronous accessor for renderers. Starts loading when missing. */
export function getImage(id: string | null | undefined): HTMLImageElement | null {
  if (!id) return null;
  const hit = cache.get(id);
  if (hit) return hit;
  void loadImage(id);
  return null;
}

export async function loadImages(ids: (string | null | undefined)[]) {
  // Tenta de novo as imagens que falharam uma vez: o `failed` era para a
  // sessão inteira, então uma falha passageira ao abrir o projeto fazia
  // a arte nunca mais aparecer até recarregar a página toda.
  for (const id of ids) if (id) failed.delete(id);
  await Promise.all(ids.filter(Boolean).map((id) => loadImage(id!)));
}

export async function addAssetFromBlob(
  blob: Blob,
  name: string,
  id = uid("asset"),
): Promise<StoredAsset> {
  const url = URL.createObjectURL(blob);
  const img = await decode(url);
  const rec: StoredAsset = {
    id,
    blob,
    name,
    type: blob.type || "image/png",
    width: img.naturalWidth,
    height: img.naturalHeight,
    createdAt: Date.now(),
  };
  await assetsDb.put(rec);
  objectUrls.set(id, url);
  cache.set(id, img);
  failed.delete(id);
  bump();
  return rec;
}

export async function getAssetBlob(id: string): Promise<Blob | null> {
  const b = BUILTIN_ASSETS[id];
  if (b) {
    const res = await fetch(b.url);
    return res.blob();
  }
  const rec = await assetsDb.get(id);
  return rec?.blob ?? null;
}

export function assetName(id: string): string {
  return BUILTIN_ASSETS[id]?.name ?? "Imagem";
}

export const isBuiltinAsset = (id: string) => !!BUILTIN_ASSETS[id];

export const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp";
export const isImageFile = (name: string) => /\.(png|jpe?g|webp)$/i.test(name);
