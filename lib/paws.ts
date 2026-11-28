import { ERROR_META, SUBJECT_BY_ID, conceptName, diagLeft } from "./catalog";
import { diffDays } from "./dates";
import { rankedConcepts } from "./mastery";
import { predictGrade } from "./predict";
import { errorBreakdown } from "./progress";
import { buildPlan } from "./scheduler";
import type { DB } from "./store";
import { currentStreak } from "./streak";
import type { SubjectId } from "./types";

/**
 * What Professor Paws knows about the student: built from the attempt log, the same data every screen uses.
 * Drives the page tips, the context sent to the AI, and the offline answers.
 */
export interface PawsFacts {
  demo: boolean;
  setUp: boolean;
  session?: string;
  daysLeft?: number;
  streak: number;
  practisedToday: boolean;
  subjects: {
    id: SubjectId;
    name: string;
    code: string;
    diagLeft: number;
    grade?: string; // "C–A"
    pct?: number;
    target?: string;
    weakest: { id: string; name: string; pct: number | null; band: string }[];
  }[];
  topMistake?: { label: string; pct: number };
  today?: { title: string; subject?: string };
}

export function pawsFacts(db: DB, demo: boolean, today: string): PawsFacts {
  const p = db.profile;
  const attempts = db.attempts;
  const subjects = (p?.subjects ?? []).map((id) => {
    const pred = predictGrade(attempts, id);
    const left = diagLeft(attempts, id);
    return {
      id,
      name: SUBJECT_BY_ID[id].name,
      code: SUBJECT_BY_ID[id].code,
      diagLeft: left,
      ...(pred && left === 0 ? { grade: pred.lowGrade === pred.highGrade ? pred.grade : `${pred.lowGrade}–${pred.highGrade}`, pct: pred.pct } : {}),
      target: p?.targets[id],
      weakest: left
        ? []
        : rankedConcepts(attempts, id)
            .filter((c) => c.band === "weak" || c.band === "shaky")
            .slice(0, 3)
            .map((c) => ({ id: c.concept, name: conceptName(c.concept), pct: c.mastery === null ? null : Math.round(c.mastery * 100), band: c.band })),
    };
  });
  const { counts, total } = errorBreakdown(attempts);
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  const plan = p ? buildPlan(attempts, p, today) : [];
  const todayPlan = plan.find((d) => d.date === today) ?? plan[0];
  return {
    demo,
    setUp: Boolean(p),
    session: p?.session,
    daysLeft: p ? diffDays(today, p.examDate) : undefined,
    streak: currentStreak(attempts, today),
    practisedToday: attempts.some((a) => a.mode !== "diagnostic" && a.date === today),
    subjects,
    ...(top && total ? { topMistake: { label: ERROR_META[top[0] as keyof typeof ERROR_META].label, pct: Math.round((100 * top[1]) / total) } } : {}),
    ...(todayPlan ? { today: { title: todayPlan.title, subject: todayPlan.subject ? SUBJECT_BY_ID[todayPlan.subject].name : undefined } } : {}),
  };
}

const PAGE_NAMES: Record<string, string> = {
  "/": "the landing / setup page",
  "/dashboard": "the Dashboard",
  "/practice": "the Practice page",
  "/plan": "the study Plan",
  "/past-papers": "Past papers",
  "/diagnostic": "the Diagnostic",
};
export const pageName = (path: string) => PAGE_NAMES[path] ?? path;

/** Compact, factual summary for the AI (no names or personal details; the app doesn't collect any). */
export function pawsContext(f: PawsFacts, path: string): string {
  const lines = [`Page: ${pageName(path)}.`, f.demo ? "This is the DEMO account (a sample student with seeded history)." : f.setUp ? "This is the student's own account." : "The visitor hasn't set up an account yet."];
  if (f.setUp) {
    lines.push(`Exam series: ${f.session}, ${f.daysLeft} days to the first paper. Practice streak: ${f.streak} days${f.practisedToday ? " (practised today)" : ""}.`);
    for (const s of f.subjects) {
      if (s.diagLeft) lines.push(`${s.name} ${s.code}: diagnostic not finished (${s.diagLeft} questions left). Target ${s.target}.`);
      else lines.push(`${s.name} ${s.code}: expected grade ${s.grade} (${s.pct}%), target ${s.target}. Weakest topics: ${s.weakest.map((w) => `${w.name} ${w.pct ?? "?"}% (${w.band})`).join("; ") || "none, all strong"}.`);
    }
    if (f.topMistake) lines.push(`Most common mistake type: ${f.topMistake.label} (${f.topMistake.pct}% of mistakes).`);
    if (f.today) lines.push(`Today's plan: ${f.today.subject ? f.today.subject + " · " : ""}${f.today.title}.`);
  }
  return lines.join("\n");
}

/* ---------- page tips ---------- */

export interface Hint {
  text: string;
  action?: { label: string; href: string };
}

export function pageHint(path: string, f: PawsFacts): Hint | null {
  const mapped = f.subjects.filter((s) => !s.diagLeft);
  const unmapped = f.subjects.find((s) => s.diagLeft);
  const weakest = mapped
    .flatMap((s) => s.weakest.slice(0, 1).map((w) => ({ ...w, subject: s.name })))
    .sort((a, b) => (a.pct ?? -1) - (b.pct ?? -1))[0];

  switch (path) {
    case "/":
      return { text: "Hi, I'm Professor Paws! Pick your subjects and take a short diagnostic, and I'll find exactly where your marks are leaking." };
    case "/diagnostic":
      return { text: "Answer honestly, no guessing! When you get one wrong, tell me why you picked it. That's how I work out the real reason behind the mistake." };
    case "/dashboard":
      if (unmapped && !mapped.length) return { text: `Let's start with the ${unmapped.name} diagnostic: 16 quick questions and I'll map every topic.`, action: { label: "Start diagnostic", href: "/diagnostic" } };
      if (weakest) return { text: `Your weakest spot right now is ${weakest.subject} · ${weakest.name} (${weakest.pct ?? "?"}%). A short topic drill would help most.`, action: { label: "Drill it", href: `/practice?topic=${weakest.id}` } };
      return { text: "Everything's looking strong! Keep your streak going with today's practice.", action: { label: "Today's practice", href: "/practice" } };
    case "/practice":
      return { text: "Today's set is weighted to your weak topics, with 2 written answers I'll mark against a mark scheme. Prefer to choose? Pick topics further down." };
    case "/plan":
      return f.today ? { text: `Today's focus: ${f.today.subject ? f.today.subject + " · " : ""}${f.today.title}. The plan rebuilds itself after every practice set.` } : null;
    case "/past-papers":
      return { text: "Type any topic, like \"moments\" or \"logic gates\", and I'll pull every real past-paper question on it. Ask me for an answer, then check the official mark scheme." };
    default:
      return null;
  }
}

/* ---------- offline answers (used when the AI is unavailable) ---------- */

const APP_GUIDE =
  "Here's how WeakSpot works:\n1. Take a 16-question diagnostic per subject.\n2. When you get one wrong, tell me why. I work out whether it was a concept gap, a wrong method, a calculation slip, units or a misread.\n3. Your Dashboard shows a topic heatmap and an expected grade.\n4. Practice gives you today's adaptive set, or topic-wise drills.\n5. Past papers lets you search real questions by topic.\n6. Plan schedules every day until your first paper.";

export function offlineAnswer(q: string, f: PawsFacts): string {
  const t = q.toLowerCase();
  const mapped = f.subjects.filter((s) => !s.diagLeft);
  const has = (re: RegExp) => re.test(t);

  if (has(/how (does|do|to)|what (is|can) (weakspot|you)|help|guide|features?|use (this|the app)/)) return APP_GUIDE;
  if (!f.setUp) return "Set up your subjects on the home page and take the diagnostic. Once I've seen your answers, I can tell you exactly what to study.";
  if (has(/grade|predict|score|target/)) {
    if (!mapped.length) return "I'll predict a grade once you've finished a diagnostic.";
    return (
      mapped.map((s) => `${s.name}: expected ${s.grade} (target ${s.target})`).join("\n") +
      "\n\nI predict it from your average mastery across the syllabus topics (±7%), mapped to approximate grade thresholds. It's an estimate, and it moves as you practise."
    );
  }
  if (has(/weak|worst|struggl|bad at|improve/)) {
    if (!mapped.length) return "Finish a diagnostic first, then I can show your weakest topics.";
    return mapped.map((s) => `${s.name}: ${s.weakest.length ? s.weakest.map((w) => `${w.name} (${w.pct ?? "?"}%)`).join(", ") : "no weak topics, nice!"}`).join("\n") + "\n\nTap any topic on the Dashboard heatmap to drill it.";
  }
  if (has(/streak/)) return `Your streak is ${f.streak} day${f.streak === 1 ? "" : "s"}. ${f.practisedToday ? "You've practised today, see you tomorrow!" : "Finish one practice set today to keep it going."}`;
  if (has(/past ?paper/)) return "Open Past papers, type a topic (e.g. \"moments\") and you'll get every real past-paper question on it, with an AI answer you can check against the official mark scheme.";
  if (has(/diagnos/)) return "The diagnostic is 16 questions per subject, 2 from each syllabus topic. It maps every topic as strong, shaky or weak, so practice can focus on what matters.";
  if (has(/study|today|next|what should|start|focus|plan/)) {
    const unmapped = f.subjects.find((s) => s.diagLeft);
    if (unmapped) return `Start with the ${unmapped.name} diagnostic (${unmapped.diagLeft} questions left). Then I can build your practice around your weak spots.`;
    return `${f.today ? `Today's plan: ${f.today.subject ? f.today.subject + " · " : ""}${f.today.title}.` : ""} Do today's practice set on the Practice page. It's weighted to your weak topics.${f.topMistake ? ` Watch out for ${f.topMistake.label.toLowerCase()}s: they're ${f.topMistake.pct}% of your mistakes.` : ""}`.trim();
  }
  return "My AI brain can't be reached right now, so I can only help with WeakSpot and your progress. Try asking: \"What should I study today?\", \"What are my weak topics?\" or \"How is my grade predicted?\"";
}

/* ---------- things Professor Paws says between walks ---------- */

const CAT_THOUGHTS = [
  "Is it snack time? It's always snack time.",
  "I knocked a pen off your desk. You're welcome.",
  "Cats sleep 16 hours a day. Ask me how I passed my O Levels.",
  "Meow. That's Latin for \"revise\".",
  "If I fits, I sits. If I sits, I studies.",
  "F = ma. Cat = adorable.",
  "Did someone say tuna? No? Back to moments, then.",
  "I'm not lazy. I'm in energy-saving mode.",
  "Nine lives, and I still wouldn't skip the diagnostic.",
  "*stares at your cursor*",
  "Every time you close a tab, a cat sighs.",
  "My glasses are for reading mark schemes. Obviously.",
];

const GENERIC_ROASTS = [
  "Scrolling isn't studying. Just saying.",
  "Those questions won't answer themselves.",
  "I've seen faster progress from a sleeping cat. And I'd know.",
  "Ten questions. You've spent longer choosing a playlist.",
  "Your exam isn't going to postpone itself.",
  "Revision now, or panic later. Your call.",
  "Your future self called. They're not impressed.",
];

const PAGE_LINES: Record<string, string[]> = {
  "/": ["Go on, pick your subjects. I don't bite. Usually.", "Sixteen questions. You can do sixteen questions."],
  "/diagnostic": ["No guessing. I can tell. I can always tell.", "Read the question twice. Examiners love a trap."],
  "/past-papers": ["Real past papers. Real pain. Let's go.", "Examiners recycle ideas. Spot the pattern."],
  "/plan": ["A plan is just a wish until you open Practice.", "Look at all those days. Now look at Practice."],
  "/practice": ["Weak topics first. Yes, the scary ones.", "Written answers: units or it didn't happen."],
};

const pick = <T,>(xs: T[], rnd: () => number) => xs[Math.floor(rnd() * xs.length)];

/** One random line: a jab at the student's own data, a page-specific nudge, a generic roast, or a cat thought. */
export function quip(f: PawsFacts, path: string, rnd: () => number = Math.random): string {
  const lines: string[] = [];
  const weakest = f.subjects
    .flatMap((s) => s.weakest.slice(0, 1).map((w) => ({ ...w, subject: s.name })))
    .sort((a, b) => (a.pct ?? -1) - (b.pct ?? -1))[0];
  const unmapped = f.subjects.find((s) => s.diagLeft);

  if (weakest?.pct !== null && weakest) {
    lines.push(`${weakest.name} at ${weakest.pct}%? Bold strategy.`, `Psst… ${weakest.name} is still waiting for you.`, `${weakest.name} misses you. It told me.`);
  }
  if (f.topMistake) lines.push(`${f.topMistake.pct}% of your mistakes are ${f.topMistake.label.toLowerCase()}s. We need to talk.`);
  if (f.setUp && f.daysLeft !== undefined && f.daysLeft > 0) lines.push(`${f.daysLeft} days to your first paper. No pressure. (Some pressure.)`);
  if (f.setUp && f.streak === 0) lines.push("Your streak is 0. Even I practise more, and I'm a cat.");
  if (f.streak > 0) lines.push(`${f.streak}-day streak! Don't you dare break it now.`);
  if (f.setUp && !f.practisedToday) lines.push("Haven't practised today. I noticed. I always notice.");
  if (unmapped) lines.push(`The ${unmapped.name} diagnostic is still unfinished. I'm not mad, just disappointed.`);
  if (!f.setUp) lines.push("Still just browsing? Take the diagnostic, coward. (Lovingly.)");

  const pool = rnd() < 0.55 && lines.length ? lines : rnd() < 0.35 ? (PAGE_LINES[path] ?? GENERIC_ROASTS) : rnd() < 0.5 ? GENERIC_ROASTS : CAT_THOUGHTS;
  return pick(pool, rnd);
}
