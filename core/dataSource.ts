// Data-source layer: the only place the app reads reference data from.
// reference (data/current.ts → data/<version>/blueprints.json) + data/user-overrides.json → catalog.
import ref, { DATA_VERSION, IMAGE_MANIFEST, MINING } from "../data/current";
import overridesJson from "../data/user-overrides.json";
import type { Blueprint, Material, RefData, UserOverrides } from "./schema.ts";
import { buildIndex } from "./match.ts";

export function mergeOverrides(base: Blueprint[], o: UserOverrides): Blueprint[] {
  const hide = new Set(o.hide ?? []);
  const byId = new Map(base.filter((b) => !hide.has(b.id)).map((b) => [b.id, b]));
  for (const b of o.blueprints ?? []) {
    if (hide.has(b.id)) continue;
    byId.set(b.id, { ...emptyBlueprint(b.id, b.name), ...b, custom: true });
  }
  for (const [id, patch] of Object.entries(o.patch ?? {})) {
    const cur = byId.get(id);
    if (cur) byId.set(id, { ...cur, ...patch });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function emptyBlueprint(id: string, name: string): Blueprint {
  return {
    id, key: id, name, type: "Other", subType: null, grade: null, size: null, manufacturer: null, image: null,
    craftSec: null, default: false, slots: [], stats: [], dismantle: [], missions: [], url: null,
  };
}

export function deriveMaterials(list: Blueprint[]): Material[] {
  const map = new Map<string, Material>();
  for (const b of list) {
    for (const s of b.slots) {
      const m = map.get(s.material) ?? { name: s.material, kind: s.kind, uses: [] };
      m.uses.push({ blueprintId: b.id, slot: s.name, scu: s.scu, qty: s.qty, affects: s.mods.map((x) => x.label) });
      map.set(s.material, m);
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

const REF = ref as unknown as RefData;
export const SOURCE = REF.source;
export const VERSION = DATA_VERSION;
export const BLUEPRINTS: Blueprint[] = mergeOverrides(REF.blueprints, overridesJson as UserOverrides);
export const BY_ID = new Map(BLUEPRINTS.map((b) => [b.id, b]));
export const INDEX = buildIndex(BLUEPRINTS);
export const MATERIALS: Material[] = deriveMaterials(BLUEPRINTS);

// ---- Categories (used by the browser's icon filters and section headers) ----
export type Group = { id: string; label: string; test: (type: string) => boolean };
export const GROUPS: Group[] = [
  { id: "components", label: "Ship Components", test: (t) => /power plant|cooler|shield|radar|quantum drive/i.test(t) },
  { id: "shipweapons", label: "Ship Weapons", test: (t) => /^weapon gun$/i.test(t) },
  { id: "fps", label: "FPS Weapons", test: (t) => /fps weapon/i.test(t) },
  { id: "attachments", label: "Attachments", test: (t) => /weapon attachment/i.test(t) },
  { id: "armor", label: "Armor", test: (t) => /armor|undersuit/i.test(t) },
  { id: "clothing", label: "Clothing", test: (t) => /jacket|shirt|shoes|^legs$/i.test(t) },
  { id: "mining", label: "Mining & Salvage", test: (t) => /mining|salvage|tractor/i.test(t) },
  { id: "other", label: "Other", test: () => true },
];
export const groupOf = (type: string): Group => GROUPS.find((g) => g.test(type)) ?? GROUPS[GROUPS.length - 1];
/** "Arms (Armor)" → "Arms" for sub-section headers. */
export const subLabel = (type: string) => type.replace(/\s*\((armor)\)\s*/i, "").trim();

// ---- Bundled item pictures (build-time, no network at runtime) ----
export type BundledImage = { id: string; file: string; source: string; sourceKind?: string; fallback?: boolean };
export const ITEM_IMAGES = new Map<string, BundledImage>(
  ((IMAGE_MANIFEST as { images?: BundledImage[] }).images ?? []).map((im) => [im.id, im]),
);
export function bundledImage(id: string): string | null {
  const rec = ITEM_IMAGES.get(id);
  return rec ? `items/${VERSION}/${rec.file}` : null;
}

// ---- Mining locations (wiki commodities API, versioned) ----
export type MineLocation = {
  system: string;
  body: string;
  bodyType: string | null;
  parent: string | null;
  occurrence: number | null;
  spawn: number | null;
  methods: string[];
  deposit: string | null;
};
export type MineMaterial = {
  name: string;
  rawName: string | null;
  methods: string[];
  locations: MineLocation[];
};
type MiningFile = {
  source?: string;
  sourceNote?: string;
  counts?: { materials?: number; withLocations?: number; withPercents?: number };
  aliases?: Record<string, string>;
  materials?: Record<string, MineMaterial>;
};
export const MINING_DATA = MINING as MiningFile;
export function miningFor(name: string): MineMaterial | null {
  const key = MINING_DATA.aliases?.[name] || name;
  return MINING_DATA.materials?.[key] ?? null;
}
