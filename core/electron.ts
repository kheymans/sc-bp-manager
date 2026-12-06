// Typed access to the Electron preload API (undefined in the browser dev server).
export type ScanFile = { file: string; lines: string[] };
export type ElectronApi = {
  dbLoad: () => Promise<string | null>;
  dbSave: (json: string) => Promise<boolean>;
  dbPath: () => Promise<string>;
  logScan: (logPath: string | null, needles: string[]) => Promise<{ ok: boolean; error?: string; liveDir?: string; files?: ScanFile[]; ms?: number }>;
  logDetect: () => Promise<string | null>;
  logPick: () => Promise<string | null>;
  logStat: (logPath: string | null) => Promise<{ size: number; mtime: number } | null>;
};
export const electron = (): ElectronApi | undefined =>
  typeof window === "undefined" ? undefined : (window as unknown as { electronAPI?: ElectronApi }).electronAPI;
