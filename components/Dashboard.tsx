"use client";

import { Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import Link from "next/link";
import { ERROR_META, GRADES, GRADE_MIN, QUESTION_BY_ID, SUBJECT_BY_ID, conceptName, conceptsOf, gradeRank } from "@/lib/catalog";
import { prettyDate, weekday } from "@/lib/dates";
import type { ConceptMastery } from "@/lib/mastery";
import type { Prediction } from "@/lib/predict";
import type { ProgressPoint } from "@/lib/progress";
import { ERROR_TYPES, type Attempt, type ErrorType, type Grade, type SubjectId } from "@/lib/types";
import { BAND_META, Card, Eyebrow, cx } from "./ui";

/* ---------- Predicted grade ---------- */

export function GradeCard({ prediction, target, subject }: { prediction: Prediction | null; target?: Grade; subject: string }) {
  if (!prediction) {
    return (
      <Card className="p-6 sm:p-8">
        <Eyebrow>Predicted grade · estimate</Eyebrow>
        <p className="mt-3 text-sm text-muted">Take the {subject} diagnostic to see a predicted grade.</p>
      </Card>
    );
  }
  const { low, high, pct, lowGrade, highGrade, grade, tested, total } = prediction;
  const range = lowGrade === highGrade ? grade : `${lowGrade}–${highGrade}`;
  const targetPct = target ? GRADE_MIN[target] : null;
  const gap = targetPct === null ? 0 : targetPct - pct;
  const at = (v: number) => `${v}%`;
  return (
    <Card className="p-6 sm:p-8">
      <Eyebrow>Predicted {subject} grade · estimate</Eyebrow>
      <div className="mt-3 flex items-baseline gap-3">
        <p className="text-5xl font-semibold tracking-tight">{range}</p>
        <p className="tabular text-sm text-muted">
          {low}–{high}%
        </p>
      </div>
      <p className="mt-1 text-sm text-muted">
        {!target ? null : gap > 0 ? (
          <>
            About <b className="text-ink">{gap} points</b> below {target === "A" || target === "A*" ? "an" : "a"} {target}. Close the weak topics first.
          </>
        ) : (
          <>On track for your target {target}. Now protect it.</>
        )}
      </p>

      <div className="relative mt-9 h-9" aria-hidden>
        <div className="absolute inset-x-0 top-3 h-3 rounded-full bg-wash" />
        <div className="absolute top-3 h-3 rounded-full bg-ink/80" style={{ left: at(low), width: `${high - low}%` }} />
        {targetPct !== null && (
          <>
            <div className="absolute top-0 h-9 w-0.5 bg-pen" style={{ left: at(targetPct) }} />
            <span className="absolute -top-1 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded bg-pen px-1.5 py-0.5 text-[10px] font-bold text-white" style={{ left: at(targetPct) }}>
              TARGET {target}
            </span>
          </>
        )}
      </div>
      <div className="relative h-4 text-[10px] text-faint">
        {GRADES.filter((g) => g !== "U").map((g) => (
          <span key={g} className="tabular absolute -translate-x-1/2" style={{ left: at(GRADE_MIN[g]) }}>
            {g}
          </span>
        ))}
      </div>
      <p className="mt-3 text-[11px] leading-snug text-faint">
        Mean topic mastery ±7 points, mapped to approximate grade thresholds (A* 85 · A 75 · B 65 · C 55). Based on {tested} of {total} topics. Real thresholds vary by series.
      </p>
    </Card>
  );
}

/* ---------- All subjects ---------- */

export interface SubjectRow {
  id: SubjectId;
  prediction: Prediction | null;
  target?: Grade;
  diagLeft: number;
}

export function SubjectOverview({ rows, active, onPick }: { rows: SubjectRow[]; active: SubjectId; onPick: (s: SubjectId) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" role="tablist" aria-label="Subjects">
      {rows.map((r) => {
        const sub = SUBJECT_BY_ID[r.id];
        const p = r.prediction;
        // red: even the top of the range is below target · amber: within reach · green: on track
        const tone = !p || !r.target ? "text-ink" : gradeRank(p.highGrade) > gradeRank(r.target) ? "text-weak" : gradeRank(p.grade) > gradeRank(r.target) ? "text-shaky" : "text-strong";
        return (
          <button
            key={r.id}
            role="tab"
            onClick={() => onPick(r.id)}
            aria-selected={active === r.id}
            className={cx("rounded-xl border bg-card p-4 text-left transition-colors", active === r.id ? "border-ink ring-1 ring-ink" : "border-line hover:border-ink/40")}
          >
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <span className="h-2 w-2 rounded-full" style={{ background: sub.color }} />
              {sub.code}
            </span>
            <span className="mt-0.5 block truncate text-sm font-semibold">{sub.name}</span>
            {p && r.diagLeft === 0 ? (
              <span className="mt-2.5 block space-y-1">
                <span className="flex items-baseline gap-1.5">
                  <span className="text-xs text-muted">Expected grade:</span>
                  <span className={cx("text-lg font-semibold leading-none", tone)}>{p.lowGrade === p.highGrade ? p.grade : `${p.lowGrade}–${p.highGrade}`}</span>
                </span>
                {r.target && (
                  <span className="flex items-baseline gap-1.5">
                    <span className="text-xs text-muted">Target:</span>
                    <span className="text-sm font-semibold text-ink">{r.target}</span>
                  </span>
                )}
              </span>
            ) : (
              <span className="mt-2.5 block text-xs font-medium text-pen">Diagnostic: {r.diagLeft} Qs left</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Streak ---------- */

export function StreakCard({ streak, week, today }: { streak: number; week: { date: string; done: boolean }[]; today: string }) {
  return (
    <Card className="p-6 sm:p-8">
      <Eyebrow>Practice streak</Eyebrow>
      <div className="mt-3 flex items-center gap-3">
        <Flame lit={streak > 0} />
        <p className="tabular text-4xl font-semibold tracking-tight">{streak}</p>
        <p className="text-sm text-muted">{streak === 1 ? "day" : "days"}</p>
      </div>
      <div className="mt-6 grid grid-cols-7 gap-2">
        {week.map((d) => (
          <div key={d.date} className="flex flex-col items-center gap-1.5">
            <span
              className={cx("grid h-7 w-7 place-items-center rounded-full text-[10px] font-bold", d.done ? "bg-pen text-white" : d.date === today ? "border-2 border-dashed border-pen/60" : "bg-wash")}
              title={`${prettyDate(d.date)}${d.done ? ": set completed" : ""}`}
            >
              {d.done ? "✓" : ""}
            </span>
            <span className={cx("text-[10px]", d.date === today ? "font-bold text-ink" : "text-faint")}>{weekday(d.date).slice(0, 2)}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">{week[6].done ? "Today's set is done. See you tomorrow." : "Finish one practice set today to keep it going."}</p>
    </Card>
  );
}

function Flame({ lit }: { lit: boolean }) {
  return (
    <svg width="30" height="36" viewBox="0 0 24 30" aria-hidden className={lit ? "" : "opacity-30 grayscale"}>
      <path d="M12 1c1 5 6 7.5 6 14a6 6 0 1 1-12 0c0-3 1.5-5 3-6.5C9.5 11 10 13 11.5 13 11 8 10 5 12 1Z" fill="#d63c26" />
      <path d="M12 14c.6 2.4 3 3.4 3 6.3a3 3 0 1 1-6 0c0-1.6.9-2.7 1.8-3.4.1 1.1.6 1.6 1.3 1.6-.2-1.8-.6-3 0-4.5Z" fill="#f4b23a" />
    </svg>
  );
}

/* ---------- Heatmap ---------- */

export function Heatmap({ mastery, subject }: { mastery: Record<string, ConceptMastery>; subject: SubjectId }) {
  return (
    <Card className="p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Eyebrow>Topic heatmap · {SUBJECT_BY_ID[subject].name} {SUBJECT_BY_ID[subject].code}</Eyebrow>
          <h2 className="mt-1 text-lg font-semibold">Where your marks are leaking</h2>
        </div>
        <div className="flex gap-3 text-xs text-muted">
          {(["strong", "shaky", "weak"] as const).map((b) => (
            <span key={b} className="inline-flex items-center gap-1.5">
              <span className={cx("h-2.5 w-2.5 rounded-sm", BAND_META[b].dot)} />
              {BAND_META[b].label}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {conceptsOf(subject).map((c) => {
          const m = mastery[c.id];
          const meta = BAND_META[m.band];
          const pct = m.mastery === null ? null : Math.round(m.mastery * 100);
          return (
            <Link key={c.id} href={`/practice?topic=${c.id}`} title={`Drill ${c.name}`} className={cx("group flex flex-col justify-between rounded-xl p-4 ring-ink/30 transition-shadow hover:ring-2 lg:min-h-32", meta.bg)}>
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold leading-snug">{c.name}</p>
                <span className="shrink-0 text-[11px] font-semibold text-muted opacity-0 transition-opacity group-hover:opacity-100">Drill →</span>
              </div>
              <div className="mt-3 flex items-end justify-between gap-2">
                <span className={cx("tabular text-xl font-semibold", meta.text)}>{pct === null ? "–" : `${pct}%`}</span>
                <span className={cx("text-[11px] font-semibold", meta.text)}>{meta.label}</span>
              </div>
              <div className="mt-2 h-1 rounded-full bg-white/70">
                <div className={cx("h-1 rounded-full", meta.dot)} style={{ width: `${pct ?? 0}%` }} />
              </div>
            </Link>
          );
        })}
      </div>
      <p className="mt-3 text-[11px] text-faint">Mastery = difficulty-weighted accuracy over your last 5 attempts per topic (written answers count by marks earned). ≥75% strong · 45–75% shaky · &lt;45% weak. Tap a topic to drill it.</p>
    </Card>
  );
}

/* ---------- Mistake types ---------- */

const PLURAL: Record<ErrorType, string> = {
  conceptual: "conceptual gaps",
  formula: "wrong methods",
  calculation: "calculation slips",
  units: "units & sig fig errors",
  misread: "misread questions",
  guess: "guesses",
};

export function MistakeDonut({ counts, total }: { counts: Record<string, number>; total: number }) {
  const data = ERROR_TYPES.filter((t) => counts[t]).map((t) => ({ type: t, value: counts[t] }));
  const top = [...data].sort((a, b) => b.value - a.value)[0];
  return (
    <Card className="p-6 sm:p-7 lg:p-6 xl:p-8">
      <Eyebrow>Why you lose marks</Eyebrow>
      {total === 0 ? (
        <p className="mt-3 text-sm text-muted">No mistakes yet. Nice.</p>
      ) : (
        <>
          <h2 className="mt-1 text-lg font-semibold leading-snug">
            <span style={{ color: ERROR_META[top.type as ErrorType].color }}>{Math.round((100 * top.value) / total)}%</span> of your mistakes are{" "}
            {PLURAL[top.type as ErrorType]}
          </h2>
          <div className="mt-4 flex items-center gap-5">
            <div className="relative h-28 w-28 shrink-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={data} dataKey="value" nameKey="type" innerRadius="64%" outerRadius="100%" paddingAngle={2} stroke="none" isAnimationActive={false}>
                    {data.map((d) => (
                      <Cell key={d.type} fill={ERROR_META[d.type as ErrorType].color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <p className="tabular text-2xl font-semibold leading-none">{total}</p>
                  <p className="mt-1 text-[10px] uppercase tracking-wider text-muted">mistakes</p>
                </div>
              </div>
            </div>
            <ul className="min-w-0 flex-1 space-y-2">
              {ERROR_TYPES.map((t) => (
                <li key={t} className="flex items-center gap-2 text-[13px]">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: ERROR_META[t].color, opacity: counts[t] ? 1 : 0.25 }} />
                  <span className={cx("truncate", !counts[t] && "text-faint")} title={ERROR_META[t].label}>
                    {ERROR_META[t].short}
                  </span>
                  <span className="tabular ml-auto font-mono text-xs text-muted">{counts[t] ?? 0}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </Card>
  );
}

/* ---------- Progress ---------- */

const LINE_COLORS = ["#d63c26", "#3b5bdb", "#13857a"];

export function ProgressChart({ points, focus }: { points: ProgressPoint[]; focus: string[] }) {
  if (points.length < 2) {
    return (
      <Card className="p-6 sm:p-8">
        <Eyebrow>Progress over time</Eyebrow>
        <p className="mt-2 text-sm text-muted">Your chart appears after your second day of practice. Come back tomorrow.</p>
      </Card>
    );
  }
  const data = points.map((p) => ({ ...p, label: prettyDate(p.date) }));
  return (
    <Card className="p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow>Progress over time</Eyebrow>
          <h2 className="mt-1 text-lg font-semibold">Daily accuracy and your starting weak spots</h2>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-ink/60" /> Daily accuracy
          </span>
          {focus.map((c, i) => (
            <span key={c} className="inline-flex items-center gap-1.5 text-muted">
              <span className="h-0.5 w-4 rounded" style={{ background: LINE_COLORS[i] }} /> {conceptName(c)}
            </span>
          ))}
        </div>
      </div>
      <div className="mt-4 h-60">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
            <CartesianGrid vertical={false} stroke="#ebe7de" />
            <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#9a958b" }} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={16} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={{ fontSize: 11, fill: "#9a958b" }} tickLine={false} axisLine={false} unit="%" />
            <Tooltip
              contentStyle={{ borderRadius: 12, border: "1px solid #e3dfd5", fontSize: 12 }}
              formatter={(v, name) => [`${v}%`, name === "overall" ? "Daily accuracy" : conceptName(String(name))]}
            />
            <Line type="monotone" dataKey="overall" stroke="#1c1b19" strokeOpacity={0.55} strokeDasharray="4 4" strokeWidth={1.5} dot={false} isAnimationActive={false} />
            {focus.map((c, i) => (
              <Line key={c} type="monotone" dataKey={c} stroke={LINE_COLORS[i]} strokeWidth={2.25} dot={{ r: 2.5 }} connectNulls isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-[11px] text-faint">Lines follow the 3 topics that were weakest in your diagnostic: rolling mastery at the end of each day.</p>
    </Card>
  );
}

/* ---------- Recent diagnoses ---------- */

export function RecentDiagnoses({ attempts }: { attempts: Attempt[] }) {
  const wrong = attempts.filter((a) => !a.correct && a.diagnosis).slice(-4).reverse();
  if (!wrong.length) return null;
  return (
    <Card className="p-6 sm:p-8">
      <Eyebrow>Latest diagnoses</Eyebrow>
      <ul className="mt-3 divide-y divide-line">
        {wrong.map((a) => {
          const meta = ERROR_META[a.errorType ?? "conceptual"];
          const q = QUESTION_BY_ID[a.qid];
          return (
            <li key={`${a.qid}-${a.ts}`} className="py-4 first:pt-1 last:pb-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full px-2 py-0.5 font-semibold" style={{ color: meta.color, background: `${meta.color}14` }}>
                  {meta.label}
                </span>
                <span className="text-muted">{conceptName(a.concept)}</span>
                {a.kind === "short" && <span className="tabular text-faint">{a.awarded}/{a.marks} marks</span>}
                <span className="ml-auto text-faint">{prettyDate(a.date)}</span>
              </div>
              <p className="mt-1.5 text-sm leading-relaxed">{a.diagnosis}</p>
              {q && <p className="mt-1 line-clamp-1 text-xs text-faint">Q: {q.stem}</p>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
