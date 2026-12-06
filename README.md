# BP Manager

Star Citizen blueprint manager in the style of the in-game Fabrication Kiosk. It shows which blueprints you own (read from your game logs), what materials each one needs, and how material quality changes the crafted item's stats.

![BP Manager](docs/screenshot.png)

- **Owned blueprints from your logs**: scans `Game.log` and `logbackups/` on every launch and with **Rescan logs**, and watches Game.log while the game runs. Each “Received Blueprint” unlock is counted once.
- **All 1,633 blueprints** of game 4.10.3 (Star Citizen Wiki API, datamined): slots, materials and amounts, craft time, tier, unlocking missions and their chance, dismantle returns.
- **Quality → stats**: set the quality per slot (or Best/Worst/presets) and the Statistics table shows Base, Enhanced and Delta like the kiosk. Unpublished effects are shown as unknown, not guessed.
- **Wanted list** with the missions that unlock each blueprint and a combined shopping list.
- **Materials** tab: every material and which of your blueprints use it. **Where to mine this material** lists planets, moons and belts with published spawn/occurrence percentages (wiki commodities data, never guessed).

Data is stored in `~/.config/bp-manager/bp-database.json`. Item pictures are bundled into the AppImage at build time and loaded from disk; the running app does not fetch images from the network.

## Run and build

```bash
npm install
npm run dev            # browser at http://localhost:3000 (no log scanning)
npm run electron:dev   # desktop app against the dev server (run `npm run dev` first) or out/
npm run dist:linux     # AppImage in dist/
npm test
```

## How to add…

### A blueprint (or fix one)
Edit `data/user-overrides.json` (never overwritten by updates):
```json
{
  "blueprints": [{ "id": "custom:my-item", "name": "My Item", "type": "Cooler", "grade": "1", "slots": [], "stats": [], "missions": [] }],
  "patch": { "<blueprint uuid>": { "craftSec": 300 } },
  "hide": ["<blueprint uuid>"]
}
```
Missing fields are filled with empty defaults (see `emptyBlueprint` in `core/dataSource.ts`). The shape is `Blueprint` in `core/schema.ts`.

### A new game version
`npm run data:update -- --version 4.11` (prefix of the wiki's version code; omit for the wiki's default LIVE version). It writes `data/<version>/blueprints.json` and switches `data/current.ts`. Older versions stay on disk. Your owned/wanted data is kept (it stores ids and names).

### A material
Materials are derived from blueprint slots, so add or patch the blueprint's `slots` (`material`, `scu` or `qty`, `minQ`, `mods`). A base stat the importer doesn't know yet goes in `STAT_DEFS` in `scripts/data-update.mjs` (property key, label, getter on the wiki item record, unit).

### Item pictures
`npm run images:fetch -- --version 4.10.3` downloads and converts pictures into `assets/items/4.10.3/` and writes `data/4.10.3/images.json`. `npm run images:copy` (also part of `npm run build` / `dist:linux`) copies them to `public/items` so the AppImage can load them offline. Prefer a wiki or official shot; in-game kiosk crops go in last, with source `"in-game kiosk screenshot"`, and only when the tile is identified with certainty.

### Mining locations
`npm run mining:update -- --version 4.10.3` refreshes `data/4.10.3/mining.json` from the wiki commodities API (detail records, so percentages are real). Re-run after a data update if spawn tables changed.

### A log parser
1. Create `features/logs/parsers/myThing.ts` exporting a `LogParser` (`id`, `label`, `needle`, `parse(line, file)`, optional `dedupe`).
2. Add it to `PARSERS` in `features/logs/parsers/index.ts`.
3. Handle its events in `features/logs/scanner.ts` (e.g. a new action in `features/logs/slice.ts`) and add a test in `tests/`.
The main process filters lines by the parsers' needles automatically.

### A tab
Add an entry to `TABS` in `app/registry.tsx` (`id`, `label`, `icon`, `List`, optional `Detail`, `topTab`). Put its components, slice and services in `features/<name>/`; if it needs persisted state, add a slice to `core/userStore.ts` (and bump `SCHEMA_VERSION` with a `migrate` step if the saved shape changes).

## Sources
- Blueprint and item data: [Star Citizen Wiki API](https://api.star-citizen.wiki/api/blueprints) ([docs](https://github.com/StarCitizenWiki/API)), game 4.10.3-LIVE.13165946.
- Item pictures: wiki API / starcitizen.tools (bundled at build time); some owned items may later use in-game kiosk crops.
- Mining locations and spawn/occurrence percentages: [Wiki commodities API](https://api.star-citizen.wiki/api/commodities).
- Crafting overview: [Crafting Gameplay Guide](https://api.star-citizen.wiki/comm-links/19652), [Ore quality](https://starcitizen.tools/Ore_quality).
