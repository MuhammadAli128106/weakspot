"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AnswerFlow } from "@/components/AnswerFlow";
import { Button, ButtonLink, Card, Eyebrow, Page, PageSkeleton } from "@/components/ui";
import { QUESTION_BY_ID, SUBJECT_BY_ID, diagLeft, diagnosticIds } from "@/lib/catalog";
import { mulberry32 } from "@/lib/rng";
import { DEMO_DIAGNOSTIC, simulateAnswer } from "@/lib/simulate";
import { actions, activeSubject, useStore } from "@/lib/store";
import type { Attempt } from "@/lib/types";

export default function DiagnosticPage() {
  const s = useStore();
  const router = useRouter();
  const [pinned, setPinned] = useState<string | null>(null);

  if (!s) return <PageSkeleton />;
  const subject = activeSubject(s.db);
  const profile = s.db.profile;
  if (!profile || !subject) {
    return (
      <Page className="max-w-xl">
        <h1 className="text-2xl font-semibold">Set up your subjects first</h1>
        <p className="mt-2 text-muted">Pick your subjects and exam series, then the diagnostic starts.</p>
        <ButtonLink href="/" className="mt-5">
          Go to setup
        </ButtonLink>
      </Page>
    );
  }

  const sub = SUBJECT_BY_ID[subject];
  const ids = diagnosticIds(subject);
  const answered = new Set(s.db.attempts.filter((a) => a.mode === "diagnostic" && a.subject === subject).map((a) => a.qid));
  const remaining = ids.filter((id) => !answered.has(id));
  const activeId = pinned ?? remaining[0];
  const doneCount = ids.length - remaining.length;
  const nextSubject = profile.subjects.find((id) => id !== subject && diagLeft(s.db.attempts, id) > 0);

  if (!activeId) {
    const diag = s.db.attempts.filter((a) => a.mode === "diagnostic" && a.subject === subject);
    const right = diag.filter((a) => a.correct).length;
    return (
      <Page className="max-w-xl">
        <Card className="text-center">
          <Eyebrow>{sub.name} diagnostic complete</Eyebrow>
          <p className="tabular mt-3 text-5xl font-semibold tracking-tight">
            {right}
            <span className="text-2xl text-faint"> / {diag.length}</span>
          </p>
          <p className="mx-auto mt-3 max-w-sm text-muted">The score is only half the story. Your topic map shows why you lost the other {diag.length - right}.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <ButtonLink href="/dashboard" variant="pen">
              See my {sub.name} weak spots →
            </ButtonLink>
            {nextSubject && (
              <Button variant="secondary" onClick={() => actions.setActive(nextSubject)}>
                Next: {SUBJECT_BY_ID[nextSubject].name} diagnostic
              </Button>
            )}
          </div>
        </Card>
      </Page>
    );
  }

  const q = QUESTION_BY_ID[activeId];
  const index = pinned ? ids.indexOf(pinned) : doneCount;

  const autofill = () => {
    // Demo helper: answers the rest as a simulated student, so the live demo only needs a few real answers.
    const rng = mulberry32(42);
    const list: Attempt[] = remaining.map((id, i) => {
      const qq = QUESTION_BY_ID[id];
      const slot = qq.difficulty === 1 ? 0 : 1;
      return simulateAnswer(qq, DEMO_DIAGNOSTIC[qq.concept]?.[slot] ?? true, rng, { mode: "diagnostic", date: s.today, ts: Date.now() + i, prefer: "conceptual" });
    });
    actions.appendAttempts(list);
    router.push("/dashboard");
  };

  return (
    <Page className="max-w-2xl">
      <div className="mb-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <Eyebrow>
              Diagnostic · {sub.name} {sub.code}
            </Eyebrow>
            <h1 className="mt-1 text-xl font-semibold tracking-tight">Find your weak spots</h1>
          </div>
          <p className="tabular text-sm text-muted">
            {doneCount} of {ids.length} done
          </p>
        </div>
        <div className="mt-3 flex gap-1" aria-hidden>
          {ids.map((id) => (
            <span key={id} className={`h-1.5 flex-1 rounded-full ${answered.has(id) ? "bg-ink" : id === activeId ? "bg-ink/30" : "bg-line"}`} />
          ))}
        </div>
      </div>

      <AnswerFlow
        q={q}
        mode="diagnostic"
        today={s.today}
        index={index}
        total={ids.length}
        nextLabel={pinned && remaining.length === 0 ? "See results" : "Next question"}
        onRecord={(a) => {
          setPinned(a.qid);
          actions.appendAttempt(a);
        }}
        onNext={() => setPinned(null)}
      />

      {remaining.length > 1 && (
        <div className="mt-10 border-t border-dashed border-line pt-4 text-center">
          <Button variant="ghost" onClick={autofill} className="h-9 text-xs">
            Demo shortcut: auto-answer the remaining {remaining.length} questions
          </Button>
        </div>
      )}
    </Page>
  );
}
