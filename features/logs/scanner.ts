import type { ScanResult } from "@/core/schema";
import { electron } from "@/core/electron";
import { INDEX } from "@/core/dataSource";
import { useUserStore } from "@/core/userStore";
import { NEEDLES, parseLines, dedupeAll } from "./parsers";

let running: Promise<ScanResult> | null = null;

/** Scan Game.log + logbackups and merge new blueprint unlocks. Safe to call repeatedly. */
export function runScan(auto = false): Promise<ScanResult> {
  if (running) return running;
  running = (async () => {
    const st = useUserStore.getState();
    const api = electron();
    if (!api) {
      const msg = "Log scanning needs the desktop app.";
      st.recordScanError(msg, auto);
      return useUserStore.getState().lastScan!;
    }
    try {
      const res = await api.logScan(st.logPath, NEEDLES);
      if (!res.ok || !res.files) {
        st.recordScanError(res.error ?? "Scan failed", auto);
        return useUserStore.getState().lastScan!;
      }
      const all = res.files.flatMap((f) => parseLines(f.lines, f.file));
      const byType = dedupeAll(all);
      return useUserStore.getState().applyBlueprintEvents(INDEX, byType["blueprint-received"] ?? [], {
        files: res.files.length,
        auto,
        ms: res.ms,
      });
    } catch (err) {
      st.recordScanError(String(err), auto);
      return useUserStore.getState().lastScan!;
    }
  })().finally(() => {
    running = null;
  });
  return running;
}

export const isScanning = () => running !== null;
