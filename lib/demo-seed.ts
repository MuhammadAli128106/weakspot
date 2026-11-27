import { SUBJECTS, diagnosticIds, upcomingSessions } from "./catalog";
import { addDays } from "./dates";
import { mulberry32 } from "./rng";
import { buildPracticeSet, SET_SIZE } from "./selector";
import { makeDitherer, pCorrect, questionOrThrow, simulateAnswer, skillOf } from "./simulate";
import type { Attempt, Profile, SubjectId } from "./types";

const GAIN = 0.015; // skill gained per practised question
const CAP = 0.88;
export let SEED = 507; // picked so each subject's starting weak spots visibly improve over the 2 weeks
export const setSeed = (s: number) => (SEED = s); // used only by the seed-picking script

/**
 * Two weeks of believable history for an O Level student taking all four subjects,
 * generated relative to `today` so the streak and charts stay current:
 *  - day −14: a diagnostic in every subject
 *  - days −13…−1: two practice sets a day (subjects rotate), chosen by the real adaptive selector,
 *    except day −10 (missed, so the streak resets). The current streak is 9.
 *  - skill rises on every topic the student practises, so the progress charts climb.
 */
export function buildDemoSeed(today: string): { profile: Profile; attempts: Attempt[] } {
  const rng = mulberry32(SEED);
  const hit = makeDitherer();
  const skill: Record<string, number> = {};
  const sk = (c: string) => (skill[c] ??= skillOf(c));
  const attempts: Attempt[] = [];
  const tsFor = (date: string, i: number) => Date.parse(`${date}T15:00:00Z`) + i * 75_000;
  const subjects: SubjectId[] = SUBJECTS.map((s) => s.id);

  const diagDate = addDays(today, -14);
  let n = 0;
  for (const subject of subjects) {
    for (const id of diagnosticIds(subject)) {
      const q = questionOrThrow(id);
      attempts.push(simulateAnswer(q, hit(q.concept, pCorrect(q, sk(q.concept))), rng, { mode: "diagnostic", date: diagDate, ts: tsFor(diagDate, n++) }));
    }
  }

  let turn = 0;
  for (let d = -13; d <= -1; d++) {
    if (d === -10) continue;
    const date = addDays(today, d);
    for (let s = 0; s < 2; s++) {
      const subject = subjects[turn++ % subjects.length];
      const setId = `seed-${date}-${subject}`;
      const set = buildPracticeSet(attempts, { subject, rng });
      set.forEach(({ q }, i) => {
        const correct = hit(q.concept, pCorrect(q, sk(q.concept)));
        attempts.push(simulateAnswer(q, correct, rng, { mode: "practice", date, ts: tsFor(date, s * 20 + i), setId, setSize: set.length || SET_SIZE }));
        skill[q.concept] = Math.min(CAP, sk(q.concept) + GAIN);
      });
    }
  }

  const session = upcomingSessions(today)[0];
  return {
    profile: {
      subjects,
      session: session.label,
      examDate: session.start,
      targets: { physics: "A", chemistry: "A", maths: "A*", cs: "A*" },
      createdAt: diagDate,
    },
    attempts,
  };
}
