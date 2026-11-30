import { create } from "zustand";
import { kitsDb, templatesDb } from "./db";
import type { Kit, Template } from "./types";

interface LibraryState {
  templates: Template[];
  kits: Kit[];
  loaded: boolean;
  load: () => Promise<void>;
  refreshTemplates: () => Promise<void>;
  refreshKits: () => Promise<void>;
}

export const useLibrary = create<LibraryState>((set, get) => ({
  templates: [],
  kits: [],
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    await Promise.all([get().refreshTemplates(), get().refreshKits()]);
    set({ loaded: true });
  },
  refreshTemplates: async () => {
    const stored = await templatesDb.list();
    for (const t of stored) {
      if (t.id.startsWith("custom_mold_") || t.id === "builtin:necessaire-pdf" || t.name.toLowerCase().includes("necessario")) {
        await templatesDb.delete(t.id);
      }
    }
    const cleanStored = await templatesDb.list();
    set({ templates: cleanStored });
  },
  refreshKits: async () => {
    // Only the artisan's own kits are listed (no example kit).
    const stored = await kitsDb.list();
    set({ kits: stored.filter((k) => !k.builtin && !k.id.startsWith("builtin:")) });
  },
}));
