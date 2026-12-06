"use client";
import clsx from "clsx";
import type { Blueprint } from "@/core/schema";
import { formatNum, statRows, tone } from "@/core/quality";

export function StatsTable({ b, qualities }: { b: Blueprint; qualities: number[] }) {
  const rows = statRows(b.slots, qualities, b.stats);
  const unknown = rows.some((r) => r.effect && !r.effect.known);
  const partial = rows.some((r) => r.effect && r.effect.known && r.effect.partial);
  const noBase = rows.some((r) => r.base == null);
  return (
    <div className="hairline bg-deep/50">
      <div className="section-bar px-2 py-[3px] cond uppercase text-[14px] text-aqua tracking-wide" style={{ borderLeftColor: "#e2c64a" }}>
        Statistics
      </div>
      <table className="w-full text-[12.5px]">
        <thead>
          <tr className="cond text-fog/60 text-[12px]">
            <th className="text-left font-normal px-3 py-1.5">Attribute</th>
            <th className="text-left font-normal px-2">Base Stats</th>
            <th className="text-left font-normal px-2">Enhanced Stats</th>
            <th className="text-left font-normal px-2">Delta</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const known = !r.effect || r.effect.known;
            const delta = r.base != null && r.enhanced != null ? r.enhanced - r.base : null;
            // Colour by the direction of the quality effect, not the sign of the delta: a colder
            // Min Temp (more negative) is an improvement even though the number goes down.
            const dir = r.effect && r.effect.known ? r.effect.add || r.effect.multiplier - 1 : 0;
            const t = tone(r.effect?.better ?? null, dir);
            const addOnly = r.base == null && r.effect && r.effect.known;
            const signed = (v: number) => `${v > 0 ? "+" : ""}${formatNum(v, r.dp)}`;
            return (
              <tr key={r.key} className="border-t border-line/25 odd:bg-bar/25" title={r.effect ? `Changed by: ${r.effect.slots.join(", ")}` : "Not changed by material quality"}>
                <td className="px-3 py-1">
                  {r.label}
                  {r.effect && <span className="text-teal/60 ml-1">•</span>}
                  {r.effect?.known && r.effect.partial && <span className="text-amber/80 ml-0.5" title="Another slot also changes this stat but its range isn't published">*</span>}
                </td>
                <td className="px-2 tabular-nums">{r.base != null ? formatNum(r.base, r.dp, r.unit) : "—"}</td>
                <td className={clsx("px-2 tabular-nums", t === "good" && "text-aqua", t === "bad" && "text-amber")}>
                  {!known ? "—" : r.enhanced != null ? formatNum(r.enhanced, r.dp, r.unit) : addOnly ? `×${r.effect!.multiplier.toFixed(4)}${r.effect!.add ? ` ${signed(r.effect!.add)}` : ""}` : "—"}
                </td>
                <td className={clsx("px-2 tabular-nums", t === "good" && "text-aqua", t === "bad" && "text-amber")}>
                  {!known ? "unknown" : delta == null ? (addOnly ? `${((r.effect!.multiplier - 1) * 100).toFixed(2)}%` : "·") : Math.abs(delta) < 1e-9 ? "·" : signed(delta)}
                </td>
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr><td colSpan={4} className="px-3 py-2 text-fog/50 cond">No stat data for this item.</td></tr>
          )}
        </tbody>
      </table>
      <div className="px-3 py-1.5 text-[10.5px] text-fog/45 leading-snug border-t border-line/25">
        • = changed by material quality. Enhanced = base × quality multiplier (+ steps for pips), from the game files via the Star Citizen Wiki.
        {unknown && " “unknown”: the game names this effect but publishes no range, so no number is shown."}
        {partial && " *: another slot also changes this stat, but its range isn't published, so only the known part is included."}
        {noBase && " “—” base: the stock value isn't in the data."}
      </div>
    </div>
  );
}
