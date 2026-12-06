// UI state (not persisted except where noted): active tab, selection, filters, chosen qualities.
import { create } from "zustand";

export type SortMode = "name" | "tier" | "recent";

type UiState = {
  tab: string; // registry id (app/registry.tsx)
  selectedId: string | null;
  search: string;
  groups: string[]; // active group filters (empty = all)
  show: { owned: boolean; missing: boolean; wanted: boolean };
  size: number | null;
  sort: SortMode;
  page: number;
  material: string | null; // materials tab selection / blueprint filter by material
  showMine: boolean; // materials tab: show "Where to mine this material"
  qualities: Record<string, number[]>; // per blueprint id, per slot
  quantity: number;
  setTab: (tab: string) => void;
  select: (id: string | null) => void;
  setSearch: (q: string) => void;
  toggleGroup: (g: string) => void;
  toggleShow: (k: keyof UiState["show"]) => void;
  setSize: (s: number | null) => void;
  setSort: (s: SortMode) => void;
  setPage: (p: number) => void;
  setMaterial: (m: string | null) => void;
  setShowMine: (on: boolean) => void;
  clearFilters: () => void;
  setQuality: (id: string, slot: number, q: number, slots: number) => void;
  setAllQualities: (id: string, q: number, slots: number) => void;
  setQuantity: (n: number) => void;
};

export const useUi = create<UiState>()((set) => ({
  tab: "blueprints",
  selectedId: null,
  search: "",
  groups: [],
  show: { owned: true, missing: false, wanted: false },
  size: null,
  sort: "name",
  page: 0,
  material: null,
  showMine: false,
  qualities: {},
  quantity: 1,
  setTab: (tab) => set({ tab }),
  select: (selectedId) => set({ selectedId, quantity: 1 }),
  setSearch: (search) => set({ search, page: 0 }),
  toggleGroup: (g) => set((s) => ({ groups: s.groups.includes(g) ? s.groups.filter((x) => x !== g) : [...s.groups, g], page: 0 })),
  toggleShow: (k) => set((s) => ({ show: { ...s.show, [k]: !s.show[k] }, page: 0 })),
  setSize: (size) => set({ size, page: 0 }),
  setSort: (sort) => set({ sort, page: 0 }),
  setPage: (page) => set({ page }),
  setMaterial: (material) => set({ material, page: 0 }),
  setShowMine: (showMine) => set({ showMine }),
  clearFilters: () => set({ search: "", groups: [], show: { owned: false, missing: false, wanted: false }, size: null, material: null, page: 0 }),
  setQuality: (id, slot, q, slots) =>
    set((s) => {
      const cur = s.qualities[id] ?? Array(slots).fill(500);
      const next = [...cur];
      next[slot] = q;
      return { qualities: { ...s.qualities, [id]: next } };
    }),
  setAllQualities: (id, q, slots) => set((s) => ({ qualities: { ...s.qualities, [id]: Array(slots).fill(q) } })),
  setQuantity: (quantity) => set({ quantity: Math.max(1, Math.min(999, quantity)) }),
}));
