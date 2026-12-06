import type { LogEvent } from "../../../core/schema.ts";
import { TS, type LogParser } from "./types.ts";

// Star Citizen 4.10.x, Game.log:
// <2026-12-06T19:30:19.075Z> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: Parallax Energy Assault Rifle: " [45] to queue. ...
// The same unlock is echoed on a bare line and by UpdateNotificationItem (Next / StartFade / Remove),
// so we count the "Added notification" line and fall back to the echo line only if needed.
const ADDED = new RegExp(`^<${TS}>.*Added notification "Received Blueprint:\\s*(.+?)\\s*:?\\s*"`);
const ECHO = new RegExp(`^<${TS}>\\s+"Received Blueprint:\\s*(.+?)\\s*:?\\s*"\\s*\\[(\\d+)\\]`);

export function cleanLogName(raw: string): string {
  return raw.replace(/\s*:\s*$/, "").replace(/\s+/g, " ").trim();
}

export const blueprintReceived: LogParser = {
  id: "blueprint-received",
  label: "Blueprint unlocked",
  needle: "Received Blueprint",
  parse(line, file) {
    let m = ADDED.exec(line);
    if (m) return { type: "blueprint-received", at: m[1], name: cleanLogName(m[2]), file, data: { line: "added" } };
    m = ECHO.exec(line);
    if (m) return { type: "blueprint-received", at: m[1], name: cleanLogName(m[2]), file, data: { line: "echo" } };
    return null;
  },
  // One event per blueprint name, earliest time wins. Echo lines only count for files without Added lines.
  dedupe(events: LogEvent[]) {
    const filesWithAdded = new Set(events.filter((e) => e.data?.line === "added").map((e) => e.file));
    const best = new Map<string, LogEvent>();
    for (const e of events) {
      if (e.data?.line === "echo" && filesWithAdded.has(e.file)) continue;
      const k = e.name.toLowerCase();
      const cur = best.get(k);
      if (!cur || e.at < cur.at) best.set(k, e);
    }
    return [...best.values()].sort((a, b) => a.at.localeCompare(b.at));
  },
};
