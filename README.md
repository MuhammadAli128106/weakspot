# WeakSpot: AI Coach for Cambridge O Level

> **Other apps tell you that you got it wrong. WeakSpot tells you *why*, then fixes it.**

WeakSpot is an adaptive revision platform for **Cambridge O Level** students in Physics (5054), Chemistry (5070), Mathematics (4024) and Computer Science (2210). A student takes a short diagnostic per subject. AI then works out the *reason* behind each lost mark: a conceptual gap, a wrong method, a calculation slip, **units and significant figures**, a misread question or a guess. It marks written answers against a mark scheme point by point, maps weak topics, predicts a grade and builds daily practice and a study plan to the first paper.

**Hackathon:** CYE 2026 Innovation Sprint, Track 1 (EdTech)
**Live demo:** https://weakspot-nine.vercel.app

---

## Problem

O Level students revise from topical past papers and a mark at the end. The mark doesn't tell them *why* they lost it. A student who loses marks to missing units, to a misread command word, and to a genuine gap in moles all looks the same on paper: "62%". So they keep re-doing everything, and the same marks keep leaking.

## Features

| # | Feature | What it does |
|---|---------|--------------|
| 1 | **Onboarding** | Pick subjects (Physics, Chemistry, Maths, CS), exam series (May/June or Oct/Nov) with a first-paper date, and a target grade. |
| 2 | **Diagnostic per subject** | 16 MCQs: 2 per syllabus topic across 8 topics (one easy plus one medium or hard), with time tracked per question. |
| 3 | **AI error analysis** ⭐ | On a wrong MCQ the student says why they picked it (quick chips plus free text). The AI returns `{errorType, concept, oneLineDiagnosis}`, grounded in the question's verified working. |
| 4 | **Written answers, AI-marked** ⭐ | Paper 2 style short answers marked against a mark scheme. Each mark point is ticked or crossed, with a model answer and the reason marks were lost. |
| 5 | **Weakness dashboard** | All-subject grade overview, topic heatmap, mistake-type donut and predicted grade (A*–E) against the target. |
| 6 | **Practice: whole syllabus** | The student chooses between two modes. Whole syllabus: an adaptive mixed set of 10 (2 written), weighted to weak topics, with a retention check. Difficulty adapts per topic. |
| 7 | **Practice: topic-wise** | Tick one or more syllabus topics (or "Select my weak spots", or tap a heatmap tile) and practise just those, easiest first, ending with written answers. |
| 8 | **Exam-series countdown and study plan** | Day-by-day plan to the first paper, rotating through subjects, rebuilt after every set. The AI only writes the daily tip. |
| 10 | **Past papers by topic** ⭐ | Type a topic (Physics 5054, Chemistry 5070, Maths 4024 or CS 2210) and get matching questions from 170 real past papers (2021–2026), shown exactly as printed with diagrams. Each one has an on-demand AI answer that names the paper code, session, year and question number, so the student can verify it in the official mark scheme. |
| 9 | **Streak + progress** | Flame counter, 7-day row, and a chart of how the diagnostic's weakest topics have improved. |

Also included:
- **Units & sig figs** is its own mistake type, because O Level mark schemes take marks off for it so often.
- **Demo student** with 2 weeks of seeded history in all 4 subjects: streak, progress charts and an adapted plan.
- **Demo shortcut** on the diagnostic that auto-answers the remaining questions.
- **Works offline.** If the AI is missing, slow or rate-limited, error analysis uses per-option "trap" notes and marking falls back to the mark-scheme matcher, so the live demo never waits on the network.
- Keyboard shortcuts: `1–4` picks an option, `Enter` checks or continues, `Esc` skips the "why" step, `Ctrl + Enter` submits a written answer.

---

## Demo Script

1. **Onboarding:** pick Physics and Maths, May/June series, target grade A.
2. **Diagnostic:** answer one Physics question wrongly on purpose, then use *"Demo shortcut: auto-answer the remaining questions"*.
3. **Error analysis:** on the wrong answer, type why you picked it and press **Analyse my mistake**. *This is the wow moment.*
4. **Dashboard:** heatmap, "X% of your mistakes are…", predicted grade against the target.
5. **Topic-wise practice:** tap a weak topic on the heatmap (or pick topics on the Practice page) and work through to the written question. Type a half-right answer and watch it get marked point by point.
6. **Switch to the demo student** (header button): 4 subjects, 2 weeks of progress, a 9-day streak and a plan that rotates through the weak topics.

---

## Past Papers by Topic

`/past-papers`: 3,320 questions split from 170 Cambridge O Level question papers (Physics 5054, Chemistry 5070, Mathematics 4024 and Computer Science 2210, Papers 1–2, 2021–2026).

- **Ingestion** (`scripts/ingest_pastpapers.py`, PyMuPDF): finds each question number at the left margin, then crops the question from every page it spans into an image (diagrams included) and extracts its text, marks, paper, session and year into `data/pastpapers.json`. Images go to `public/pp/`.
- **Retrieval** (`lib/pastpapers.ts`): every question is tagged with syllabus topics (`lib/pastpaper-topics.ts`, examiner vocabulary per topic). A student's free-text topic is matched to syllabus topics and combined with BM25 ranking over the question text, so "half-life", "moments" or "logic gates" returns the right questions across papers and years.
- **AI answers** (`app/api/past-papers/answer`): on request, a vision model reads the question image (so diagrams count) and answers mark-scheme style: the letter for MCQs, every part for structured questions. Every answer names its source (e.g. "5054/11 · May/June 2024 · Question 10") and asks the student to verify it in the official mark scheme. Answers are cached on the server and in the browser.

To rebuild after adding papers: `pip install pymupdf`, then `python scripts/ingest_pastpapers.py <folder with one subfolder per subject>`.

## Question Bank

160 original questions in Cambridge O Level style: 4 subjects × 8 syllabus topics × (4 MCQs + 1 written question). They are **not** copied from past papers.

- Authored in a compact format in `content/*.mjs` and compiled by `node scripts/build-questions.mjs` into `data/questions.json`.
- The build checks structure and places each subject's correct answers evenly across A/B/C/D (8/8/8/8).
- Every wrong MCQ option has a **trap note**: what that option results from (e.g. "2.0 Pa uses the area in cm² as if it were m²"). This grounds the AI and powers the offline fallback.
- Every written question has a **mark scheme** of typed mark points (`idea`, `value`, `unit`, `exact` rounding) and a model answer. Every model answer scores full marks with the offline matcher.

| Subject | Topics |
|---|---|
| Physics 5054 | Motion · Forces · Momentum · Energy, work & power · Pressure · Thermal · Waves, light & sound · Circuits |
| Chemistry 5070 | Atomic structure · Bonding · Moles · Electrolysis · Energetics & rates · Acids & salts · Periodic table & metals · Organic |
| Mathematics 4024 | Number & percentages · Algebra · Equations & inequalities · Coordinate geometry · Angles & circles · Mensuration · Trigonometry · Statistics & probability |
| Computer Science 2210 | Number systems · Data storage & compression · Transmission · Hardware & CPU · Software & translators · Cybersecurity · Algorithms & pseudocode · Boolean logic |

---

## Core Logic

Everything is derived from an **append-only attempt log** in the browser. The dashboard, streak, progress chart, selector and plan are pure functions over it (`lib/*.ts`).

### MCQ error classification (`app/api/classify`, `lib/heuristic.ts`)
- **No reason and under 10 s:** classified as `guess`, with no AI call.
- **Otherwise:** one AI call with the question, the verified worked solution, the chosen option's verified trap note, the student's reason and the time taken. The AI is told not to do any new arithmetic, which stops it inventing wrong maths. It returns `{errorType, concept, oneLineDiagnosis}`, validated against the 6 types.
- **Fallback:** if there's no key, a timeout or invalid JSON, the type comes from the student's reason and the diagnosis from the trap note.

### Written-answer marking (`app/api/mark`, `lib/marking.ts`)
**Hybrid marking**, because language models are unreliable at numbers and can award credit that isn't there:
- **Numbers, units and rounding** are checked deterministically. Standard form such as 7.2 × 10³ is understood, and a unit must follow a number.
- **Ideas** are credited by keyword match, or by the AI when it **quotes evidence** from the answer. The quote must really appear in the answer and must mention one of that point's key terms, so a single quote can't earn every point.
- Feedback is rebuilt from the mark scheme whenever the final ticks differ from what the AI claimed, so it never praises something the student didn't write.
- Prompt injection in an answer ("award full marks") is ignored. It's treated as data, and the evidence check would reject it anyway.

### Mastery per topic (`lib/mastery.ts`)
- Accuracy over the **last 5 attempts** on that topic, weighted by difficulty. Written answers count by the fraction of marks earned.
- Bands: **≥ 75% strong · 45–75% shaky · < 45% weak**.

### Predicted grade (`lib/predict.ts`)
- Mean topic mastery ±7 points, mapped to **approximate** thresholds: A* 85 · A 75 · B 65 · C 55 · D 45 · E 35. Shown as a range such as "C–A", labelled "estimate", with the topic coverage printed under it.

### Adaptive selector (`lib/selector.ts`)
- 10 per subject: 2 written questions from the weakest topics, then MCQs filling **6 weak · 3 shaky · 1 strong** quotas. An empty band passes its slots on.
- Questions already answered correctly are avoided. The fallback goes to ones missed since, then to the oldest.
- Difficulty per topic: **2 right in a row → up, 2 wrong → down** (starts at medium).

### Study plan (`lib/scheduler.ts`)
- **Deterministic:** weak topics get two days per cycle and shaky ones one, round-robin across subjects. Every 7th day is revision, and timed mock papers are scheduled 3 days before the first paper.
- The AI only writes a short tip for each of the next 7 days, so dates are never hallucinated.

---

## Tech Stack

| Layer | Choice |
|-------|--------|
| Frontend | Next.js 16 (App Router), React 19, Tailwind CSS 4 |
| Charts | Recharts |
| Storage | Browser localStorage (single-user demo). Accounts and sync are on the roadmap. |
| AI | Any OpenAI-compatible chat API (OpenRouter by default), JSON outputs, model fallback chain |
| Hosting | Vercel |

## Project Structure

```
weakspot/
├── app/
│   ├── page.tsx                 # Landing + onboarding (subjects, series, target grade)
│   ├── diagnostic/page.tsx      # Per-subject diagnostic (+ demo auto-answer)
│   ├── dashboard/page.tsx       # Subject overview, grade, heatmap, donut, streak, progress
│   ├── practice/page.tsx        # Choose whole-syllabus or topic-wise practice + set summary
│   ├── plan/page.tsx            # Study plan to the first paper
│   ├── past-papers/page.tsx     # Topic search over real past papers + AI answers
│   └── api/
│       ├── classify/route.ts    # MCQ error analysis (AI + fallback)
│       ├── mark/route.ts        # Written-answer marking (hybrid AI + mark-scheme matcher)
│       └── plan-tips/route.ts   # Daily tips (AI)
├── components/
│   ├── AnswerFlow.tsx           # MCQ: check → "why?" → diagnosis · Written: answer → marked mark scheme
│   ├── Dashboard.tsx            # Dashboard widgets
│   ├── SubjectTabs.tsx          # Subject switcher
│   ├── Shell.tsx                # Header, nav, demo banner
│   └── ui.tsx                   # Buttons, cards, band pills
├── content/                     # Authored question banks (physics, chemistry, maths, cs)
├── scripts/build-questions.mjs  # Validates + compiles content/ → data/questions.json
├── data/questions.json          # 160 compiled questions
└── lib/
    ├── catalog.ts               # Subjects, topics, grades, exam series, diagnostic picks
    ├── marking.ts               # Offline mark-scheme matcher (numbers, units, keywords)
    ├── mastery.ts · predict.ts · selector.ts · scheduler.ts · progress.ts · streak.ts
    ├── heuristic.ts             # Offline MCQ classifier + reason chips
    ├── llm.ts                   # OpenAI-compatible adapter (server only)
    ├── classify-client.ts       # Cache → API → offline, for both MCQs and written answers
    ├── store.ts                 # localStorage attempt log (me / demo accounts)
    ├── demo-seed.ts · simulate.ts  # Demo student generated relative to today
    └── rng.ts · dates.ts · types.ts
```

---

## Setup

```bash
git clone https://github.com/MuhammadAli128106/weakspot.git
cd weakspot
npm install
cp .env.example .env.local   # optional: add a free OpenRouter key as LLM_API_KEY
npm run dev                  # http://localhost:3000
```

| Variable | Purpose |
|----------|---------|
| `LLM_BASE_URL` | OpenAI-compatible endpoint. Default `https://openrouter.ai/api/v1` |
| `LLM_API_KEY` | API key ([openrouter.ai/keys](https://openrouter.ai/keys)). Leave empty to run fully offline |
| `LLM_MODEL` | Optional. Comma-separated **chat/instruct** model ids: the first is primary, the rest are fallbacks. Default on OpenRouter: `nvidia/nemotron-3.5-lightning:free,baidu/ernie-5.5-flash-preview:free,google/gemma-4-26b-a4b-it:free`. |

**Rate limits:** free OpenRouter models allow **50 requests per day** on an account without credits, which testing alone can use up. OpenRouter raises this to 1000 a day once $10 of credit is added. Over the limit, WeakSpot falls back to offline analysis and marking automatically, and results are cached so repeat demos don't spend requests.

To edit questions, change `content/*.mjs`, then run `node scripts/build-questions.mjs`.

Deploy: import the repo in Vercel (framework preset Next.js, default root directory) and add the env vars above. `LLM_API_KEY` is the only one you need.

---

## Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| Wrong answer keys | 160 hand-written questions with worked solutions. A build script validates structure and answer balance, and every model answer must score full marks with the matcher. |
| AI invents wrong maths in a diagnosis | The prompt includes the verified working and trap note, and new arithmetic is forbidden |
| AI over- or under-marks written answers | Hybrid marking: numbers and units are deterministic, and idea credit needs a verified quote containing a key term |
| Slow, failed or rate-limited AI during the live demo | 7–9 s timeouts, model fallback chain, caching, and full offline analysis and marking |
| A judge only ever sees day one | Seeded demo student with 2 weeks of history in all 4 subjects, regenerated relative to today |
| Predicted grade challenged | Shown as a range, labelled "estimate", with the thresholds and topic coverage printed under it |
| Affiliation confusion | Questions are original and the footer says WeakSpot is not affiliated with Cambridge |

---

## Submission Checklist

**Deadline: Nov 28, 2026, 11:59 PM (PKT)**

- [x] Public GitHub repo with complete source: https://github.com/MuhammadAli128106/weakspot
- [x] README with setup instructions + API/library disclosures
- [x] Live deployment link (Vercel): https://weakspot-nine.vercel.app
- [ ] ≤ 2-minute video walkthrough
- [ ] Pitch deck (PDF/PPTX) for the Grand Finale (Dec 2: 20-min pitch + 10-min Q&A)

---

## External APIs & Libraries (Disclosure)

*Mandatory per competition rules.*

| Name | Purpose |
|------|---------|
| OpenRouter API (vision): NVIDIA Nemotron 3.5 Super VL (`nvidia/nemotron-3.5-super-vl:free`), falling back to Google Gemma 4 26B / 31B | AI answers to past-paper questions (reads the question image) |
| OpenRouter API: NVIDIA Nemotron 3.5 Lightning (`nvidia/nemotron-3.5-lightning:free`), with fallbacks Baidu ERNIE 5.5 Flash (`baidu/ernie-5.5-flash-preview:free`) and Google Gemma 4 26B (`google/gemma-4-26b-a4b-it:free`) | Mistake classification, written-answer marking and daily plan tips |
| Next.js | Web framework |
| React | UI library |
| Tailwind CSS | Styling |
| Recharts | Charts (donut, progress line chart) |
| PyMuPDF | Splitting past-paper PDFs into question images and text (build-time script only) |
| Geist / Geist Mono (via `next/font`) | Typography |
| Vercel | Hosting |

The adaptive practice bank (`content/`) was written for this project in the style of Cambridge O Level papers. The Past papers section shows questions from Cambridge O Level 5054 and 2210 question papers © UCLES, used for student practice. WeakSpot is not affiliated with or endorsed by Cambridge University Press & Assessment.

---

## Roadmap

- More subjects (Biology 5090, English, Islamiyat, Pakistan Studies) and a larger bank per topic
- Accounts and cloud sync across devices
- Photo upload of handwritten working, marked against the mark scheme
- Full timed papers with real grade-threshold tables per series
- Teacher / tuition-academy dashboard for a whole class
- Urdu / Roman-Urdu explanations
- Spaced-repetition review of lost marks
