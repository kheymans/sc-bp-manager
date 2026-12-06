// Build-time mining location collector.
//   npm run mining:update -- --version 4.10.3
// Writes data/<version>/mining.json from the Star Citizen Wiki commodities API.
// Percents come from the per-commodity detail records (list endpoint has none).
// Never invent spawn/occurrence numbers; omit them when the wiki doesn't publish any.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const UA = "BP-Manager/0.1 (personal Star Citizen blueprint manager; mining locations for crafting materials)";
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const VERSION = arg("version", "4.10.3");
const DELAY_MS = Number(arg("delay", "150"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const METHOD_LABEL = {
  Ship: "ship",
  "Ground Vehicle": "ROC",
  FPS: "hand",
  Harvestable: "harvest",
};

async function http(url) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json", Referer: "https://starcitizen.tools/" },
    });
    if (res.status === 429 || res.status >= 500) {
      await sleep(1000 + i * 2000);
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res.json();
  }
  throw new Error(`failed ${url}`);
}

async function fetchAllCommodities() {
  const out = [];
  let url = "https://api.star-citizen.wiki/api/commodities?page[size]=200&page[number]=1";
  while (url) {
    const d = await http(url);
    out.push(...(d.data || []));
    url = d.links?.next || null;
    if (url) await sleep(DELAY_MS);
  }
  return out;
}

function isMiningCandidate(c) {
  const methods = c.methods || [];
  return (
    c.has_ship_mineables ||
    c.has_ground_vehicle_mineables ||
    c.has_fps_mineables ||
    methods.some((m) => m === "Ship" || m === "Ground Vehicle" || m === "FPS")
  );
}

function cleanSystem(s) {
  return String(s || "").replace(/\s+System$/i, "").trim();
}

function methodsFrom(c, locMethods) {
  const raw = (locMethods && locMethods.length ? locMethods : c.methods) || [];
  const mapped = raw.map((m) => METHOD_LABEL[m] || String(m).toLowerCase());
  // unique, keep order
  return [...new Set(mapped)];
}

function compactLocation(c, loc) {
  const resource = Array.isArray(loc.resources) ? loc.resources[0] : null;
  const mat = resource?.materials?.find((m) => m.is_current) || resource?.materials?.[0];
  const occurrence =
    loc.relative_probability_percent != null
      ? loc.relative_probability_percent
      : mat?.relative_probability_percent != null
        ? mat.relative_probability_percent
        : null;
  const spawn =
    loc.group_probability_percent != null
      ? loc.group_probability_percent
      : mat?.group_probability_percent != null
        ? mat.group_probability_percent
        : null;
  const TYPE_LABEL = {
    Asteroid_ValidQT: "asteroid field",
    Asteroid: "asteroid",
    Moon: "moon",
    Planet: "planet",
    Outpost: "outpost",
    Star: "star",
  };
  const typeLabel = TYPE_LABEL[loc.type] || (loc.type ? String(loc.type).replace(/_/g, " ").toLowerCase() : null);
  const extra = resource?.label && resource.label !== (c.refined_version?.name || c.name) ? resource.label : null;
  const deposit = [typeLabel, extra].filter(Boolean).join(" · ") || null;
  return {
    system: cleanSystem(loc.system),
    body: loc.display_name || loc.name,
    bodyType: loc.type || null,
    parent: loc.parent_name && loc.parent_type !== "Star" ? loc.parent_name : null,
    occurrence,
    spawn,
    methods: methodsFrom(c),
    deposit,
  };
}

function sortLocs(a, b) {
  const ao = a.occurrence == null ? -1 : a.occurrence;
  const bo = b.occurrence == null ? -1 : b.occurrence;
  if (bo !== ao) return bo - ao;
  const rank = (t) => ({ Planet: 0, Moon: 0, Asteroid: 1, Asteroid_ValidQT: 1, Star: 2, Outpost: 3 }[t] ?? 4);
  const tr = rank(a.bodyType) - rank(b.bodyType);
  if (tr) return tr;
  const as = a.spawn == null ? -1 : a.spawn;
  const bs = b.spawn == null ? -1 : b.spawn;
  if (bs !== as) return bs - as;
  return (a.system || "").localeCompare(b.system || "") || (a.body || "").localeCompare(b.body || "");
}

const displayName = (c) => c.refined_version?.name || c.name;

const all = await fetchAllCommodities();
console.log(`commodities: ${all.length}`);

// Also try to find crafting materials that aren't flagged (e.g. Saldynium).
const bpPath = path.join(ROOT, "data", VERSION, "blueprints.json");
const slotNames = new Set();
if (fs.existsSync(bpPath)) {
  const bps = JSON.parse(fs.readFileSync(bpPath, "utf8")).blueprints || [];
  for (const b of bps) for (const s of b.slots || []) slotNames.add(s.material);
}

const byName = new Map(all.filter((c) => c.name).map((c) => [c.name, c]));
const candidates = [];
const seen = new Set();
for (const c of all) {
  if (isMiningCandidate(c) && !seen.has(c.uuid)) {
    seen.add(c.uuid);
    candidates.push(c);
  }
}
// If a crafting slot name has a "(Ore)" / "(Raw)" twin that is mineable, it's already included.
// If the slot name itself is a commodity with no methods, look for "<name> (Ore)" etc. already in candidates.
// Extra: slot name matches a commodity we didn't flag — fetch its detail in case locations are only on the detail page.
for (const name of slotNames) {
  const direct = byName.get(name);
  const ore = byName.get(`${name} (Ore)`) || byName.get(`${name} (Raw)`) || byName.get(`Raw ${name}`);
  const pick = ore || direct;
  if (pick && !seen.has(pick.uuid)) {
    seen.add(pick.uuid);
    candidates.push(pick);
    console.log(`also fetching slot material: ${pick.name}`);
  }
}

console.log(`fetching details for ${candidates.length} mineable commodities`);
const materials = {};
const aliases = {};
let withPercents = 0;
let withLocations = 0;

for (const [i, c] of candidates.entries()) {
  await sleep(DELAY_MS);
  let rec = c;
  try {
    const d = await http(c.link || `https://api.star-citizen.wiki/api/commodities/${c.uuid}`);
    rec = d.data || d;
  } catch (err) {
    console.log("fail detail", c.name, err.message || err);
  }
  const locs = (rec.locations || []).map((loc) => compactLocation(rec, loc)).sort(sortLocs);
  const key = displayName(rec);
  const methods = methodsFrom(rec);
  const entry = {
    name: key,
    rawName: rec.name !== key ? rec.name : null,
    uuid: rec.uuid,
    slug: rec.slug,
    methods,
    locations: locs,
  };
  // Prefer the record that actually has locations if both refined + raw get written to the same key.
  if (!materials[key] || (locs.length && (materials[key].locations || []).length < locs.length)) {
    materials[key] = entry;
  }
  aliases[rec.name] = key;
  if (rec.name !== key) aliases[key] = key;
  if (locs.length) withLocations++;
  if (locs.some((l) => l.occurrence != null || l.spawn != null)) withPercents++;
  if ((i + 1) % 10 === 0) console.log(`${i + 1}/${candidates.length}`);
}

const out = {
  version: VERSION,
  generatedAt: new Date().toISOString(),
  source: "https://api.star-citizen.wiki/api/commodities",
  sourceNote:
    "Spawn = group_probability_percent (chance the deposit group appears). Occurrence = relative_probability_percent (how common this material is in that group). Numbers are as published by the wiki for this game version; missing values are left null, never guessed.",
  counts: {
    commodities: all.length,
    mineableFetched: candidates.length,
    materials: Object.keys(materials).length,
    withLocations,
    withPercents,
  },
  aliases,
  materials,
};

const dest = path.join(ROOT, "data", VERSION, "mining.json");
fs.mkdirSync(path.dirname(dest), { recursive: true });
fs.writeFileSync(dest, JSON.stringify(out, null, 2));
console.log(`wrote ${dest}`);
console.log(out.counts);
const noLoc = Object.values(materials).filter((m) => !m.locations.length).map((m) => m.name);
if (noLoc.length) console.log("no locations:", noLoc.join(", "));
