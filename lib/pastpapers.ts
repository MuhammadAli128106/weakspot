import raw from "@/data/pastpapers.json";
import type { PPMeta, PPResult } from "./pastpaper-shared";
import { PP_TOPICS, ppTopicsOf, type PPSubject, type PPTopic } from "./pastpaper-topics";

/**
 * Past-paper question bank (built by scripts/ingest_pastpapers.py) with topic tagging and search.
 * Retrieval = topic match (the student's words → syllabus topics, via names and keywords)
 *           + BM25 over each question's own text. Server only: the bank is ~700 questions.
 */

export type PPQuestion = PPMeta & { text: string };

const QUESTIONS = raw as unknown as PPQuestion[];
export const PP_BY_ID: Record<string, PPQuestion> = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));

const STOP = new Set("a an the of in on at to for and or is are be by with as it its this that what which how why when from into than then there their they them was were has have do does done can will shown below above diagram fig table".split(" "));
const tokens = (s: string) => (s.toLowerCase().match(/[a-z0-9]+(?:[-'][a-z0-9]+)*/g) ?? []).filter((w) => w.length > 1 && !STOP.has(w));
const stem = (w: string) => w.replace(/(ations?|ing|ies|es|ed|s)$/, "") || w;

/** Keyword counts as matched if it appears at a word start ("refract" → "refraction"). */
function keywordHit(textLower: string, kw: string): boolean {
  const i = textLower.indexOf(kw);
  if (i < 0) return false;
  const before = i === 0 ? " " : textLower[i - 1];
  return !/[a-z0-9]/.test(before);
}

function tagQuestion(q: PPQuestion): string[] {
  const t = q.text.toLowerCase();
  const scored = ppTopicsOf(q.subject)
    .map((topic) => ({ id: topic.id, n: topic.keywords.filter((k) => keywordHit(t, k)).length }))
    .filter((s) => s.n > 0)
    .sort((a, b) => b.n - a.n);
  if (!scored.length) return [];
  const best = scored[0].n;
  return scored.filter((s) => s.n >= Math.max(1, best * 0.5)).slice(0, 3).map((s) => s.id);
}

/* ---- index, built once per server instance ---- */

interface Doc {
  q: PPQuestion;
  topics: string[];
  tf: Map<string, number>;
  len: number;
}

const DOCS: Doc[] = QUESTIONS.map((q) => {
  const toks = tokens(q.text).map(stem);
  const tf = new Map<string, number>();
  for (const w of toks) tf.set(w, (tf.get(w) ?? 0) + 1);
  return { q, topics: tagQuestion(q), tf, len: toks.length };
});

const DF = new Map<string, number>();
for (const d of DOCS) for (const w of d.tf.keys()) DF.set(w, (DF.get(w) ?? 0) + 1);
const AVG_LEN = DOCS.reduce((s, d) => s + d.len, 0) / Math.max(1, DOCS.length);

function bm25(d: Doc, terms: string[]): number {
  const k1 = 1.2;
  const b = 0.75;
  let s = 0;
  for (const w of terms) {
    const f = d.tf.get(w);
    if (!f) continue;
    const idf = Math.log(1 + (DOCS.length - (DF.get(w) ?? 0) + 0.5) / ((DF.get(w) ?? 0) + 0.5));
    s += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / AVG_LEN)));
  }
  return s;
}

/** Which syllabus topics does the student's query mean? Matches topic names and keywords. */
export function matchTopics(subject: PPSubject, query: string): PPTopic[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const qTokens = new Set(tokens(q).map(stem));
  return ppTopicsOf(subject)
    .map((t) => {
      let s = 0;
      if (t.name.toLowerCase().includes(q) || t.id === q) s += 5;
      for (const w of tokens(t.name)) if (qTokens.has(stem(w))) s += 2;
      for (const k of t.keywords) {
        if (k === q || keywordHit(q, k) || keywordHit(k, q)) s += 3;
        else if (tokens(k).some((w) => qTokens.has(stem(w)))) s += 1;
      }
      return { t, s };
    })
    .filter((x) => x.s >= 3)
    .sort((a, b) => b.s - a.s)
    .filter((x, _i, all) => x.s >= all[0].s * 0.6) // drop weak side-matches ("electromagnetic" → EM spectrum)
    .slice(0, 3)
    .map((x) => x.t);
}

export function topicCounts(subject: PPSubject): { id: string; name: string; count: number }[] {
  return ppTopicsOf(subject)
    .map((t) => ({ id: t.id, name: t.name, count: DOCS.filter((d) => d.q.subject === subject && d.topics.includes(t.id)).length }))
    .filter((t) => t.count > 0);
}

export function searchPastPapers(opts: { subject: PPSubject; query?: string; topic?: string; paper?: number; limit?: number; offset?: number }) {
  const { subject, paper, limit = 12, offset = 0 } = opts;
  const query = (opts.query ?? "").trim();
  const pool = DOCS.filter((d) => d.q.subject === subject && (!paper || d.q.paper === paper));

  let topics: PPTopic[] = opts.topic ? PP_TOPICS.filter((t) => t.id === opts.topic && t.subject === subject) : matchTopics(subject, query);
  const terms = [...new Set(tokens(query).map(stem))];

  const scored = pool
    .map((d) => {
      const topicHit = topics.findIndex((t) => d.topics.includes(t.id));
      const text = terms.length ? bm25(d, terms) : 0;
      // A tagged topic match outranks a passing mention; earlier (stronger) matched topics rank higher.
      const score = (topicHit >= 0 ? 10 - topicHit * 2 - d.topics.indexOf(topics[topicHit].id) : 0) + text;
      return { d, score, text, topicHit };
    })
    .filter((x) => x.score > 0.5);
  // Keep the long tail honest: when the query names a topic, keep questions tagged with it plus strong text
  // matches; otherwise keep text matches reasonably close to the best one.
  const maxText = Math.max(0, ...scored.map((x) => x.text));
  const kept = scored
    .filter((x) => (topics.length ? x.topicHit >= 0 || x.text >= maxText * 0.5 : x.text >= maxText * 0.3))
    .sort((a, b) => b.score - a.score || b.d.q.year - a.d.q.year);

  if (!topics.length && kept.length) {
    // Free-text query: report the topics most of the top results share.
    const counts = new Map<string, number>();
    for (const x of kept.slice(0, 15)) for (const t of x.d.topics) counts.set(t, (counts.get(t) ?? 0) + 1);
    topics = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id]) => PP_TOPICS.find((t) => t.id === id)!).filter(Boolean);
  }

  const results: PPResult[] = kept.slice(offset, offset + limit).map(({ d, score }) => {
    const { text: _text, ...rest } = d.q;
    void _text;
    return { ...rest, topics: d.topics, score: Math.round(score * 10) / 10 };
  });
  return { total: kept.length, results, topics: topics.map((t) => ({ id: t.id, name: t.name })) };
}
