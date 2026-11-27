"use client";

import { heuristicClassify } from "./heuristic";
import { markOffline } from "./marking";
import { classifyKey, getCachedClassification, getCachedMark, markKey, setCachedClassification, setCachedMark } from "./store";
import type { ClassifyResult, MarkResult, McqQuestion, WrittenQuestion } from "./types";

async function post<T>(url: string, body: unknown, timeoutMs: number): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null; // offline or timed out
  }
}

/** Cache → API (LLM, with server-side fallback) → local heuristic. Never throws, never waits more than ~7 s. */
export async function classifyMistake(q: McqQuestion, chosen: number, reason: string | undefined, timeSec: number): Promise<ClassifyResult> {
  const key = classifyKey(q.id, chosen, reason);
  const cached = getCachedClassification(key);
  if (cached) return { ...cached, source: cached.source === "llm" ? "cache" : cached.source };

  const r = await post<ClassifyResult>("/api/classify", { qid: q.id, chosen, reason, timeSec }, 7000);
  if (r?.errorType && r?.diagnosis) {
    if (r.source === "llm") setCachedClassification(key, r);
    return r;
  }
  return heuristicClassify(q, chosen, reason, timeSec);
}

/** Written answers: cache → AI examiner → offline mark-scheme matcher. */
export async function markAnswer(q: WrittenQuestion, answer: string): Promise<MarkResult> {
  const key = markKey(q.id, answer);
  const cached = getCachedMark(key);
  if (cached) return { ...cached, source: "cache" };

  const r = await post<MarkResult>("/api/mark", { qid: q.id, answer }, 9000);
  if (r && Array.isArray(r.awarded) && r.awarded.length === q.markScheme.length) {
    if (r.source === "llm") setCachedMark(key, r);
    return r;
  }
  return markOffline(q, answer);
}
