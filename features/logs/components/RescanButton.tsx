"use client";
import { useState } from "react";
import { RefreshCw } from "lucide-react";
import clsx from "clsx";
import { useUserStore } from "@/core/userStore";
import { runScan } from "../scanner";

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export function scanSummary(r: ReturnType<typeof useUserStore.getState>["lastScan"]): string {
  if (!r) return "Not scanned yet";
  if (r.error) return `Scan failed · ${hhmm(r.at)}`;
  const n = r.added.length;
  return `${n ? `${n} new` : "No new"} blueprint${n === 1 ? "" : "s"} · ${r.events} in logs · ${hhmm(r.at)}`;
}

export function RescanButton() {
  const lastScan = useUserStore((s) => s.lastScan);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(false);
  const click = async () => {
    setBusy(true);
    await runScan(false);
    setBusy(false);
    setFlash(true);
    setTimeout(() => setFlash(false), 2500);
  };
  return (
    <div className="flex items-center gap-2">
      <div className="text-right leading-tight">
        <div className={clsx("cond text-[12.5px]", lastScan?.error ? "text-amber" : flash || (lastScan?.added.length ?? 0) > 0 ? "text-aqua" : "text-fog/70")}
          title={lastScan?.error ?? (lastScan?.added.length ? `New: ${lastScan.added.join(", ")}` : undefined)}>
          {busy ? "Scanning Game.log + logbackups…" : scanSummary(lastScan)}
        </div>
        {lastScan && !lastScan.error && <div className="cond text-[10.5px] text-fog/40">{lastScan.files} log files{lastScan.auto ? " · auto" : ""}</div>}
      </div>
      <button onClick={click} disabled={busy} className="kbtn kbtn-gold h-8 px-3 flex items-center gap-1.5 text-[14px]">
        <RefreshCw size={14} className={busy ? "animate-spin" : ""} /> Rescan logs
      </button>
    </div>
  );
}
