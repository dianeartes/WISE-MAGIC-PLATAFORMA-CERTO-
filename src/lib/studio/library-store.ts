import { create } from "zustand";
import { kitsDb, templatesDb } from "./db";
import { buildTemplatesFromVectorParts, deriveMoldName, fixGenericPecaNames } from "./vector-import";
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
    // Só divide gabarito enviado (categoria "Personalizados", id "tpl_..."
    // — o uid gera com underline, não com hífen —) com mais de uma parte e
    // com desenho em todas as partes; moldes prontos de várias partes
    // (ex.: caixa com tampa e fundo juntos) não são tocados. Parte sem
    // desenho não divide: o gabarito fica como está, sem perder nada.
    const juntos = cleanStored.filter(
      (t) => t.category === "Personalizados" && t.id.startsWith("tpl") && t.parts.length > 1 && t.parts.every((p) => p.d),
    );
    for (const t of juntos) {
      // O nome do molde vem das palavras em comum nas partes (ex.: "Capa de
      // Vacina") — o nome do gabarito antigo pode ser o nome de uma parte só
      // ("PARTE DO MEIO CAPA DE VACINA"). Sem palavra em comum, usa o nome
      // do gabarito antigo como nome do molde.
      const moldName = deriveMoldName(t.parts.map((p) => p.name)) ?? t.name;
      const split = buildTemplatesFromVectorParts(
        moldName,
        t.parts.map((p) => {
          const vb: [number, number, number, number] = p.vb ?? [0, 0, p.w, p.h];
          return {
            name: p.name,
            outline: {
              d: p.d ?? "",
              guideD: p.guideD,
              vb,
              aspect: vb[3] ? vb[2] / vb[3] : p.w / Math.max(p.h, 1),
              realWcm: p.w / 10,
              realHcm: p.h / 10,
            },
            wMm: p.w,
            hMm: p.h,
          };
        }),
      );
      for (const nt of split) await templatesDb.put(nt);
      await templatesDb.delete(t.id);
    }
    if (juntos.length) cleanStored = await templatesDb.list();
    // Renomeia o genérico "Peça" (nome do gabarito e/ou pasta) para o nome
    // real do molde — cobre o outro envio da Capa de Vacina que ficou com
    // o nome "PEÇA" (ex.: o corpo 35×25 enviado sozinho) e a pasta "Peça"
    // da divisão do 108 cm. Roda a cada carregamento, mas depois da
    // primeira vez não há mais nada genérico para renomear. Os cartões
    // "Peça 1..6" NÃO mudam aqui: o nome real de cada parte se perdeu no
    // envio antigo e só a artesã sabe qual é qual (lápis em "Meus
    // gabaritos").
    let renamed = false;
    for (const t of cleanStored) {
      const fixed = fixGenericPecaNames(t);
      if (fixed.name !== t.name || fixed.category !== t.category) {
        await templatesDb.put({ ...t, ...fixed });
        renamed = true;
      }
    }
    if (renamed) cleanStored = await templatesDb.list();
    set({ templates: cleanStored });
  },
  refreshKits: async () => {
    // Only the artisan's own kits are listed (no example kit).
    const stored = await kitsDb.list();
    set({ kits: stored.filter((k) => !k.builtin && !k.id.startsWith("builtin:")) });
  },
}));
