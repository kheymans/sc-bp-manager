"use client";
import { useEffect, useMemo, useState } from "react";
import { FolderOpen, Crosshair, RefreshCw } from "lucide-react";
import { BY_ID, INDEX, SOURCE, VERSION, BLUEPRINTS } from "@/core/dataSource";
import { electron } from "@/core/electron";
import { useUi } from "@/core/uiStore";
import { useUserStore } from "@/core/userStore";
import { KButton, SectionBar } from "@/components/kiosk";
import { PARSERS } from "../parsers";
import { runScan } from "../scanner";
import { scanSummary } from "./RescanButton";
import { localTime } from "@/features/blueprints/components/BlueprintDetail";

export function LogsTab() {
  const { logPath, setLogPath, lastScan, scanHistory, entries, addByName } = useUserStore();
  const { select, setTab } = useUi();
  const [detected, setDetected] = useState<string | null>(null);
  const [dbPath, setDbPath] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState("");
  const [manualMsg, setManualMsg] = useState("");
  const api = electron();

  useEffect(() => {
    api?.logDetect().then(setDetected);
    api?.dbPath().then(setDbPath);
  }, [api]);

  const fromLog = useMemo(
    () => Object.values(entries).filter((e) => e.sources.includes("log")).sort((a, b) => (b.firstSeen ?? "").localeCompare(a.firstSeen ?? "")),
    [entries]
  );
  const custom = Object.values(entries).filter((e) => !BY_ID.has(e.id));
  const owned = BLUEPRINTS.filter((b) => entries[b.id]?.owned || b.default).length;

  const scan = async () => {
    setBusy(true);
    await runScan(false);
    setBusy(false);
  };
  const pick = async () => {
    const p = await api?.logPick();
    if (p) setLogPath(p);
  };
  const open = (id: string) => {
    select(id);
    setTab("blueprints");
  };
  const add = () => {
    if (!manual.trim()) return;
    const r = addByName(INDEX, manual);
    setManualMsg(r.matched ? `Marked owned: ${BY_ID.get(r.id)?.name}` : `Added “${manual.trim()}” as a custom entry (not in the data)`);
    setManual("");
  };

  return (
    <div className="h-full overflow-y-auto pr-2 grid grid-cols-2 gap-4 content-start">
      <div className="space-y-3">
        <SectionBar title="Game log">
          <div className="px-2 space-y-2 text-[12.5px]">
            <div className="text-fog/60">Reads <b>Game.log</b> and every file in <b>logbackups/</b> for “Received Blueprint” notifications, on every launch and when you press Rescan. Game.log is watched while the app is open.</div>
            <div>
              <div className="cond text-[11px] text-fog/50">Log location</div>
              <div className="hairline bg-ink/60 px-2 py-1 break-all text-[12px]">{logPath ?? (detected ? `${detected} (auto-detected)` : "Not found: pick Game.log")}</div>
            </div>
            <div className="flex gap-1.5">
              <KButton onClick={pick} className="flex items-center gap-1.5"><FolderOpen size={13} /> Pick Game.log</KButton>
              {logPath && <KButton onClick={() => setLogPath(null)} className="flex items-center gap-1.5"><Crosshair size={13} /> Auto-detect</KButton>}
              <KButton gold onClick={scan} disabled={busy} className="ml-auto flex items-center gap-1.5"><RefreshCw size={13} className={busy ? "animate-spin" : ""} /> Rescan logs</KButton>
            </div>
            <div className={lastScan?.error ? "text-amber" : "text-aqua"}>{busy ? "Scanning…" : scanSummary(lastScan)}</div>
            {lastScan?.error && <div className="text-amber text-[12px]">{lastScan.error}</div>}
            {lastScan?.added?.length ? <div className="text-fog/70">New: {lastScan.added.join(", ")}</div> : null}
          </div>
        </SectionBar>

        <SectionBar title={`Not in the blueprint data (${custom.length})`} defaultOpen={custom.length > 0}>
          <div className="px-2 text-[12.5px] space-y-1">
            {custom.length === 0 && <div className="text-fog/50">Every blueprint name from the logs matched the data.</div>}
            {custom.map((e) => (
              <button key={e.id} className="kbtn w-full text-left px-2 py-1 normal-case" onClick={() => open(e.id)}>{e.name} <span className="text-fog/50">· link or remove</span></button>
            ))}
          </div>
        </SectionBar>

        <SectionBar title="Add by name">
          <div className="px-2 text-[12.5px] space-y-1.5">
            <div className="text-fog/60">For blueprints from before your oldest log. You can also open any blueprint and press “Mark owned”.</div>
            <div className="flex gap-1.5">
              <input value={manual} onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Blueprint name" className="flex-1 bg-ink/60 hairline px-2 h-7" />
              <KButton onClick={add}>Mark owned</KButton>
            </div>
            {manualMsg && <div className="text-aqua">{manualMsg}</div>}
          </div>
        </SectionBar>

        <SectionBar title="Scan history" defaultOpen={false}>
          <ul className="px-2 text-[12px] space-y-0.5">
            {scanHistory.map((r, i) => (
              <li key={i} className={r.error ? "text-amber" : "text-fog/70"}>
                {localTime(r.at)} · {r.auto ? "auto" : "manual"} · {r.error ? r.error : `${r.files} files, ${r.events} in logs, ${r.added.length} new${r.ms != null ? `, ${(r.ms / 1000).toFixed(1)} s` : ""}`}
              </li>
            ))}
          </ul>
        </SectionBar>

        <SectionBar title="Data" defaultOpen={false}>
          <div className="px-2 text-[12px] text-fog/70 space-y-1">
            <div>Blueprint data: game {SOURCE.gameVersion} (folder data/{VERSION}), {BLUEPRINTS.length} blueprints, fetched {localTime(SOURCE.fetchedAt)}.</div>
            <div>Source: <a className="text-teal underline" href={SOURCE.url} target="_blank" rel="noreferrer">{SOURCE.name}</a>. {SOURCE.note}</div>
            <div>Your database: <span className="break-all">{dbPath || "browser storage"}</span></div>
            <div>Log parsers: {PARSERS.map((p) => p.label).join(", ")}</div>
            <div>Owned: {owned} of {BLUEPRINTS.length}</div>
          </div>
        </SectionBar>
      </div>

      <div>
        <SectionBar title={`Unlocks found in your logs (${fromLog.length})`}>
          <div className="cond grid grid-cols-[150px_1fr] text-[11.5px] text-fog/50 px-2 pb-1"><span>First seen</span><span>Blueprint</span></div>
          <ul className="text-[12.5px]">
            {fromLog.map((e) => (
              <li key={e.id}>
                <button onClick={() => open(e.id)} className="w-full grid grid-cols-[150px_1fr] px-2 py-1 text-left border-b border-line/20 hover:bg-bar/40">
                  <span className="text-fog/60 tabular-nums">{localTime(e.firstSeen)}</span>
                  <span>{e.name}{!BY_ID.has(e.id) && <span className="text-amber"> · not in data</span>}</span>
                </button>
              </li>
            ))}
          </ul>
        </SectionBar>
      </div>
    </div>
  );
}
