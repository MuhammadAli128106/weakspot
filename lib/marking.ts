import type { ErrorType, MarkPoint, MarkResult, WrittenQuestion } from "./types";

/**
 * Offline mark-scheme matcher for written answers. Used when the LLM is unavailable,
 * and as a sanity check in tests (every model answer must score full marks).
 */

const SUPERSCRIPT: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁻": "-" };

/** Lower-case, no spaces, ASCII operators, superscripts flattened, thousands separators removed. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]/g, (c) => SUPERSCRIPT[c])
    .replace(/[−–—]/g, "-")
    .replace(/[×*]/g, "x")
    .replace(/÷/g, "/")
    .replace(/\^/g, "")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/\s+/g, "");
}

/** Numbers in free text, including standard form like 7.2 × 10³ or 3e4. */
export function extractNumbers(raw: string): number[] {
  const s = raw
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (m) => "^" + [...m].map((c) => SUPERSCRIPT[c]).join(""))
    .replace(/[−–—]/g, "-")
    .replace(/(\d)[ ,](?=\d{3}\b)/g, "$1");
  const out: number[] = [];
  const re = /(-?\d+(?:\.\d+)?)(?:\s*[x×*]\s*10\s*\^?\s*\(?(-?\d+)\)?|e(-?\d+))?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const base = Number(m[1]);
    const exp = m[2] ?? m[3];
    out.push(exp !== undefined ? base * 10 ** Number(exp) : base);
  }
  return out;
}

const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 0.01);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

export function pointMatches(point: MarkPoint, answer: string): boolean {
  const norm = normalize(answer);
  switch (point.kind) {
    case "value": {
      const nums = extractNumbers(answer);
      return point.accept.every((group) => group.some((alt) => nums.some((n) => close(Math.abs(n), Math.abs(Number(alt))) && Math.sign(n || 1) === Math.sign(Number(alt) || 1))));
    }
    case "unit":
      return point.accept.every((group) => group.some((alt) => new RegExp(`\\d${escapeRe(normalize(alt))}`).test(norm)));
    default:
      return point.accept.every((group) => group.some((alt) => norm.includes(normalize(alt))));
  }
}

export function markOffline(q: WrittenQuestion, answer: string): MarkResult {
  const text = answer.trim();
  const awarded = q.markScheme.map((p) => (text ? pointMatches(p, text) : false));
  const got = awarded.filter(Boolean).length;
  const score = Math.min(q.marks, got);
  const missing = q.markScheme.filter((_, i) => !awarded[i]);

  let errorType: ErrorType | null = null;
  if (score < q.marks) {
    if (text.length < 3) errorType = "guess";
    else if (missing.length && missing.every((p) => p.kind === "unit" || p.kind === "exact")) errorType = "units";
    else if (missing.some((p) => p.kind === "value") && extractNumbers(text).length) errorType = "calculation";
    else errorType = "conceptual";
  }

  const feedback =
    score >= q.marks
      ? "Full marks: every point in the mark scheme is there."
      : !text
        ? "No answer given, so no marks. Read the model answer and try a similar question."
        : `To get the missing mark${q.marks - score === 1 ? "" : "s"}, include: ${missing
            .slice(0, q.marks - score + 1)
            .map((p) => p.text.charAt(0).toLowerCase() + p.text.slice(1))
            .join("; ")}.`;

  return { awarded, score, marks: q.marks, errorType, feedback, source: "heuristic" };
}
