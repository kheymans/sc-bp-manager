// Single source of truth for BP Manager's data shapes.
// Reference data (data/<version>/blueprints.json) is produced by scripts/data-update.mjs from the
// Star Citizen Wiki API; user additions/fixes live in data/user-overrides.json and are merged on top.

/** One quality segment: [qMin, qMax, valueAtQMin, valueAtQMax], linear inside the segment. */
export type QualitySegment = [number, number, number, number];

/**
 * How one material slot's quality changes one stat.
 * mode "mul": value is a multiplier on the stock stat (1.0 = stock).
 * mode "add": value is added to the stock stat (e.g. power pips -3..+3).
 * segs null: the game files name the stat but publish no range → shown as unknown, never guessed.
 */
export type StatModifier = {
  key: string; // property key, e.g. "armor_damagemitigation"
  label: string; // "Damage Mitigation"
  better: "higher" | "lower" | "neutral" | string | null;
  mode: "mul" | "add";
  segs: QualitySegment[] | null;
};

/** One ingredient slot of a blueprint (e.g. "Protective Sheathing" ← Tungsten 6 cSCU). */
export type Slot = {
  name: string;
  material: string;
  kind: "resource" | "item" | string | null; // resource = measured in SCU, item = counted
  scu: number | null;
  qty: number | null;
  minQ: number | null;
  mods: StatModifier[];
};

/** A stock stat of the crafted item (from the item record). */
export type BaseStat = { key: string; label: string; value: number; unit: string; dp: number };

export type Mission = { title: string; chance: number | null; scope: string | null };

export type Blueprint = {
  id: string; // wiki uuid, or "custom:<slug>" for user-added blueprints
  key: string;
  name: string;
  type: string; // game item type, e.g. "Arms (Armor)", "Cooler"
  subType: string | null;
  grade: string | null; // tier
  size: number | null;
  manufacturer: string | null;
  image: string | null;
  craftSec: number | null;
  default: boolean; // every player starts with it
  slots: Slot[];
  stats: BaseStat[];
  dismantle: { name: string; scu: number | null }[];
  missions: Mission[];
  url: string | null;
  custom?: boolean; // came from user-overrides.json
};

export type RefSource = {
  name: string;
  url: string;
  docs: string;
  gameVersion: string | null;
  fetchedAt: string;
  note: string;
};

export type RefData = { source: RefSource; blueprints: Blueprint[] };

/** data/user-overrides.json: merged on top of the reference data, never touched by data:update. */
export type UserOverrides = {
  blueprints?: Blueprint[]; // new blueprints (or full replacements, matched by id)
  patch?: Record<string, Partial<Blueprint>>; // field fixes by blueprint id
  hide?: string[]; // blueprint ids to drop
};

/** A material, derived from the slots that use it. */
export type Material = {
  name: string;
  kind: string | null;
  uses: { blueprintId: string; slot: string; scu: number | null; qty: number | null; affects: string[] }[];
};

/** Combined effect of all slots on one stat at the chosen qualities (see core/quality.ts). */
export type StatEffect = {
  key: string;
  label: string;
  better: string | null;
  known: boolean; // at least one affecting slot has a published range
  partial: boolean; // some affecting slot has no published range (its part is left out)
  multiplier: number; // product of all "mul" modifiers (1 = none)
  add: number; // sum of all "add" modifiers (0 = none)
  slots: string[];
  base: BaseStat | null;
  enhanced: number | null; // base * multiplier + add, when the base is known
};

// ---- User state (persisted in <userData>/bp-database.json) ----

export type EntrySource = "log" | "manual" | "ocr";

export type OwnedEntry = {
  id: string;
  name: string;
  owned: boolean;
  wanted?: boolean;
  sources: EntrySource[];
  firstSeen?: string | null; // ISO UTC
  logName?: string | null; // name exactly as the game log shows it
  note?: string;
};

/** One event extracted from the game log by a parser in features/logs/parsers. */
export type LogEvent = {
  type: string; // parser id, e.g. "blueprint-received"
  at: string; // ISO UTC timestamp from the log line
  name: string;
  file: string;
  data?: Record<string, unknown>;
};

export type ScanResult = {
  at: string;
  files: number;
  events: number;
  added: string[];
  unmatched: string[];
  error?: string;
  auto?: boolean;
  ms?: number;
};
