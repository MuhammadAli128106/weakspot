"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { BandPill, ButtonLink, Card, Eyebrow, Page, PageSkeleton, cx } from "@/components/ui";
import { CONCEPT_BY_ID, SUBJECT_BY_ID, conceptName, diagLeft } from "@/lib/catalog";
import { diffDays, prettyDate, weekday } from "@/lib/dates";
import { buildPlan, planSummary, type PlanDay } from "@/lib/scheduler";
import { actions, useStore } from "@/lib/store";

const DETAIL_DAYS = 14;

function fallbackTip(d: PlanDay): string {
  if (d.kind === "revision") return "Mistakes you've fixed once are the ones you'll get right on test day. Re-do them without looking.";
  if (d.kind === "mock") return "Treat it like the real thing: timed, phone away, no notes.";
  if (d.kind === "exam") return "You've done the work. Check your timetable, sleep well and trust your preparation.";
  if (d.band === "weak" || d.band === "untested") return `Start ${conceptName(d.concept!)} with one fully worked example, then do the topic drill.`;
  if (d.band === "shaky") return `You're close on ${conceptName(d.concept!)}. Write the key formulas and definitions from memory first, then check.`;
  return "Keep it short and sharp. Accuracy over speed today.";
}

const KIND_STYLE: Record<PlanDay["kind"], string> = {
  study: "",
  revision: "bg-wash",
  mock: "bg-ink text-white",
  exam: "bg-pen text-white",
};

export default function PlanPage() {
  const s = useStore();
  const [showAll, setShowAll] = useState(false);
  const [fetched, setFetched] = useState<{ key: string; map: Record<string, string> } | null>(null);

  const plan = useMemo(() => (s?.db.profile ? buildPlan(s.db.attempts, s.db.profile, s.today) : []), [s]);
  const session = s?.db.profile?.session;
  const nextWeek = plan.slice(0, 7);
  const tipKey = nextWeek.map((d) => `${d.date}:${d.kind}:${d.subject ?? ""}:${d.concept ?? ""}`).join(",");
  const cacheKey = `weakspot:v2:tips:${tipKey}`;
  const cachedTips = useMemo<Record<string, string> | null>(() => {
    if (!tipKey || typeof window === "undefined") return null;
    try {
      const v = localStorage.getItem(cacheKey);
      return v ? JSON.parse(v) : null;
    } catch {
      return null;
    }
  }, [cacheKey, tipKey]);
  const tips = cachedTips ?? (fetched?.key === cacheKey ? fetched.map : {});

  // The LLM writes only the motivational tip. Dates and topics always come from the deterministic scheduler.
  useEffect(() => {
    if (!tipKey || !session || cachedTips) return;
    let cancelled = false;
    const items = tipKey.split(",").map((s) => {
      const [date, kind, subject, concept] = s.split(":");
      return { date, kind, subject: subject || undefined, concept: concept || undefined };
    });
    fetch("/api/plan-tips", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session, items }), signal: AbortSignal.timeout(9000) })
      .then((r) => r.json())
      .then((r: { tips?: string[] }) => {
        if (cancelled || !r.tips?.length) return;
        const map = Object.fromEntries(items.map((it, i) => [it.date, r.tips![i]]));
        setFetched({ key: cacheKey, map });
        try {
          localStorage.setItem(cacheKey, JSON.stringify(map));
        } catch {}
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tipKey, session, cacheKey, cachedTips]);

  if (!s) return <PageSkeleton />;
  const { profile, attempts } = s.db;
  const diagDone = profile ? profile.subjects.some((id) => diagLeft(attempts, id) === 0) : false;
  if (!profile || !diagDone) {
    return (
      <Page className="max-w-xl">
        <h1 className="text-2xl font-semibold">Your plan needs a diagnostic</h1>
        <p className="mt-2 text-muted">We schedule your days around your weak topics, so we need to find them first. Finish at least one subject&apos;s diagnostic.</p>
        <ButtonLink href={profile ? "/diagnostic" : "/"} className="mt-5">
          {profile ? "Take the diagnostic" : "Get started"}
        </ButtonLink>
      </Page>
    );
  }

  const summary = planSummary(plan);
  const daysLeft = diffDays(s.today, profile.examDate);
  const untested = profile.subjects.filter((id) => diagLeft(attempts, id) > 0);
  const lastPractice = [...attempts].reverse().find((a) => a.mode !== "diagnostic");
  const detailed = showAll ? plan : plan.slice(0, DETAIL_DAYS);

  return (
    <Page className="max-w-3xl">
      <Eyebrow>Study plan · O Level {profile.session} · {profile.subjects.map((id) => SUBJECT_BY_ID[id].name).join(", ")}</Eyebrow>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">{daysLeft} days to your first paper</h1>
      <p className="mt-2 text-muted">
        Weak topics first, then shaky ones, rotating through your subjects. Every 7th day is revision{summary.hasMock ? ", and there are timed mock papers 3 days before your first paper" : ""}.{" "}
        {lastPractice ? <>Rebuilt after your last practice set ({prettyDate(lastPractice.date)}).</> : <>It rebuilds itself after every practice set.</>}
      </p>

      <Card className="mt-6">
        <Eyebrow>Where the days go</Eyebrow>
        <div className="mt-3 flex flex-wrap gap-2">
          {summary.perConcept.map(([c, n]) => (
            <span key={c} className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1 text-sm">
              <span className="h-2 w-2 rounded-full" style={{ background: SUBJECT_BY_ID[CONCEPT_BY_ID[c].subject].color }} />
              {conceptName(c)} <span className="tabular font-mono text-xs text-muted">{n}d</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-2 rounded-full bg-wash px-3 py-1 text-sm">
            Revision <span className="tabular font-mono text-xs text-muted">{summary.revisionDays}d</span>
          </span>
        </div>
      </Card>

      {untested.length > 0 && (
        <p className="mt-4 rounded-xl bg-pen-wash px-4 py-3 text-sm">
          {untested.map((id) => SUBJECT_BY_ID[id].name).join(" and ")} {untested.length === 1 ? "isn't" : "aren't"} diagnosed yet, so every topic counts as weak for now.{" "}
          <Link href="/diagnostic" onClick={() => actions.setActive(untested[0])} className="font-semibold underline underline-offset-2">Take the diagnostic</Link> to sharpen the plan.
        </p>
      )}

      <ol className="mt-6 space-y-2.5">
        {detailed.map((d, i) => {
          const isToday = d.date === s.today;
          return (
            <li key={d.date} className={cx("flex gap-4 rounded-2xl border border-line bg-card p-4", isToday && "border-ink ring-1 ring-ink")}>
              <div className="w-12 shrink-0 text-center">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">{isToday ? "Today" : weekday(d.date)}</p>
                <p className="tabular text-xl font-semibold">{prettyDate(d.date, { day: "numeric" })}</p>
                <p className="text-[11px] text-faint">{prettyDate(d.date, { month: "short" })}</p>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {d.subject && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                      <span className="h-2 w-2 rounded-full" style={{ background: SUBJECT_BY_ID[d.subject].color }} />
                      {SUBJECT_BY_ID[d.subject].name}
                    </span>
                  )}
                  <p className={cx("font-semibold", d.kind !== "study" && "rounded-md px-2 py-0.5 text-sm", KIND_STYLE[d.kind])}>{d.title}</p>
                  {d.band && <BandPill band={d.band} />}
                  {d.minutes > 0 && <span className="tabular ml-auto text-xs text-muted">{d.minutes} min</span>}
                </div>
                <ul className="mt-1.5 space-y-0.5 text-sm text-muted">
                  {d.tasks.map((t) => (
                    <li key={t}>· {t}</li>
                  ))}
                </ul>
                {i < 7 && <p className="mt-2 border-l-2 border-pen/40 pl-2.5 text-sm italic text-ink/80">{tips[d.date] ?? fallbackTip(d)}</p>}
              </div>
            </li>
          );
        })}
      </ol>

      {plan.length > DETAIL_DAYS && (
        <button onClick={() => setShowAll((v) => !v)} className="mt-4 w-full rounded-xl border border-dashed border-line py-3 text-sm font-semibold text-muted hover:text-ink">
          {showAll ? "Show the next two weeks only" : `Show all ${plan.length} days to your first paper`}
        </button>
      )}
    </Page>
  );
}
