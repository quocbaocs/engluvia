import { LEVELS } from './data';

/** Highest level with at least two thirds correct, counted continuously from A1. */
export function estimateLevel(levels: string[], correct: boolean[]): string {
  let result = 'Below A1';
  for (const level of LEVELS) {
    let total = 0, right = 0;
    levels.forEach((l, i) => { if (l === level) { total++; if (correct[i]) right++; } });
    if (total === 0 || right * 3 < total * 2) break;
    result = level;
  }
  return result;
}

/** A small seeded random generator (mulberry32), so everyone gets the same set on the same day. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled<T>(list: T[], random: () => number = Math.random): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Days since 1970 in Vietnam (UTC+7). */
export const dayNumber = (seconds: number) => Math.floor((seconds + 7 * 3600) / 86400);
