export type SubjectId = "physics" | "chemistry" | "maths" | "cs";

export type ErrorType = "conceptual" | "formula" | "calculation" | "units" | "misread" | "guess";
export const ERROR_TYPES: ErrorType[] = ["conceptual", "formula", "calculation", "units", "misread", "guess"];

export type Difficulty = 1 | 2 | 3;

export interface Trap {
  type: ErrorType;
  note: string;
}

interface QuestionBase {
  id: string;
  subject: SubjectId;
  concept: string;
  difficulty: Difficulty;
  stem: string;
  explanation: string[];
}

/** Paper 1 style multiple choice. */
export interface McqQuestion extends QuestionBase {
  kind: "mcq";
  options: string[];
  answer: number;
  /** Keyed by the wrong option's index: what that option results from. */
  traps?: Record<string, Trap>;
}

/**
 * idea: every group must have one of its phrases present · value: a number in the answer matches ·
 * unit: a number is directly followed by the unit · exact: the exact text (e.g. a rounded value) appears.
 */
export type MarkKind = "idea" | "value" | "unit" | "exact";

export interface MarkPoint {
  kind: MarkKind;
  text: string;
  /** All groups must match; within a group any alternative is enough. */
  accept: string[][];
}

/** Paper 2 style short written answer, marked against a mark scheme. */
export interface WrittenQuestion extends QuestionBase {
  kind: "short";
  marks: number;
  markScheme: MarkPoint[];
  modelAnswer: string;
}

export type Question = McqQuestion | WrittenQuestion;

export type Mode = "diagnostic" | "practice" | "topic";

export interface Attempt {
  qid: string;
  subject: SubjectId;
  concept: string;
  difficulty: Difficulty;
  kind: "mcq" | "short";
  /** MCQ: right option. Written: full marks. */
  correct: boolean;
  /** 0..1. Written answers get partial credit; MCQs are 0 or 1. */
  score: number;
  chosen?: number;
  answer?: string;
  awarded?: number;
  marks?: number;
  reason?: string;
  errorType?: ErrorType;
  diagnosis?: string;
  timeSec: number;
  mode: Mode;
  date: string; // YYYY-MM-DD, local
  ts: number;
  setId?: string;
  setSize?: number;
}

export type Grade = "A*" | "A" | "B" | "C" | "D" | "E" | "U";

export interface Profile {
  subjects: SubjectId[];
  /** e.g. "May/June 2027" */
  session: string;
  /** First paper, YYYY-MM-DD */
  examDate: string;
  targets: Partial<Record<SubjectId, Grade>>;
  createdAt: string;
}

export type Band = "strong" | "shaky" | "weak" | "untested";

export interface ClassifyResult {
  errorType: ErrorType;
  concept: string;
  diagnosis: string;
  source: "llm" | "rule" | "heuristic" | "cache";
}

export interface MarkResult {
  /** One entry per mark point, in mark-scheme order. */
  awarded: boolean[];
  score: number;
  marks: number;
  errorType: ErrorType | null;
  feedback: string;
  source: "llm" | "heuristic" | "cache";
}
