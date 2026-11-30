import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Kit, StoredAsset, StoredFont, StoredProject, Template } from "./types";

interface StudioDB extends DBSchema {
  projects: { key: string; value: StoredProject };
  assets: { key: string; value: StoredAsset };
  kits: { key: string; value: Kit };
  fonts: { key: string; value: StoredFont };
  templates: { key: string; value: Template };
}

let dbp: Promise<IDBPDatabase<StudioDB>> | null = null;

export function db() {
  if (!dbp) {
    dbp = openDB<StudioDB>("studio-de-moldes", 1, {
      upgrade(d) {
        if (!d.objectStoreNames.contains("projects")) d.createObjectStore("projects", { keyPath: "id" });
        if (!d.objectStoreNames.contains("assets")) d.createObjectStore("assets", { keyPath: "id" });
        if (!d.objectStoreNames.contains("kits")) d.createObjectStore("kits", { keyPath: "id" });
        if (!d.objectStoreNames.contains("fonts")) d.createObjectStore("fonts", { keyPath: "id" });
        if (!d.objectStoreNames.contains("templates")) d.createObjectStore("templates", { keyPath: "id" });
      },
      blocked() {
        dbp = null;
      },
      blocking() {
        dbp = null;
      },
      terminated() {
        dbp = null;
      }
    }).catch((err) => {
      dbp = null;
      throw err;
    });
  }
  return dbp;
}

async function safeDbCall<T>(fn: (database: IDBPDatabase<StudioDB>) => Promise<T>): Promise<T> {
  try {
    const database = await db();
    return await fn(database);
  } catch (error) {
    // Reset dbp on connection closing error so next call reopens successfully
    dbp = null;
    const database = await db();
    return await fn(database);
  }
}

export const projectsDb = {
  async list(): Promise<StoredProject[]> {
    return safeDbCall(async (database) => {
      const all = await database.getAll("projects");
      return all.sort((a, b) => b.updatedAt - a.updatedAt);
    });
  },
  async get(id: string) {
    return safeDbCall(async (database) => {
      return database.get("projects", id);
    });
  },
  async put(p: StoredProject) {
    return safeDbCall(async (database) => {
      await database.put("projects", p);
    });
  },
  async delete(id: string) {
    return safeDbCall(async (database) => {
      await database.delete("projects", id);
    });
  },
};

export const assetsDb = {
  async get(id: string) {
    return safeDbCall(async (database) => {
      return database.get("assets", id);
    });
  },
  async put(a: StoredAsset) {
    return safeDbCall(async (database) => {
      await database.put("assets", a);
    });
  },
  async delete(id: string) {
    return safeDbCall(async (database) => {
      await database.delete("assets", id);
    });
  },
};

export const kitsDb = {
  async list(): Promise<Kit[]> {
    return safeDbCall(async (database) => {
      const all = await database.getAll("kits");
      return all.sort((a, b) => b.createdAt - a.createdAt);
    });
  },
  async put(k: Kit) {
    return safeDbCall(async (database) => {
      await database.put("kits", k);
    });
  },
  async delete(id: string) {
    return safeDbCall(async (database) => {
      await database.delete("kits", id);
    });
  },
};

export const fontsDb = {
  async list(): Promise<StoredFont[]> {
    return safeDbCall(async (database) => {
      return database.getAll("fonts");
    });
  },
  async put(f: StoredFont) {
    return safeDbCall(async (database) => {
      await database.put("fonts", f);
    });
  },
  async delete(id: string) {
    return safeDbCall(async (database) => {
      await database.delete("fonts", id);
    });
  },
};

export const templatesDb = {
  async list(): Promise<Template[]> {
    return safeDbCall(async (database) => {
      const all = await database.getAll("templates");
      return all.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    });
  },
  async put(t: Template) {
    return safeDbCall(async (database) => {
      await database.put("templates", t);
    });
  },
  async delete(id: string) {
    return safeDbCall(async (database) => {
      await database.delete("templates", id);
    });
  },
};
