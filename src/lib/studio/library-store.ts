import { create } from "zustand";
import { kitsDb, templatesDb } from "./db";
import { buildTemplatesFromVectorParts } from "./vector-import";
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
    let cleanStored = await templatesDb.list();
    // Migração: gabaritos criados pelo "Enviar molde" com várias partes juntas
    // numa prancheta só (ex.: capa de vacina de 108 × 25 cm com 6 peças) se
    // dividem sozinhos em um gabarito por parte, dentro da pasta com o nome
    // do molde — sem a artesã precisar apagar nada nem enviar de novo.
    // Só divide gabarito enviado (categoria "Personalizados", id tpl-...)
    // com mais de uma parte e com desenho em todas as partes; moldes prontos
    // de várias partes (ex.: caixa com tampa e fundo juntos) não são tocados.
    const juntos = cleanStored.filter(
      (t) => t.category === "Personalizados" && t.id.startsWith("tpl-") && t.parts.length > 1 && t.parts.every((p) => p.d),
    );
    for (const t of juntos) {
      const split = buildTemplatesFromVectorParts(
        t.name,
        t.parts.map((p) => ({
          name: p.name,
          outline: {
            d: p.d ?? "",
            guideD: p.guideD,
            vb: p.vb,
            aspect: p.vb[3] ? p.vb[2] / p.vb[3] : 1,
            realWcm: p.w / 10,
            realHcm: p.h / 10,
          },
          wMm: p.w,
          hMm: p.h,
        })),
      );
      for (const nt of split) await templatesDb.put(nt);
      await templatesDb.delete(t.id);
    }
    if (juntos.length) cleanStored = await templatesDb.list();
    set({ templates: cleanStored });
  },
  refreshKits: async () => {
    // Only the artisan's own kits are listed (no example kit).
    const stored = await kitsDb.list();
    set({ kits: stored.filter((k) => !k.builtin && !k.id.startsWith("builtin:")) });
  },
}));
