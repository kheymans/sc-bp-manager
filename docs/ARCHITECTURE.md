# BP Manager architecture

Same stack as SC Hauler Planner: Next 15 (static export) + React 19 + zustand + Tailwind, wrapped in Electron and packaged as an AppImage. No server; everything runs on the PC.

```
app/                 page shell (frame, header, rail) and the tab registry (registry.tsx)
components/kiosk/    shared Fabrication-Kiosk UI pieces (buttons, section bars, chips, pager, icons)
core/
  schema.ts          all data types (Blueprint, Slot, StatModifier, StatEffect, Mission, Material, user state)
  quality.ts         pure quality → stat maths (unit-tested)
  match.ts           name normalising + fuzzy matching against the blueprint data
  dataSource.ts      the only reader of reference data: data/current.ts + data/user-overrides.json → catalog
  userStore.ts       persisted user state, composed from feature slices, schema version + migrate()
  uiStore.ts         non-persisted UI state (tab, selection, filters, chosen qualities)
  persist.ts         storage adapter: <userData>/bp-database.json via Electron, localStorage in the browser
  electron.ts        typed preload API
data/
  <version>/blueprints.json   reference data per game version (generated, do not edit)
  current.ts                  which version the app uses (generated)
  user-overrides.json         your additions/fixes, merged on top, never overwritten
features/
  blueprints/        browser (filters, sections, tiles), detail pane (materials + statistics), owned/wanted slice
  materials/         materials list + uses
  wanted/            wanted list + shopping list service
  logs/              Game.log scanner: parser registry, scanner service, auto-scan hook, logs tab, slice
  (ocr/)             planned: screenshot import, same pattern
electron/            main.js (window, database file, log reading with per-file cache), preload.js
scripts/             data-update.mjs (wiki importer)
tests/               node tests for the pure parts (quality maths, log parsers)
```

## Data flow

1. `npm run data:update -- --version 4.10.3` downloads blueprints (slots, quality modifiers, missions) and the crafted items (base stats, image) from the Star Citizen Wiki API into `data/4.10.3/blueprints.json` and points `data/current.ts` at it.
2. `core/dataSource.ts` merges `data/user-overrides.json` on top (add / patch / hide) and exposes `BLUEPRINTS`, `BY_ID`, `INDEX` (name matching) and `MATERIALS` (derived).
3. User state (owned, wanted, notes, scan history) lives in `core/userStore.ts`, saved to `<userData>/bp-database.json` (`~/.config/bp-manager/` on Linux). It only stores ids and names, so a data update never loses it.

## Log scanning

- `electron/main.js` reads `Game.log` and `logbackups/*.log` line by line and returns only lines that contain one of the parsers' `needle` strings. Backup files never change, so their matches are cached in `<userData>/log-cache.json` (keyed by path, size, mtime and needles).
- `features/logs/parsers/*` turn lines into events; each parser can dedupe its own events (the game logs one unlock 4–6 times).
- `features/logs/scanner.ts` runs the scan and hands blueprint events to the logs slice, which marks exact name matches owned and keeps unknown names as `custom:` entries the user can link.
- `useAutoScan` scans in the background on every launch and rescans when Game.log changes while the app is open.

## Quality maths (`core/quality.ts`)

Each slot modifier is a list of quality segments `[qMin, qMax, valueAtMin, valueAtMax]`, linear inside a segment. Mode `mul` multiplies the stock stat, mode `add` adds to it (power pips). Slots that change the same stat combine (multipliers multiply, additions add). A modifier with no published range is `segs: null`: shown as “unknown”, never guessed; if another slot on the same stat is known, that part is used and the row is marked partial (*).
