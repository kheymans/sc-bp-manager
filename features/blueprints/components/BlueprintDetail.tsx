"use client";
import { useState } from "react";
import clsx from "clsx";
import { ExternalLink, Star, Check, ClipboardCopy, Trash2 } from "lucide-react";
import type { Blueprint } from "@/core/schema";
import { BY_ID, groupOf, subLabel } from "@/core/dataSource";
import { formatQty, formatTime } from "@/core/quality";
import { useUi } from "@/core/uiStore";
import { useUserStore } from "@/core/userStore";
import { EmptyState, KButton, SectionBar, TierBadge } from "@/components/kiosk";
import { GROUP_ICONS } from "@/components/kiosk/icons";
import { shoppingList, shoppingText } from "@/features/wanted/services/shoppingList";
import { isOwned } from "../slice";
import { MaterialsColumn, useQualities } from "./MaterialsColumn";
import { StatsTable } from "./StatsTable";

export const localTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "—";

export function BlueprintDetailPane() {
  const id = useUi((s) => s.selectedId);
  const entries = useUserStore((s) => s.entries);
  const b = id ? BY_ID.get(id) : undefined;
  if (!id) return <EmptyState text="Select a blueprint" />;
  if (!b) return <CustomEntryPane id={id} name={entries[id]?.name ?? id} />;
  return (
    <div className="h-full grid grid-cols-[minmax(340px,0.85fr)_minmax(420px,1.15fr)] gap-3 min-h-0">
      <div className="min-h-0 border-r border-line/30 pr-3"><MaterialsColumn b={b} /></div>
      <div className="min-h-0"><InfoColumn b={b} /></div>
    </div>
  );
}

function InfoColumn({ b }: { b: Blueprint }) {
  const qualities = useQualities(b);
  const quantity = useUi((s) => s.quantity);
  const { entries, setOwned, toggleWanted, setNote } = useUserStore();
  const entry = entries[b.id];
  const owned = isOwned(entries, b);
  const wanted = Boolean(entry?.wanted);
  const [copied, setCopied] = useState(false);
  const [broken, setBroken] = useState(false);
  const g = groupOf(b.type);
  const Icon = GROUP_ICONS[g.id];

  const copyList = async () => {
    const text = shoppingText(shoppingList([{ blueprint: b, quantity, qualities }]), `${b.name} ×${quantity} — materials`);
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-3">
        <div className="relative h-[210px] flex items-center justify-center" style={{ background: "radial-gradient(ellipse 50% 60% at 50% 60%, rgba(111,211,196,0.10), transparent 70%)" }}>
          {b.image && !broken ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={b.image} alt={b.name} onError={() => setBroken(true)} className="max-h-[200px] max-w-[85%] object-contain drop-shadow-[0_8px_18px_rgba(0,0,0,0.8)]" />
          ) : (
            <Icon size={90} strokeWidth={1} className="text-teal/30" />
          )}
        </div>

        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="cond uppercase text-[26px] leading-none text-gold tracking-wide">{b.name}</h2>
            <div className="flex items-center gap-2 mt-1.5 text-[13px] text-fog/80 cond">
              <span>{g.label} → <span className="uppercase">{subLabel(b.type)}</span></span>
              {b.size != null && <span className="text-fog/60">· S{b.size}</span>}
              <span className="text-fog/60">• Tier</span>
              <TierBadge tier={b.grade} />
            </div>
            {b.manufacturer && <div className="text-[11.5px] text-fog/50 mt-0.5">{b.manufacturer}</div>}
          </div>
          <div className="text-right cond">
            <div className="text-[13px] text-fog/70">Fabrication Time:</div>
            <div className="text-[15px] text-fog">{formatTime(b.craftSec)}</div>
            {quantity > 1 && b.craftSec != null && <div className="text-[11px] text-fog/50">×{quantity} = {formatTime(b.craftSec * quantity)}</div>}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[12px]">
          <span className={clsx("cond px-2 py-[1px] border", owned ? "border-teal/60 text-aqua bg-bar" : "border-line/60 text-fog/50")}>
            {owned ? (b.default && !entry?.owned ? "Owned (starter)" : "Owned") : "Not owned"}
          </span>
          {entry?.sources?.length ? <span className="text-fog/50">via {entry.sources.join(", ")}</span> : null}
          {entry?.firstSeen && <span className="text-fog/50">· first seen {localTime(entry.firstSeen)}</span>}
          {wanted && <span className="cond px-2 py-[1px] border border-gold/60 text-gold">Wanted</span>}
        </div>

        <StatsTable b={b} qualities={qualities} />

        <SectionBar title={`Unlocked by (${b.missions.length})`} defaultOpen={!owned}>
          {b.missions.length === 0 ? (
            <p className="text-[12px] text-fog/50 px-2">{b.default ? "Available to every player from the start." : "No unlocking mission listed in the game files."}</p>
          ) : (
            <ul className="text-[12.5px] px-2 space-y-0.5 max-h-48 overflow-y-auto">
              {b.missions.map((m, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-fog/90 flex-1">{m.title}</span>
                  {m.scope && <span className="text-fog/45">{m.scope}</span>}
                  {m.chance != null && <span className={clsx("cond w-12 text-right", m.chance >= 1 ? "text-aqua" : "text-fog/60")}>{Math.round(m.chance * 100)}%</span>}
                </li>
              ))}
            </ul>
          )}
        </SectionBar>

        {b.dismantle.length > 0 && (
          <SectionBar title="Dismantle returns" defaultOpen={false}>
            <ul className="text-[12.5px] px-2">
              {b.dismantle.map((d, i) => <li key={i}>{d.name} · {formatQty({ scu: d.scu, qty: null })}</li>)}
            </ul>
          </SectionBar>
        )}

        <div className="px-1">
          <div className="cond text-[11px] text-fog/50 mb-0.5">Note</div>
          <textarea
            value={entry?.note ?? ""}
            onChange={(e) => setNote(b.id, b.name, e.target.value)}
            rows={2}
            className="w-full bg-ink/60 hairline text-[12.5px] p-1.5 outline-none"
            placeholder="Your note for this blueprint"
          />
          {b.url && (
            <a href={b.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-teal/70 hover:text-aqua mt-1">
              <ExternalLink size={11} /> Star Citizen Wiki
            </a>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 pt-2 border-t border-line/40">
        <KButton onClick={() => setOwned(b.id, b.name, !entry?.owned)} className="h-8 flex items-center gap-1.5" title="Mark owned / not owned by hand">
          <Check size={13} /> {entry?.owned ? "Unmark owned" : "Mark owned"}
        </KButton>
        <KButton onClick={copyList} className="h-8 flex items-center gap-1.5" title="Copy the materials for this quantity and quality">
          <ClipboardCopy size={13} /> {copied ? "Copied" : "Copy shopping list"}
        </KButton>
        <button
          onClick={() => toggleWanted(b.id, b.name)}
          disabled={owned}
          className="kbtn kbtn-gold ml-auto h-10 px-6 text-[17px] flex items-center gap-2 disabled:opacity-40"
          title={owned ? "Already owned" : "Track this blueprint on the wanted list"}
        >
          <Star size={15} className={wanted ? "fill-gold" : ""} /> {wanted ? "Remove from wanted" : "Add to wanted"}
        </button>
      </div>
    </div>
  );
}

// A log name that matched nothing in the reference data: let the user link it to the right blueprint.
function CustomEntryPane({ id, name }: { id: string; name: string }) {
  const { linkCustom, removeEntry } = useUserStore();
  const select = useUi((s) => s.select);
  const [q, setQ] = useState(name);
  const matches = q.length >= 2 ? [...BY_ID.values()].filter((b) => b.name.toLowerCase().includes(q.toLowerCase())).slice(0, 12) : [];
  return (
    <div className="max-w-xl space-y-3 p-2">
      <h2 className="cond uppercase text-[24px] text-gold">{name}</h2>
      <p className="text-[13px] text-fog/70">This name isn&apos;t in the blueprint data (game version or spelling differs). Link it to the right blueprint, or remove it.</p>
      <input value={q} onChange={(e) => setQ(e.target.value)} className="w-full bg-ink/60 hairline px-2 h-8 text-[13px]" />
      <ul className="space-y-1">
        {matches.map((b) => (
          <li key={b.id}>
            <button className="kbtn w-full text-left px-2 py-1 normal-case" onClick={() => { linkCustom(id, b); select(b.id); }}>
              {b.name} <span className="text-fog/50">· {b.type}</span>
            </button>
          </li>
        ))}
      </ul>
      <KButton onClick={() => { removeEntry(id); select(null); }} className="flex items-center gap-1.5"><Trash2 size={13} /> Remove</KButton>
    </div>
  );
}
