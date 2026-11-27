import { conceptName, subjectName } from "./catalog";
import { addDays, diffDays } from "./dates";
import { rankedConcepts, type ConceptMastery } from "./mastery";
import type { Attempt, Band, Profile, SubjectId } from "./types";

export type PlanKind = "study" | "revision" | "mock" | "exam";

export interface PlanDay {
  date: string;
  kind: PlanKind;
  subject?: SubjectId;
  concept?: string;
  band?: Band;
  title: string;
  tasks: string[];
  minutes: number;
}

type Item = ConceptMastery & { subject: SubjectId };

/** Take one from each list in turn, so consecutive days rotate through the subjects. */
function roundRobin<T>(lists: T[][]): T[] {
  const out: T[] = [];
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) for (const l of lists) if (l[i]) out.push(l[i]);
  return out;
}

/**
 * Deterministic scheduler across all of the student's subjects. No LLM, so dates are never hallucinated.
 *  - Weak topics come first and get twice the days of shaky ones; subjects rotate day by day.
 *  - Every 7th day is a revision day.
 *  - A timed past-paper style mock sits 3 days before the first paper.
 * Because it's a pure function of the attempt log, it updates after every practice set.
 */
export function buildPlan(log: Attempt[], profile: Profile, today: string): PlanDay[] {
  const daysLeft = diffDays(today, profile.examDate);
  const examDay: PlanDay = { date: profile.examDate, kind: "exam", title: `${profile.session}: first paper`, tasks: ["Light review of formulas and key definitions only. Sleep well and check your timetable."], minutes: 0 };
  if (daysLeft <= 0) return [examDay];

  const ranked = profile.subjects.map((s) => rankedConcepts(log, s).map((c): Item => ({ ...c, subject: s })));
  const weak = roundRobin(ranked.map((l) => l.filter((c) => c.band === "weak" || c.band === "untested")));
  const shaky = roundRobin(ranked.map((l) => l.filter((c) => c.band === "shaky")));
  const strong = roundRobin(ranked.map((l) => l.filter((c) => c.band === "strong")));

  // Weak topics appear twice per cycle (spaced apart), then shaky ones once.
  let cycle = [...weak, ...weak, ...shaky];
  if (!cycle.length) cycle = strong;

  const mockDate = addDays(profile.examDate, -3);
  const days: PlanDay[] = [];
  let k = 0;
  for (let i = 0; i < daysLeft; i++) {
    const date = addDays(today, i);
    if (date === mockDate) {
      days.push({ date, kind: "mock", title: "Timed mock papers", tasks: ["Sit a full past-paper style mock for each subject under timed conditions.", "Mark it against the mark scheme, then classify every lost mark."], minutes: 180 });
    } else if ((i + 1) % 7 === 0) {
      days.push({ date, kind: "revision", title: "Revision day", tasks: ["Re-attempt every question you got wrong this week.", "Check your mistake-type breakdown and fix the most common type first."], minutes: 60 });
    } else if (cycle.length) {
      const c = cycle[k % cycle.length];
      k++;
      const name = conceptName(c.concept);
      const subj = subjectName(c.subject);
      const isWeak = c.band === "weak" || c.band === "untested";
      days.push({
        date,
        kind: "study",
        subject: c.subject,
        concept: c.concept,
        band: c.band,
        title: name,
        tasks: isWeak
          ? [`Rebuild ${name}: notes plus one worked example.`, `Topic drill on ${name} (MCQ + written).`, `${subj} daily set.`]
          : c.band === "shaky"
            ? [`Quick review of ${name}: key formulas and definitions.`, `${subj} daily set.`]
            : [`Mixed ${subj} set to keep ${name} sharp.`],
        minutes: isWeak ? 60 : c.band === "shaky" ? 45 : 30,
      });
    }
  }
  days.push(examDay);
  return days;
}

export function planSummary(plan: PlanDay[]) {
  const counts = new Map<string, number>();
  for (const d of plan) if (d.concept) counts.set(d.concept, (counts.get(d.concept) ?? 0) + 1);
  return {
    studyDays: plan.filter((d) => d.kind === "study").length,
    revisionDays: plan.filter((d) => d.kind === "revision").length,
    hasMock: plan.some((d) => d.kind === "mock"),
    perConcept: [...counts.entries()].sort((a, b) => b[1] - a[1]),
  };
}
