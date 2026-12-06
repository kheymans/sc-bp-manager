"use client";
import { X } from "lucide-react";
import { miningFor, type MineLocation } from "@/core/dataSource";

function fmtPct(n: number | null): string {
  if (n == null) return "—";
  return Number.isInteger(n) ? `${n}%` : `${n.toFixed(1)}%`;
}

function methodLabel(m: string): string {
  if (m === "ship") return "ship";
  if (m === "ROC") return "ROC";
  if (m === "hand") return "hand";
  return m;
}

/** Shared "Where to mine" list used by the Materials tab and the blueprint detail pane. */
export function MineLocations({
  name,
  onClose,
  className,
}: {
  name: string;
  onClose?: () => void;
  className?: string;
}) {
  const data = miningFor(name);
  const locs: MineLocation[] = data?.locations ?? [];
  const hasAny = Boolean(data);
  const hasPct = locs.some((l) => l.occurrence != null || l.spawn != null);
  return (
    <div className={className ?? "mb-3"}>
      <div className="section-bar cond text-[11.5px] text-fog/50 px-2 py-1 flex items-center gap-2">
        <span>Where to mine</span>
        <span className="text-fog/80 uppercase">{name}</span>
        {data?.rawName && <span className="text-fog/40">· mined as {data.rawName}</span>}
        <span className="ml-auto">{locs.length ? `${locs.length} location${locs.length === 1 ? "" : "s"}` : ""}</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 p-0.5 text-fog/50 hover:text-fog"
            title="Hide mining locations"
          >
            <X size={14} />
          </button>
        )}
      </div>
      {!hasAny || locs.length === 0 ? (
        <div className="px-2 py-3 text-[13px] text-fog/60">No mining data</div>
      ) : (
        <div className="max-h-[280px] overflow-y-auto border-b border-line/30 max-w-[760px]">
          <div className="cond grid grid-cols-[210px_70px_90px_64px_72px_100px] gap-x-3 text-[11px] text-fog/45 px-2 py-1">
            <span>System · body</span>
            <span className="text-right">{hasPct ? "Occurrence" : ""}</span>
            <span />
            <span className="text-right">{hasPct ? "Spawn" : ""}</span>
            <span>Method</span>
            <span>Deposit</span>
          </div>
          {locs.map((l, i) => (
            <div
              key={`${l.system}-${l.body}-${i}`}
              className="grid grid-cols-[210px_70px_90px_64px_72px_100px] gap-x-3 items-center px-2 py-[5px] text-[12.5px] border-b border-line/15"
            >
              <div className="min-w-0 pr-2 truncate">
                <span className="text-fog/55 cond uppercase text-[11px]">{l.system}</span>
                <span className="text-fog/40"> · </span>
                <span className="text-fog">{l.body}</span>
                {l.parent && <span className="text-fog/45"> ({l.parent})</span>}
              </div>
              <span className="text-right cond text-aqua tabular-nums">{fmtPct(l.occurrence)}</span>
              <span className="px-2">
                {l.occurrence != null ? (
                  <span className="block h-1.5 bg-ink hairline overflow-hidden">
                    <span className="block h-full bg-teal/80" style={{ width: `${Math.max(2, Math.min(100, l.occurrence))}%` }} />
                  </span>
                ) : (
                  <span className="block h-1.5" />
                )}
              </span>
              <span className="text-right cond text-fog/70 tabular-nums">{fmtPct(l.spawn)}</span>
              <span className="cond uppercase text-[11px] text-amber/80 truncate">{(l.methods.length ? l.methods : data?.methods ?? []).map(methodLabel).join(" · ") || "—"}</span>
              <span className="text-fog/55 truncate text-[12px]">{l.deposit || l.bodyType || "—"}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
