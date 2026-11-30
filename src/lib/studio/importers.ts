import { addAssetFromBlob, isImageFile } from "./assets";
import { kitsDb } from "./db";
import { uid } from "./id";
import type { Kit, StoredAsset } from "./types";

export async function importImageFiles(files: FileList | File[]): Promise<StoredAsset[]> {
  const out: StoredAsset[] = [];
  for (const f of Array.from(files)) {
    if (!f.type.startsWith("image/") && !isImageFile(f.name)) continue;
    try {
      out.push(await addAssetFromBlob(f, f.name.replace(/\.[^.]+$/, "")));
    } catch {
      /* skip unreadable */
    }
  }
  return out;
}

const mimeFor = (name: string) =>
  /\.png$/i.test(name) ? "image/png" : /\.webp$/i.test(name) ? "image/webp" : "image/jpeg";

/** Imports images and ZIP files; each ZIP becomes its own kit, loose images go into one kit. */
export async function importKitFiles(
  files: FileList | File[],
  looseKitName: string,
): Promise<Kit[]> {
  const kits: Kit[] = [];
  const loose: string[] = [];
  for (const f of Array.from(files)) {
    if (/\.zip$/i.test(f.name) || f.type.includes("zip")) {
      const { default: JSZip } = await import("jszip");
      const zip = await JSZip.loadAsync(f);
      const ids: string[] = [];
      const entries = Object.values(zip.files).filter(
        (e) =>
          !e.dir &&
          isImageFile(e.name) &&
          !e.name.startsWith("__MACOSX") &&
          !e.name.split("/").pop()!.startsWith("."),
      );
      entries.sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
      for (const e of entries) {
        const blob = new Blob([await e.async("arraybuffer")], { type: mimeFor(e.name) });
        try {
          const a = await addAssetFromBlob(
            blob,
            e.name
              .split("/")
              .pop()!
              .replace(/\.[^.]+$/, ""),
          );
          ids.push(a.id);
        } catch {
          /* skip */
        }
      }
      if (ids.length) {
        const kit: Kit = {
          id: uid("kit"),
          name: f.name.replace(/\.zip$/i, ""),
          favorite: false,
          assetIds: ids,
          createdAt: Date.now(),
        };
        await kitsDb.put(kit);
        kits.push(kit);
      }
    } else {
      const [a] = await importImageFiles([f]);
      if (a) loose.push(a.id);
    }
  }
  if (loose.length) {
    const kit: Kit = {
      id: uid("kit"),
      name: looseKitName,
      favorite: false,
      assetIds: loose,
      createdAt: Date.now(),
    };
    await kitsDb.put(kit);
    kits.push(kit);
  }
  return kits;
}

export async function importImageUrl(url: string): Promise<StoredAsset> {
  const res = await fetch(url, { mode: "cors" });
  if (!res.ok) throw new Error("Não foi possível baixar a imagem.");
  const blob = await res.blob();
  if (!blob.type.startsWith("image/")) throw new Error("O link não é de uma imagem.");
  return addAssetFromBlob(
    blob,
    url
      .split("/")
      .pop()
      ?.split("?")[0]
      ?.replace(/\.[^.]+$/, "") || "Imagem",
  );
}
