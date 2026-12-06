// Pure: total materials for a set of blueprints at chosen qualities and quantities.
import type { Blueprint } from "@/core/schema";
import { formatQty } from "@/core/quality";

export type ShoppingLine = { material: string; kind: string | null; scu: number; qty: number; minQuality: number; usedBy: string[] };

export function shoppingList(items: { blueprint: Blueprint; quantity: number; qualities?: number[] }[]): ShoppingLine[] {
  const map = new Map<string, ShoppingLine>();
  for (const { blueprint, quantity, qualities } of items) {
    blueprint.slots.forEach((s, i) => {
      const q = qualities?.[i] ?? 500;
      const k = `${s.material}@${q}`;
      const line = map.get(k) ?? { material: s.material, kind: s.kind, scu: 0, qty: 0, minQuality: q, usedBy: [] };
      line.scu += (s.scu ?? 0) * quantity;
      line.qty += (s.qty ?? 0) * quantity;
      if (!line.usedBy.includes(blueprint.name)) line.usedBy.push(blueprint.name);
      map.set(k, line);
    });
  }
  return [...map.values()].sort((a, b) => a.material.localeCompare(b.material) || b.minQuality - a.minQuality);
}

export function shoppingText(lines: ShoppingLine[], title: string): string {
  const rows = lines.map((l) => {
    const amount = l.scu ? formatQty({ scu: l.scu, qty: null }) : formatQty({ scu: null, qty: l.qty });
    return `- ${l.material}: ${amount} @ Q${l.minQuality}+  (${l.usedBy.join(", ")})`;
  });
  return [`${title}`, ...rows].join("\n");
}
