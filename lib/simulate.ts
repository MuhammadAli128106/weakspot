import { CONCEPTS, QUESTION_BY_ID } from "./catalog";
import { markOffline } from "./marking";
import type { Attempt, ErrorType, Mode, Question } from "./types";

/**
 * Hidden "true skill" per topic for the simulated demo student: strong at CS and algebra,
 * weak at moles, electrolysis, momentum, pressure, trigonometry and number systems.
 */
export const DEMO_SKILL: Record<string, number> = {
  "phy-motion": 0.8,
  "phy-forces": 0.66,
  "phy-momentum": 0.3,
  "phy-energy": 0.55,
  "phy-pressure": 0.34,
  "phy-thermal": 0.7,
  "phy-waves": 0.6,
  "phy-electricity": 0.82,
  "chem-atoms": 0.84,
  "chem-bonding": 0.62,
  "chem-moles": 0.24,
  "chem-electrolysis": 0.3,
  "chem-energetics": 0.58,
  "chem-acids": 0.5,
  "chem-periodic": 0.76,
  "chem-organic": 0.64,
  "math-number": 0.78,
  "math-algebra": 0.86,
  "math-equations": 0.7,
  "math-graphs": 0.58,
  "math-geometry": 0.72,
  "math-mensuration": 0.45,
  "math-trig": 0.28,
  "math-stats": 0.8,
  "cs-numbers": 0.36,
  "cs-data": 0.6,
  "cs-transmission": 0.74,
  "cs-hardware": 0.82,
  "cs-software": 0.86,
  "cs-security": 0.88,
  "cs-algorithms": 0.7,
  "cs-logic": 0.52,
};

export const skillOf = (concept: string) => DEMO_SKILL[concept] ?? 0.6;
export const pCorrect = (q: Question, skill: number) => Math.min(0.95, Math.max(0.05, skill - 0.12 * (q.difficulty - 2)));

/**
 * Error diffusion instead of coin flips, so each topic's hit rate tracks its skill closely
 * and the seeded demo looks the same every time.
 */
export function makeDitherer(seedOffset = 0.5) {
  const acc: Record<string, number> = {};
  return (concept: string, p: number) => {
    acc[concept] = (acc[concept] ?? seedOffset) + p;
    if (acc[concept] >= 1) {
      acc[concept] -= 1;
      return true;
    }
    return false;
  };
}

/**
 * Scripted diagnostic for the live-demo "auto-answer" shortcut: [easy question correct?, second question correct?],
 * derived from the demo skill so the resulting heatmap matches the demo story.
 */
export const DEMO_DIAGNOSTIC: Record<string, [boolean, boolean]> = Object.fromEntries(
  CONCEPTS.map((c) => {
    const s = skillOf(c.id);
    return [c.id, s >= 0.7 ? [true, true] : s >= 0.5 ? [true, false] : s >= 0.4 ? [false, true] : [false, false]];
  }),
);

/** Simulated written answer: the first k mark points are "written", so offline marking credits exactly k. */
function simulatedWritten(q: Extract<Question, { kind: "short" }>, k: number) {
  return q.markScheme
    .slice(0, k)
    .map((p) => p.accept.map((g) => g[0]).join(" "))
    .join(" ");
}

export function simulateAnswer(
  q: Question,
  correct: boolean,
  rng: () => number,
  meta: { mode: Mode; date: string; ts: number; setId?: string; setSize?: number; prefer?: ErrorType },
): Attempt {
  const base = {
    qid: q.id,
    subject: q.subject,
    concept: q.concept,
    difficulty: q.difficulty,
    timeSec: Math.round(20 + rng() * 70),
    mode: meta.mode,
    date: meta.date,
    ts: meta.ts,
    ...(meta.setId ? { setId: meta.setId, setSize: meta.setSize } : {}),
  };

  if (q.kind === "short") {
    const awarded = correct ? q.marks : 1 + Math.floor(rng() * (q.marks - 1)); // partial credit when not full marks
    const answer = q.markScheme.length ? (correct ? q.modelAnswer : simulatedWritten(q, awarded)) : "";
    const res = markOffline(q, answer);
    return {
      ...base,
      kind: "short",
      correct: awarded >= q.marks,
      score: awarded / q.marks,
      awarded,
      marks: q.marks,
      answer,
      timeSec: Math.round(90 + rng() * 150),
      ...(awarded < q.marks ? { errorType: res.errorType ?? "conceptual", diagnosis: res.feedback } : {}),
    };
  }

  const mcq: Attempt = { ...base, kind: "mcq", correct, score: correct ? 1 : 0, chosen: q.answer };
  if (correct) return mcq;

  const wrong = q.options.map((_, i) => i).filter((i) => i !== q.answer);
  if (meta.prefer) {
    const chosen = wrong.find((i) => q.traps?.[String(i)]?.type === meta.prefer) ?? wrong[0];
    const trap = q.traps?.[String(chosen)];
    return { ...mcq, chosen, errorType: trap?.type ?? meta.prefer, diagnosis: trap?.note ?? "Revisit this topic with a worked example." };
  }
  const chosen = wrong[Math.floor(rng() * wrong.length)];
  const trap = q.traps?.[String(chosen)];
  const roll = rng();
  // Most mistakes follow the option's trap. A few are quick guesses or arithmetic slips.
  if (roll < 0.1) {
    return { ...mcq, chosen, timeSec: Math.round(3 + rng() * 6), errorType: "guess", diagnosis: "Answered in a few seconds with no working, so we've treated it as a guess." };
  }
  const errorType: ErrorType = roll < 0.16 ? "calculation" : (trap?.type ?? "conceptual");
  return { ...mcq, chosen, errorType, diagnosis: trap?.note ?? "Revisit this topic with a worked example." };
}

export function questionOrThrow(id: string): Question {
  const q = QUESTION_BY_ID[id];
  if (!q) throw new Error(`Unknown question ${id}`);
  return q;
}
