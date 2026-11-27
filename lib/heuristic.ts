import { conceptName } from "./catalog";
import type { ClassifyResult, ErrorType, McqQuestion } from "./types";

/** Quick-reason chips shown under a wrong answer. Each maps straight to an error type. */
export const REASON_CHIPS: { label: string; type: ErrorType }[] = [
  { label: "Didn't know the concept", type: "conceptual" },
  { label: "Used the wrong formula or method", type: "formula" },
  { label: "Calculation slip", type: "calculation" },
  { label: "Units or rounding", type: "units" },
  { label: "Misread the question", type: "misread" },
  { label: "Just guessed", type: "guess" },
];

export const GUESS_SECONDS = 10;

const KEYWORDS: [ErrorType, RegExp][] = [
  ["guess", /\b(guess|guessed|random|no idea|eeny|tukka|luck)\b/i],
  ["misread", /\b(misread|mis-read|read (it )?wrong|didn'?t (see|read|notice)|overlook|missed the|skipped|careless(ly)? read)\b/i],
  ["units", /\b(units?|convert|conversion|sig(nificant)? ?fig|s\.f\.|decimal places?|d\.p\.|round(ed|ing)?|cm|kg|km|dm|bits? (vs|and|or) bytes?)\b/i],
  ["calculation", /\b(calculat|arithmetic|math(s)? (error|mistake)|sign|decimal|power of ten|exponent|multipl|divid|square root|silly|careless)/i],
  ["formula", /\b(formula|equation|method|rule|forgot the|wrong (expression|relation)|mixed up (sin|cos))/i],
  ["conceptual", /\b(concept|understand|didn'?t know|don'?t know|confus|thought|assumed|believed|no clue)/i],
];

export function typeFromReason(reason?: string): ErrorType | null {
  if (!reason) return null;
  const chip = REASON_CHIPS.find((c) => reason.toLowerCase().startsWith(c.label.toLowerCase()));
  if (chip) return chip.type;
  for (const [type, re] of KEYWORDS) if (re.test(reason)) return type;
  return null;
}

const TEMPLATES: Record<ErrorType, (c: string) => string> = {
  conceptual: (c) => `The idea behind ${c} isn't solid yet. Rebuild it from a worked example before drilling more questions.`,
  formula: (c) => `You picked a formula or method that doesn't fit this ${c} question. Write the governing rule first, then substitute.`,
  calculation: (c) => `Your ${c} setup was close, but the arithmetic slipped. Recheck powers of ten and signs.`,
  units: (c) => `Your ${c} working was close, but units, a conversion or rounding cost the mark. Convert before you calculate and state units.`,
  misread: (c) => `You answered a different question from the one asked. Underline what the ${c} question wants before solving.`,
  guess: (c) => `That was a guess. Practise ${c} until you can recall the method in under a minute.`,
};

/**
 * Offline classifier, used when there's no LLM key, the call fails, or it times out.
 * Order: very fast with no reason → guess; student's reason; then the option's known trap.
 */
export function heuristicClassify(q: McqQuestion, chosen: number, reason: string | undefined, timeSec: number): ClassifyResult {
  const trap = q.traps?.[String(chosen)];
  const fromReason = typeFromReason(reason);
  const c = conceptName(q.concept);

  if (!reason?.trim() && timeSec < GUESS_SECONDS) {
    return { errorType: "guess", concept: c, diagnosis: `Answered in ${Math.round(timeSec)}s with no working, so we've treated it as a guess. ${trap ? trap.note : ""}`.trim(), source: "rule" };
  }
  const errorType = fromReason ?? trap?.type ?? "conceptual";
  return { errorType, concept: c, diagnosis: trap?.note ?? TEMPLATES[errorType](c), source: "heuristic" };
}
