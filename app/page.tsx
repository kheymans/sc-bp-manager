"use client";

import clsx from "clsx";
import { useEffect } from "react";
import { TABS } from "./registry";
import { useUi } from "@/core/uiStore";
import { useUserStore } from "@/core/userStore";
import { BLUEPRINTS, VERSION } from "@/core/dataSource";
import { RescanButton } from "@/features/logs/components/RescanButton";
import { useAutoScan } from "@/features/logs/useAutoScan";

export default function Home() {
  useAutoScan();
  // Debug/test handle (used by the BP_SCREENSHOT_JS testing aid in electron/main.js).
  useEffect(() => {
    (window as unknown as { __bp?: unknown }).__bp = { ui: useUi, user: useUserStore, blueprints: BLUEPRINTS };
  }, []);
  const { tab, setTab } = useUi();
  const entries = useUserStore((s) => s.entries);
  const def = TABS.find((t) => t.id === tab) ?? TABS[0];
  const owned = BLUEPRINTS.filter((b) => entries[b.id]?.owned || b.default).length;
  const wanted = Object.values(entries).filter((e) => e.wanted && !e.owned).length;
  const { List, Detail } = def;

  return (
    <main className="h-screen p-3 flex flex-col">
      <div className="frame kiosk-grid flex-1 min-h-0 flex flex-col rounded-[10px] overflow-hidden">
        <header className="flex items-center gap-4 px-4 h-11 border-b border-line/40 bg-ink/40 shrink-0">
          <h1 className="cond italic text-[17px] tracking-wide text-fog">
            <span className="text-gold not-italic font-semibold">SC-BP MANAGER</span>
            <span className="text-fog/60"> //{def.label.toUpperCase()}</span>
          </h1>
          <div className="cond text-[13px] text-fog/60 flex gap-3">
            <span><span className="text-aqua">{owned}</span> / {BLUEPRINTS.length} owned</span>
            <span><span className="text-gold">{wanted}</span> wanted</span>
            <span className="text-fog/40">data {VERSION}</span>
          </div>
          <div className="ml-auto"><RescanButton /></div>
        </header>

        <div className="flex-1 min-h-0 flex">
          <nav className="w-[30px] shrink-0 flex flex-col gap-1.5 pt-24 bg-ink/30">
            {TABS.map((t) => {
              const Icon = t.icon;
              const on = t.id === def.id;
              return (
                <button
                  key={t.id}
                  title={t.label}
                  onClick={() => setTab(t.id)}
                  className={clsx("h-[72px] flex items-center justify-center border-y border-r", on ? "tab-active" : "border-line/50 bg-bar/40 text-fog/70 hover:text-aqua")}
                >
                  <Icon size={15} />
                </button>
              );
            })}
          </nav>

          <section
            className={clsx("min-h-0 flex flex-col p-3", Detail ? "border-r border-line/40 bg-ink/25" : "flex-1")}
            style={Detail ? { width: def.listWidth ?? 420, minWidth: def.listWidth ?? 420 } : undefined}
          >
            {TABS.some((t) => t.topTab) && (def.topTab || Detail) && (
              <div className="grid grid-cols-2 gap-1.5 mb-2">
                {TABS.filter((t) => t.topTab).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={clsx("kbtn h-8 text-[14px]", t.id === def.id && "tab-active")}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex-1 min-h-0"><List /></div>
          </section>

          {Detail && (
            <section className="flex-1 min-w-0 min-h-0 p-3">
              <Detail />
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
