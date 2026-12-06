import assert from "node:assert/strict";
import { modifierAt, statEffects, statRows, tone, formatQty } from "../core/quality.ts";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

// Linear 0..1000 → 0.9..1.1 (Antium Helmet Jet, Protective Sheathing → Damage Mitigation)
const lin = { segs: [[0, 1000, 0.9, 1.1]] };
near(modifierAt(lin, 0), 0.9);
near(modifierAt(lin, 500), 1.0);
near(modifierAt(lin, 1000), 1.1);
near(modifierAt(lin, 750), 1.05);
// Unknown range
assert.equal(modifierAt({ segs: null }, 500), null);
// Two segments with a gap (Glacier cooler): 0..500 0.85→1, 501..1000 1→1.15
const two = { segs: [[0, 500, 0.85, 1], [501, 1000, 1, 1.15]] };
near(modifierAt(two, 250), 0.925);
near(modifierAt(two, 500), 1);
near(modifierAt(two, 1000), 1.15);
// Stepped additive (QuadraCell MX voltage regulator): -3..+3 pips
const steps = { segs: [[0, 249, -3, -3], [250, 349, -2, -2], [350, 499, -1, -1], [500, 699, 0, 0], [700, 799, 1, 1], [800, 899, 2, 2], [900, 1000, 3, 3]] };
assert.equal(modifierAt(steps, 245), -3);
assert.equal(modifierAt(steps, 905), 3);

// Combination: two slots on the same stat multiply; additive slots add; base applied.
const slots = [
  { name: "A", material: "x", kind: "resource", scu: 0.06, qty: null, minQ: 0, mods: [{ key: "dm", label: "DM", better: "higher", mode: "mul", segs: lin.segs }] },
  { name: "B", material: "y", kind: "resource", scu: 0.06, qty: null, minQ: 0, mods: [{ key: "dm", label: "DM", better: "higher", mode: "mul", segs: lin.segs }] },
  { name: "C", material: "z", kind: "resource", scu: 1.7, qty: null, minQ: 1, mods: [{ key: "pips", label: "Power Pips", better: "neutral", mode: "add", segs: steps.segs }] },
  { name: "D", material: "w", kind: "resource", scu: 1, qty: null, minQ: 0, mods: [{ key: "temp", label: "Max Temp", better: "higher", mode: "mul", segs: null }] },
];
const base = [
  { key: "dm", label: "DM", value: 0.4, unit: "", dp: 2 },
  { key: "pips", label: "Power Pips", value: 25, unit: "", dp: 0 },
  { key: "rad", label: "Radiation Capacity", value: 26800, unit: "mRem", dp: 2 },
];
const fx = statEffects(slots, [1000, 1000, 900, 500], base);
const dm = fx.find((e) => e.key === "dm");
near(dm.multiplier, 1.21);
near(dm.enhanced, 0.484);
assert.deepEqual(dm.slots, ["A", "B"]);
const pips = fx.find((e) => e.key === "pips");
assert.equal(pips.add, 3);
assert.equal(pips.enhanced, 28);
assert.equal(fx.find((e) => e.key === "temp").known, false);
// Partial: one slot known, one unpublished (Antium: Protective Sheathing + Sheathing Coating → Damage Mitigation)
const part = statEffects([slots[0], { ...slots[3], mods: [{ key: "dm", label: "DM", better: "higher", mode: "mul", segs: null }] }], [1000, 1000], base).find((e) => e.key === "dm");
assert.equal(part.known, true);
assert.equal(part.partial, true);
near(part.enhanced, 0.44);
const rows = statRows(slots, [500, 500, 500, 500], base);
assert.deepEqual(rows.map((r) => r.key), ["dm", "pips", "rad", "temp"]);
assert.equal(rows.find((r) => r.key === "rad").enhanced, 26800); // unaffected stat: base = enhanced
near(rows.find((r) => r.key === "dm").enhanced, 0.4);
assert.equal(rows.find((r) => r.key === "temp").enhanced, null);

assert.equal(tone("lower", -0.1), "good");
assert.equal(tone("higher", -0.1), "bad");
assert.equal(formatQty({ scu: 0.06, qty: null }), "6 cSCU");
assert.equal(formatQty({ scu: 0.06, qty: null }, 2), "12 cSCU");
assert.equal(formatQty({ scu: null, qty: 7 }), "7×");
console.log("quality ok");
