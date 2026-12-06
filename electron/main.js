// Wayland (and Chromium) match the window to a .desktop file via app_id /
// CHROME_DESKTOP. This must be set BEFORE requiring electron, otherwise Plasma
// looks for "BP Manager.desktop" (from productName) and shows the default icon.
process.env.CHROME_DESKTOP = "bp-manager.desktop";

const { app, BrowserWindow, ipcMain, dialog, Menu, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const os = require("os");
const readline = require("readline");

// Visible window / header title. Internal ids stay "bp-manager".
const APP_NAME = "SC-BP Manager";
// Keep userData at ~/.config/bp-manager even if the visible name changes.
app.setPath("userData", path.join(app.getPath("appData"), "bp-manager"));
if (process.platform === "linux") {
  if (typeof app.setDesktopName === "function") app.setDesktopName("bp-manager.desktop");
  app.commandLine.appendSwitch("class", "bp-manager");
}

function createWindow() {
  const iconPath = path.join(__dirname, "icon.png");
  const win = new BrowserWindow({
    width: 1500,
    height: 950,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#071315",
    title: APP_NAME,
    autoHideMenuBar: true,
    icon: iconPath,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });
  if (fs.existsSync(iconPath)) {
    try { win.setIcon(iconPath); } catch (_) {}
  }

  // Hide File/Edit/View/Window/Help, but keep a hidden Edit menu so Ctrl+C/V/X/A still work in inputs.
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: "Edit",
        submenu: [
          { role: "undo" },
          { role: "redo" },
          { type: "separator" },
          { role: "cut" },
          { role: "copy" },
          { role: "paste" },
          { role: "selectAll" },
        ],
      },
      { label: "View", submenu: [{ role: "reload" }, { role: "toggleDevTools" }] },
    ])
  );
  win.setMenuBarVisibility(false);

  // Links (wiki pages) open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });

  const staticPath = path.join(__dirname, "../out/index.html");
  if (fs.existsSync(staticPath)) win.loadFile(staticPath);
  else win.loadURL("http://localhost:3000");

  // Testing aid: BP_SCREENSHOT=/path/shot.png [BP_SCREENSHOT_JS="..."] captures the window after load
  // (works on Wayland, where external screenshot tools need a portal prompt).
  if (process.env.BP_SCREENSHOT) {
    win.webContents.once("did-finish-load", () => {
      setTimeout(async () => {
        try {
          if (process.env.BP_SCREENSHOT_JS) {
            await win.webContents.executeJavaScript(process.env.BP_SCREENSHOT_JS);
            await new Promise((r) => setTimeout(r, Number(process.env.BP_SCREENSHOT_WAIT || 2500)));
          }
          const img = await win.webContents.capturePage();
          fs.writeFileSync(process.env.BP_SCREENSHOT, img.toPNG());
          console.log("screenshot saved:", process.env.BP_SCREENSHOT);
        } catch (err) {
          console.log("screenshot failed:", err.message);
        }
        if (process.env.BP_SCREENSHOT_QUIT) app.quit();
      }, Number(process.env.BP_SCREENSHOT_DELAY || 6000));
    });
  }
}

// ---------- Database: <userData>/bp-database.json ----------
const dbFile = () => path.join(app.getPath("userData"), "bp-database.json");

ipcMain.handle("db-load", () => {
  try {
    return fs.readFileSync(dbFile(), "utf8");
  } catch {
    return null;
  }
});

ipcMain.handle("db-save", (_e, json) => {
  try {
    const file = dbFile();
    const tmp = file + ".tmp";
    fs.writeFileSync(tmp, String(json));
    fs.renameSync(tmp, file);
    return true;
  } catch (err) {
    console.log("db save failed:", err.message);
    return false;
  }
});

ipcMain.handle("db-path", () => dbFile());

// ---------- Game log scanner ----------
// Star Citizen writes <LIVE>/Game.log for the current session and moves older sessions to
// <LIVE>/logbackups/*.log. Blueprint unlocks appear as "Received Blueprint: <name>:" notifications.
const RSI_LIVE = path.join("Roberts Space Industries", "StarCitizen", "LIVE");

function candidateLiveDirs() {
  const home = os.homedir();
  const prefixes = [
    path.join(home, "Games", "star-citizen"),
    path.join(home, "Games", "starcitizen"),
    path.join(home, ".wine"),
    path.join(home, ".local", "share", "lutris", "prefixes", "star-citizen"),
    path.join(home, "Games", "lutris", "star-citizen"),
  ];
  const out = [];
  for (const p of prefixes) {
    out.push(path.join(p, "drive_c", "Program Files", RSI_LIVE));
  }
  if (process.platform === "win32") {
    for (const d of ["C:", "D:", "E:"]) out.push(path.join(`${d}\\`, "Program Files", RSI_LIVE));
  }
  return out;
}

function detectLiveDir() {
  for (const dir of candidateLiveDirs()) {
    if (fs.existsSync(path.join(dir, "Game.log")) || fs.existsSync(path.join(dir, "logbackups"))) return dir;
  }
  return null;
}

// Accept either the LIVE folder or the Game.log file itself.
function liveDirOf(p) {
  if (!p) return detectLiveDir();
  try {
    const st = fs.statSync(p);
    return st.isDirectory() ? p : path.dirname(p);
  } catch {
    return null;
  }
}

function listLogFiles(liveDir) {
  const files = [];
  const main = path.join(liveDir, "Game.log");
  if (fs.existsSync(main)) files.push(main);
  const backups = path.join(liveDir, "logbackups");
  try {
    for (const f of fs.readdirSync(backups)) if (f.toLowerCase().endsWith(".log")) files.push(path.join(backups, f));
  } catch {}
  return files;
}

// Cache matching lines per backup file (they never change): <userData>/log-cache.json
const cacheFile = () => path.join(app.getPath("userData"), "log-cache.json");
function loadCache() {
  try {
    return JSON.parse(fs.readFileSync(cacheFile(), "utf8"));
  } catch {
    return {};
  }
}

function grepFile(file, needles) {
  return new Promise((resolve) => {
    const lines = [];
    const rl = readline.createInterface({ input: fs.createReadStream(file, { encoding: "utf8" }), crlfDelay: Infinity });
    rl.on("line", (l) => {
      for (const n of needles) {
        if (l.includes(n)) {
          lines.push(l);
          break;
        }
      }
    });
    rl.on("close", () => resolve(lines));
    rl.on("error", () => resolve(lines));
  });
}

let scanning = null;
// needles: substrings from the renderer's parser registry (features/logs/parsers).
ipcMain.handle("log-scan", (_e, logPath, needles) => {
  const list = Array.isArray(needles) && needles.length ? needles.map(String) : ["Received Blueprint"];
  if (scanning) return scanning;
  scanning = (async () => {
    const started = Date.now();
    const liveDir = liveDirOf(logPath);
    if (!liveDir) return { ok: false, error: "Star Citizen LIVE folder not found. Set the Game.log path." };
    const files = listLogFiles(liveDir);
    if (!files.length) return { ok: false, error: `No Game.log or logbackups in ${liveDir}` };
    const cache = loadCache();
    const nextCache = {};
    const results = [];
    for (const file of files) {
      let st;
      try {
        st = fs.statSync(file);
      } catch {
        continue;
      }
      const key = `${file}|${st.size}|${Math.round(st.mtimeMs)}|${list.join("\u0001")}`;
      let lines = cache[key];
      if (!lines) lines = await grepFile(file, list);
      if (file.includes("logbackups")) nextCache[key] = lines;
      results.push({ file: path.basename(file), lines });
    }
    try {
      fs.writeFileSync(cacheFile(), JSON.stringify(nextCache));
    } catch {}
    return { ok: true, liveDir, files: results, ms: Date.now() - started };
  })().finally(() => {
    scanning = null;
  });
  return scanning;
});

ipcMain.handle("log-detect", () => detectLiveDir());

ipcMain.handle("log-pick", async () => {
  const res = await dialog.showOpenDialog({
    title: "Select Star Citizen Game.log (in the LIVE folder)",
    properties: ["openFile", "showHiddenFiles"],
    filters: [{ name: "Game log", extensions: ["log"] }],
    defaultPath: detectLiveDir() || os.homedir(),
  });
  return res.canceled ? null : res.filePaths[0];
});

// Report Game.log size/mtime so the renderer can auto-rescan while the game runs.
ipcMain.handle("log-stat", (_e, logPath) => {
  const dir = liveDirOf(logPath);
  if (!dir) return null;
  try {
    const st = fs.statSync(path.join(dir, "Game.log"));
    return { size: st.size, mtime: st.mtimeMs };
  } catch {
    return null;
  }
});

app.whenReady().then(createWindow);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
