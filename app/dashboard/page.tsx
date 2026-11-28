"use client";

import { GradeCard, Heatmap, MistakeDonut, ProgressChart, RecentDiagnoses, StreakCard, SubjectOverview } from "@/components/Dashboard";
import { BandPill, ButtonLink, Card, Eyebrow, Page, PageSkeleton } from "@/components/ui";
import { SUBJECT_BY_ID, conceptName, diagLeft, diagnosticIds } from "@/lib/catalog";
import { diffDays, prettyDate } from "@/lib/dates";
import { masteryMap, ofSubject, rankedConcepts } from "@/lib/mastery";
import { predictGrade } from "@/lib/predict";
import { errorBreakdown, progressSeries } from "@/lib/progress";
import { actions, activeSubject, useStore } from "@/lib/store";
import { currentStreak, lastSevenDays } from "@/lib/streak";

export default function DashboardPage() {
  const s = useStore();
  if (!s) return <PageSkeleton />;
  const { profile, attempts } = s.db;
  const subject = activeSubject(s.db);

  if (!profile || !subject) {
    return (
      <Page className="max-w-xl">
        <h1 className="text-2xl font-semibold">No profile yet</h1>
        <p className="mt-2 text-muted">Pick your subjects and take a diagnostic to see your weak spots.</p>
        <ButtonLink href="/" className="mt-5">
          Get started
        </ButtonLink>
      </Page>
    );
  }

  const sub = SUBJECT_BY_ID[subject];
  const left = diagLeft(attempts, subject);
  const rows = profile.subjects.map((id) => ({ id, prediction: predictGrade(attempts, id), target: profile.targets[id], diagLeft: diagLeft(attempts, id) }));
  const daysLeft = diffDays(s.today, profile.examDate);
  const header = (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <Eyebrow>
          O Level · {profile.session} · {daysLeft > 0 ? `${daysLeft} days to your first paper (${prettyDate(profile.examDate, { day: "numeric", month: "short", year: "numeric" })})` : "Exam season"}
        </Eyebrow>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Your weak spots</h1>
      </div>
    </div>
  );

  if (left > 0) {
    const total = diagnosticIds(subject).length;
    return (
      <Page>
        {header}
        {profile.subjects.length > 1 && (
          <div className="mt-8">
            <SubjectOverview rows={rows} active={subject} onPick={actions.setActive} />
          </div>
        )}
        <Card className="mt-8 max-w-xl p-6 sm:p-8">
          <Eyebrow>{sub.name} {sub.code}</Eyebrow>
          <h2 className="mt-2 text-xl font-semibold">{left === total ? "Take the diagnostic to map this subject" : "Finish the diagnostic to map this subject"}</h2>
          <p className="mt-2 text-muted">
            {left} of {total} questions to go: 2 per syllabus topic, about {Math.max(2, Math.round(left * 0.7))} minutes.
          </p>
          <ButtonLink href="/diagnostic" className="mt-5">
            {left === total ? "Start" : "Continue"} {sub.name} diagnostic
          </ButtonLink>
        </Card>
      </Page>
    );
  }

  const own = ofSubject(attempts, subject);
  const mm = masteryMap(attempts, subject);
  const focus = rankedConcepts(attempts, subject)
    .filter((c) => c.band === "weak" || c.band === "shaky")
    .slice(0, 3);
  const { counts, total } = errorBreakdown(own);
  const { points, focus: chartFocus } = progressSeries(attempts, subject);
  const practicedToday = own.some((a) => a.mode !== "diagnostic" && a.date === s.today);

  return (
    <Page>
      {header}
      {profile.subjects.length > 1 && (
        <div className="mt-8">
          <SubjectOverview rows={rows} active={subject} onPick={actions.setActive} />
        </div>
      )}

      <Card className="mt-8 flex flex-col gap-5 border-ink bg-ink p-6 text-white sm:flex-row sm:items-center sm:p-8">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/60">
            {sub.name} · {practicedToday ? "Keep going" : "Today's practice"}
          </p>
          <p className="mt-1 text-lg font-semibold leading-snug">
            {focus.length ? <>10 questions (2 written), weighted to {focus.map((c) => conceptName(c.concept)).join(", ")}</> : <>10 mixed questions to keep every topic sharp</>}
          </p>
          {focus.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {focus.map((c) => (
                <BandPill key={c.concept} band={c.band} />
              ))}
            </div>
          )}
        </div>
        <ButtonLink href="/practice" variant="pen" className="shrink-0">
          {practicedToday ? "Another set" : "Start practice"} →
        </ButtonLink>
      </Card>

      <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-[1fr_1.3fr_1fr]">
        <GradeCard prediction={predictGrade(attempts, subject)} target={profile.targets[subject]} subject={sub.name} />
        <MistakeDonut counts={counts} total={total} />
        <StreakCard streak={currentStreak(attempts, s.today)} week={lastSevenDays(attempts, s.today)} today={s.today} />
      </div>

      <div className="mt-8">
        <Heatmap mastery={mm} subject={subject} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <ProgressChart points={points} focus={chartFocus} />
        <RecentDiagnoses attempts={own} />
      </div>
    </Page>
  );
}
