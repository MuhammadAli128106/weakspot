// Builds data/questions.json from the authored banks in content/*.mjs.
//  - Expands the compact authoring format into full question objects.
//  - Places each MCQ's correct answer so that A/B/C/D are used equally per subject (seeded, so it is stable).
//  - Validates structure and fails loudly on anything malformed.
// Run: node scripts/build-questions.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SUBJECTS = ["physics", "chemistry", "maths", "cs"];
const TRAP = { c: "conceptual", f: "formula", x: "calculation", u: "units", m: "misread", g: "guess" };
const KIND = { i: "idea", v: "value", u: "unit", s: "exact" };

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const errors = [];
const fail = (msg) => errors.push(msg);
const out = [];

for (const [si, subject] of SUBJECTS.entries()) {
  const { default: bank } = await import(pathToFileURL(path.join(root, "content", `${subject}.mjs`)).href);
  const rng = mulberry32(2210 + si * 97);
  const mcqCount = bank.topics.reduce((n, t) => n + t.mcq.length, 0);
  // Balanced answer slots, shuffled.
  const slots = Array.from({ length: mcqCount }, (_, i) => i % 4);
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  let m = 0;
  let w = 0;
  for (const topic of bank.topics) {
    const diffs = topic.mcq.map((q) => q[0]).sort().join(",");
    if (diffs !== "1,2,2,3") fail(`${topic.concept}: MCQ difficulties should be 1,2,2,3 (got ${diffs})`);
    for (const [d, stem, opts, traps, exp] of topic.mcq) {
      const id = `${bank.prefix}-${String(++m).padStart(3, "0")}`;
      if (opts.length !== 4 || new Set(opts).size !== 4) fail(`${id}: needs 4 distinct options`);
      if (traps.length !== 3) fail(`${id}: needs a trap for each of the 3 wrong options`);
      for (const [t, note] of traps) if (!TRAP[t] || !note) fail(`${id}: bad trap ${t}`);
      if (!exp?.length) fail(`${id}: missing explanation`);
      const answer = slots[m - 1];
      const [correct, ...wrong] = opts;
      const options = [...wrong];
      options.splice(answer, 0, correct);
      const trapMap = {};
      wrong.forEach((opt, k) => {
        trapMap[String(options.indexOf(opt))] = { type: TRAP[traps[k][0]], note: traps[k][1] };
      });
      out.push({ id, kind: "mcq", subject, concept: topic.concept, difficulty: d, stem, options, answer, explanation: exp, traps: trapMap });
    }
    const s = topic.short;
    if (!s) {
      fail(`${topic.concept}: missing written question`);
      continue;
    }
    const id = `${bank.prefix}-w${String(++w).padStart(2, "0")}`;
    if (!(s.marks >= 1 && s.marks <= s.ms.length)) fail(`${id}: marks must be between 1 and the number of mark points`);
    for (const [k, text, accept] of s.ms) {
      if (!KIND[k] || !text || !accept?.length || accept.some((g) => !g.length)) fail(`${id}: bad mark point "${text}"`);
    }
    out.push({
      id,
      kind: "short",
      subject,
      concept: topic.concept,
      difficulty: s.d,
      stem: s.stem,
      marks: s.marks,
      markScheme: s.ms.map(([k, text, accept]) => ({ kind: KIND[k], text, accept })),
      modelAnswer: s.model,
      explanation: s.exp,
    });
  }
}

const stems = new Set();
for (const q of out) {
  if (stems.has(q.stem)) fail(`${q.id}: duplicate stem`);
  stems.add(q.stem);
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

fs.writeFileSync(path.join(root, "data", "questions.json"), JSON.stringify(out, null, 1) + "\n");
const summary = SUBJECTS.map((s) => {
  const qs = out.filter((q) => q.subject === s);
  const mcq = qs.filter((q) => q.kind === "mcq");
  const pos = [0, 1, 2, 3].map((i) => mcq.filter((q) => q.answer === i).length).join("/");
  return `${s}: ${mcq.length} MCQ (A/B/C/D ${pos}), ${qs.length - mcq.length} written`;
});
console.log(`Wrote ${out.length} questions.\n${summary.join("\n")}`);
