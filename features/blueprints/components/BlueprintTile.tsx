"use client";
import clsx from "clsx";
import { Star, Check } from "lucide-react";
import { useState } from "react";
import type { Blueprint } from "@/core/schema";
import { groupOf } from "@/core/dataSource";
import { GROUP_ICONS } from "@/components/kiosk/icons";
import { TierBadge } from "@/components/kiosk";

export function BlueprintTile({ b, owned, wanted, selected, onClick }: {
  b: Blueprint; owned: boolean; wanted: boolean; selected: boolean; onClick: () => void;
}) {
  const [broken, setBroken] = useState(false);
  const Icon = GROUP_ICONS[groupOf(b.type).id];
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${b.name}${b.size != null ? ` · S${b.size}` : ""}\n${b.type}${b.manufacturer ? ` · ${b.manufacturer}` : ""}\n${owned ? "Owned" : "Not owned"}${wanted ? " · Wanted" : ""}`}
      className={clsx("tile relative flex flex-col items-stretch w-full text-left", selected && "tile-selected")}
    >
      <div className={clsx("relative aspect-square flex items-center justify-center overflow-hidden", !owned && "opacity-45 grayscale-[60%]")}>
        {b.image && !broken ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={b.image} alt="" loading="lazy" onError={() => setBroken(true)} className="max-w-[86%] max-h-[86%] object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.7)]" />
        ) : (
          <Icon className="text-teal/50" size={30} strokeWidth={1.4} />
        )}
      </div>
      <TierBadge tier={b.grade} className="absolute top-1 left-1" />
      {b.size != null && <span className="absolute top-1 right-1 cond text-[10px] text-fog/70">S{b.size}</span>}
      {wanted && <Star className="absolute top-6 left-1.5 text-gold fill-gold" size={11} />}
      {owned && <Check className="absolute bottom-[18px] right-1 text-teal" size={12} strokeWidth={3} />}
      <div className={clsx("cond text-[10.5px] leading-tight px-1 pb-1 truncate", owned ? "text-fog/85" : "text-fog/45")}>{b.name}</div>
    </button>
  );
}
