"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ERROR_META, conceptName } from "@/lib/catalog";
import { classifyMistake, markAnswer } from "@/lib/classify-client";
import { REASON_CHIPS } from "@/lib/heuristic";
import type { Attempt, ClassifyResult, MarkResult, McqQuestion, Mode, Question, WrittenQuestion } from "@/lib/types";
import { Button, cx } from "./ui";

const LETTERS = ["A", "B", "C", "D"];

interface Props {
  q: Question;
  mode: Mode;
  today: string;
  index: number;
  total: number;
  tag?: ReactNode;
  setId?: string;
  setSize?: number;
  showExplanationOnCorrect?: boolean;
  nextLabel?: string;
  onRecord: (a: Attempt) => void;
  onNext: () => void;
}

export function AnswerFlow(props: Props) {
  // Remount per question so all local state resets cleanly.
  return props.q.kind === "short" ? <WrittenFlow key={props.q.id} {...props} q={props.q} /> : <McqFlow key={props.q.id} {...props} q={props.q} />;
}

/* ---------- shared bits ---------- */

function useTimer() {
  const [elapsed, setElapsed] = useState(0);
  const started = useRef(0);
  useEffect(() => {
    started.current = performance.now();
    const t = setInterval(() => setElapsed(Math.floor((performance.now() - started.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);
  const stop = () => Math.max(1, Math.round((performance.now() - started.current) / 1000));
  return { elapsed, stop };
}

function Header({ q, index, total, tag, time }: { q: Question; index: number; total: number; tag?: ReactNode; time: number }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
      <span className="tabular font-semibold text-ink">
        {index + 1}
        <span className="text-faint"> / {total}</span>
      </span>
      <span className="h-3 w-px bg-line" />
      <span>{conceptName(q.concept)}</span>
      <Difficulty d={q.difficulty} />
      {q.kind === "short" && <span className="rounded-full bg-wash px-2 py-0.5 text-[11px] font-semibold text-ink">Written · {q.marks} marks</span>}
      {tag}
      <span className="tabular ml-auto font-mono" aria-label="Time on this question">
        {time}s
      </span>
    </div>
  );
}

function Stem({ text }: { text: string }) {
  return <p className="whitespace-pre-wrap text-[17px] leading-relaxed sm:text-lg">{text}</p>;
}

function attemptBase(q: Question, p: Props, timeSec: number) {
  return {
    qid: q.id,
    subject: q.subject,
    concept: q.concept,
    difficulty: q.difficulty,
    timeSec,
    mode: p.mode,
    date: p.today,
    ts: Date.now(),
    ...(p.setId ? { setId: p.setId, setSize: p.setSize } : {}),
  };
}

function NextButton({ label, onNext, btnRef }: { label: string; onNext: () => void; btnRef: React.RefObject<HTMLButtonElement | null> }) {
  return (
    <div className="flex justify-end">
      <Button ref={btnRef} onClick={onNext} className="min-w-40">
        {label} →
      </Button>
    </div>
  );
}

/* ---------- Multiple choice ---------- */

type McqPhase = "answering" | "reason" | "analysing" | "feedback";

function McqFlow(props: Props & { q: McqQuestion }) {
  const { q, index, total, tag, showExplanationOnCorrect, nextLabel = "Next question", onRecord, onNext } = props;
  const [phase, setPhase] = useState<McqPhase>("answering");
  const [selected, setSelected] = useState<number | null>(null);
  const [chip, setChip] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [result, setResult] = useState<ClassifyResult | null>(null);
  const [spent, setSpent] = useState(0);
  const timer = useTimer();
  const timeSec = useRef(0);
  const nextBtn = useRef<HTMLButtonElement>(null);

  const correct = selected === q.answer;
  const revealed = phase !== "answering";

  const submit = useCallback(() => {
    if (selected === null || phase !== "answering") return;
    timeSec.current = timer.stop();
    setSpent(timeSec.current);
    if (selected === q.answer) {
      onRecord({ ...attemptBase(q, props, timeSec.current), kind: "mcq", chosen: selected, correct: true, score: 1 });
      setPhase("feedback");
    } else {
      setPhase("reason");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, phase, q.answer]);

  const analyse = async (withReason: boolean) => {
    const reason = withReason ? [chip, text.trim()].filter(Boolean).join(". ") || undefined : undefined;
    setPhase("analysing");
    const r = await classifyMistake(q, selected as number, reason, timeSec.current);
    setResult(r);
    onRecord({ ...attemptBase(q, props, timeSec.current), kind: "mcq", chosen: selected as number, correct: false, score: 0, reason, errorType: r.errorType, diagnosis: r.diagnosis });
    setPhase("feedback");
  };

  const skipRef = useRef<() => void>(() => {});
  useEffect(() => {
    skipRef.current = () => void analyse(false);
  });

  // Keyboard: 1–4 / A–D picks an option, Enter checks it or moves on, Esc skips the "why" step.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === "reason" && e.key === "Escape") {
        skipRef.current();
        return;
      }
      const el = e.target as HTMLElement;
      if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") return;
      if (phase === "answering") {
        const k = e.key.toUpperCase();
        const idx = "1234".includes(k) && k ? Number(k) - 1 : LETTERS.indexOf(k);
        if (idx >= 0 && idx < q.options.length) setSelected(idx);
        if (e.key === "Enter") submit();
      } else if (phase === "feedback" && e.key === "Enter") {
        onNext();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, q.options.length, submit, onNext]);

  useEffect(() => {
    if (phase === "feedback") nextBtn.current?.focus({ preventScroll: true });
  }, [phase]);

  return (
    <div className="animate-rise">
      <Header q={q} index={index} total={total} tag={tag} time={revealed ? spent : timer.elapsed} />

      <div className="rounded-2xl border border-line bg-card p-5 sm:p-7">
        <Stem text={q.stem} />

        <div className="mt-5 grid gap-2.5" role="radiogroup" aria-label="Options">
          {q.options.map((opt, i) => {
            const isSel = selected === i;
            const isAns = i === q.answer;
            const state = !revealed ? (isSel ? "selected" : "idle") : isAns ? "right" : isSel ? "wrong" : "dim";
            return (
              <button
                key={i}
                role="radio"
                aria-checked={isSel}
                disabled={revealed}
                onClick={() => setSelected(i)}
                className={cx(
                  "flex min-h-12 items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[15px] transition-colors",
                  state === "idle" && "border-line hover:border-ink/40 hover:bg-paper",
                  state === "selected" && "border-ink bg-paper ring-1 ring-ink",
                  state === "right" && "border-strong bg-strong-wash",
                  state === "wrong" && "border-weak bg-weak-wash",
                  state === "dim" && "border-line opacity-55",
                )}
              >
                <span
                  className={cx(
                    "grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-bold",
                    state === "selected" && "border-ink bg-ink text-white",
                    state === "right" && "border-strong bg-strong text-white",
                    state === "wrong" && "border-weak bg-weak text-white",
                    (state === "idle" || state === "dim") && "border-line text-muted",
                  )}
                >
                  {state === "right" ? "✓" : state === "wrong" ? "✕" : LETTERS[i]}
                </span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {phase === "answering" && (
          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="hidden text-xs text-faint sm:block">Press 1–4 to pick an option, then Enter.</p>
            <Button onClick={submit} disabled={selected === null} className="ml-auto min-w-36">
              Check answer
            </Button>
          </div>
        )}
      </div>

      {phase === "reason" && selected !== null && (
        <div className="animate-rise mt-4 rounded-2xl border border-line bg-card p-5 sm:p-6">
          <p className="font-semibold">
            Not quite. Why did you pick <span className="text-pen">{LETTERS[selected]}</span>?
          </p>
          <p className="mt-1 text-sm text-muted">Optional, but it helps us find the real reason behind the mistake.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {REASON_CHIPS.map((c) => (
              <button
                key={c.label}
                aria-pressed={chip === c.label}
                onClick={() => setChip(chip === c.label ? null : c.label)}
                className={cx("rounded-full border px-3 py-1.5 text-sm transition-colors", chip === c.label ? "border-ink bg-ink text-white" : "border-line hover:border-ink/40")}
              >
                {c.label}
              </button>
            ))}
          </div>
          <label htmlFor={`why-${q.id}`} className="sr-only">
            Your reasoning
          </label>
          <textarea
            id={`why-${q.id}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="In your own words, e.g. “I used cm² as if it were m²”"
            className="mt-3 w-full resize-none rounded-xl border border-line bg-paper px-3.5 py-2.5 text-[15px] outline-none placeholder:text-faint focus:border-ink"
          />
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button variant="ghost" onClick={() => analyse(false)}>
              Skip <kbd className="hidden rounded border border-line px-1 font-mono text-[10px] text-faint sm:inline">Esc</kbd>
            </Button>
            <Button variant="pen" onClick={() => analyse(true)} className="min-w-44">
              Analyse my mistake
            </Button>
          </div>
        </div>
      )}

      {phase === "analysing" && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-card p-5 text-sm text-muted" role="status">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-pen" />
          Working out why you picked {LETTERS[selected ?? 0]}…
        </div>
      )}

      {phase === "feedback" && (
        <div className="animate-rise mt-4 space-y-4">
          {correct ? (
            <div className="rounded-2xl border border-strong/30 bg-strong-wash px-5 py-4">
              <p className="font-semibold text-strong">Correct, in {spent}s.</p>
            </div>
          ) : (
            result && <DiagnosisCard result={result} />
          )}
          {(!correct || showExplanationOnCorrect) && <Explanation answer={`${LETTERS[q.answer]}. ${q.options[q.answer]}`} steps={q.explanation} />}
          <NextButton label={nextLabel} onNext={onNext} btnRef={nextBtn} />
        </div>
      )}
    </div>
  );
}

/* ---------- Written answer (Paper 2 style) ---------- */

type WrittenPhase = "writing" | "marking" | "feedback";

function WrittenFlow(props: Props & { q: WrittenQuestion }) {
  const { q, index, total, tag, nextLabel = "Next question", onRecord, onNext } = props;
  const [phase, setPhase] = useState<WrittenPhase>("writing");
  const [text, setText] = useState("");
  const [result, setResult] = useState<MarkResult | null>(null);
  const [spent, setSpent] = useState(0);
  const timer = useTimer();
  const nextBtn = useRef<HTMLButtonElement>(null);

  const submit = async (answer: string) => {
    if (phase !== "writing") return;
    const t = timer.stop();
    setSpent(t);
    setPhase("marking");
    const r = await markAnswer(q, answer);
    setResult(r);
    const full = r.score >= q.marks;
    onRecord({
      ...attemptBase(q, props, t),
      kind: "short",
      answer,
      awarded: r.score,
      marks: q.marks,
      correct: full,
      score: r.score / q.marks,
      ...(full ? {} : { errorType: r.errorType ?? "conceptual", diagnosis: r.feedback }),
    });
    setPhase("feedback");
  };

  useEffect(() => {
    if (phase !== "feedback") return;
    nextBtn.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "TEXTAREA") onNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onNext]);

  const full = result ? result.score >= result.marks : false;
  const anyOf = q.marks < q.markScheme.length;

  return (
    <div className="animate-rise">
      <Header q={q} index={index} total={total} tag={tag} time={phase === "writing" ? timer.elapsed : spent} />

      <div className="rounded-2xl border border-line bg-card p-5 sm:p-7">
        <Stem text={q.stem} />
        <p className="mt-1 text-right text-xs font-semibold text-muted">[{q.marks}]</p>
        <label htmlFor={`ans-${q.id}`} className="sr-only">
          Your answer
        </label>
        <textarea
          id={`ans-${q.id}`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && text.trim()) void submit(text);
          }}
          readOnly={phase !== "writing"}
          rows={5}
          maxLength={1500}
          placeholder="Write your answer as you would in the exam. Show your working and give units."
          className="mt-3 w-full resize-y rounded-xl border border-line bg-paper px-3.5 py-3 font-mono text-[14px] leading-relaxed outline-none placeholder:font-sans placeholder:text-faint focus:border-ink read-only:opacity-80"
        />
        {phase === "writing" && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="hidden text-xs text-faint sm:block">Ctrl + Enter to submit.</p>
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" onClick={() => void submit("")}>
                Show the answer
              </Button>
              <Button onClick={() => void submit(text)} disabled={!text.trim()} className="min-w-36">
                Mark my answer
              </Button>
            </div>
          </div>
        )}
      </div>

      {phase === "marking" && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-card p-5 text-sm text-muted" role="status">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-line border-t-pen" />
          Marking against the mark scheme…
        </div>
      )}

      {phase === "feedback" && result && (
        <div className="animate-rise mt-4 space-y-4">
          <div className={cx("overflow-hidden rounded-2xl border bg-card", full ? "border-strong/40" : "border-line")}>
            <div className={cx("flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3", full ? "bg-strong-wash" : "bg-wash")}>
              <span className={cx("tabular text-2xl font-semibold", full ? "text-strong" : result.score === 0 ? "text-weak" : "text-shaky")}>
                {result.score}/{result.marks}
              </span>
              <span className="text-sm font-semibold">{full ? "Full marks" : result.score === 0 ? "No marks yet" : "Partial marks"}</span>
              {!full && result.errorType && (
                <span className="rounded-full px-2 py-0.5 text-xs font-semibold" style={{ color: ERROR_META[result.errorType].color, background: `${ERROR_META[result.errorType].color}1a` }}>
                  {ERROR_META[result.errorType].label}
                </span>
              )}
              <span className="ml-auto text-[11px] font-medium uppercase tracking-wider text-faint">{result.source === "heuristic" ? "Offline marking" : "AI examiner"}</span>
            </div>
            <div className="px-5 py-4">
              <p className="text-[15px] leading-relaxed">{result.feedback}</p>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Mark scheme{anyOf ? ` (any ${q.marks})` : ""}</p>
              <ul className="mt-2 space-y-1.5">
                {q.markScheme.map((p, i) => (
                  <li key={i} className="flex gap-2.5 text-sm">
                    <span className={cx("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold text-white", result.awarded[i] ? "bg-strong" : "bg-faint")}>{result.awarded[i] ? "✓" : "✕"}</span>
                    <span className={result.awarded[i] ? "" : "text-muted"}>{p.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <Explanation answer="Model answer" body={q.modelAnswer} steps={q.explanation} />
          <NextButton label={nextLabel} onNext={onNext} btnRef={nextBtn} />
        </div>
      )}
    </div>
  );
}

/* ---------- pieces ---------- */

function Difficulty({ d }: { d: number }) {
  return (
    <span className="inline-flex items-center gap-0.5" title={["", "Easy", "Medium", "Hard"][d]} aria-label={`Difficulty ${["", "easy", "medium", "hard"][d]}`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={cx("h-1.5 w-3 rounded-full", i <= d ? "bg-ink/70" : "bg-line")} />
      ))}
    </span>
  );
}

export function DiagnosisCard({ result }: { result: ClassifyResult }) {
  const meta = ERROR_META[result.errorType];
  return (
    <div className="overflow-hidden rounded-2xl border bg-card" style={{ borderColor: `${meta.color}55` }}>
      <div className="flex flex-wrap items-center gap-2 px-5 py-3" style={{ background: `${meta.color}14` }}>
        <span className="h-2 w-2 rounded-full" style={{ background: meta.color }} />
        <span className="text-sm font-bold" style={{ color: meta.color }}>
          {meta.label}
        </span>
        <span className="text-xs text-muted">· {meta.hint}</span>
        <span className="ml-auto text-[11px] font-medium uppercase tracking-wider text-faint">
          {result.source === "llm" || result.source === "cache" ? "AI diagnosis" : result.source === "rule" ? "Timing rule" : "Offline diagnosis"}
        </span>
      </div>
      <div className="px-5 py-4">
        <p className="text-[15px] leading-relaxed">{result.diagnosis}</p>
        <p className="mt-2 text-xs text-muted">
          Gap: <span className="font-medium text-ink">{result.concept}</span>
        </p>
      </div>
    </div>
  );
}

export function Explanation({ answer, body, steps }: { answer: string; body?: string; steps: string[] }) {
  return (
    <div className="rounded-2xl border border-line bg-card px-5 py-4">
      <p className="text-sm font-semibold">{body ? answer : `Answer: ${answer}`}</p>
      {body && <p className="mt-2 whitespace-pre-wrap rounded-xl bg-paper px-3.5 py-2.5 font-mono text-[13.5px] leading-relaxed">{body}</p>}
      <ol className="mt-3 space-y-2">
        {steps.map((s, i) => (
          <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-ink/90">
            <span className="tabular mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-wash text-[11px] font-bold text-muted">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
