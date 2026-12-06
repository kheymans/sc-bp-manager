"use client";
import { useEffect, useState } from "react";
import clsx from "clsx";
import { Minus, Plus } from "lucide-react";
import type { Blueprint } from "@/core/schema";
import { formatQty, Q_BEST, Q_MAX, Q_MIN, Q_STOCK, Q_WORST } from "@/core/quality";
import { useUi } from "@/core/uiStore";
import { KButton } from "@/components/kiosk";
import { MineLocations } from "@/features/materials/components/MineLocations";

const PRESETS = [
  { label: "Stock (Q500)", q: 500 },
  { label: "Worst ore (Q245)", q: Q_WORST },
  { label: "Q600", q: 600 },
  { label: "Q700", q: 700 },
  { label: "Q800", q: 800 },
  { label: "Q900", q: 900 },
  { label: "Best (Q1000)", q: Q_BEST },
];

export function useQualities(b: Blueprint): number[] {
  const q = useUi((s) => s.qualities[b.id]);
  return b.slots.map((_, i) => q?.[i] ?? Q_STOCK);
}

export function MaterialsColumn({ b }: { b: Blueprint }) {
  const qualities = useQualities(b);
  const { setQuality, setAllQualities, quantity, setQuantity } = useUi();
  const n = b.slots.length;
  const allSame = qualities.every((q) => q === qualities[0]);
  const [mineSlot, setMineSlot] = useState<number | null>(null);
  useEffect(() => { setMineSlot(null); }, [b.id]);
  const mined = mineSlot != null ? b.slots[mineSlot] : undefined;

  const toggleMine = (i: number) => setMineSlot((cur) => (cur === i ? null : i));

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 items-end pb-2 border-b border-line/40">
        <div>
          <div className="cond text-[11px] text-fog/50">Quality preset</div>
          <select
            value={allSame ? qualities[0] : ""}
            onChange={(e) => e.target.value !== "" && setAllQualities(b.id, Number(e.target.value), n)}
            className="cond bg-ink/60 hairline text-fog/90 text-[13px] px-1 h-7 w-[132px]"
          >
            {!allSame && <option value="">Mixed</option>}
            {PRESETS.map((p) => <option key={p.q} value={p.q}>{p.label}</option>)}
          </select>
        </div>
        <div>
          <div className="cond text-[11px] text-fog/50">Set every slot to:</div>
          <div className="flex gap-1.5">
            <KButton className="flex-1 h-7" onClick={() => setAllQualities(b.id, Q_BEST, n)}>Best material</KButton>
            <KButton className="flex-1 h-7" onClick={() => setAllQualities(b.id, Q_WORST, n)}>Worst material</KButton>
          </div>
        </div>
        <div className="flex items-center gap-1.5 col-span-2">
          <span className="cond text-[12px] text-fog/60">Quantity:</span>
          <KButton className="h-6 w-7 flex items-center justify-center" onClick={() => setQuantity(quantity - 1)}><Minus size={12} /></KButton>
          <input
            value={String(quantity).padStart(3, "0")}
            onChange={(e) => setQuantity(Number(e.target.value.replace(/\D/g, "")) || 1)}
            className="cond w-12 h-6 text-center bg-ink/60 hairline text-[13px]"
          />
          <KButton className="h-6 w-7 flex items-center justify-center" onClick={() => setQuantity(quantity + 1)}><Plus size={12} /></KButton>
          <KButton className="h-6 ml-auto" onClick={() => setAllQualities(b.id, Q_STOCK, n)} title="All slots back to stock quality 500">Reset</KButton>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto pt-2 space-y-2.5 pr-1">
        {b.slots.length === 0 && <p className="cond text-fog/50 text-[13px]">No material data for this blueprint.</p>}
        {b.slots.map((s, i) => {
          const q = qualities[i];
          const affects = s.mods.map((m) => m.label);
          const unknown = s.mods.filter((m) => !m.segs).map((m) => m.label);
          const belowMin = s.minQ != null && q < s.minQ;
          const selected = mineSlot === i;
          return (
            <div
              key={`${s.name}-${i}`}
              onClick={() => toggleMine(i)}
              className={clsx(
                "cursor-pointer",
                selected && "outline outline-1 outline-[#e2c64a] shadow-[0_0_12px_rgba(226,198,74,0.22)]",
              )}
              title={`Where to mine ${s.material}`}
            >
              <div className="slot-bar flex items-baseline gap-2 px-2 py-[3px]">
                <span className="cond uppercase text-[14px] tracking-wide text-amber">{s.name}</span>
                <span className={clsx("cond text-[11.5px] truncate", unknown.length ? "text-amber/80" : "text-teal/80")}>
                  {affects.length ? `affects ${[...new Set(affects)].join(", ")}` : "no stat effect"}
                  {unknown.length ? " · effect not published" : ""}
                </span>
              </div>
              <div className={clsx("flex items-center gap-2 px-2 py-2 border-x border-b border-line/30", selected ? "bg-bar/50" : "bg-deep/60")}>
                <span className="w-7 h-7 shrink-0 flex items-center justify-center bg-amber/15 border border-amber/40 cond text-[11px] text-amber">
                  {s.material.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="cond uppercase text-[13px] text-fog truncate">{s.material}</div>
                  <div className="cond text-[10.5px] text-fog/45">
                    {s.kind === "item" ? "item" : "resource"}
                    {s.minQ != null && s.minQ > 1 ? ` · min Q${s.minQ}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 w-[46%]" onClick={(e) => e.stopPropagation()}>
                  <span className="cond text-[12px] text-fog/60">Q</span>
                  <input
                    type="range"
                    min={Q_MIN}
                    max={Q_MAX}
                    step={1}
                    value={q}
                    onChange={(e) => setQuality(b.id, i, Number(e.target.value), b.slots.length)}
                    className="qslider flex-1"
                  />
                  <input
                    value={q}
                    onChange={(e) => setQuality(b.id, i, Math.max(0, Math.min(1000, Number(e.target.value.replace(/\D/g, "")) || 0)), b.slots.length)}
                    className={clsx("cond w-11 h-6 text-center bg-ink/60 hairline text-[12px]", belowMin && "text-amber border-amber")}
                    title={belowMin ? `Below this slot's minimum quality (${s.minQ})` : "Material quality 0–1000"}
                  />
                </div>
                <span className="cond text-[13px] text-fog/80 w-[70px] text-right">{formatQty(s, quantity)}</span>
              </div>
            </div>
          );
        })}
      </div>

      {mined && (
        <div className="shrink-0 pt-2 border-t border-line/40">
          <MineLocations name={mined.material} onClose={() => setMineSlot(null)} className="mb-0" />
        </div>
      )}
    </div>
  );
}
