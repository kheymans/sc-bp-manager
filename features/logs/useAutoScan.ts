"use client";
import { useEffect } from "react";
import { electron } from "@/core/electron";
import { useUserStore } from "@/core/userStore";
import { runScan } from "./scanner";

/**
 * Scan once on launch (after the database has loaded, in the background), then keep watching
 * Game.log: when it grows while the game runs, rescan so new unlocks show up by themselves.
 */
export function useAutoScan(pollMs = 20000) {
  const hydrated = useUserStore((s) => s.hydrated);
  useEffect(() => {
    if (!hydrated) return;
    const api = electron();
    let last: string | null = null;
    let stopped = false;
    const t0 = setTimeout(() => void runScan(true), 300); // let the first frame paint
    const id = setInterval(async () => {
      if (!api || stopped) return;
      const st = await api.logStat(useUserStore.getState().logPath);
      const sig = st ? `${st.size}:${st.mtime}` : null;
      if (last !== null && sig !== null && sig !== last) void runScan(true);
      last = sig;
    }, pollMs);
    return () => {
      stopped = true;
      clearTimeout(t0);
      clearInterval(id);
    };
  }, [hydrated, pollMs]);
}
