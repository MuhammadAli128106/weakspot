import { byConcept, rankedConcepts, weightedAccuracy } from "./mastery";
import type { Attempt, SubjectId } from "./types";

export interface ProgressPoint {
  date: string;
  overall: number | null; // that day's raw accuracy (%) in this subject
  [concept: string]: number | null | string;
}

/**
 * One point per active day in a subject: that day's accuracy, plus the rolling mastery (%) of the
 * 3 topics that were weakest at the diagnostic, so the chart shows how far the starting gaps have closed.
 */
export function progressSeries(log: Attempt[], subject: SubjectId): { points: ProgressPoint[]; focus: string[] } {
  const own = log.filter((a) => a.subject === subject);
  const diag = own.filter((a) => a.mode === "diagnostic");
  const focus = rankedConcepts(diag.length ? diag : own, subject)
    .filter((c) => c.mastery !== null)
    .slice(0, 3)
    .map((c) => c.concept);
  const dates = [...new Set(own.map((a) => a.date))].sort();
  const points = dates.map((date) => {
    const day = own.filter((a) => a.date === date);
    const upTo = byConcept(
      own.filter((a) => a.date <= date),
      subject,
    );
    const p: ProgressPoint = { date, overall: day.length ? Math.round((100 * day.reduce((s, a) => s + (a.score ?? (a.correct ? 1 : 0)), 0)) / day.length) : null };
    for (const c of focus) {
      const m = weightedAccuracy(upTo[c] ?? []);
      p[c] = m === null ? null : Math.round(m * 100);
    }
    return p;
  });
  return { points, focus };
}

export function errorBreakdown(log: Attempt[]) {
  const wrong = log.filter((a) => !a.correct && a.errorType);
  const counts: Record<string, number> = {};
  for (const a of wrong) counts[a.errorType!] = (counts[a.errorType!] ?? 0) + 1;
  return { total: wrong.length, counts };
}
