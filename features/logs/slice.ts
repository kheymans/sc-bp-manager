import type { StateCreator } from "zustand";
import type { LogEvent, OwnedEntry, ScanResult } from "@/core/schema";
import { matchName, type NameIndex } from "@/core/match";
import type { UserState } from "@/core/userStore";
import { customId, withSource } from "@/features/blueprints/slice";

export type LogsSlice = {
  logPath: string | null; // Game.log or LIVE folder; null = auto-detect
  lastScan: ScanResult | null;
  scanHistory: ScanResult[]; // newest first, last 30
  setLogPath: (p: string | null) => void;
  applyBlueprintEvents: (index: NameIndex, events: LogEvent[], meta: { files: number; auto?: boolean; ms?: number }) => ScanResult;
  recordScanError: (error: string, auto?: boolean) => void;
};

const pushHistory = (h: ScanResult[], r: ScanResult) => [r, ...h].slice(0, 30);

export const createLogsSlice: StateCreator<UserState, [], [], LogsSlice> = (set, get) => ({
  logPath: null,
  lastScan: null,
  scanHistory: [],
  setLogPath: (logPath) => set({ logPath }),
  // Merge "Received Blueprint" events: exact (normalised) name match → owned; otherwise a custom entry
  // the user can link to the right blueprint later. Dedupe by name happens in the parser.
  applyBlueprintEvents: (index, events, meta) => {
    const entries: Record<string, OwnedEntry> = { ...get().entries };
    const added: string[] = [];
    const unmatched: string[] = [];
    for (const ev of events) {
      const exact = matchName(index, ev.name).filter((m) => m.exact);
      const targets = exact.length ? exact.map((m) => ({ id: m.blueprint.id, name: m.blueprint.name })) : [{ id: customId(ev.name), name: ev.name }];
      if (!exact.length) unmatched.push(ev.name);
      for (const { id, name } of targets) {
        const cur = entries[id];
        if (!cur?.owned) added.push(name);
        entries[id] = {
          ...(cur ?? { id, name, sources: [] }),
          owned: true,
          wanted: false,
          sources: withSource(cur, "log"),
          firstSeen: cur?.firstSeen && cur.firstSeen < ev.at ? cur.firstSeen : ev.at,
          logName: ev.name,
        };
      }
    }
    const result: ScanResult = {
      at: new Date().toISOString(),
      files: meta.files,
      events: events.length,
      added: [...new Set(added)],
      unmatched,
      auto: meta.auto,
      ms: meta.ms,
    };
    set((s) => ({ entries, lastScan: result, scanHistory: pushHistory(s.scanHistory, result) }));
    return result;
  },
  recordScanError: (error, auto) => {
    const r: ScanResult = { at: new Date().toISOString(), files: 0, events: 0, added: [], unmatched: [], error, auto };
    set((s) => ({ lastScan: r, scanHistory: pushHistory(s.scanHistory, r) }));
  },
});
