# SC-BP Manager

An unofficial Star Citizen blueprint manager, styled after the in-game Item Fabrication kiosk. It shows which blueprints you own, what materials each one needs, how material quality changes the crafted item's stats, and where those materials can be mined.

![SC-BP Manager](docs/screenshot.png)

> This is a fan project and is not affiliated with, endorsed by, or associated with Cloud Imperium Games or Roberts Space Industries. Star Citizen® is a trademark of Cloud Imperium Games.

## Features

- **Kiosk-style blueprint browser** — category sections, tiles with bundled item pictures, search, and filters for owned / not owned / wanted and size (S0–S4).
- **Owned detection from game logs** — reads `Game.log` and every `logbackups/*.log` in the Star Citizen `LIVE` folder for “Received Blueprint” unlocks. Dedupes repeated log lines and matches names to the wiki catalog. A few starter blueprints are marked owned by default.
- **Rescan logs** — visible in the header, with a short result and last-scan time. The app also scans automatically on every launch (without blocking the UI) and watches `Game.log` while the game is running so new unlocks appear on their own.
- **Wanted list, notes, and ownership** — mark a blueprint owned or wanted, add a personal note, and open the wiki page. The Wanted tab lists the missions that unlock each wanted blueprint.
- **Quality sliders and stat effects** — in the crafting/detail pane, set quality per material slot (or Best / Worst / presets) and a quantity. The Statistics table shows Base, Enhanced, and Delta the same way the kiosk does. Unpublished effects are shown as unknown, never guessed.
- **Where to mine** — in the Materials tab, turn on **Where to mine this material** and click a material to list planets, moons, and fields with published occurrence and spawn percentages (highest occurrence first). In the blueprint detail pane, click a resource row (not its quality slider) to open the same list under the slot list; click again or the close button to hide it. Materials with no mining data get a clear “No mining data” note. Percentages come from wiki data only — nothing is invented.
- **Bundled item pictures** — WebP images are fetched at build time and packaged into the AppImage. The running app loads them from disk and does not download images from the network. Tiles without a picture fall back to a category icon.
- **Shopping list** — **Copy shopping list** puts the materials for the current blueprint (or your wanted list) on the clipboard.

Reference data covers all 1,633 blueprints in game 4.10.3 (slots, materials and amounts, craft time, tier, unlocking missions, dismantle returns).

## Install

### AppImage (Linux)

1. Download the latest AppImage from [Releases](https://github.com/kheymans/sc-bp-manager/releases) (or build one locally, below).
2. Make it executable and run it:

```bash
chmod +x SC-BP\ Manager-*.AppImage
./SC-BP\ Manager-*.AppImage
```

3. Optional desktop entry so the app appears in the menu and the taskbar can use the icon. Install the PNG icons from `build/icons/` into `~/.local/share/icons/hicolor/<size>x<size>/apps/bp-manager.png`, then write `~/.local/share/applications/bp-manager.desktop`:

```ini
[Desktop Entry]
Type=Application
Name=SC-BP Manager
Comment=Star Citizen blueprint manager
Exec=env CHROME_DESKTOP=bp-manager.desktop /path/to/SC-BP-Manager.AppImage --class=bp-manager
Terminal=false
Categories=Game;Utility;
StartupNotify=true
Icon=bp-manager
StartupWMClass=bp-manager
```

Use an absolute `Icon=` path to the 512×512 PNG if the theme icon does not show up. On KDE Plasma (Wayland), `--class=bp-manager` and `CHROME_DESKTOP=bp-manager.desktop` must match the desktop file’s basename so the taskbar finds the icon. Then refresh the desktop database: `kbuildsycoca6 --noincremental` (or the equivalent on your desktop).

User data stays in `~/.config/bp-manager/` regardless of the visible name.

### Build from source

**Prerequisites:** Node.js 20+ and npm. Linux is the primary target (`npm run dist:linux`). `npm run images:fetch` also needs a working network and a recent ImageMagick (`magick`) if you are rebuilding the picture bundle.

```bash
git clone https://github.com/kheymans/sc-bp-manager.git
cd sc-bp-manager
npm install
```

- `npm run dev` — Next.js dev server at http://localhost:3000 (UI only; log scanning needs the desktop app).
- `npm run electron:dev` — Electron wrapper. Run `npm run dev` first, or build `out/` so it can load the static export.
- `npm run dist:linux` — production static export plus a Linux AppImage in `dist/`.
- `npm run dist:win` — Windows installer (optional).
- `npm test` — unit tests for quality maths and log parsers.

## Configuration

- **Game logs** — the app auto-detects the Star Citizen `LIVE` folder (looks for `Game.log` or `logbackups/` under common Wine/Lutris prefixes and Windows `Program Files/Roberts Space Industries/StarCitizen/LIVE`). If it cannot find it, open the Logs tab and use **Pick Game.log**. **Auto-detect** clears a manual path. The chosen path is remembered in the user database.
- **User database** — `~/.config/bp-manager/bp-database.json` holds owned/wanted flags, notes, the log path, and scan history (ids and names only, so a data update does not wipe it). A cache of unchanged backup-log greps lives next to it as `log-cache.json`.

## Updating game data

These write versioned files under `data/<version>/` and do not overwrite `data/user-overrides.json`.

| Command | What it does |
| --- | --- |
| `npm run data:update -- --version 4.10.3` | Downloads blueprints and crafted-item stats from the Star Citizen Wiki API into `data/<version>/blueprints.json` and points `data/current.ts` at that version. Omit `--version` to use the wiki’s default LIVE version. Older versions stay on disk. |
| `npm run images:fetch -- --version 4.10.3` | Downloads and converts item pictures into `assets/items/<version>/` and writes `data/<version>/images.json`. `npm run images:copy` (also part of `npm run build` / `dist:linux`) copies them to `public/items` for the AppImage. Prefer a wiki or official shot; in-game kiosk crops are last resort, recorded as source `"in-game kiosk screenshot"`. |
| `npm run mining:update -- --version 4.10.3` | Refreshes `data/<version>/mining.json` from the wiki commodities API (per-commodity detail records, so occurrence and spawn percentages are real). Re-run after a data update if spawn tables changed. |

## Project structure

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the data flow, log scanner, quality maths, and how to add a blueprint, tab, or log parser.

## Extending the app

- **Fix or add a blueprint** without waiting for a data refresh: edit `data/user-overrides.json` (never overwritten by the update scripts). You can add a blueprint, `patch` fields on an existing id, or `hide` an id. The shape is `Blueprint` in `core/schema.ts`.
- **New game version:** `npm run data:update -- --version 4.11`, then refresh pictures and mining data for that version if you need them.
- **Log parser / tab:** see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Parsers live in `features/logs/parsers/`; tabs are registered in `app/registry.tsx`.

## Credits and attribution

- Blueprint, item, and mission data: [Star Citizen Wiki API](https://api.star-citizen.wiki/api/blueprints) ([docs](https://github.com/StarCitizenWiki/API)).
- Item pictures: wiki API / [starcitizen.tools](https://starcitizen.tools), bundled at build time; some items use in-game kiosk crops.
- Mining locations and spawn/occurrence percentages: [Wiki commodities API](https://api.star-citizen.wiki/api/commodities).
- Crafting overview: [Crafting Gameplay Guide](https://api.star-citizen.wiki/comm-links/19652), [Ore quality](https://starcitizen.tools/Ore_quality).

## License

[MIT](LICENSE) © 2026 K Mans / kheymans.
