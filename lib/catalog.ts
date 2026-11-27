import raw from "@/data/questions.json";
import { addDays } from "./dates";
import type { Attempt, ErrorType, Grade, McqQuestion, Question, SubjectId } from "./types";

/** Built from content/*.mjs by scripts/build-questions.mjs. */
export const QUESTIONS = raw as unknown as Question[];
export const QUESTION_BY_ID: Record<string, Question> = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));

export interface Subject {
  id: SubjectId;
  name: string;
  code: string;
  blurb: string;
  color: string;
}

export const SUBJECTS: Subject[] = [
  { id: "physics", name: "Physics", code: "5054", blurb: "Motion, energy, waves, electricity", color: "#3b5bdb" },
  { id: "chemistry", name: "Chemistry", code: "5070", blurb: "Moles, bonding, electrolysis, organic", color: "#13857a" },
  { id: "maths", name: "Mathematics", code: "4024", blurb: "Algebra, geometry, trigonometry, statistics", color: "#b5452f" },
  { id: "cs", name: "Computer Science", code: "2210", blurb: "Binary, hardware, security, pseudocode", color: "#7048b6" },
];
export const SUBJECT_BY_ID = Object.fromEntries(SUBJECTS.map((s) => [s.id, s])) as Record<SubjectId, Subject>;
export const subjectName = (id: SubjectId) => SUBJECT_BY_ID[id]?.name ?? id;

export interface Concept {
  id: string;
  subject: SubjectId;
  name: string;
}

export const CONCEPTS: Concept[] = [
  { id: "phy-motion", subject: "physics", name: "Speed, velocity & acceleration" },
  { id: "phy-forces", subject: "physics", name: "Forces & Newton's laws" },
  { id: "phy-momentum", subject: "physics", name: "Momentum & impulse" },
  { id: "phy-energy", subject: "physics", name: "Energy, work & power" },
  { id: "phy-pressure", subject: "physics", name: "Pressure" },
  { id: "phy-thermal", subject: "physics", name: "Thermal physics" },
  { id: "phy-waves", subject: "physics", name: "Waves, light & sound" },
  { id: "phy-electricity", subject: "physics", name: "Electric circuits" },

  { id: "chem-atoms", subject: "chemistry", name: "Atomic structure" },
  { id: "chem-bonding", subject: "chemistry", name: "Bonding & structure" },
  { id: "chem-moles", subject: "chemistry", name: "Moles & stoichiometry" },
  { id: "chem-electrolysis", subject: "chemistry", name: "Electrolysis" },
  { id: "chem-energetics", subject: "chemistry", name: "Energetics & rates" },
  { id: "chem-acids", subject: "chemistry", name: "Acids, bases & salts" },
  { id: "chem-periodic", subject: "chemistry", name: "Periodic table & metals" },
  { id: "chem-organic", subject: "chemistry", name: "Organic chemistry" },

  { id: "math-number", subject: "maths", name: "Number & percentages" },
  { id: "math-algebra", subject: "maths", name: "Algebraic manipulation" },
  { id: "math-equations", subject: "maths", name: "Equations & inequalities" },
  { id: "math-graphs", subject: "maths", name: "Coordinate geometry" },
  { id: "math-geometry", subject: "maths", name: "Angles & circle theorems" },
  { id: "math-mensuration", subject: "maths", name: "Mensuration" },
  { id: "math-trig", subject: "maths", name: "Pythagoras & trigonometry" },
  { id: "math-stats", subject: "maths", name: "Statistics & probability" },

  { id: "cs-numbers", subject: "cs", name: "Number systems" },
  { id: "cs-data", subject: "cs", name: "Data storage & compression" },
  { id: "cs-transmission", subject: "cs", name: "Data transmission" },
  { id: "cs-hardware", subject: "cs", name: "Hardware & the CPU" },
  { id: "cs-software", subject: "cs", name: "Software & translators" },
  { id: "cs-security", subject: "cs", name: "Cybersecurity" },
  { id: "cs-algorithms", subject: "cs", name: "Algorithms & pseudocode" },
  { id: "cs-logic", subject: "cs", name: "Boolean logic" },
];

export const CONCEPT_BY_ID: Record<string, Concept> = Object.fromEntries(CONCEPTS.map((c) => [c.id, c]));
export const conceptName = (id: string) => CONCEPT_BY_ID[id]?.name ?? id;
export const conceptsOf = (subject: SubjectId) => CONCEPTS.filter((c) => c.subject === subject);
export const questionsOf = (subject: SubjectId) => QUESTIONS.filter((q) => q.subject === subject);

export const ERROR_META: Record<ErrorType, { label: string; short: string; color: string; hint: string }> = {
  conceptual: { label: "Conceptual gap", short: "Conceptual", color: "#b5452f", hint: "The underlying idea isn't clear yet" },
  formula: { label: "Wrong method", short: "Method", color: "#3b5bdb", hint: "Right idea, wrong formula, rule or method" },
  calculation: { label: "Calculation slip", short: "Calculation", color: "#d99a1e", hint: "Setup was right, the arithmetic wasn't" },
  units: { label: "Units & sig figs", short: "Units / s.f.", color: "#7048b6", hint: "Working was right; units, conversion or rounding lost the mark" },
  misread: { label: "Misread question", short: "Misread", color: "#13857a", hint: "Answered a different question from the one asked" },
  guess: { label: "Guess", short: "Guess", color: "#8b8780", hint: "No real attempt, so practise to build recall" },
};

/* ---- Grades ---- */

export const GRADES: Grade[] = ["A*", "A", "B", "C", "D", "E", "U"];
/** Approximate minimum % for each grade. Real thresholds vary by subject and session, so predictions are labelled estimates. */
export const GRADE_MIN: Record<Grade, number> = { "A*": 85, A: 75, B: 65, C: 55, D: 45, E: 35, U: 0 };
export const gradeFor = (pct: number): Grade => GRADES.find((g) => pct >= GRADE_MIN[g]) ?? "U";
export const gradeRank = (g: Grade) => GRADES.indexOf(g); // 0 = A*

/* ---- Exam sessions ---- */

export interface Session {
  label: string;
  /** Approximate first-paper date; students can change it to match their timetable. */
  start: string;
}

/** The next three Cambridge series after today (May/June starts late April, Oct/Nov early October). */
export function upcomingSessions(today: string): Session[] {
  const year = Number(today.slice(0, 4));
  const list: Session[] = [];
  for (let y = year; y <= year + 2; y++) {
    list.push({ label: `May/June ${y}`, start: `${y}-04-27` });
    list.push({ label: `Oct/Nov ${y}`, start: `${y}-10-05` });
  }
  return list.filter((s) => s.start > addDays(today, 14)).slice(0, 3);
}

/* ---- Diagnostic ---- */

/**
 * 2 MCQs per topic (16 per subject): one easy plus one medium or hard, alternating,
 * so each diagnostic mixes difficulty.
 */
export function diagnosticIds(subject: SubjectId): string[] {
  return conceptsOf(subject).flatMap((c, i) => {
    const qs = QUESTIONS.filter((q): q is McqQuestion => q.kind === "mcq" && q.concept === c.id);
    const easy = qs.find((q) => q.difficulty === 1);
    const second = qs.find((q) => q.difficulty === (i % 2 === 0 ? 2 : 3));
    return [easy, second].filter(Boolean).map((q) => q!.id);
  });
}

/** Diagnostic questions still unanswered in a subject. */
export function diagLeft(attempts: Attempt[], subject: SubjectId): number {
  const done = new Set(attempts.filter((a) => a.mode === "diagnostic" && a.subject === subject).map((a) => a.qid));
  return diagnosticIds(subject).filter((id) => !done.has(id)).length;
}
