import type { StateStorage } from "zustand/middleware";

// Desktop app: <userData>/bp-database.json through the Electron preload API.
// Browser (next dev): localStorage.
type DbApi = { dbLoad?: () => Promise<string | null>; dbSave?: (json: string) => Promise<boolean> };
const api = (): DbApi | undefined =>
  typeof window === "undefined" ? undefined : (window as unknown as { electronAPI?: DbApi }).electronAPI;

export const fileStorage: StateStorage = {
  getItem: async (name) => {
    const a = api();
    if (a?.dbLoad) return (await a.dbLoad()) ?? null;
    return typeof localStorage === "undefined" ? null : localStorage.getItem(name);
  },
  setItem: async (name, value) => {
    const a = api();
    if (a?.dbSave) {
      await a.dbSave(value);
      return;
    }
    if (typeof localStorage !== "undefined") localStorage.setItem(name, value);
  },
  removeItem: async (name) => {
    if (typeof localStorage !== "undefined") localStorage.removeItem(name);
  },
};
