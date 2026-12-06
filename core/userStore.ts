// User state (persisted): composed from feature slices. Bump SCHEMA_VERSION and add a step to
// `migrate` whenever the persisted shape changes.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { fileStorage } from "./persist";
import { createBlueprintsSlice, type BlueprintsSlice } from "@/features/blueprints/slice";
import { createLogsSlice, type LogsSlice } from "@/features/logs/slice";

export type UserState = BlueprintsSlice & LogsSlice & { hydrated: boolean };

export const SCHEMA_VERSION = 1;

export function migrate(persisted: unknown, from: number): Partial<UserState> {
  const s = (persisted ?? {}) as Record<string, unknown>;
  // v0 → v1: scanHistory added.
  if (from < 1) s.scanHistory = s.scanHistory ?? [];
  return s as Partial<UserState>;
}

export const useUserStore = create<UserState>()(
  persist(
    (...a) => ({
      ...createBlueprintsSlice(...a),
      ...createLogsSlice(...a),
      hydrated: false,
    }),
    {
      name: "bp-manager",
      version: SCHEMA_VERSION,
      migrate,
      storage: createJSONStorage(() => fileStorage),
      partialize: (s) => ({ entries: s.entries, logPath: s.logPath, lastScan: s.lastScan, scanHistory: s.scanHistory }),
      onRehydrateStorage: () => () => {
        useUserStore.setState({ hydrated: true });
      },
    }
  )
);
