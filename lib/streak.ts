import { addDays } from "./dates";
import type { Attempt } from "./types";

/** Days on which at least one practice set or topic drill was completed (every question answered), in any subject. */
export function practiceDays(log: Attempt[]): Set<string> {
  const sets = new Map<string, { date: string; size: number; n: number }>();
  for (const a of log) {
    if (a.mode === "diagnostic" || !a.setId) continue;
    const s = sets.get(a.setId) ?? { date: a.date, size: a.setSize ?? 10, n: 0 };
    s.n += 1;
    s.date = a.date; // completion day = day of the last answer
    sets.set(a.setId, s);
  }
  return new Set([...sets.values()].filter((s) => s.n >= s.size).map((s) => s.date));
}

/** Consecutive practice days ending today, or yesterday if today isn't done yet. Missing a day resets it. */
export function currentStreak(log: Attempt[], today: string): number {
  const days = practiceDays(log);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(cursor)) {
    n += 1;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function lastSevenDays(log: Attempt[], today: string): { date: string; done: boolean }[] {
  const days = practiceDays(log);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    return { date, done: days.has(date) };
  });
}
