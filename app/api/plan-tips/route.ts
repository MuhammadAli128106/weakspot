import { SUBJECT_BY_ID, conceptName } from "@/lib/catalog";
import { chatJSON } from "@/lib/llm";
import type { SubjectId } from "@/lib/types";

interface Item {
  date: string;
  kind: string;
  subject?: SubjectId;
  concept?: string;
}

const SYSTEM = `You are a warm, practical study coach for a Pakistani student preparing for Cambridge O Level exams.
For each day you get, write ONE short practical tip (max 22 words) specific to that day's subject and topic: a key idea, a common examiner trap, or how to practise it.
Do not mention dates. Reply ONLY with JSON: {"tips": ["...", "..."]} with exactly one tip per day, in order.`;

const cache = new Map<string, string[]>();

export async function POST(req: Request) {
  let items: Item[];
  let session = "O Level";
  try {
    const body = await req.json();
    items = Array.isArray(body.items) ? body.items.slice(0, 7) : [];
    if (typeof body.session === "string") session = body.session.slice(0, 30);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!items.length) return Response.json({ tips: [], source: "none" });

  const key = items.map((i) => `${i.kind}:${i.concept ?? ""}`).join(",");
  const hit = cache.get(key);
  if (hit) return Response.json({ tips: hit, source: "cache" });

  const lines = items.map((it, i) => {
    const subj = it.subject && SUBJECT_BY_ID[it.subject] ? `${SUBJECT_BY_ID[it.subject].name} ${SUBJECT_BY_ID[it.subject].code}` : "";
    const what = it.kind === "study" && it.concept ? `${subj}: ${conceptName(it.concept)}` : it.kind === "revision" ? "Revision day (all subjects)" : it.kind === "mock" ? "Timed mock papers" : "First exam paper";
    return `${i + 1}. ${what}`;
  });
  const out = await chatJSON<{ tips?: unknown }>(SYSTEM, `Exam series: ${session}\n${lines.join("\n")}`, { maxTokens: 500 });
  const tips = Array.isArray(out?.tips) ? out!.tips.filter((t): t is string => typeof t === "string").map((t) => t.slice(0, 200)) : [];
  if (tips.length === items.length) {
    cache.set(key, tips);
    return Response.json({ tips, source: "llm" });
  }
  return Response.json({ tips: [], source: "fallback" });
}
