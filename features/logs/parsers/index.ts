import type { LogEvent } from "../../../core/schema.ts";
import type { LogParser } from "./types.ts";
import { blueprintReceived } from "./blueprintReceived.ts";

// Parser registry. Add new line types here (e.g. a craft-complete parser once its format is known).
export const PARSERS: LogParser[] = [blueprintReceived];

/** Substrings the main process filters on before sending lines to the renderer. */
export const NEEDLES = PARSERS.map((p) => p.needle);

/** Run every parser over the given lines of one file. */
export function parseLines(lines: string[], file: string, parsers: LogParser[] = PARSERS): LogEvent[] {
  const out: LogEvent[] = [];
  for (const line of lines) {
    for (const p of parsers) {
      if (!line.includes(p.needle)) continue;
      const ev = p.parse(line, file);
      if (ev) out.push(ev);
    }
  }
  return out;
}

/** Apply each parser's dedupe to its own events. Returns events grouped by parser id. */
export function dedupeAll(events: LogEvent[], parsers: LogParser[] = PARSERS): Record<string, LogEvent[]> {
  const out: Record<string, LogEvent[]> = {};
  for (const p of parsers) {
    const mine = events.filter((e) => e.type === p.id);
    out[p.id] = p.dedupe ? p.dedupe(mine) : mine;
  }
  return out;
}

export type { LogParser };
