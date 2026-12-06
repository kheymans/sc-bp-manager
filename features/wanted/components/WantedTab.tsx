"use client";
import { useState } from "react";
import { ClipboardCopy, Star } from "lucide-react";
import { BY_ID } from "@/core/dataSource";
import { formatQty } from "@/core/quality";
import { useUi } from "@/core/uiStore";
import { useUserStore } from "@/core/userStore";
import { EmptyState, KButton } from "@/components/kiosk";
import { shoppingList, shoppingText } from "../services/shoppingList";

function useWanted() {
  const entries = useUserStore((s) => s.entries);
  return Object.values(entries)
    .filter((e) => e.wanted && !e.owned)
    .map((e) => BY_ID.get(e.id))
    .filter((b): b is NonNullable<typeof b> => Boolean(b))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function WantedList() {
  const wanted = useWanted();
  const { select, selectedId } = useUi();
  const toggleWanted = useUserStore((s) => s.toggleWanted);
  if (!wanted.length)
    return <p className="cond text-[13px] text-fog/50 p-3">Nothing on the wanted list yet. Open a blueprint and press “Add to wanted”.</p>;
  return (
    <div className="h-full overflow-y-auto pr-1 space-y-1.5">
      {wanted.map((b) => (
        <div key={b.id} className={`tile p-2 ${selectedId === b.id ? "tile-selected" : ""}`}>
          <div className="flex items-center gap-2">
            <button className="cond uppercase text-[14px] text-gold text-left flex-1 truncate" onClick={() => select(b.id)}>{b.name}</button>
            <span className="cond text-[11px] text-fog/50">{b.type}{b.size != null ? ` · S${b.size}` : ""}</span>
            <button title="Remove from wanted" onClick={() => toggleWanted(b.id, b.name)}><Star size={13} className="text-gold fill-gold" /></button>
          </div>
          <ul className="mt-1 text-[11.5px] text-fog/70 space-y-0.5">
            {b.missions.slice(0, 4).map((m, i) => (
              <li key={i} className="flex gap-2"><span className="flex-1 truncate">{m.title}</span>{m.chance != null && <span className="cond">{Math.round(m.chance * 100)}%</span>}</li>
            ))}
            {b.missions.length > 4 && <li className="text-fog/40">+{b.missions.length - 4} more missions</li>}
            {b.missions.length === 0 && <li className="text-fog/40">No unlocking mission listed</li>}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function WantedShopping() {
  const wanted = useWanted();
  const qualities = useUi((s) => s.qualities);
  const [copied, setCopied] = useState(false);
  if (!wanted.length) return <EmptyState text="Your wanted list is empty" />;
  const lines = shoppingList(wanted.map((b) => ({ blueprint: b, quantity: 1, qualities: qualities[b.id] })));
  const copy = async () => {
    await navigator.clipboard.writeText(shoppingText(lines, "SC-BP Manager — wanted blueprints, materials for one of each"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex items-end mb-2">
        <div className="flex-1">
          <h2 className="cond uppercase text-[24px] text-gold leading-none">Materials for wanted blueprints</h2>
          <p className="text-[12px] text-fog/60 mt-1">One of each, at the quality chosen on each blueprint (stock Q500 if untouched).</p>
        </div>
        <KButton gold onClick={copy} className="h-9 px-4 flex items-center gap-1.5"><ClipboardCopy size={14} /> {copied ? "Copied" : "Copy shopping list"}</KButton>
      </div>
      <div className="cond grid grid-cols-[1fr_110px_70px_2fr] text-[11.5px] text-fog/50 px-2 py-1 section-bar">
        <span>Material</span><span className="text-right pr-3">Amount</span><span>Quality</span><span>For</span>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto">
        {lines.map((l, i) => (
          <div key={i} className="grid grid-cols-[1fr_110px_70px_2fr] px-2 py-1 text-[12.5px] border-b border-line/20">
            <span className="cond uppercase">{l.material}</span>
            <span className="text-right pr-3 cond">{l.scu ? formatQty({ scu: l.scu, qty: null }) : formatQty({ scu: null, qty: l.qty })}</span>
            <span className="cond text-fog/70">Q{l.minQuality}+</span>
            <span className="text-fog/60 truncate">{l.usedBy.join(", ")}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
