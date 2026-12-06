// Build-time item image collector.
//   npm run images:fetch -- --version 4.10.3
//   npm run images:fetch -- --version 4.10.3 --cache /path/to/api-cache
// Downloads pictures for every blueprint, resizes them to WebP (max 512px), and writes:
//   assets/items/<version>/<uuid>.webp
//   data/<version>/images.json   (source URL, fallback flag)
// Sources, in order: wiki API image already on the blueprint, /api/items images,
// the base-variant's image (fallback), starcitizen.tools page/file search,
// a same-family item already in the catalog (fallback), UEX screenshot, RSI store URL if public.
// Be polite: few concurrent requests, a short pause, a clear User-Agent. No logins.
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const UA = "BP-Manager/0.1 (personal Star Citizen blueprint manager; building an offline image bundle)";
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : fallback;
};
const VERSION = arg("version", "4.10.3");
const CACHE = arg("cache", "");
const CONCURRENCY = Number(arg("concurrency", "3"));
const DELAY_MS = Number(arg("delay", "250"));
const MAX_PX = 512;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const dir = path.join(ROOT, "data", VERSION);
const outDir = path.join(ROOT, "assets", "items", VERSION);
const manifestPath = path.join(dir, "images.json");
fs.mkdirSync(outDir, { recursive: true });

const blueprints = JSON.parse(fs.readFileSync(path.join(dir, "blueprints.json"), "utf8")).blueprints;
const byName = new Map(blueprints.filter((b) => b.image).map((b) => [norm(b.name), b]));

function norm(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/["“”'’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function http(url, { binary = false, accept = "application/json,image/*,*/*" } = {}) {
  for (let i = 0; i < 4; i++) {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: accept, Referer: "https://starcitizen.tools/" },
      redirect: "follow",
    });
    if (res.status === 429 || res.status >= 500) {
      await sleep(1000 + i * 2000);
      continue;
    }
    if (!res.ok) {
      const err = new Error(`${res.status} ${url}`);
      err.status = res.status;
      throw err;
    }
    return binary ? Buffer.from(await res.arrayBuffer()) : await res.json();
  }
  throw new Error(`failed ${url}`);
}

function firstImageUrl(images) {
  if (!Array.isArray(images) || !images.length) return null;
  const im = images[0];
  return im.thumbnail_url || im.original_url || im.url || null;
}

// Optional item index produced from a local API cache (detail/ + items/).
function loadIndex() {
  const candidates = [
    CACHE && path.join(CACHE, "item-index.json"),
    path.join(ROOT, "scripts", ".cache", "item-index.json"),
  ].filter(Boolean);
  for (const f of candidates) {
    if (fs.existsSync(f)) return JSON.parse(fs.readFileSync(f, "utf8"));
  }
  if (CACHE && fs.existsSync(path.join(CACHE, "items")) && fs.existsSync(path.join(CACHE, "detail"))) {
    const details = new Map();
    for (const f of fs.readdirSync(path.join(CACHE, "detail"))) {
      const d = JSON.parse(fs.readFileSync(path.join(CACHE, "detail", f), "utf8"));
      details.set(d.uuid, d);
    }
    const items = new Map();
    for (const f of fs.readdirSync(path.join(CACHE, "items"))) {
      const it = JSON.parse(fs.readFileSync(path.join(CACHE, "items", f), "utf8"));
      items.set(it.uuid, it);
    }
    return blueprints.map((b) => {
      const d = details.get(b.id) || {};
      const it = items.get(d.output_item_uuid) || {};
      const bv = it.base_variant && typeof it.base_variant === "object" ? it.base_variant : null;
      const baseItem = bv && items.get(bv.uuid);
      return {
        id: b.id,
        name: b.name,
        slug: it.slug,
        itemUuid: d.output_item_uuid,
        image: b.image,
        itemImages: it.images || [],
        base: bv
          ? { uuid: bv.uuid, name: bv.name, images: (baseItem && baseItem.images) || bv.images || [] }
          : null,
      };
    });
  }
  return blueprints.map((b) => ({ id: b.id, name: b.name, image: b.image, itemImages: [], base: null, slug: null }));
}

// "CF-117 Bulldog "Hazard-Zone" Repeater" → "CF-117 Bulldog Repeater"
function familyName(name) {
  return name
    .replace(/\s*["“][^"”]+["”]\s*/g, " ")
    .replace(/\s*\((?:Modified|Raider Camo)\)\s*/gi, " ")
    .replace(/\s+(Raider Camo|Hazard-Zone)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function wikiPageImage(title) {
  const u =
    "https://starcitizen.tools/api.php?" +
    new URLSearchParams({ action: "query", format: "json", titles: title, prop: "pageimages", pithumbsize: "640" });
  const d = await http(u);
  const page = Object.values(d.query?.pages || {})[0];
  return page?.thumbnail?.source || null;
}

async function wikiFileSearch(term) {
  const search =
    "https://starcitizen.tools/api.php?" +
    new URLSearchParams({ action: "query", format: "json", list: "search", srsearch: term, srnamespace: "6", srlimit: "8" });
  const d = await http(search);
  const titles = (d.query?.search || []).map((h) => h.title);
  if (!titles.length) return null;
  const info =
    "https://starcitizen.tools/api.php?" +
    new URLSearchParams({ action: "query", format: "json", titles: titles.join("|"), prop: "imageinfo", iiprop: "url|mime|size" });
  const pages = Object.values((await http(info)).query?.pages || {});
  for (const p of pages) {
    const ii = p.imageinfo && p.imageinfo[0];
    if (!ii?.url || !String(ii.mime || "").startsWith("image/") || /svg/i.test(ii.mime)) continue;
    // Only keep a file whose title actually names this item — loose search hits are often unrelated icons.
    if (fileTitleMatches(p.title || "", term)) return ii.url;
  }
  return null;
}

function fileTitleMatches(title, name) {
  const t = norm(String(title).replace(/^file:/i, ""));
  const n = norm(name);
  if (!t || !n) return false;
  if (n.length >= 4 && t.includes(n)) return true;
  const stop = new Set(["the", "and", "raw", "ore", "for", "with"]);
  const tokens = n.split(" ").filter((w) => w.length > 2 && !stop.has(w));
  if (tokens.length >= 2 && tokens.every((tok) => t.includes(tok))) return true;
  if (tokens.length === 1 && (t === tokens[0] || t.startsWith(tokens[0] + " ") || t.includes(" " + tokens[0] + " "))) return true;
  return false;
}

async function uexScreenshot(uuid) {
  if (!uuid) return null;
  try {
    const d = await http(`https://api.uexcorp.space/2.0/items?uuid=${encodeURIComponent(uuid)}`);
    const rec = Array.isArray(d.data) ? d.data[0] : null;
    const shot = rec?.screenshot;
    return shot ? String(shot) : null;
  } catch {
    return null;
  }
}

async function resolveSource(entry) {
  // 1. Image already attached to the blueprint by the wiki API importer.
  if (entry.image) return { url: entry.image, sourceKind: "wiki-api", fallback: false, source: entry.image };
  // 2. Item record images (in case the blueprint list omitted them).
  const itemUrl = firstImageUrl(entry.itemImages);
  if (itemUrl) return { url: itemUrl, sourceKind: "api-item", fallback: false, source: itemUrl };
  // 3. Base variant (e.g. a camo paint uses the unpainted item's picture).
  const baseUrl = firstImageUrl(entry.base?.images);
  if (baseUrl) return { url: baseUrl, sourceKind: "base-variant", fallback: true, source: baseUrl, note: entry.base.name };
  // 4. starcitizen.tools page thumbnail, then file search.
  const terms = [entry.name, familyName(entry.name), entry.slug && entry.slug.replace(/-/g, " ")].filter(Boolean);
  const unique = [...new Set(terms)];
  for (const t of unique) {
    try {
      const thumb = await wikiPageImage(t);
      if (thumb) return { url: thumb, sourceKind: "wiki-page", fallback: false, source: thumb };
    } catch {}
    await sleep(DELAY_MS);
    try {
      const file = await wikiFileSearch(t);
      if (file) return { url: file, sourceKind: "wiki-page", fallback: true, source: file, note: `file search: ${t}` };
    } catch {}
    await sleep(DELAY_MS);
  }
  // 5. Same-family item already in this catalog (fallback).
  const fam = familyName(entry.name);
  if (fam && norm(fam) !== norm(entry.name) && byName.has(norm(fam))) {
    const rel = byName.get(norm(fam));
    return { url: rel.image, sourceKind: "family", fallback: true, source: rel.image, note: rel.name };
  }
  // 6. UEX public screenshot field (often empty; the API marks it as suspended).
  const uex = await uexScreenshot(entry.itemUuid);
  if (uex) return { url: uex, sourceKind: "uex", fallback: false, source: uex };
  await sleep(DELAY_MS);
  // 7. Official RSI store URL, only if the item record already named one (no login crawl).
  if (entry.urlStore && /^https?:\/\/(robertsspaceindustries\.com|media\.robertsspaceindustries\.com)\//i.test(entry.urlStore)) {
    return { url: entry.urlStore, sourceKind: "rsi", fallback: false, source: entry.urlStore };
  }
  return null;
}

function findMagick() {
  for (const c of ["magick", "convert"]) {
    try {
      execFile(c, ["-version"], () => {});
      return c;
    } catch {}
  }
  return "magick";
}
const MAGICK = process.env.MAGICK || "magick";

async function toWebp(input, dest) {
  const args = [input, "-resize", `${MAX_PX}x${MAX_PX}>`, "-strip", "-quality", "80", dest];
  // ImageMagick 7 uses `magick`, v6 uses `convert` and wants the input first too.
  try {
    await execFileAsync(MAGICK, args, { timeout: 30000 });
  } catch {
    await execFileAsync("convert", args, { timeout: 30000 });
  }
  if (!fs.existsSync(dest) || fs.statSync(dest).size < 32) throw new Error("webp write failed");
}

async function downloadAndConvert(id, url) {
  const dest = path.join(outDir, `${id}.webp`);
  const tmp = path.join(outDir, `.tmp-${id}-${Date.now()}`);
  const buf = await http(url, { binary: true, accept: "image/webp,image/png,image/jpeg,image/*" });
  fs.writeFileSync(tmp, buf);
  try {
    await toWebp(tmp, dest);
  } finally {
    try { fs.unlinkSync(tmp); } catch {}
  }
  return { file: `${id}.webp`, bytes: fs.statSync(dest).size };
}

// ---- main ----
const index = loadIndex();
const byId = new Map(index.map((e) => [e.id, e]));
let previous = { images: [] };
if (fs.existsSync(manifestPath)) {
  try { previous = JSON.parse(fs.readFileSync(manifestPath, "utf8")); } catch {}
}
const prevById = new Map((previous.images || []).map((im) => [im.id, im]));
console.log(`blueprints: ${blueprints.length}, index: ${index.length}, writing to ${outDir} (resume ${prevById.size} manifest rows)`);

const manifest = {
  version: VERSION,
  generatedAt: null,
  maxPx: MAX_PX,
  format: "webp",
  note: "Offline item pictures bundled with BP Manager. Sources recorded below. fallback=true means the picture is of a related item (base variant or family), not this exact variant.",
  images: [],
  missing: [],
};
const counts = { "wiki-api": 0, "api-item": 0, "base-variant": 0, "wiki-page": 0, family: 0, uex: 0, rsi: 0, failed: 0 };

async function processOne(b) {
  const entry = byId.get(b.id) || { id: b.id, name: b.name, image: b.image };
  const dest = path.join(outDir, `${b.id}.webp`);
  try {
    if (fs.existsSync(dest) && fs.statSync(dest).size > 32) {
      const old = prevById.get(b.id);
      if (old) {
        counts[old.sourceKind] = (counts[old.sourceKind] || 0) + 1;
        manifest.images.push({ ...old, bytes: fs.statSync(dest).size });
        return;
      }
    }
    const src = await resolveSource(entry);
    if (!src) {
      counts.failed++;
      manifest.missing.push({ id: b.id, name: b.name, type: b.type });
      if (fs.existsSync(dest)) fs.unlinkSync(dest);
      return;
    }
    const saved = await downloadAndConvert(b.id, src.url);
    counts[src.sourceKind] = (counts[src.sourceKind] || 0) + 1;
    manifest.images.push({
      id: b.id,
      file: saved.file,
      source: src.source,
      sourceKind: src.sourceKind,
      fallback: Boolean(src.fallback),
      ...(src.note ? { note: src.note } : {}),
      bytes: saved.bytes,
    });
  } catch (err) {
    counts.failed++;
    manifest.missing.push({ id: b.id, name: b.name, type: b.type, error: String(err.message || err).slice(0, 200) });
    console.log("fail", b.name, err.message || err);
  }
}

// Queue with limited concurrency and a pause between starts.
const queue = [...blueprints];
let started = 0;
async function worker() {
  while (queue.length) {
    const b = queue.shift();
    started++;
    if (started % 50 === 0) console.log(`${started}/${blueprints.length}  cached=${manifest.images.length} missing=${manifest.missing.length}`);
    await processOne(b);
    await sleep(DELAY_MS);
  }
}
const workers = Array.from({ length: Math.max(1, CONCURRENCY) }, () => worker());
await Promise.all(workers);

manifest.generatedAt = new Date().toISOString();
manifest.images.sort((a, b) => a.id.localeCompare(b.id));
manifest.counts = {
  ...counts,
  bundled: manifest.images.length,
  wiki: counts["wiki-api"] + counts["api-item"],
  other: counts["wiki-page"] + counts.uex + counts.rsi,
  fallbacks: counts["base-variant"] + counts.family + manifest.images.filter((i) => i.fallback && i.sourceKind === "wiki-page").length,
  none: manifest.missing.length,
  bytes: manifest.images.reduce((s, i) => s + (i.bytes || 0), 0),
};
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
console.log(`wrote ${manifestPath}`);
console.log(manifest.counts);
if (manifest.missing.length) {
  console.log("no picture:");
  for (const m of manifest.missing) console.log(`  - ${m.name} (${m.type})`);
}
