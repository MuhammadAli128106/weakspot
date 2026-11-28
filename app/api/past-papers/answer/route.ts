import { chatJSON, VISION_MODELS } from "@/lib/llm";
import { PP_BY_ID, type PPQuestion } from "@/lib/pastpapers";
import { refOf, type PPAnswer } from "@/lib/pastpaper-shared";

export const maxDuration = 60;

/** One answer per question per server instance; the browser caches too. */
const cache = new Map<string, PPAnswer>();

const SUBJECT = { physics: "Physics", cs: "Computer Science" } as const;

const system = (q: PPQuestion) => `You are an experienced Cambridge O Level ${SUBJECT[q.subject]} (${q.syllabus}) teacher.
You are given one question from a real past paper (${refOf(q)}). The images show the question exactly as printed, including any diagrams; extracted text is only a helper and may be garbled.
Answer it the way a mark scheme would:
- Multiple choice: "answer" is the single correct letter (A, B, C or D). Give 1-3 short "working" steps justifying it.
- Structured question: put each part in "parts" in order, labelled like "(a)", "(b)(i)". Be concise, give working and units for calculations, and say enough to earn the marks shown in [brackets]. "answer" can be "".
- If a diagram or table you need is unreadable, say so in "caveat" and lower "confidence".
Reply ONLY with JSON: {"answer": "...", "parts": [{"label": "...", "answer": "..."}], "working": ["..."], "confidence": "high"|"medium"|"low", "caveat": "..."}`;

async function imageDataUrls(q: PPQuestion, origin: string): Promise<string[]> {
  const out: string[] = [];
  for (const img of q.images.slice(0, 4)) {
    try {
      const res = await fetch(new URL(img.src, origin), { signal: AbortSignal.timeout(5000) });
      if (!res.ok) continue;
      out.push(`data:image/jpeg;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`);
    } catch {
      /* skip this image */
    }
  }
  return out;
}

type Raw = { answer?: unknown; parts?: unknown; working?: unknown; confidence?: unknown; caveat?: unknown };

function clean(q: PPQuestion, out: Raw | null, textOnly: boolean): PPAnswer | null {
  if (!out) return null;
  const str = (v: unknown, n = 600) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  let answer = str(out.answer, 400);
  if (q.kind === "mcq") {
    const letter = answer.toUpperCase().match(/\b([ABCD])\b/)?.[1] ?? (/^[ABCD]$/i.test(answer) ? answer.toUpperCase() : "");
    if (!letter) return null;
    answer = letter;
  }
  const parts = Array.isArray(out.parts)
    ? (out.parts as { label?: unknown; answer?: unknown }[]).map((p) => ({ label: str(p?.label, 20), answer: str(p?.answer, 800) })).filter((p) => p.answer).slice(0, 15)
    : [];
  if (q.kind === "written" && !parts.length && !answer) return null;
  const working = Array.isArray(out.working) ? (out.working as unknown[]).map((w) => str(w, 300)).filter(Boolean).slice(0, 6) : [];
  const confidence = out.confidence === "high" || out.confidence === "low" ? out.confidence : "medium";
  return { id: q.id, ref: refOf(q), answer, parts, working, confidence: textOnly && confidence === "high" ? "medium" : confidence, caveat: str(out.caveat, 300), textOnly, source: "llm" };
}

export async function POST(req: Request) {
  let id = "";
  try {
    id = String((await req.json())?.id ?? "");
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const q = PP_BY_ID[id];
  if (!q) return Response.json({ error: "Unknown question" }, { status: 400 });

  const hit = cache.get(id);
  if (hit) return Response.json({ ...hit, source: "cache" });

  const maxTokens = q.kind === "mcq" ? 900 : 2200;
  const user = `Question ${q.q} (${q.kind === "mcq" ? "multiple choice" : `structured, ${q.marks ?? "?"} marks`}).\nExtracted text (helper only): ${q.text.slice(0, 3500)}`;
  const images = await imageDataUrls(q, new URL(req.url).origin);

  let result: PPAnswer | null = null;
  if (images.length) {
    result = clean(q, await chatJSON<Raw>(system(q), user, { images, models: VISION_MODELS, reasoning: true, maxTokens, timeoutMs: 40000 }), false);
  }
  if (!result) {
    // Vision unavailable: answer from the extracted text alone, and say so.
    result = clean(q, await chatJSON<Raw>(system(q), user, { reasoning: true, maxTokens, timeoutMs: 30000 }), true);
  }
  if (!result) {
    return Response.json({ error: "The AI answer isn't available right now (the free AI allowance may be used up). Try again later.", ref: refOf(q) }, { status: 503 });
  }
  cache.set(id, result);
  return Response.json(result);
}
