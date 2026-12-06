import type { LogEvent } from "../../../core/schema.ts";

/**
 * A log line parser. To support a new Game.log line type, add one file in this folder that
 * exports a LogParser and list it in ./index.ts.
 * - needle: cheap substring test; the Electron main process only returns lines containing a needle
 *   (and caches them per backup file), so keep it specific.
 * - parse: turn one line into an event (or null).
 * - dedupe: optional, collapse repeats (the game logs the same notification several times).
 */
export type LogParser = {
  id: string;
  label: string;
  needle: string;
  parse: (line: string, file: string) => LogEvent | null;
  dedupe?: (events: LogEvent[]) => LogEvent[];
};

export const TS = "([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9:.]+Z)";
