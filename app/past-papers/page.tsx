"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { Button, Card, Eyebrow, Page, PageSkeleton, cx } from "@/components/ui";
import { refOf, type PPAnswer, type PPResult } from "@/lib/pastpaper-shared";
import { PP_TOPIC_BY_ID, type PPSubject } from "@/lib/pastpaper-topics";

const SUBJECTS: { id: PPSubject; name: string; code: string; color: string; placeholder: string; papers: [string, string] }[] = [
  { id: "physics", name: "Physics", code: "5054", color: "#3b5bdb", placeholder: "e.g. moments, refraction, half-life", papers: ["Paper 1 · Multiple choice", "Paper 2 · Theory"] },
  { id: "cs", name: "Computer Science", code: "2210", color: "#7048b6", placeholder: "e.g. logic gates, encryption, SQL", papers: ["Paper 1 · Computer systems", "Paper 2 · Algorithms & programming"] },
];

interface SearchData {
  total: number;
  results: PPResult[];
  topics: { id: string; name: string }[];
  allTopics: { id: string; name: string; count: number }[];
  bank: { questions: number; papers: number; from: number; to: number };
}

const PAGE = 10;

export default function PastPapersPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PastPapers />
    </Suspense>
  );
}

function PastPapers() {
  const router = useRouter();
  const params = useSearchParams();
  const subject: PPSubject = params.get("subject") === "cs" ? "cs" : "physics";
  const q = params.get("q") ?? "";
  const topic = params.get("topic") ?? "";
  const paper = Number(params.get("paper")) || 0;
  const key = `${subject}|${q}|${topic}|${paper}`;
  const sub = SUBJECTS.find((s) => s.id === subject)!;

  const [draft, setDraft] = useState<{ key: string; text: string } | null>(null);
  const text = draft?.key === key ? draft.text : topic ? (PP_TOPIC_BY_ID[topic]?.name ?? q) : q;
  const [data, setData] = useState<{ key: string; pages: SearchData[] } | null>(null);
  const [more, setMore] = useState(false);

  const go = (next: { subject?: PPSubject; q?: string; topic?: string; paper?: number }) => {
    const p = new URLSearchParams();
    const s = next.subject ?? subject;
    if (s !== "physics") p.set("subject", s);
    const nq = next.q ?? (next.topic !== undefined ? "" : q);
    const nt = next.topic ?? (next.q !== undefined ? "" : topic);
    if (nq) p.set("q", nq);
    if (nt) p.set("topic", nt);
    const np = next.paper ?? paper;
    if (np) p.set("paper", String(np));
    router.replace(`/past-papers${p.size ? `?${p}` : ""}`, { scroll: false });
  };

  useEffect(() => {
    let cancelled = false;
    const p = new URLSearchParams({ subject, limit: String(PAGE) });
    if (q) p.set("q", q);
    if (topic) p.set("topic", topic);
    if (paper) p.set("paper", String(paper));
    fetch(`/api/past-papers/search?${p}`)
      .then((r) => r.json())
      .then((d: SearchData) => !cancelled && setData({ key, pages: [d] }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [key, subject, q, topic, paper]);

  const loadMore = async () => {
    if (!data || data.key !== key) return;
    setMore(true);
    const p = new URLSearchParams({ subject, limit: String(PAGE), offset: String(data.pages.length * PAGE) });
    if (q) p.set("q", q);
    if (topic) p.set("topic", topic);
    if (paper) p.set("paper", String(paper));
    try {
      const d: SearchData = await fetch(`/api/past-papers/search?${p}`).then((r) => r.json());
      setData((cur) => (cur && cur.key === key ? { key, pages: [...cur.pages, d] } : cur));
    } finally {
      setMore(false);
    }
  };

  const current = data?.key === key ? data : null;
  const first = current?.pages[0];
  const results = current?.pages.flatMap((p) => p.results) ?? [];
  const searching = Boolean(q || topic);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    go({ q: text.trim(), topic: "" });
  };

  return (
    <Page className="max-w-3xl">
      <Eyebrow className="text-pen">Past papers · by topic</Eyebrow>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Practise real past-paper questions</h1>
      <p className="mt-2 text-muted">
        Type a topic and get every matching question from recent Cambridge O Level papers, exactly as printed. Ask the AI for an answer, then check it against the official mark scheme for the paper shown.
      </p>

      <div className="mt-5 flex flex-wrap gap-1.5" role="tablist" aria-label="Subject">
        {SUBJECTS.map((s) => (
          <button
            key={s.id}
            role="tab"
            aria-selected={s.id === subject}
            onClick={() => go({ subject: s.id, q: "", topic: "", paper: 0 })}
            className={cx("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors", s.id === subject ? "border-ink bg-ink text-white" : "border-line bg-card text-muted hover:text-ink")}
          >
            <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
            {s.name} {s.code}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-4 flex gap-2">
        <label htmlFor="pp-q" className="sr-only">
          Topic
        </label>
        <input
          id="pp-q"
          value={text}
          onChange={(e) => setDraft({ key, text: e.target.value })}
          placeholder={sub.placeholder}
          autoComplete="off"
          className="h-12 min-w-0 flex-1 rounded-xl border border-line bg-card px-4 text-[16px] outline-none placeholder:text-faint focus:border-ink"
        />
        <Button type="submit" variant="pen" className="h-12 shrink-0" disabled={!text.trim()}>
          Find questions
        </Button>
      </form>

      {first && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {[...first.allTopics]
            .sort((a, b) => b.count - a.count)
            .map((t) => (
              <button
                key={t.id}
                onClick={() => go({ topic: t.id })}
                aria-pressed={topic === t.id}
                className={cx("rounded-full border px-2.5 py-1 text-xs transition-colors", topic === t.id ? "border-ink bg-ink text-white" : "border-line bg-card text-muted hover:border-ink/40 hover:text-ink")}
              >
                {t.name} <span className="tabular opacity-60">{t.count}</span>
              </button>
            ))}
        </div>
      )}

      {first && !searching && (
        <p className="mt-6 text-sm text-muted">
          {first.bank.questions} {sub.name} questions from {first.bank.papers} papers ({first.bank.from}–{first.bank.to}), split question by question, diagrams included.
        </p>
      )}

      {searching && (
        <section className="mt-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted">
              {!first ? (
                "Searching…"
              ) : (
                <>
                  <b className="text-ink">{first.total}</b> question{first.total === 1 ? "" : "s"}
                  {first.topics.length > 0 && <> on {first.topics.map((t) => t.name).join(" / ")}</>}
                </>
              )}
            </p>
            <div className="flex gap-1" role="radiogroup" aria-label="Paper">
              {[0, 1, 2].map((p) => (
                <button
                  key={p}
                  role="radio"
                  aria-checked={paper === p}
                  onClick={() => go({ paper: p })}
                  className={cx("rounded-lg px-2.5 py-1 text-xs font-medium transition-colors", paper === p ? "bg-ink text-white" : "text-muted hover:bg-wash hover:text-ink")}
                >
                  {p === 0 ? "All papers" : `Paper ${p}`}
                </button>
              ))}
            </div>
          </div>

          {first && first.total === 0 && (
            <Card className="mt-4">
              <p className="font-semibold">No questions found for &ldquo;{q || PP_TOPIC_BY_ID[topic]?.name}&rdquo;.</p>
              <p className="mt-1 text-sm text-muted">Try a syllabus term (e.g. {sub.placeholder.replace("e.g. ", "")}) or pick a topic above.</p>
            </Card>
          )}

          <ol className="mt-4 space-y-5">
            {results.map((r) => (
              <li key={r.id}>
                <QuestionCard r={r} papers={sub.papers} />
              </li>
            ))}
          </ol>

          {first && results.length < first.total && (
            <Button variant="secondary" className="mt-5 w-full" onClick={loadMore} disabled={more}>
              {more ? "Loading…" : `Show more (${first.total - results.length} left)`}
            </Button>
          )}
        </section>
      )}
    </Page>
  );
}

/* ---------- one question ---------- */

const ANS_KEY = (id: string) => `weakspot:v2:ppans:${id}`;

function readCached(id: string): PPAnswer | null {
  try {
    const v = localStorage.getItem(ANS_KEY(id));
    return v ? (JSON.parse(v) as PPAnswer) : null;
  } catch {
    return null;
  }
}

function QuestionCard({ r, papers }: { r: PPResult; papers: [string, string] }) {
  const [pick, setPick] = useState<string | null>(null);
  const [state, setState] = useState<{ status: "idle" | "loading" | "done" | "error"; answer?: PPAnswer; error?: string }>({ status: "idle" });

  const ask = async () => {
    const cached = readCached(r.id);
    if (cached) return setState({ status: "done", answer: { ...cached, source: "cache" } });
    setState({ status: "loading" });
    try {
      const res = await fetch("/api/past-papers/answer", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: r.id }), signal: AbortSignal.timeout(60000) });
      const body = await res.json();
      if (!res.ok) return setState({ status: "error", error: body?.error ?? "The AI answer isn't available right now." });
      try {
        localStorage.setItem(ANS_KEY(r.id), JSON.stringify(body));
      } catch {}
      setState({ status: "done", answer: body as PPAnswer });
    } catch {
      setState({ status: "error", error: "The AI took too long to answer. Try again in a moment." });
    }
  };

  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-card">
      <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-line px-4 py-3 text-xs sm:px-5">
        <span className="tabular rounded-md bg-ink px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">{r.code}</span>
        <span className="font-semibold text-ink">
          {r.series} {r.year}
        </span>
        <span className="text-muted">Question {r.q}</span>
        <span className="text-faint">·</span>
        <span className="text-muted">{papers[r.paper - 1] ?? `Paper ${r.paper}`}</span>
        {r.kind === "written" && r.marks ? <span className="text-muted">· {r.marks} marks</span> : null}
        <span className="ml-auto flex flex-wrap gap-1">
          {r.topics.slice(0, 2).map((t) => (
            <span key={t} className="rounded-full bg-wash px-2 py-0.5 text-[11px] text-muted">
              {PP_TOPIC_BY_ID[t]?.name ?? t}
            </span>
          ))}
        </span>
      </header>

      <div className="mx-auto max-w-[660px] space-y-1 bg-white px-2 py-3 sm:px-4">
        {r.images.map((img, i) => (
          <a key={img.src} href={img.src} target="_blank" rel="noopener" title="Open full size" className="block">
            <Image src={img.src} width={img.w} height={img.h} unoptimized loading="lazy" alt={i === 0 ? `${refOf(r)} as printed in the paper` : `${refOf(r)}, continued`} className="h-auto w-full" />
          </a>
        ))}
      </div>

      <footer className="border-t border-line px-4 py-3.5 sm:px-5">
        {r.kind === "mcq" && state.status !== "done" && (
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted">Your answer:</span>
            {["A", "B", "C", "D"].map((l) => (
              <button
                key={l}
                aria-pressed={pick === l}
                onClick={() => setPick(pick === l ? null : l)}
                className={cx("grid h-9 w-9 place-items-center rounded-full border text-sm font-bold transition-colors", pick === l ? "border-ink bg-ink text-white" : "border-line hover:border-ink/40")}
              >
                {l}
              </button>
            ))}
          </div>
        )}

        {state.status === "idle" && (
          <Button variant={r.kind === "mcq" && pick ? "pen" : "secondary"} onClick={ask} className="h-10">
            {r.kind === "mcq" && pick ? "Check with AI answer" : "Show AI answer"}
          </Button>
        )}
        {state.status === "loading" && (
          <p className="flex items-center gap-2.5 text-sm text-muted" role="status">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-pen" />
            The AI is working through the question{r.kind === "written" ? " (written answers take up to half a minute)" : ""}…
          </p>
        )}
        {state.status === "error" && (
          <div className="text-sm">
            <p className="text-weak">{state.error}</p>
            <p className="mt-1 text-muted">You can still check this question in the official mark scheme for {refOf(r)}.</p>
            <Button variant="ghost" onClick={ask} className="mt-2 h-9 px-3 text-xs">
              Try again
            </Button>
          </div>
        )}
        {state.status === "done" && state.answer && <AnswerPanel a={state.answer} kind={r.kind} pick={pick} />}
      </footer>
    </article>
  );
}

function AnswerPanel({ a, kind, pick }: { a: PPAnswer; kind: PPResult["kind"]; pick: string | null }) {
  const conf = { high: "text-strong bg-strong-wash", medium: "text-shaky bg-shaky-wash", low: "text-weak bg-weak-wash" }[a.confidence];
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-pen">AI answer · unverified</span>
        <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", conf)}>{a.confidence} confidence</span>
        {a.textOnly && <span className="rounded-full bg-wash px-2 py-0.5 text-[11px] text-muted">from text only, diagram not seen</span>}
      </div>

      {kind === "mcq" ? (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-full bg-ink text-lg font-bold text-white">{a.answer}</span>
          {pick && (
            <span className={cx("text-sm font-semibold", pick === a.answer ? "text-strong" : "text-weak")}>
              {pick === a.answer ? `Matches your answer (${pick}).` : `You picked ${pick}. Check the mark scheme to see who's right.`}
            </span>
          )}
        </div>
      ) : (
        <>
          {a.answer && <p className="mt-2 text-[15px]">{a.answer}</p>}
          {a.parts.length > 0 && (
            <dl className="mt-2 space-y-2">
              {a.parts.map((p, i) => (
                <div key={i} className="flex gap-3 text-[15px] leading-relaxed">
                  <dt className="w-12 shrink-0 font-mono text-sm font-semibold text-muted">{p.label}</dt>
                  <dd className="min-w-0 whitespace-pre-wrap">{p.answer}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}

      {a.working.length > 0 && (
        <ol className="mt-3 space-y-1.5">
          {a.working.map((w, i) => (
            <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-ink/90">
              <span className="tabular mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-wash text-[11px] font-bold text-muted">{i + 1}</span>
              <span>{w}</span>
            </li>
          ))}
        </ol>
      )}
      {a.caveat && <p className="mt-2 text-sm italic text-muted">Note: {a.caveat}</p>}

      <p className="mt-3 rounded-xl bg-pen-wash px-3.5 py-2.5 text-sm">
        This answer is AI-generated and may be wrong. Verify it in the official mark scheme: <b>{a.ref}</b>.
      </p>
    </div>
  );
}
