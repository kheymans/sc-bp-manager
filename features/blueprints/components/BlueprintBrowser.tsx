"use client";
import { useMemo } from "react";
import { Search, ArrowUpDown, X } from "lucide-react";
import clsx from "clsx";
import { BLUEPRINTS, GROUPS } from "@/core/dataSource";
import { useUi } from "@/core/uiStore";
import { useUserStore } from "@/core/userStore";
import { GROUP_ICONS } from "@/components/kiosk/icons";
import { Chip, KButton, Pager, SectionBar } from "@/components/kiosk";
import { filterBlueprints, sectionize } from "../services/filter";
import { isOwned } from "../slice";
import { BlueprintTile } from "./BlueprintTile";

const PAGE = 48;
const SORT_LABEL = { name: "A–Z", tier: "Tier", recent: "Recent" } as const;

export function BlueprintBrowser() {
  const ui = useUi();
  const entries = useUserStore((s) => s.entries);
  const list = useMemo(
    () => filterBlueprints(BLUEPRINTS, entries, { search: ui.search, groups: ui.groups, show: ui.show, size: ui.size, material: ui.material, sort: ui.sort }),
    [entries, ui.search, ui.groups, ui.show, ui.size, ui.material, ui.sort]
  );
  const pages = Math.max(1, Math.ceil(list.length / PAGE));
  const page = Math.min(ui.page, pages - 1);
  const slice = list.slice(page * PAGE, page * PAGE + PAGE);
  // "Recent" keeps one flat list (newest unlock first) instead of category sections.
  const sections = ui.sort === "recent" ? null : sectionize(slice);
  const nextSort = ui.sort === "name" ? "tier" : ui.sort === "tier" ? "recent" : "name";

  const tile = (b: (typeof slice)[number]) => (
    <BlueprintTile
      key={b.id}
      b={b}
      owned={isOwned(entries, b)}
      wanted={Boolean(entries[b.id]?.wanted)}
      selected={ui.selectedId === b.id}
      onClick={() => ui.select(b.id)}
    />
  );

  return (
    <div className="h-full flex flex-col min-h-0">
      <div className="flex gap-1.5 mb-1.5">
        <label className="flex-1 flex items-center gap-1.5 hairline bg-ink/50 px-2 h-7">
          <Search size={14} className="text-fog/70" />
          <input
            value={ui.search}
            onChange={(e) => ui.setSearch(e.target.value)}
            placeholder="Search"
            className="flex-1 bg-transparent outline-none text-[13px] placeholder:text-fog/50"
          />
          {ui.search && <button onClick={() => ui.setSearch("")}><X size={13} className="text-fog/50" /></button>}
        </label>
        <KButton onClick={ui.clearFilters} className="h-7">Clear filters</KButton>
        <KButton onClick={() => ui.setSort(nextSort)} title={`Sort: ${SORT_LABEL[ui.sort]} (click to change)`} className="h-7 flex items-center gap-1">
          <ArrowUpDown size={13} />
          <span className="text-[11px]">{SORT_LABEL[ui.sort]}</span>
        </KButton>
      </div>

      <div className="flex flex-wrap gap-1 mb-1.5">
        {GROUPS.map((g) => {
          const Icon = GROUP_ICONS[g.id];
          const on = ui.groups.includes(g.id);
          return (
            <button
              key={g.id}
              title={g.label}
              onClick={() => ui.toggleGroup(g.id)}
              className={clsx("w-[34px] h-[34px] flex items-center justify-center border relative", on ? "tab-active" : "border-line/70 bg-bar/60 text-fog/80 hover:text-aqua")}
            >
              <Icon size={17} strokeWidth={1.6} />
              <span className={clsx("absolute bottom-0 right-0 w-0 h-0 border-l-[5px] border-l-transparent border-b-[5px]", on ? "border-b-ink/60" : "border-b-teal/60")} />
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 mb-2 text-[12px]">
        <span className="cond text-fog/60">Show:</span>
        <Chip label="Owned" on={ui.show.owned} onClick={() => ui.toggleShow("owned")} onClear={() => ui.toggleShow("owned")} />
        <Chip label="Not owned" on={ui.show.missing} onClick={() => ui.toggleShow("missing")} onClear={() => ui.toggleShow("missing")} />
        <Chip label="Wanted" on={ui.show.wanted} onClick={() => ui.toggleShow("wanted")} onClear={() => ui.toggleShow("wanted")} />
        <select
          value={ui.size ?? ""}
          onChange={(e) => ui.setSize(e.target.value === "" ? null : Number(e.target.value))}
          className="cond bg-ink/60 hairline text-fog/80 text-[12px] px-1 py-[1px]"
          title="Component size"
        >
          <option value="">Any size</option>
          {[0, 1, 2, 3, 4].map((s) => <option key={s} value={s}>S{s}</option>)}
        </select>
        {ui.material && <Chip label={`Uses ${ui.material}`} on onClick={() => ui.setMaterial(null)} onClear={() => ui.setMaterial(null)} />}
        <span className="ml-auto cond text-fog/45">{list.length}</span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto pr-1">
        {list.length === 0 && <p className="cond text-fog/50 text-[13px] px-2 py-6 text-center">No blueprints match these filters.</p>}
        {sections
          ? sections.map((s) => {
              const Icon = GROUP_ICONS[s.id];
              return (
                <SectionBar key={s.id} title={s.label} count={s.count} icon={<Icon size={13} />}>
                  {s.subs.map((sub) => (
                    <SectionBar key={sub.label} title={sub.label} count={sub.items.length} level={1}>
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-1.5 px-1">{sub.items.map(tile)}</div>
                    </SectionBar>
                  ))}
                </SectionBar>
              );
            })
          : <div className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-1.5 px-1">{slice.map(tile)}</div>}
      </div>
      <Pager page={page} pages={pages} setPage={ui.setPage} />
    </div>
  );
}
