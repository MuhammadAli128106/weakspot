import { conceptsOf } from "./catalog";
import type { Attempt, Band, Difficulty, SubjectId } from "./types";

export const WINDOW = 5;
export const STRONG = 0.75;
export const SHAKY = 0.45;

export interface ConceptMastery {
  concept: string;
  mastery: number | null; // 0..1, null = untested
  band: Band;
  attempts: number; // total attempts on this concept
  level: Difficulty; // current adaptive difficulty
}

export function bandOf(m: number | null): Band {
  if (m === null) return "untested";
  if (m >= STRONG) return "strong";
  if (m >= SHAKY) return "shaky";
  return "weak";
}

/**
 * Difficulty-weighted accuracy over the last `WINDOW` attempts. A correct hard answer counts 3x an easy one,
 * and written answers count by the fraction of marks earned.
 */
export function weightedAccuracy(attempts: Attempt[]): number | null {
  const recent = attempts.slice(-WINDOW);
  if (recent.length === 0) return null;
  let num = 0;
  let den = 0;
  for (const a of recent) {
    num += (a.score ?? (a.correct ? 1 : 0)) * a.difficulty;
    den += a.difficulty;
  }
  return den ? num / den : null;
}

/** Walks a concept's history: 2 correct in a row → level up, 2 wrong in a row → level down. Starts at medium. */
export function adaptiveLevel(attempts: Attempt[]): Difficulty {
  let level = 2;
  let run = 0; // >0 correct streak, <0 wrong streak
  for (const a of attempts) {
    const ok = (a.score ?? (a.correct ? 1 : 0)) >= 0.5;
    run = ok ? (run > 0 ? run + 1 : 1) : run < 0 ? run - 1 : -1;
    if (run >= 2) {
      level = Math.min(3, level + 1);
      run = 0;
    } else if (run <= -2) {
      level = Math.max(1, level - 1);
      run = 0;
    }
  }
  return level as Difficulty;
}

export const ofSubject = (log: Attempt[], subject: SubjectId) => log.filter((a) => a.subject === subject);

export function byConcept(log: Attempt[], subject: SubjectId): Record<string, Attempt[]> {
  const out: Record<string, Attempt[]> = Object.fromEntries(conceptsOf(subject).map((c) => [c.id, [] as Attempt[]]));
  for (const a of [...log].sort((x, y) => x.ts - y.ts)) if (a.subject === subject) (out[a.concept] ??= []).push(a);
  return out;
}

export function masteryMap(log: Attempt[], subject: SubjectId): Record<string, ConceptMastery> {
  const groups = byConcept(log, subject);
  return Object.fromEntries(
    conceptsOf(subject).map((c) => {
      const list = groups[c.id] ?? [];
      const m = weightedAccuracy(list);
      return [c.id, { concept: c.id, mastery: m, band: bandOf(m), attempts: list.length, level: adaptiveLevel(list) }];
    }),
  );
}

/** Concepts ordered weakest first (untested treated as weakest). */
export function rankedConcepts(log: Attempt[], subject: SubjectId): ConceptMastery[] {
  return Object.values(masteryMap(log, subject)).sort((a, b) => (a.mastery ?? -1) - (b.mastery ?? -1));
}

export function overallAccuracy(log: Attempt[], subject: SubjectId): { accuracy: number; tested: number; total: number } | null {
  const all = Object.values(masteryMap(log, subject));
  const tested = all.filter((c) => c.mastery !== null);
  if (!tested.length) return null;
  return { accuracy: tested.reduce((s, c) => s + (c.mastery as number), 0) / tested.length, tested: tested.length, total: all.length };
}
