// Pure quality → stat maths. No React, no store: unit-tested in tests/quality.test.mjs.
import type { BaseStat, QualitySegment, Slot, StatEffect, StatModifier } from "./schema.ts";

export const Q_MIN = 0;
export const Q_MAX = 1000;
export const Q_STOCK = 500;
/** Lowest quality ore seen in game (starcitizen.tools/Ore_quality); used for "Worst material". */
export const Q_WORST = 245;
export const Q_BEST = 1000;

/** Value of one modifier at quality q (multiplier for "mul", amount for "add"), or null if unknown. */
export function modifierAt(mod: Pick<StatModifier, "segs">, q: number): number | null {
  const segs = mod.segs;
  if (!segs || segs.length === 0) return null;
  const sorted = [...segs].sort((a, b) => a[0] - b[0]);
  for (const [q0, q1, v0, v1] of sorted) {
    if (q >= q0 && q <= q1) return q1 === q0 ? v1 : v0 + ((q - q0) / (q1 - q0)) * (v1 - v0);
  }
  // Gaps between segments (e.g. 500 → 501) and out of range: use the last segment edge below q.
  if (q < sorted[0][0]) return sorted[0][2];
  let best: number = sorted[0][3];
  for (const s of sorted as QualitySegment[]) if (s[1] <= q) best = s[3];
  return best;
}

const neutral = (mode: StatModifier["mode"]) => (mode === "add" ? 0 : 1);

/**
 * Combine every slot's modifiers into one effect per stat. Slots that change the same stat both
 * apply: multipliers multiply, additive values add. Enhanced = base × multiplier + add.
 * qualities[i] is the quality chosen for slots[i] (defaults to stock 500).
 */
export function statEffects(slots: Slot[], qualities: number[], base: BaseStat[] = []): StatEffect[] {
  const map = new Map<string, StatEffect>();
  slots.forEach((slot, i) => {
    const q = qualities[i] ?? Q_STOCK;
    for (const mod of slot.mods) {
      const k = mod.key || mod.label;
      const e =
        map.get(k) ??
        ({ key: k, label: mod.label, better: mod.better, known: false, partial: false, multiplier: 1, add: 0, slots: [], base: null, enhanced: null } as StatEffect);
      const v = modifierAt(mod, q);
      if (v == null) e.partial = true;
      else {
        e.known = true;
        if (mod.mode === "add") e.add += v;
        else e.multiplier *= v;
      }
      if (!e.slots.includes(slot.name)) e.slots.push(slot.name);
      map.set(k, e);
    }
  });
  // A stat is "unknown" only if no affecting slot publishes a range; otherwise unpublished slots are
  // left out and the effect is flagged partial.
  const effects = [...map.values()];
  for (const e of effects) {
    const b = base.find((s) => s.key === e.key) ?? null;
    e.base = b;
    e.enhanced = b && e.known ? b.value * e.multiplier + e.add : null;
  }
  return effects;
}

/** Statistics table rows: every base stat (like the in-game table) plus effects with no base value. */
export type StatRow = { key: string; label: string; unit: string; dp: number; base: number | null; enhanced: number | null; effect: StatEffect | null };

export function statRows(slots: Slot[], qualities: number[], base: BaseStat[]): StatRow[] {
  const effects = statEffects(slots, qualities, base);
  const rows: StatRow[] = base.map((b) => {
    const effect = effects.find((e) => e.key === b.key) ?? null;
    return { key: b.key, label: b.label, unit: b.unit, dp: b.dp, base: b.value, enhanced: effect ? effect.enhanced : b.value, effect };
  });
  // Derived: DPS follows damage × fire rate (same formula as the stock DPS).
  const dps = rows.find((r) => r.key === "dps");
  if (dps && dps.base != null) {
    const dmg = effects.find((e) => e.key === "weapon_damage");
    const rof = effects.find((e) => e.key === "weapon_firerate");
    if (dmg || rof) {
      const known = (dmg?.known ?? true) && (rof?.known ?? true);
      dps.enhanced = known ? dps.base * (dmg?.multiplier ?? 1) * (rof?.multiplier ?? 1) : null;
    }
  }
  for (const e of effects) {
    if (!rows.some((r) => r.key === e.key)) rows.push({ key: e.key, label: e.label, unit: "", dp: 2, base: null, enhanced: null, effect: e });
  }
  return rows;
}

/** Range of a stat effect across all qualities, every slot at the same quality. */
export function effectRange(slots: Slot[], key: string): { lo: StatEffect | undefined; hi: StatEffect | undefined } {
  const at = (q: number) => statEffects(slots, slots.map(() => q)).find((e) => e.key === key);
  return { lo: at(Q_MIN), hi: at(Q_MAX) };
}

export function pctOf(e: Pick<StatEffect, "multiplier" | "known">, digits = 2): string {
  if (!e.known) return "unknown";
  const p = (e.multiplier - 1) * 100;
  return `${p > 0 ? "+" : ""}${p.toFixed(digits)}%`;
}

/** Good / bad colouring: for "lower" stats (recoil) a smaller value is better. */
export function tone(better: string | null, delta: number | null): "good" | "bad" | "flat" {
  if (delta == null || Math.abs(delta) < 1e-9) return "flat";
  if (better === "neutral") return delta > 0 ? "good" : "bad"; // e.g. power pips: more is more
  if (better === "lower") return delta < 0 ? "good" : "bad";
  return delta > 0 ? "good" : "bad";
}

export function formatQty(slot: Pick<Slot, "scu" | "qty">, times = 1): string {
  if (slot.scu != null) {
    const scu = slot.scu * times;
    if (scu < 1) return `${+(scu * 100).toFixed(2)} cSCU`;
    return `${+scu.toFixed(3)} SCU`;
  }
  if (slot.qty != null) return `${slot.qty * times}×`;
  return "?";
}

export function formatTime(sec: number | null): string {
  if (sec == null) return "?";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h) return `${h}h ${m}m`;
  return m ? `${m}m${s ? ` ${s}s` : ""}` : `${s}s`;
}

export function formatNum(v: number | null, dp: number, unit = ""): string {
  if (v == null || !Number.isFinite(v)) return "—";
  const s = v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return unit ? `${s} ${unit}` : s;
}
