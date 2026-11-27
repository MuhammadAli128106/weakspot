import { QUESTIONS } from "./catalog";
import { masteryMap, type ConceptMastery } from "./mastery";
import type { Attempt, Band, Question, SubjectId } from "./types";

export type Target = "weak" | "shaky" | "retention" | "topic";

export interface Picked {
  q: Question;
  target: Target;
  band: Band;
}

export const SET_SIZE = 10;
const WRITTEN_PER_SET = 2;
const QUOTA: [Exclude<Target, "topic">, number][] = [
  ["weak", 6],
  ["shaky", 3],
  ["retention", 1],
];

const targetOf = (b: Band): Exclude<Target, "topic"> => (b === "strong" ? "retention" : b === "shaky" ? "shaky" : "weak");

function history(log: Attempt[]) {
  const everCorrect = new Set<string>();
  const lastResult = new Map<string, { correct: boolean; ts: number }>();
  for (const a of [...log].sort((x, y) => x.ts - y.ts)) {
    if (a.correct) everCorrect.add(a.qid);
    lastResult.set(a.qid, { correct: a.correct, ts: a.ts });
  }
  return { everCorrect, lastResult };
}

/**
 * Daily set for one subject: 10 questions, weighted 6 weak · 3 shaky · 1 strong (retention check),
 * of which 2 are written (Paper 2 style) answers taken from the weakest topics.
 * Empty bands pass their slots down the line. Questions already answered correctly are avoided,
 * with relaxed fallbacks once a topic's pool runs dry. Difficulty follows each topic's adaptive level.
 */
export function buildPracticeSet(log: Attempt[], opts: { subject: SubjectId; size?: number; rng?: () => number }): Picked[] {
  const size = opts.size ?? SET_SIZE;
  const rng = opts.rng ?? Math.random;
  const mm = masteryMap(log, opts.subject);
  const { everCorrect, lastResult } = history(log);
  const used = new Set<string>();

  const pickFor = (c: ConceptMastery, kind: Question["kind"]): Question | null => {
    const pool = QUESTIONS.filter((q) => q.concept === c.concept && q.kind === kind && !used.has(q.id));
    const tier = (q: Question) => {
      if (!everCorrect.has(q.id)) return 0; // never solved: best
      if (lastResult.get(q.id)?.correct === false) return 1; // solved once, missed since
      return 2; // already solved: last resort
    };
    const scored = pool.map((q) => ({
      q,
      key: tier(q) * 100 + Math.abs(q.difficulty - c.level) * 10 + (tier(q) === 2 ? (lastResult.get(q.id)?.ts ?? 0) / 1e13 : 0) + rng(),
    }));
    scored.sort((a, b) => a.key - b.key);
    return scored[0]?.q ?? null;
  };

  const ranked = Object.values(mm).sort((a, b) => (a.mastery ?? -1) - (b.mastery ?? -1));
  const out: Picked[] = [];

  // Written answers: from the weakest topics that aren't already strong.
  const writtenFrom = ranked.filter((c) => c.band !== "strong");
  for (const c of writtenFrom.length ? writtenFrom : ranked) {
    if (out.length >= WRITTEN_PER_SET) break;
    const q = pickFor(c, "short");
    if (!q) continue;
    used.add(q.id);
    out.push({ q, target: targetOf(c.band), band: c.band });
  }

  // MCQs fill the band quotas.
  const byBand: Record<Exclude<Target, "topic">, ConceptMastery[]> = { weak: [], shaky: [], retention: [] };
  for (const c of ranked) byBand[targetOf(c.band)].push(c);
  const quota = QUOTA.map(([t, n]) => [t, Math.max(0, n - out.filter((p) => p.target === t).length)] as const);

  let carry = 0;
  for (const [target, n] of quota) {
    let need = n + carry;
    const concepts = byBand[target];
    let stalled = 0;
    let i = 0;
    while (need > 0 && concepts.length && stalled < concepts.length) {
      const c = concepts[i % concepts.length];
      const q = pickFor(c, "mcq");
      i++;
      if (!q) {
        stalled++;
        continue;
      }
      stalled = 0;
      used.add(q.id);
      out.push({ q, target, band: c.band });
      need--;
    }
    carry = need;
  }

  // Still short (tiny pools): fill from the weakest topics that have anything left.
  for (let pass = 0; pass < size && out.length < size; pass++) {
    for (const c of ranked) {
      if (out.length >= size) break;
      const q = pickFor(c, "mcq");
      if (!q) continue;
      used.add(q.id);
      out.push({ q, target: targetOf(c.band), band: c.band });
    }
  }

  // Interleave so the student doesn't get 3 of the same topic in a row.
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.slice(0, size);
}

/**
 * Topic-wise practice on the topics the student picked.
 *  - One topic: every question on it (4 MCQs + the written one).
 *  - Several: a few MCQs from each (more each when fewer topics are picked; unsolved ones and the topic's
 *    current level first), plus written questions from the weakest 2 picked topics.
 * MCQs come easiest first, written answers last.
 */
export function buildTopicSet(log: Attempt[], concepts: string[], subject: SubjectId): Picked[] {
  const mm = masteryMap(log, subject);
  const picked = concepts.filter((c) => mm[c]);
  if (!picked.length) return [];
  const { everCorrect } = history(log);
  const perTopic = picked.length === 1 ? 4 : Math.min(4, Math.max(2, Math.ceil(8 / picked.length)));

  const mcqs: Picked[] = [];
  for (const c of picked) {
    const m = mm[c];
    QUESTIONS.filter((q) => q.concept === c && q.kind === "mcq")
      .sort((a, b) => Number(everCorrect.has(a.id)) - Number(everCorrect.has(b.id)) || Math.abs(a.difficulty - m.level) - Math.abs(b.difficulty - m.level))
      .slice(0, perTopic)
      .forEach((q) => mcqs.push({ q, target: "topic", band: m.band }));
  }
  mcqs.sort((a, b) => a.q.difficulty - b.q.difficulty);

  const weakestFirst = [...picked].sort((a, b) => (mm[a].mastery ?? -1) - (mm[b].mastery ?? -1));
  const written = weakestFirst
    .slice(0, picked.length === 1 ? 1 : 2)
    .flatMap((c) => QUESTIONS.filter((q) => q.concept === c && q.kind === "short").map((q) => ({ q, target: "topic" as const, band: mm[c].band })));

  return [...mcqs, ...written];
}
