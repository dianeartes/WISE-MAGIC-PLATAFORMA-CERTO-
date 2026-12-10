import { create } from "zustand";
import { kitsDb, templatesDb } from "./db";
import { api as studioApi, toServerTemplate } from "./api";
import { ACCOUNT_EMAIL_KEY } from "../space-client";
import { buildTemplatesFromVectorParts, deriveMoldName, fixGenericPecaNames } from "./vector-import";
import type { Kit, Template } from "./types";

interface LibraryState {
  templates: Template[];
  kits: Kit[];
  loaded: boolean;
  /** E-mail da conta para a qual os gabaritos foram carregados (troca de conta recarrega). */
  loadedFor: string | null;
  load: () => Promise<void>;
  refreshTemplates: () => Promise<void>;
  refreshKits: () => Promise<void>;
}

function readAccountEmail(): string | null {
  try {
    return localStorage.getItem(ACCOUNT_EMAIL_KEY);
  } catch {
    return null;
  }
}

/** Chave da importação única, uma por conta: cada conta importa os gabaritos dela uma só vez. */
function migratedKey(email: string | null): string | null {
  if (!email) return null;
  return `studio-moldes-server-migrated-v1:${email.toLowerCase()}`;
}

export const useLibrary = create<LibraryState>((set, get) => ({
  templates: [],
  kits: [],
  loaded: false,
  loadedFor: null,
  load: async () => {
    // Troca de conta no mesmo navegador: os gabaritos da conta anterior
    // não podem aparecer para a nova — limpa e recarrega do servidor.
    const email = readAccountEmail();
    if (get().loaded && get().loadedFor === email) return;
    if (get().loaded) set({ templates: [], loaded: false, loadedFor: null });
    await Promise.all([get().refreshTemplates(), get().refreshKits()]);
    set({ loaded: true, loadedFor: email });
  },
  refreshTemplates: async () => {
    // 1) Limpeza e migração LOCAL antiga (PRs #72/#74/#75): roda sobre o
    // IndexedDB antes de importar, para o servidor receber os dados já
    // certos (108 cm dividido, "Peça" renomeado). Depois da importação o
    // navegador local fica parado — o servidor é a fonte da verdade.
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
    // 2) Importação única para o servidor (uma vez por conta): os moldes
    // que estavam só neste navegador vão para o servidor — os da dona para
    // o compartilhado (aparecem para todas as contas, em qualquer aparelho)
    // e os da cliente só para o arquivo dela. O servidor carimba o dono a
    // partir da sessão e não duplica quem já existe lá.
    const key = migratedKey(readAccountEmail());
    if (key) {
      let migrated = false;
      try {
        migrated = localStorage.getItem(key) === "1";
      } catch {
        migrated = false;
      }
      if (!migrated) {
        try {
          if (cleanStored.length > 0) {
            await studioApi.importTemplates({ templates: cleanStored.map(toServerTemplate) });
          }
          try {
            localStorage.setItem(key, "1");
          } catch {
            // Sem localStorage, tenta de novo na próxima abertura.
          }
        } catch (err) {
          // Sem servidor ou sem sessão: não mostra nada (fail closed) — os
          // gabaritos continuam guardados no navegador e a importação tenta
          // de novo na próxima abertura.
          console.error("Estúdio de Moldes: não foi possível falar com o servidor.", err);
          set({ templates: [] });
          return;
        }
      }
    }
    // 3) Lista do servidor (fonte da verdade): os meus gabaritos + os
    // publicados pela dona. Se falhar, não mostra nada (fail closed).
    try {
      const { templates } = await studioApi.listTemplates({});
      // O `shape` da resposta vem como desconhecido (o servidor não valida
      // o formato paramétrico) — o dado é um gabarito válido, guardado
      // igual ao que o cliente mandou.
      set({ templates: templates as unknown as Template[] });
    } catch (err) {
      console.error("Estúdio de Moldes: não foi possível listar os gabaritos.", err);
      set({ templates: [] });
    }
  },
  refreshKits: async () => {
    // Only the artisan's own kits are listed (no example kit).
    const stored = await kitsDb.list();
    set({ kits: stored.filter((k) => !k.builtin && !k.id.startsWith("builtin:")) });
  },
}));
