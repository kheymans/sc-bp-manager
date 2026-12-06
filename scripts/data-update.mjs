// Reference data importer: Star Citizen Wiki API (datamined game files) → data/<version>/blueprints.json
//   npm run data:update                      latest LIVE version the wiki marks as default
//   npm run data:update -- --version 4.10.3  a specific game version (prefix of the wiki's version code)
//   npm run data:update -- --cache <dir>     reuse downloaded list.json, detail/<uuid>.json, items/<uuid>.json
// Sources: /api/game-versions, /api/blueprints (list), /api/blueprints/{uuid} (slots, quality modifiers,
// missions), /api/items/{uuid} (base stats, image). One request at a time with a pause, to be gentle.
// data/user-overrides.json is never touched by this script.
import fs from "node:fs";
import path from "node:path";

const API = "https://api.star-citizen.wiki/api/blueprints";
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const cache = arg("cache");
let versionCode = null; // full wiki code, e.g. 4.10.3-LIVE.13165946
const vq = () => (versionCode ? `version=${encodeURIComponent(versionCode)}` : "");
const withV = (url) => (versionCode ? `${url}${url.includes("?") ? "&" : "?"}${vq()}` : url);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let i = 0; i < 5; i++) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json", "User-Agent": "bp-manager-dataset" } });
      if (res.ok) return await res.json();
    } catch {}
    await sleep(2000 + i * 3000);
  }
  throw new Error(`failed: ${url}`);
}

async function list() {
  if (cache && fs.existsSync(path.join(cache, "list.json"))) return JSON.parse(fs.readFileSync(path.join(cache, "list.json"), "utf8"));
  const out = [];
  for (let page = 1; ; page++) {
    const d = await get(withV(`${API}?page%5Bsize%5D=200&page%5Bnumber%5D=${page}`));
    out.push(...d.data);
    if (page >= d.meta.last_page) break;
  }
  return out;
}

async function detail(uuid) {
  const f = cache && path.join(cache, "detail", `${uuid}.json`);
  if (f && fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  await sleep(250);
  return (await get(withV(`${API}/${uuid}`))).data;
}

const r3 = (n) => (n == null ? null : Math.round(n * 100000) / 100000);

// Quality → stat effect for one modifier.
// mode "mul": segments [qMin, qMax, multiplierAtQMin, multiplierAtQMax] (1.0 = stock value)
// mode "add": segments [qMin, qMax, addAtQMin, addAtQMax] (e.g. power pips +1/+2/+3)
// The detail endpoint's "tiers" block carries additive segments that requirement_groups leaves at 1.0.
function modifierOf(m, tierMod) {
  const tsegs = tierMod && tierMod.value_segments;
  if (tsegs && tsegs.length && tsegs[0].additive_at_start !== undefined) {
    return { mode: "add", segs: tsegs.map((x) => [x.quality_min, x.quality_max, x.additive_at_start, x.additive_at_end]) };
  }
  if (m.value_segments && m.value_segments.length) {
    return { mode: "mul", segs: m.value_segments.map((x) => [x.quality_min, x.quality_max, r3(x.modifier_at_start), r3(x.modifier_at_end)]) };
  }
  const q = m.quality_range || {};
  const r = m.modifier_range || {};
  if (q.min == null || q.max == null || r.at_min_quality == null || r.at_max_quality == null) return { mode: "mul", segs: null };
  return { mode: "mul", segs: [[q.min, q.max, r3(r.at_min_quality), r3(r.at_max_quality)]] };
}

// ---- Base stats of the crafted item (from /api/items/{uuid}) ----
// Each entry: property key used by blueprint modifiers (or a display-only id), label, getter, unit, decimals.
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const armorDR = (it) => {
  const a = it.suit_armor || it.clothing;
  const m = a && a.damage_resistance && a.damage_resistance.physical && a.damage_resistance.physical.multiplier;
  return typeof m === "number" ? r3(1 - m) : null;
};
const STAT_DEFS = [
  { key: "armor_damagemitigation", label: "Damage Mitigation", get: armorDR, unit: "", dp: 2 },
  { key: "armor_temperaturemin", label: "Min Temp", get: (it) => num(it.temperature_resistance?.min), unit: "°C", dp: 2 },
  { key: "armor_temperaturemax", label: "Max Temp", get: (it) => num(it.temperature_resistance?.max), unit: "°C", dp: 2 },
  { key: "armor_radiationcapacity", label: "Radiation Capacity", get: (it) => num(it.radiation_resistance?.maximum_radiation_capacity), unit: "mRem", dp: 2 },
  { key: "armor_radiationdissipation", label: "Radiation Dissipation", get: (it) => num(it.radiation_resistance?.radiation_dissipation_rate), unit: "mRem/s", dp: 2 },
  { key: "weapon_damage", label: "Impact Force", get: (it) => num(it.personal_weapon?.damage_per_shot) ?? num(it.vehicle_weapon?.damage_per_shot), unit: "", dp: 2 },
  { key: "weapon_firerate", label: "Fire Rate", get: (it) => num(it.personal_weapon?.rpm) ?? num(it.vehicle_weapon?.rpm), unit: "rpm", dp: 0 },
  { key: "dps", label: "DPS (first fire mode)", get: (it) => num((it.personal_weapon || it.vehicle_weapon)?.modes?.[0]?.damage_per_second), unit: "", dp: 1 },
  { key: "itemresource_coolantgeneration", label: "Coolant Rating", get: (it) => num(it.cooler?.coolant_segment_generation), unit: "", dp: 0 },
  { key: "itemresource_powergeneration", label: "Power Pips", get: (it) => num(it.power_plant?.power_segment_generation), unit: "", dp: 0 },
  { key: "shield_maxhealth", label: "Max. Shield Strength", get: (it) => num(it.shield?.max_health), unit: "HP", dp: 0 },
  { key: "quantum_speed", label: "Quantum Speed", get: (it) => num(it.quantum_drive?.standard_jump?.drive_speed), unit: "m/s", dp: 0 },
  { key: "quantum_fuelrequirement", label: "Quantum Fuel Burn", get: (it) => num(it.quantum_drive?.quantum_fuel_requirement), unit: "", dp: 5 },
  { key: "radar_minaimassistdistance", label: "Min. Assist Distance", get: (it) => num(it.radar?.aim_assist?.distance_min_assignment), unit: "m", dp: 0 },
  { key: "radar_maxaimassistdistance", label: "Max. Assist Distance", get: (it) => num(it.radar?.aim_assist?.distance_max_assignment), unit: "m", dp: 0 },
  { key: "weapon_tractor_force", label: "Beam Force", get: (it) => num(it.tractor_beam?.max_force), unit: "N", dp: 0 },
  { key: "weapon_tractor_fullstrengthdist", label: "Full Strength Dist.", get: (it) => num(it.tractor_beam?.full_strength_distance), unit: "m", dp: 0 },
  { key: "weapon_tractor_maxdist", label: "Max. Distance", get: (it) => num(it.tractor_beam?.max_distance), unit: "m", dp: 0 },
  { key: "weapon_tractor_maxvolume", label: "Max. Volume", get: (it) => num(it.tractor_beam?.max_volume), unit: "", dp: 0 },
  { key: "weapon_hullscraping_speed", label: "Speed", get: (it) => num(it.weapon_modifier?.salvage?.salvage_speed_multiplier), unit: "×", dp: 2 },
  { key: "weapon_hullscraping_radius", label: "Radius", get: (it) => num(it.weapon_modifier?.salvage?.radius_multiplier), unit: "×", dp: 2 },
  { key: "weapon_hullscraping_efficiency", label: "Efficiency", get: (it) => num(it.weapon_modifier?.salvage?.extraction_efficiency), unit: "×", dp: 2 },
  { key: "health_maxhealth", label: "Integrity", get: (it) => num(it.durability?.health), unit: "HP", dp: 0 },
];

async function item(uuid) {
  if (!uuid) return null;
  const f = cache && path.join(cache, "items", `${uuid}.json`);
  if (f && fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  await sleep(250);
  try {
    return (await get(withV(`https://api.star-citizen.wiki/api/items/${uuid}`))).data;
  } catch {
    return null;
  }
}

function baseStats(it, isMining) {
  if (!it) return [];
  const out = [];
  for (const d of STAT_DEFS) {
    if (d.key === "weapon_damage" && isMining) continue;
    const v = d.get(it);
    if (v == null) continue;
    // Mining lasers: the blueprint's weapon_damage modifier is the laser power.
    out.push({ key: d.key === "weapon_damage_mining" ? "weapon_damage" : d.key, label: d.label, value: v, unit: d.unit, dp: d.dp });
  }
  return out;
}

{
  const wanted = arg("version");
  const versions = (await get("https://api.star-citizen.wiki/api/game-versions")).data || [];
  const pick = wanted ? versions.find((v) => v.code.startsWith(wanted)) : versions.find((v) => v.is_default);
  if (wanted && !pick) throw new Error(`version ${wanted} not found; known: ${versions.map((v) => v.code).join(", ")}`);
  versionCode = pick ? pick.code : null;
  console.log(`game version: ${versionCode ?? "wiki default"}`);
}
const rows = await list();
const blueprints = [];
let version = null;
for (const [i, b] of rows.entries()) {
  const d = await detail(b.uuid);
  version = version || d.game_version;
  const out = d.output || {};
  const it = await item(d.output_item_uuid);
  const tierGroups = (d.tiers && d.tiers[0] && d.tiers[0].requirements && d.tiers[0].requirements.children) || [];
  const img = it && Array.isArray(it.images) && it.images[0];
  blueprints.push({
    id: d.uuid,
    key: d.key,
    name: (d.output_name || out.name || d.key || "").trim(),
    type: out.type_label || out.type || "Other",
    subType: out.sub_type || null,
    grade: out.grade ?? null,
    size: (() => {
      const m = /_S(\d+)(?:_|$)/i.exec(d.key || "") || /_s(\d+)(?:_|$)/i.exec(out.class || "");
      return m ? Number(m[1]) : null;
    })(),
    manufacturer: it?.manufacturer?.name || null,
    image: img ? img.thumbnail_url || img.original_url : null,
    craftSec: d.craft_time_seconds ?? null,
    default: Boolean(d.is_available_by_default),
    slots: (d.requirement_groups || []).map((g, gi) => {
      const c = (g.children || [])[0] || {};
      const tg = tierGroups.find((t) => t.key === g.key) || tierGroups[gi] || {};
      return {
        name: g.name,
        material: c.name || "?",
        kind: c.kind || null,
        scu: c.quantity_scu ?? null,
        qty: c.quantity ?? null,
        minQ: c.min_quality ?? null,
        mods: (g.modifiers || []).map((m) => {
          const tm = (tg.modifiers || []).find((x) => x.key === m.property_key);
          return { key: m.property_key, label: m.label, better: m.better_when, ...modifierOf(m, tm) };
        }),
      };
    }),
    stats: baseStats(it, /mining/i.test(out.type_label || "")),
    dismantle: (d.dismantle_returns || []).map((x) => ({ name: x.name, scu: x.quantity_scu ?? null })),
    missions: (d.unlocking_missions || []).map((m) => ({ title: m.title, chance: m.chance, scope: m.reward_scope || null })),
    url: d.web_url || null,
  });
  if (i % 100 === 0) console.log(`${i}/${rows.length}`);
}
blueprints.sort((a, b) => a.name.localeCompare(b.name));
const code = version || versionCode || "unknown";
const short = (/^(\d+\.\d+(?:\.\d+)?)/.exec(code) || [null, code])[1];
const data = {
  source: {
    name: "Star Citizen Wiki API (datamined game files)",
    url: "https://api.star-citizen.wiki/api/blueprints",
    docs: "https://github.com/StarCitizenWiki/API",
    gameVersion: code,
    fetchedAt: new Date().toISOString(),
    note: "Quality modifiers: mode mul = multiplier on the stock stat (1.0 = stock), mode add = value added (e.g. power pips). Modifiers with no published range are null and shown as unknown. Base stats and images come from /api/items/{uuid} (images hosted by starcitizen.tools).",
  },
  blueprints,
};
const dir = path.join("data", short);
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "blueprints.json"), JSON.stringify(data));
// data/current.ts points the app at this version (the only file the app imports reference data from).
fs.writeFileSync(
  path.join("data", "current.ts"),
  `// Generated by scripts/data-update.mjs. The game version the app uses.\nimport data from "./${short}/blueprints.json";\nimport images from "./${short}/images.json";\nimport mining from "./${short}/mining.json";\nexport const DATA_VERSION = ${JSON.stringify(short)};\nexport const IMAGE_MANIFEST = images;\nexport const MINING = mining;\nexport default data;\n`
);
console.log(`wrote ${blueprints.length} blueprints to ${dir} (${code})`);
