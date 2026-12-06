// Pure filtering / grouping for the blueprint browser.
import type { Blueprint, OwnedEntry } from "@/core/schema";
import { groupOf, GROUPS, subLabel } from "@/core/dataSource";
import { normName } from "@/core/match";
import { isOwned } from "@/features/blueprints/slice";

export type Filters = {
  search: string;
  groups: string[];
  show: { owned: boolean; missing: boolean; wanted: boolean };
  size: number | null;
  material: string | null;
  sort: "name" | "tier" | "recent";
};

export function filterBlueprints(list: Blueprint[], entries: Record<string, OwnedEntry>, f: Filters): Blueprint[] {
  const q = normName(f.search);
  const words = q ? q.split(" ") : [];
  const out = list.filter((b) => {
    if (f.groups.length && !f.groups.includes(groupOf(b.type).id)) return false;
    if (f.size != null && b.size !== f.size) return false;
    if (f.material && !b.slots.some((s) => s.material === f.material)) return false;
    const owned = isOwned(entries, b);
    const wanted = Boolean(entries[b.id]?.wanted);
    const anyShow = f.show.owned || f.show.missing || f.show.wanted;
    if (anyShow && !((f.show.owned && owned) || (f.show.missing && !owned) || (f.show.wanted && wanted))) return false;
    if (words.length) {
      const hay = normName(`${b.name} ${b.type} ${b.manufacturer ?? ""} ${b.slots.map((s) => s.material).join(" ")}`);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
  if (f.sort === "tier") out.sort((a, b) => (a.grade ?? "9").localeCompare(b.grade ?? "9") || a.name.localeCompare(b.name));
  else if (f.sort === "recent")
    out.sort((a, b) => (entries[b.id]?.firstSeen ?? "").localeCompare(entries[a.id]?.firstSeen ?? "") || a.name.localeCompare(b.name));
  else out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

export type Section = { id: string; label: string; subs: { label: string; items: Blueprint[] }[]; count: number };

/** Group a page of blueprints into kiosk-style sections (group → item type). */
export function sectionize(list: Blueprint[]): Section[] {
  const sections: Section[] = [];
  for (const g of GROUPS) {
    const items = list.filter((b) => groupOf(b.type).id === g.id);
    if (!items.length) continue;
    const subs = new Map<string, Blueprint[]>();
    for (const b of items) {
      const k = subLabel(b.type);
      subs.set(k, [...(subs.get(k) ?? []), b]);
    }
    sections.push({ id: g.id, label: g.label, count: items.length, subs: [...subs].map(([label, items]) => ({ label, items })) });
  }
  return sections;
}
