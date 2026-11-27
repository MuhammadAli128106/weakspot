"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AnswerFlow } from "@/components/AnswerFlow";
import { SubjectTabs } from "@/components/SubjectTabs";
import { BandPill, Button, ButtonLink, Card, Eyebrow, Page, PageSkeleton, cx } from "@/components/ui";
import { CONCEPT_BY_ID, ERROR_META, SUBJECT_BY_ID, conceptName, conceptsOf, diagLeft } from "@/lib/catalog";
import { prettyDate } from "@/lib/dates";
import { masteryMap } from "@/lib/mastery";
import { mulberry32 } from "@/lib/rng";
import { buildPlan } from "@/lib/scheduler";
import { buildPracticeSet, buildTopicSet, type Picked } from "@/lib/selector";
import { actions, activeSubject, useStore } from "@/lib/store";
import { currentStreak } from "@/lib/streak";
import type { Attempt, SubjectId } from "@/lib/types";

interface ActiveSet {
  id: string;
  kind: "daily" | "topic";
  subject: SubjectId;
  topics?: string[];
  items: Picked[];
  index: number;
  results: Attempt[];
  before: Record<string, number | null>;
}

type Mode = "mixed" | "topics";
/** `from` ties the choice to the subject + ?topic= it was made for, so arriving from a new heatmap tile resets it. */
interface Choice {
  from: string;
  mode: Mode;
  selected: string[];
}

/** Outside the component: set ids only need to be unique, and are made when a set starts. */
const newSetId = (kind: string) => `${kind}-${Date.now().toString(36)}`;

const topicsLabel = (ids: string[]) => (ids.length === 1 ? conceptName(ids[0]) : ids.length === 2 ? ids.map(conceptName).join(" & ") : `${ids.length} topics`);

const TARGET_LABEL = { weak: "Weak spot", shaky: "Shaky", retention: "Retention check", topic: "Topic practice" } as const;
const TARGET_STYLE = { weak: "bg-weak-wash text-weak", shaky: "bg-shaky-wash text-shaky", retention: "bg-strong-wash text-strong", topic: "bg-wash text-ink" } as const;

export default function PracticePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Practice />
    </Suspense>
  );
}

function Practice() {
  const s = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const [set, setSet] = useState<ActiveSet | null>(null);
  const [choice, setChoice] = useState<Choice | null>(null);

  if (!s) return <PageSkeleton />;
  const { profile, attempts } = s.db;
  const subject = activeSubject(s.db);

  if (!profile || !subject) {
    return (
      <Page className="max-w-xl">
        <h1 className="text-2xl font-semibold">Set up your subjects first</h1>
        <ButtonLink href="/" className="mt-5">
          Get started
        </ButtonLink>
      </Page>
    );
  }

  const topicParam = params.get("topic");
  const topic = topicParam && CONCEPT_BY_ID[topicParam] && profile.subjects.includes(CONCEPT_BY_ID[topicParam].subject) ? topicParam : null;
  // A topic link from another subject's heatmap switches the subject too.
  const subj: SubjectId = topic ? CONCEPT_BY_ID[topic].subject : subject;
  const sub = SUBJECT_BY_ID[subj];
  const from = `${subj}|${topic ?? ""}`;
  const pick: Choice = choice && choice.from === from ? choice : { from, mode: topic ? "topics" : "mixed", selected: topic ? [topic] : [] };
  const update = (patch: Partial<Choice>) => setChoice({ ...pick, ...patch });

  const begin = (kind: ActiveSet["kind"], topics?: string[]) => {
    const order = conceptsOf(subj).map((c) => c.id);
    const ordered = topics ? order.filter((id) => topics.includes(id)) : undefined;
    const items = kind === "topic" && ordered?.length ? buildTopicSet(attempts, ordered, subj) : buildPracticeSet(attempts, { subject: subj, rng: mulberry32(attempts.length + 7) });
    const mm = masteryMap(attempts, subj);
    if (subj !== subject) actions.setActive(subj);
    setSet({
      id: newSetId(kind),
      kind,
      subject: subj,
      topics: ordered,
      items,
      index: 0,
      results: [],
      before: Object.fromEntries(Object.values(mm).map((m) => [m.concept, m.mastery])),
    });
  };

  /* ---------- choose what to practise ---------- */
  if (!set) {
    const left = diagLeft(attempts, subj);
    const mm = masteryMap(attempts, subj);
    const topics = conceptsOf(subj);
    const selected = pick.selected.filter((id) => mm[id]);
    const preview = selected.length ? buildTopicSet(attempts, selected, subj) : [];
    const nWritten = preview.filter((p) => p.q.kind === "short").length;
    const weakIds = topics.filter((c) => mm[c.id].band === "weak" || mm[c.id].band === "untested").map((c) => c.id);
    const quickPick = weakIds.length ? weakIds : topics.filter((c) => mm[c.id].band === "shaky").map((c) => c.id);
    const toggle = (id: string) => update({ selected: selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id] });

    return (
      <Page className="max-w-3xl">
        <SubjectTabs
          subjects={profile.subjects}
          active={subj}
          onPick={(id) => {
            actions.setActive(id);
            if (topic) router.replace("/practice");
          }}
        />

        <div className="mt-5">
          <Eyebrow>
            Practice · {sub.name} {sub.code}
          </Eyebrow>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">What do you want to practise?</h1>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Practice type">
          <ModeCard
            on={pick.mode === "mixed"}
            onPick={() => update({ mode: "mixed" })}
            title="Whole syllabus"
            tag="Adaptive"
            body="10 mixed questions across all 8 topics, weighted to your weak spots, with 2 written answers."
          />
          <ModeCard
            on={pick.mode === "topics"}
            onPick={() => update({ mode: "topics" })}
            title="Topic-wise"
            tag="You choose"
            body="Pick one or more topics and practise just those, ending with written answers."
          />
        </div>

        {pick.mode === "mixed" ? (
          left > 0 ? (
            <Card className="mt-5">
              <h2 className="text-lg font-semibold">{sub.name}: diagnostic first</h2>
              <p className="mt-2 text-muted">
                The mixed set is weighted to your weak topics, so we need to find them first. {left} questions to go. You can still practise topic-wise right now.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <ButtonLink href="/diagnostic">{sub.name} diagnostic</ButtonLink>
                <Button variant="secondary" onClick={() => update({ mode: "topics" })}>
                  Practise topic-wise
                </Button>
              </div>
            </Card>
          ) : (
            <MixedPreview attempts={attempts} subject={subj} onStart={() => begin("daily")} />
          )
        ) : (
          <section className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold">
                Choose topics <span className="font-normal text-muted">· {selected.length} selected</span>
              </p>
              <div className="flex gap-1">
                {quickPick.length > 0 && (
                  <Button variant="ghost" className="h-8 px-3 text-xs" onClick={() => update({ selected: quickPick })}>
                    Select my weak spots
                  </Button>
                )}
                {selected.length > 0 && (
                  <Button variant="ghost" className="h-8 px-3 text-xs" onClick={() => update({ selected: [] })}>
                    Clear
                  </Button>
                )}
              </div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {topics.map((c) => {
                const m = mm[c.id];
                const on = selected.includes(c.id);
                return (
                  <button
                    key={c.id}
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(c.id)}
                    className={cx("flex items-center gap-3 rounded-xl border bg-card px-3.5 py-3 text-left transition-colors", on ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/40")}
                  >
                    <span className={cx("grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] font-bold", on ? "border-ink bg-ink text-white" : "border-line")}>{on ? "✓" : ""}</span>
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{c.name}</span>
                    <span className="tabular text-xs text-muted">{m.mastery === null ? "–" : `${Math.round(m.mastery * 100)}%`}</span>
                    <BandPill band={m.band} />
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button variant="pen" disabled={!selected.length} onClick={() => begin("topic", selected)}>
                {selected.length ? `Start ${preview.length} questions →` : "Pick at least one topic"}
              </Button>
              {selected.length > 0 && (
                <p className="text-sm text-muted">
                  {topicsLabel(topics.filter((c) => selected.includes(c.id)).map((c) => c.id))}: {preview.length - nWritten} MCQs + {nWritten} written, easiest first.
                </p>
              )}
            </div>
          </section>
        )}
      </Page>
    );
  }

  /* ---------- finished ---------- */
  if (set.index >= set.items.length) {
    const right = set.results.filter((r) => r.correct).length;
    const written = set.results.filter((r) => r.kind === "short");
    const after = masteryMap(attempts, set.subject);
    const touched = [...new Set(set.items.map((p) => p.q.concept))];
    const wrongTypes = set.results.filter((r) => !r.correct && r.errorType).map((r) => r.errorType!);
    const plan = buildPlan(attempts, profile, s.today);
    const nextFocus = plan.find((d) => d.kind === "study" && d.date > s.today) ?? plan.find((d) => d.kind === "study");
    const streak = currentStreak(attempts, s.today);
    return (
      <Page className="max-w-2xl">
        <Card className="text-center">
          <Eyebrow>{set.kind === "topic" ? `Topic practice complete · ${topicsLabel(set.topics ?? [])}` : `${SUBJECT_BY_ID[set.subject].name} set complete`}</Eyebrow>
          <p className="tabular mt-3 text-5xl font-semibold tracking-tight">
            {right}
            <span className="text-2xl text-faint"> / {set.items.length}</span>
          </p>
          {written.length > 0 && (
            <p className="tabular mt-1 text-sm text-muted">
              Written answers: {written.reduce((n, r) => n + (r.awarded ?? 0), 0)} / {written.reduce((n, r) => n + (r.marks ?? 0), 0)} marks
            </p>
          )}
          <p className="mt-3 text-sm text-muted">
            🔥 Streak: <b className="text-ink">{streak} {streak === 1 ? "day" : "days"}</b>
          </p>
        </Card>

        <Card className="mt-4">
          <Eyebrow>What moved</Eyebrow>
          <ul className="mt-3 space-y-2">
            {touched.map((c) => {
              const b = set.before[c];
              const a = after[c].mastery;
              const delta = a !== null && b !== null && b !== undefined ? Math.round((a - b) * 100) : null;
              return (
                <li key={c} className="flex items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">{conceptName(c)}</span>
                  <span className="tabular font-mono text-xs text-muted">
                    {b === null || b === undefined ? "–" : Math.round(b * 100)}% → {a === null ? "–" : Math.round(a * 100)}%
                  </span>
                  <span className={cx("tabular w-12 text-right font-mono text-xs font-semibold", delta === null ? "text-faint" : delta > 0 ? "text-strong" : delta < 0 ? "text-weak" : "text-faint")}>
                    {delta === null ? "" : delta > 0 ? `+${delta}` : delta}
                  </span>
                  <BandPill band={after[c].band} />
                </li>
              );
            })}
          </ul>
          {wrongTypes.length > 0 && (
            <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
              Mistakes this set:{" "}
              {Object.entries(wrongTypes.reduce<Record<string, number>>((acc, t) => ((acc[t] = (acc[t] ?? 0) + 1), acc), {}))
                .map(([t, n]) => `${n} ${ERROR_META[t as keyof typeof ERROR_META].label.toLowerCase()}`)
                .join(", ")}
            </p>
          )}
        </Card>

        {nextFocus && (
          <Card className="mt-4 border-pen/30 bg-pen-wash">
            <Eyebrow className="text-pen">Plan updated</Eyebrow>
            <p className="mt-1 text-[15px]">
              Next focus: <b>{nextFocus.subject ? `${SUBJECT_BY_ID[nextFocus.subject].name} · ` : ""}{nextFocus.title}</b> on {prettyDate(nextFocus.date, { weekday: "long", day: "numeric", month: "short" })}.
            </p>
          </Card>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          <ButtonLink href="/dashboard">Dashboard</ButtonLink>
          <ButtonLink href="/plan" variant="secondary">
            See my plan
          </ButtonLink>
          <Button
            variant="ghost"
            onClick={() => {
              setSet(null);
              router.replace("/practice");
            }}
          >
            Another set
          </Button>
        </div>
      </Page>
    );
  }

  /* ---------- in progress ---------- */
  const current = set.items[set.index];
  const isLast = set.index === set.items.length - 1;

  return (
    <Page className="max-w-2xl">
      <div className="mb-6">
        <Eyebrow>{set.kind === "topic" ? `Topic practice · ${topicsLabel(set.topics ?? [])}` : `${SUBJECT_BY_ID[set.subject].name} · whole-syllabus set`}</Eyebrow>
        <div className="mt-3 flex gap-1" aria-hidden>
          {set.items.map((p, i) => {
            const r = set.results[i];
            return <span key={p.q.id} className={cx("h-1.5 flex-1 rounded-full", r ? (r.correct ? "bg-strong" : r.score > 0 ? "bg-shaky" : "bg-weak") : i === set.index ? "bg-ink/30" : "bg-line")} />;
          })}
        </div>
      </div>
      <AnswerFlow
        q={current.q}
        mode={set.kind === "topic" ? "topic" : "practice"}
        today={s.today}
        index={set.index}
        total={set.items.length}
        setId={set.id}
        setSize={set.items.length}
        showExplanationOnCorrect
        tag={set.kind === "daily" ? <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", TARGET_STYLE[current.target])}>{TARGET_LABEL[current.target]}</span> : undefined}
        nextLabel={isLast ? "Finish" : "Next question"}
        onRecord={(a) => {
          setSet((prev) => (prev ? { ...prev, results: [...prev.results, a] } : prev));
          actions.appendAttempt(a);
        }}
        onNext={() => setSet((prev) => (prev ? { ...prev, index: prev.index + 1 } : prev))}
      />
    </Page>
  );
}

function ModeCard({ on, onPick, title, tag, body }: { on: boolean; onPick: () => void; title: string; tag: string; body: string }) {
  return (
    <button
      role="radio"
      aria-checked={on}
      onClick={onPick}
      className={cx("flex gap-3 rounded-2xl border bg-card p-4 text-left transition-colors sm:p-5", on ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/40")}
    >
      <span className={cx("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2", on ? "border-ink" : "border-line")}>{on && <span className="h-2.5 w-2.5 rounded-full bg-ink" />}</span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-[17px] font-semibold">{title}</span>
          <span className="rounded-full bg-wash px-2 py-0.5 text-[11px] font-semibold text-muted">{tag}</span>
        </span>
        <span className="mt-1 block text-sm leading-snug text-muted">{body}</span>
      </span>
    </button>
  );
}

function MixedPreview({ attempts, subject, onStart }: { attempts: Attempt[]; subject: SubjectId; onStart: () => void }) {
  const preview = buildPracticeSet(attempts, { subject, rng: mulberry32(attempts.length + 7) });
  const counts = new Map<string, { n: number; w: number; band: Picked["band"] }>();
  for (const p of preview) {
    const c = counts.get(p.q.concept) ?? { n: 0, w: 0, band: p.band };
    c.n++;
    if (p.q.kind === "short") c.w++;
    counts.set(p.q.concept, c);
  }
  const order = { weak: 0, untested: 0, shaky: 1, strong: 2 } as const;
  const rows = [...counts.entries()].sort((a, b) => order[a[1].band] - order[b[1].band] || b[1].n - a[1].n);
  return (
    <div className="mt-6">
      <p className="text-sm font-semibold">
        Today&apos;s mixed set <span className="font-normal text-muted">· mostly weak topics, some shaky, 1 retention check · difficulty adapts per topic</span>
      </p>
      <Card className="mt-3">
        <ul className="divide-y divide-line">
          {rows.map(([concept, r]) => (
            <li key={concept} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
              <span className="tabular w-8 font-mono text-sm text-muted">{r.n}×</span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{conceptName(concept)}</span>
              {r.w > 0 && <span className="hidden rounded-full bg-wash px-2 py-0.5 text-[11px] font-semibold text-muted sm:inline">{r.w} written</span>}
              <BandPill band={r.band} />
            </li>
          ))}
        </ul>
      </Card>
      <Button onClick={onStart} variant="pen" className="mt-5 w-full sm:w-auto">
        Start mixed set →
      </Button>
    </div>
  );
}
