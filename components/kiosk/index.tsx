"use client";
// Shared Fabrication-Kiosk-style building blocks.
import clsx from "clsx";
import { ChevronDown, ChevronRight, ChevronsLeft, ChevronsRight, ChevronLeft } from "lucide-react";
import { useState, type ReactNode } from "react";

export function KButton({ children, onClick, gold, active, className, title, disabled }: {
  children: ReactNode; onClick?: () => void; gold?: boolean; active?: boolean; className?: string; title?: string; disabled?: boolean;
}) {
  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={clsx("kbtn px-2.5 py-1 text-[12px] whitespace-nowrap", gold && "kbtn-gold", active && "tab-active", className)}
    >
      {children}
    </button>
  );
}

export function TierBadge({ tier, className }: { tier: string | null; className?: string }) {
  return (
    <span className={clsx("cond inline-flex items-center justify-center w-[18px] h-[18px] rounded-full border border-fog/60 text-[10px] text-fog/90 bg-ink/60", className)}>
      {tier ? `T${tier}` : "T?"}
    </span>
  );
}

export function SectionBar({ title, icon, count, children, defaultOpen = true, level = 0 }: {
  title: string; icon?: ReactNode; count?: number; children: ReactNode; defaultOpen?: boolean; level?: number;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={clsx(level === 0 ? "mb-2" : "mb-1.5")}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={clsx(
          "w-full flex items-center gap-1.5 text-left cond uppercase tracking-wide",
          level === 0 ? "section-bar px-2 py-[3px] text-[14px] text-aqua" : "px-2 py-0.5 text-[11px] text-fog/80"
        )}
      >
        {level === 0 ? icon : <span className="text-teal/80">•</span>}
        <span>{title}</span>
        {count != null && <span className="text-fog/40 text-[11px] ml-1">{count}</span>}
        <span className="ml-auto text-fog/40">{open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}</span>
      </button>
      {open && <div className={clsx(level === 0 ? "pt-1.5" : "pt-1")}>{children}</div>}
    </div>
  );
}

export function Chip({ label, on, onClick, onClear }: { label: string; on: boolean; onClick: () => void; onClear?: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "cond text-[12px] px-2 py-[1px] border inline-flex items-center gap-1",
        on ? "border-teal/70 bg-bar text-aqua" : "border-line/70 text-fog/60 hover:text-fog"
      )}
    >
      {label}
      {on && onClear && <span className="text-fog/60">×</span>}
    </button>
  );
}

export function Pager({ page, pages, setPage }: { page: number; pages: number; setPage: (p: number) => void }) {
  const btn = "kbtn w-9 h-6 flex items-center justify-center";
  return (
    <div className="flex items-center justify-center gap-2 py-1.5">
      <button className={btn} disabled={page <= 0} onClick={() => setPage(0)}><ChevronsLeft size={14} /></button>
      <button className={btn} disabled={page <= 0} onClick={() => setPage(page - 1)}><ChevronLeft size={14} /></button>
      <span className="cond text-[13px] text-fog/80 w-14 text-center">{pages ? page + 1 : 0}/{pages}</span>
      <button className={btn} disabled={page >= pages - 1} onClick={() => setPage(page + 1)}><ChevronRight size={14} /></button>
      <button className={btn} disabled={page >= pages - 1} onClick={() => setPage(pages - 1)}><ChevronsRight size={14} /></button>
    </div>
  );
}

/** The kiosk's empty-state compass/divider icon. */
export function CompassIcon({ size = 72 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <circle cx="32" cy="12" r="4" />
      <path d="M30 16 L18 48" />
      <path d="M34 16 L46 48" />
      <path d="M12 40 Q32 56 52 40" />
    </svg>
  );
}

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-5 text-teal/30">
      <CompassIcon />
      <div className="cond text-[15px] tracking-wide text-fog/90 bg-bar/80 border border-line/60 px-12 py-1 uppercase">{text}</div>
    </div>
  );
}
