import type { Blueprint } from "./schema.ts";

// Normalise a blueprint name for matching: lower case, letters/digits only, single spaces.
export function normName(s: string): string {
  return s
    .toLowerCase()
    .replace(/["“”'’`]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function lev(a: string, b: string): number {
  if (a === b) return 0;
  const dp = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

export type NameIndex = { byNorm: Map<string, Blueprint[]>; all: Blueprint[] };

export function buildIndex(all: Blueprint[]): NameIndex {
  const byNorm = new Map<string, Blueprint[]>();
  for (const b of all) {
    const k = normName(b.name);
    byNorm.set(k, [...(byNorm.get(k) ?? []), b]);
  }
  return { byNorm, all };
}

export type Match = { blueprint: Blueprint; score: number; exact: boolean };

// Exact (normalised) match first; otherwise the closest names by edit distance.
// Several reference blueprints can share a display name (e.g. ship parts in several sizes): all are returned.
export function matchName(index: NameIndex, name: string, limit = 5): Match[] {
  const k = normName(name);
  if (!k) return [];
  const exact = index.byNorm.get(k);
  if (exact) return exact.map((b) => ({ blueprint: b, score: 1, exact: true }));
  const scored: Match[] = [];
  for (const [nk, list] of index.byNorm) {
    const d = lev(k, nk);
    const score = 1 - d / Math.max(k.length, nk.length);
    if (score >= 0.75) for (const b of list) scored.push({ blueprint: b, score, exact: false });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
