// Copy assets/items into public/items so Next's static export (and `next dev`) can serve them.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(ROOT, "assets", "items");
const dest = path.join(ROOT, "public", "items");
if (!fs.existsSync(src)) {
  console.log("no assets/items yet (run npm run images:fetch)");
  process.exit(0);
}
fs.rmSync(dest, { recursive: true, force: true });
fs.cpSync(src, dest, { recursive: true });
const n = fs.readdirSync(dest, { recursive: true }).filter((f) => f.endsWith(".webp")).length;
console.log(`copied ${n} images to public/items`);
