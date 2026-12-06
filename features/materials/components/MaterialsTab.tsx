"use client";
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Search } from "lucide-react";
import { BY_ID, MATERIALS, miningFor, type MineLocation } from "@/core/dataSource";
import { formatQty } from "@/core/quality";
import { useUi } from "@/core/uiStore";
import { useUserStore } from "@/core/userStore";
import { EmptyState, KButton, Chip } from "@/components/kiosk";
import { isOwned } from "@/features/blueprints/slice";

export function MaterialsList() {
  const [q, setQ] = useState("");
  const [mineOnly, setMineOnly] = useState(true);
  const entries = useUserStore((s) => s.entries);
  const { material, setMaterial, showMine, setShowMine } = useUi();
  const rows = useMemo(() => {
    return MATERIALS.map((m) => {
      const ownedUses = m.uses.filter((u) => {
        const b = BY_ID.get(u.blueprintId);
        return b && isOwned(entries, b);
      });
      const wantedUses = m.uses.filter((u) => entries[u.blueprintId]?.wanted);
      return { m, owned: ownedUses.length, wanted: wantedUses.length };
    })
      .filter((r) => (!mineOnly || r.owned > 0 || r.wanted > 0) && r.m.name.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => b.owned - a.owned || a.m.name.localeCompare(b.m.name));
  }, [entries, q, mineOnly]);

  return (
    <div className="h-full flex flex-col min-h-0">
      <label className="flex items-center gap-1.5 hairline bg-ink/50 px-2 h-7 mb-1.5">
        <Search size={14} className="text-fog/70" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search materials" className="flex-1 bg-transparent outline-none text-[13px] placeholder:text-fog/50" />
      </label>
      <div className="flex items-center gap-1.5 mb-2">
        <span className="cond text-[12px] text-fog/60">Show:</span>
        <Chip label="Used by my blueprints" on={mineOnly} onClick={() => setMineOnly(!mineOnly)} />
        <Chip label="Where to mine this material" on={showMine} onClick={() => setShowMine(!showMine)} />
        <span className="ml-auto cond text-fog/45 text-[12px]">{rows.length}</span>
      </div>
      <div className="cond grid grid-cols-[1fr_52px_52px_52px] text-[11px] text-fog/50 px-2 pb-1">
        <span>Material</span><span className="text-right">Owned</span><span className="text-right">Wanted</span><span className="text-right">All</span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-[3px]">
        {rows.map(({ m, owned, wanted }) => (
          <button
            key={m.name}
            onClick={() => setMaterial(m.name)}
            className={clsx("tile w-full grid grid-cols-[1fr_52px_52px_52px] items-center px-2 py-1.5 text-left", material === m.name && "tile-selected")}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 shrink-0 flex items-center justify-center bg-amber/15 border border-amber/40 cond text-[10px] text-amber">{m.name.slice(0, 2).toUpperCase()}</span>
              <span className="cond uppercase text-[13px] truncate">{m.name}</span>
            </span>
            <span className="cond text-right text-aqua text-[13px]">{owned || "·"}</span>
            <span className="cond text-right text-gold text-[13px]">{wanted || "·"}</span>
            <span className="cond text-right text-fog/50 text-[13px]">{m.uses.length}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function MaterialDetail() {
  const { material, select, setTab, setMaterial, showMine } = useUi();
  const entries = useUserStore((s) => s.entries);
  const m = MATERIALS.find((x) => x.name === material);
  if (!m) return <EmptyState text="Select a material" />;
  const uses = m.uses
    .map((u) => ({ u, b: BY_ID.get(u.blueprintId)! }))
    .filter((x) => x.b)
    .sort((a, c) => Number(isOwned(entries, c.b)) - Number(isOwned(entries, a.b)) || a.b.name.localeCompare(c.b.name));
  const effects = new Map<string, number>();
  for (const { u } of uses) for (const a of u.affects) effects.set(a, (effects.get(a) ?? 0) + 1);
  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex items-end gap-3 mb-2">
        <div className="flex-1">
          <h2 className="cond uppercase text-[26px] text-gold leading-none">{m.name}</h2>
          <div className="cond text-[13px] text-fog/60 mt-1">{m.kind === "item" ? "Item (counted)" : "Resource (SCU)"} · used by {m.uses.length} blueprints</div>
          <div className="text-[12px] text-fog/60 mt-1">Affects: {[...effects].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n})`).join(" · ") || "nothing"}</div>
        </div>
        <KButton onClick={() => { setMaterial(m.name); setTab("blueprints"); }}>Show in blueprints</KButton>
      </div>
      {showMine && <MineLocations name={m.name} />}
      <div className="cond grid grid-cols-[1fr_170px_90px_1fr] text-[11.5px] text-fog/50 px-2 py-1 section-bar">
        <span>Blueprint</span><span>Slot</span><span className="text-right pr-3">Amount</span><span>Affects</span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto">
        {uses.map(({ u, b }, i) => {
          const owned = isOwned(entries, b);
          return (
            <button
              key={`${b.id}-${i}`}
              onClick={() => { select(b.id); setTab("blueprints"); }}
              className="w-full grid grid-cols-[1fr_170px_90px_1fr] px-2 py-1 text-[12.5px] text-left border-b border-line/20 hover:bg-bar/40"
            >
              <span className={clsx("truncate", owned ? "text-fog" : "text-fog/45")}>
                {owned && <span className="text-teal mr-1">✓</span>}
                {entries[b.id]?.wanted && <span className="text-gold mr-1">★</span>}
                {b.name}
              </span>
              <span className="text-amber/80 cond uppercase text-[12px] truncate">{u.slot}</span>
              <span className="text-right pr-3 cond">{formatQty(u)}</span>
              <span className="text-fog/60 truncate">{u.affects.join(", ") || "—"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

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

function MineLocations({ name }: { name: string }) {
  const data = miningFor(name);
  const locs: MineLocation[] = data?.locations ?? [];
  const hasAny = Boolean(data);
  const hasPct = locs.some((l) => l.occurrence != null || l.spawn != null);
  return (
    <div className="mb-3">
      <div className="section-bar cond text-[11.5px] text-fog/50 px-2 py-1 flex items-center gap-2">
        <span>Where to mine</span>
        {data?.rawName && <span className="text-fog/40">· mined as {data.rawName}</span>}
        <span className="ml-auto">{locs.length ? `${locs.length} location${locs.length === 1 ? "" : "s"}` : ""}</span>
      </div>
      {!hasAny || locs.length === 0 ? (
        <div className="px-2 py-3 text-[13px] text-fog/60">No spawn data</div>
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
