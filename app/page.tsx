"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, Card, Eyebrow, Page, PageSkeleton, cx } from "@/components/ui";
import { GRADES, SUBJECTS, upcomingSessions } from "@/lib/catalog";
import { addDays, prettyDate } from "@/lib/dates";
import { actions, useStore } from "@/lib/store";
import type { Grade, SubjectId } from "@/lib/types";

export default function Home() {
  const s = useStore();
  const router = useRouter();
  // The landing page is the front door. Only a real returning student (own account, at least one diagnostic
  // taken) skips it; the demo and half-finished setups both start here.
  const toDashboard = Boolean(s && s.account === "me" && s.db.profile && s.db.attempts.some((a) => a.mode === "diagnostic"));
  useEffect(() => {
    if (toDashboard) router.replace("/dashboard");
  }, [toDashboard, router]);
  if (!s || toDashboard) return <PageSkeleton />;
  return <Onboarding today={s.today} inDemo={s.account === "demo"} />;
}

const TARGETS: Grade[] = GRADES.filter((g) => ["A*", "A", "B", "C"].includes(g));

function Onboarding({ today, inDemo }: { today: string; inDemo: boolean }) {
  const router = useRouter();
  const sessions = upcomingSessions(today);
  const [subjects, setSubjects] = useState<SubjectId[]>(["physics", "maths"]);
  const [session, setSession] = useState(sessions[0].label);
  const [examDate, setExamDate] = useState(sessions[0].start);
  const [target, setTarget] = useState<Grade>("A");
  const [tried, setTried] = useState(false);

  const subjectError = tried && !subjects.length ? "Pick at least one subject." : null;
  const dateError = examDate <= today ? "Pick a date after today." : null;

  const toggle = (id: SubjectId) => setSubjects((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const start = () => {
    setTried(true);
    if (!subjects.length || dateError) return;
    const ordered = SUBJECTS.map((s) => s.id).filter((id) => subjects.includes(id));
    if (inDemo) actions.switchAccount("me"); // set up the visitor's own account, never overwrite the demo student
    actions.saveProfile({ subjects: ordered, session, examDate, targets: Object.fromEntries(ordered.map((id) => [id, target])), createdAt: today });
    router.push("/diagnostic");
  };

  return (
    <Page>
      <div className="grid gap-10 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div className="lg:pt-6">
          <Eyebrow className="text-pen">AI coach for Cambridge O Level</Eyebrow>
          <h1 className="mt-3 text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
            Other apps tell you that you got it wrong.
            <br />
            <span className="relative whitespace-nowrap">
              We tell you <em className="not-italic underline decoration-pen decoration-[3px] underline-offset-[6px]">why</em>.
            </span>
          </h1>
          <p className="mt-5 max-w-md text-[17px] leading-relaxed text-muted">
            Take a 16-question diagnostic per subject. WeakSpot works out whether each lost mark is a conceptual gap, a wrong method, a calculation slip, units and sig figs, or a misread question. Then it builds daily practice and a plan to your first paper around exactly those gaps.
          </p>
          <ul className="mt-7 grid max-w-md gap-3 text-sm">
            {[
              ["Diagnose", "AI finds the reason behind every wrong answer"],
              ["Mark", "written answers marked against a mark scheme, point by point"],
              ["Map", "a topic heatmap and a predicted grade for each subject"],
              ["Fix", "daily sets and topic drills weighted to your weak spots"],
            ].map(([a, b]) => (
              <li key={a} className="flex gap-3">
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-pen" />
                <span>
                  <b>{a}:</b> <span className="text-muted">{b}</span>
                </span>
              </li>
            ))}
          </ul>
          <button
            className="mt-8 text-sm font-semibold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink"
            onClick={() => {
              actions.switchAccount("demo");
              router.push("/dashboard");
            }}
          >
            Or explore a demo student with 2 weeks of history →
          </button>
          <Link href="/past-papers" className="mt-3 block text-sm font-semibold text-ink underline decoration-line decoration-2 underline-offset-4 hover:decoration-ink">
            Or practise real Physics and CS past-paper questions by topic →
          </Link>
        </div>

        <Card className="p-5 sm:p-7">
          <h2 className="text-lg font-semibold">Set up your O Levels</h2>
          <p className="mt-1 text-sm text-muted">Takes 20 seconds. No sign-up needed.</p>

          <fieldset className="mt-6">
            <legend className="text-sm font-semibold">Your subjects</legend>
            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              {SUBJECTS.map((sub) => {
                const on = subjects.includes(sub.id);
                return (
                  <button
                    key={sub.id}
                    aria-pressed={on}
                    onClick={() => toggle(sub.id)}
                    className={cx("relative rounded-xl border p-3 text-left transition-colors", on ? "border-ink bg-paper ring-1 ring-ink" : "border-line hover:border-ink/40")}
                  >
                    <span className={cx("absolute right-2.5 top-2.5 grid h-4 w-4 place-items-center rounded border text-[10px] font-bold", on ? "border-ink bg-ink text-white" : "border-line")}>{on ? "✓" : ""}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted">
                      <span className="h-2 w-2 rounded-full" style={{ background: sub.color }} />
                      {sub.code}
                    </span>
                    <span className="mt-0.5 block text-[15px] font-semibold">{sub.name}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-muted">{sub.blurb}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-xs text-muted">More subjects coming soon.</p>
            {subjectError && <p className="mt-1.5 text-xs text-weak">{subjectError}</p>}
          </fieldset>

          <fieldset className="mt-6">
            <legend className="text-sm font-semibold">Exam series</legend>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {sessions.map((se) => (
                <button
                  key={se.label}
                  aria-pressed={session === se.label}
                  onClick={() => {
                    setSession(se.label);
                    setExamDate(se.start);
                  }}
                  className={cx("rounded-full border px-3 py-1.5 text-sm transition-colors", session === se.label ? "border-ink bg-ink text-white" : "border-line hover:border-ink/40")}
                >
                  {se.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="date" className="text-sm font-semibold">
                First paper
              </label>
              <input
                id="date"
                type="date"
                min={addDays(today, 1)}
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="mt-2 h-11 w-full rounded-xl border border-line bg-paper px-3 text-[15px] outline-none focus:border-ink"
                aria-invalid={Boolean(dateError)}
                aria-describedby="date-hint"
              />
              {dateError ? (
                <p className="mt-1.5 text-xs text-weak">{dateError}</p>
              ) : (
                <p id="date-hint" className="mt-1.5 text-xs text-faint">
                  Approximate. Match it to your timetable ({prettyDate(examDate, { day: "numeric", month: "short", year: "numeric" })}).
                </p>
              )}
            </div>
            <div>
              <p className="text-sm font-semibold" id="target-label">
                Target grade
              </p>
              <div className="mt-2 grid grid-cols-4 gap-1.5" role="radiogroup" aria-labelledby="target-label">
                {TARGETS.map((g) => (
                  <button
                    key={g}
                    role="radio"
                    aria-checked={target === g}
                    onClick={() => setTarget(g)}
                    className={cx("h-11 rounded-xl border text-[15px] font-semibold transition-colors", target === g ? "border-ink bg-ink text-white" : "border-line hover:border-ink/40")}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <Button onClick={start} className="mt-7 w-full">
            Start diagnostic: 16 questions per subject
          </Button>
        </Card>
      </div>
    </Page>
  );
}
