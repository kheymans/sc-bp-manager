import type { StateCreator } from "zustand";
import type { Blueprint, EntrySource, OwnedEntry } from "@/core/schema";
import { matchName, normName, type NameIndex } from "@/core/match";
import type { UserState } from "@/core/userStore";

// Owned / wanted / notes per blueprint. Keyed by blueprint id ("custom:<slug>" when not in the data).
export type BlueprintsSlice = {
  entries: Record<string, OwnedEntry>;
  setOwned: (id: string, name: string, owned: boolean, source?: EntrySource) => void;
  toggleWanted: (id: string, name: string) => void;
  setNote: (id: string, name: string, note: string) => void;
  removeEntry: (id: string) => void;
  addByName: (index: NameIndex, name: string) => { id: string; matched: boolean };
  linkCustom: (customId: string, target: Blueprint) => void;
};

export const customId = (name: string) => `custom:${normName(name).replace(/ /g, "-")}`;
export const withSource = (e: OwnedEntry | undefined, s: EntrySource): EntrySource[] =>
  !e ? [s] : e.sources.includes(s) ? e.sources : [...e.sources, s];

export const createBlueprintsSlice: StateCreator<UserState, [], [], BlueprintsSlice> = (set, get) => ({
  entries: {},
  setOwned: (id, name, owned, source = "manual") =>
    set((s) => {
      const cur = s.entries[id];
      const base: OwnedEntry = cur ?? { id, name, owned, sources: [] };
      return {
        entries: {
          ...s.entries,
          [id]: {
            ...base,
            owned,
            wanted: owned ? false : base.wanted, // owning it takes it off the wanted list
            sources: owned ? withSource(base, source) : base.sources,
            firstSeen: base.firstSeen ?? (owned ? new Date().toISOString() : null),
          },
        },
      };
    }),
  toggleWanted: (id, name) =>
    set((s) => {
      const cur = s.entries[id] ?? { id, name, owned: false, sources: [] };
      return { entries: { ...s.entries, [id]: { ...cur, wanted: !cur.wanted } } };
    }),
  setNote: (id, name, note) =>
    set((s) => {
      const cur = s.entries[id] ?? { id, name, owned: false, sources: [] };
      return { entries: { ...s.entries, [id]: { ...cur, note } } };
    }),
  removeEntry: (id) =>
    set((s) => {
      const entries = { ...s.entries };
      delete entries[id];
      return { entries };
    }),
  addByName: (index, name) => {
    const m = matchName(index, name, 1)[0];
    if (m && m.score >= 0.9) {
      get().setOwned(m.blueprint.id, m.blueprint.name, true);
      return { id: m.blueprint.id, matched: true };
    }
    const id = customId(name);
    get().setOwned(id, name.trim(), true);
    return { id, matched: false };
  },
  linkCustom: (cid, target) =>
    set((s) => {
      const c = s.entries[cid];
      if (!c) return s;
      const entries = { ...s.entries };
      delete entries[cid];
      const cur = entries[target.id] ?? { id: target.id, name: target.name, owned: false, sources: [] };
      entries[target.id] = {
        ...cur,
        owned: cur.owned || c.owned,
        wanted: !(cur.owned || c.owned) && (cur.wanted || c.wanted),
        sources: [...new Set([...cur.sources, ...c.sources])],
        firstSeen: cur.firstSeen ?? c.firstSeen,
        logName: cur.logName ?? c.logName,
        note: cur.note ?? c.note,
      };
      return { entries };
    }),
});

/** Owned = the user's entry says so, or every player starts with it. */
export function isOwned(entries: Record<string, OwnedEntry>, b: Blueprint): boolean {
  return Boolean(entries[b.id]?.owned) || b.default;
}
