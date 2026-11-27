import { gradeFor } from "./catalog";
import { overallAccuracy } from "./mastery";
import type { Attempt, Grade, SubjectId } from "./types";

export interface Prediction {
  pct: number;
  low: number;
  high: number;
  grade: Grade;
  lowGrade: Grade;
  highGrade: Grade;
  tested: number;
  total: number;
}

const SPREAD = 7; // ± percentage points

/** Mean topic mastery → a % range → grades. Approximate thresholds, so it is always shown as an estimate. */
export function predictGrade(log: Attempt[], subject: SubjectId): Prediction | null {
  const acc = overallAccuracy(log, subject);
  if (!acc) return null;
  const pct = Math.round(acc.accuracy * 100);
  const low = Math.max(0, pct - SPREAD);
  const high = Math.min(100, pct + SPREAD);
  return { pct, low, high, grade: gradeFor(pct), lowGrade: gradeFor(low), highGrade: gradeFor(high), tested: acc.tested, total: acc.total };
}
