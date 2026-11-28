/** Past-paper types and helpers that are safe to use in the browser (no question bank import). */
import type { PPSubject } from "./pastpaper-topics";

export interface PPMeta {
  id: string;
  subject: PPSubject;
  code: string; // "5054/11"
  syllabus: string;
  paper: number;
  variant: string;
  series: string; // "May/June"
  year: number;
  q: number;
  kind: "mcq" | "written";
  marks: number | null;
  images: { src: string; w: number; h: number }[];
}

export type PPResult = PPMeta & { topics: string[]; score: number };

export interface PPAnswer {
  id: string;
  ref: string;
  answer: string;
  parts: { label: string; answer: string }[];
  working: string[];
  confidence: "high" | "medium" | "low";
  caveat: string;
  textOnly: boolean;
  source: "llm" | "cache";
}

/** "5054/11 · May/June 2024 · Question 10": enough for a student to find the official paper and mark scheme. */
export const refOf = (q: Pick<PPMeta, "code" | "series" | "year" | "q">) => `${q.code} · ${q.series} ${q.year} · Question ${q.q}`;
