# Reelwright

**An open-source planning studio for vertical story reels.** Plan the scenes, score the first three seconds against transparent rules, and clear a pre-publish checklist — before you shoot.

MIT licensed · no API keys · no paid services · no analytics · single-user, self-hosted

> Reelwright is a *planning* tool. It does not edit video, publish anywhere, or read your platform analytics. It exists so the structural work happens before the camera turns on.

---

## Contents

1. [Why this exists](#1-why-this-exists)
2. [Who it is for](#2-who-it-is-for)
3. [Feature list: MVP vs later](#3-feature-list-mvp-vs-later)
4. [Quick start](#4-quick-start)
5. [Tech stack](#5-tech-stack)
6. [Folder structure](#6-folder-structure)
7. [Data model](#7-data-model)
8. [The hook score](#8-the-hook-score)
9. [Storyboard analysis](#9-storyboard-analysis)
10. [Title, caption and tag scaffolds](#10-title-caption-and-tag-scaffolds)
11. [Pre-publish checklist](#11-pre-publish-checklist)
12. [HTTP API](#12-http-api)
13. [Core code skeleton](#13-core-code-skeleton)
14. [Extending Reelwright](#14-extending-reelwright)
15. [MVP roadmap](#15-mvp-roadmap)
16. [Tests](#16-tests)
17. [Risks and limitations](#17-risks-and-limitations)
18. [Contributing and licence](#18-contributing-and-licence)

---

## 1. Why this exists

Vertical short video is decided in roughly the first three seconds. Most creators find that out *after* publishing, because the tools they plan with are a notes app and a spreadsheet. That produces three predictable failures:

- **The hook is written last.** Once footage exists, restructuring is expensive, so the weakest part of the reel is the part that is locked in first.
- **Feedback is taste-based.** "It didn't grab me" gives you nothing to fix. Without named rules, nobody can tell you what to change.
- **Structure is re-invented every time.** Scene order, payoff, one clear CTA, safe zones, muted-playback text — all re-decided from scratch on every project.

Reelwright moves that work *before* the shoot:

| Stage | What Reelwright does |
| --- | --- |
| Plan | Scene-by-scene storyboard: beat, shot type, duration, on-screen text, voiceover, notes, transition, loop point |
| Diagnose | Hook score 0–100 from nine named rules, with evidence strings and partial credit |
| Fix | Suggestions and structural hook patterns (no stock copy, ever) |
| Package | Title / caption / tag / description scaffolds generated from your own storyboard |
| Verify | Pre-publish checklist where automatic checks only turn green when the work actually exists |
| Hand off | Markdown storyboard + JSON data export |

Everything runs locally against your own Postgres. There is no third-party call anywhere in the request path.

## 2. Who it is for

| User | Job to be done | What they get |
| --- | --- | --- |
| Solo creators (1–3 reels/week) | A repeatable plan and an honest hook critique | Storyboard template + rule-by-rule score |
| Educators and small businesses | Explain a process clearly, in order, that works muted | Beat coverage, on-screen text checks, safe-zone reminder |
| Editors and production assistants | Hand off a shoot without a meeting | Markdown storyboard with durations, shot types, notes |

**Not a target user:** teams needing multi-user review, brand governance, or analytics dashboards. Deliberately out of scope.

## 3. Feature list: MVP vs later

### In the MVP (implemented in this repository)

- Project dashboard, five-scene starter storyboard, inline project settings
- Scene editor: beat (`hook | context | value | payoff | cta`), nine shot types, duration slider, on-screen text with a 40-character reading budget, voiceover, B-roll notes, transition, loop-point flag
- Timeline with beat-coverage percentages and pacing warnings (hook too long, no payoff, thin value, flash frames, missing loop point, multiple CTAs)
- **Hook score**: 9 weighted rules / 100 points, partial credit, evidence strings, visible deductions
- Suggestion engine: one actionable fix per failing rule plus structural rewrite patterns
- Title / caption / hashtag / description scaffolds derived from the storyboard, with a "chosen" flag per kind
- Pre-publish checklist: 12 automatic checks recomputed from data + 7 manual decisions with notes
- Markdown and JSON export, append-only hook revision history
- Health endpoint for container/orchestrator checks

### Deferred (with the reason)

| Feature | Why it is not in the MVP |
| --- | --- |
| Drag-and-drop reordering | Up/down buttons already work; polish is cheap once the model is proven |
| Auth / multi-device | MVP is a single-user, localhost-first tool |
| Storyboard template library | Needs real usage data before deciding what to template |
| Model-backed copywriting | Would introduce an API key, a cost, and a licence question |
| Auto-editing / rendering | Different product, different risk profile |
| Publishing or analytics | Requires platform credentials — permanently out of scope |

## 4. Quick start

```bash
# 1. Requirements: Node 20+, PostgreSQL 14+
git clone <your-fork> reelwright && cd reelwright
npm install

# 2. Configure the only required variable
echo 'DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/app_db' > .env

# 3. Create the tables (no migration files needed for the MVP)
npx drizzle-kit push

# 4. Run
npm run dev            # http://localhost:3000
npm run build && npm start   # production
npm run typecheck            # tsc --noEmit
npx vitest run               # engine tests
```

Environment variables:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Postgres connection string |
| `PORT` | no | Passed through to the Node host |

There are no secrets, tokens, or third-party keys anywhere in the codebase — by design. If you add one, put it behind `process.env` in a route handler and document it here.

## 5. Tech stack

Chosen so one developer can hold the whole system in their head:

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16 App Router, React 19, TypeScript strict | One language end to end, file-based routing, typed server components |
| Styling | Tailwind CSS v4 | No component library to fight, no build config |
| Data | PostgreSQL + Drizzle ORM | Typed schema, `drizzle-kit push` for fast iteration |
| Scoring | Pure TypeScript, zero runtime deps | Runs unchanged in the browser, on the server, and in Vitest |
| Tests | Vitest | Same TS config, fast, no browser needed |
| Deploy | Any Node host or container | `DATABASE_URL` is the only requirement |

The scoring and checklist engines are **pure functions**. The studio UI recomputes them in the browser for instant feedback; the server recomputes them on save. One implementation, no drift, no client-supplied scores trusted anywhere.

## 6. Folder structure

```
reelwright/
├── src/
│   ├── app/
│   │   ├── page.tsx                  # dashboard: project list + create
│   │   ├── studio/[id]/page.tsx      # server component → StudioWorkspace
│   │   ├── docs/page.tsx             # in-app design doc
│   │   └── api/
│   │       ├── health/route.ts                  # GET  liveness + db ping
│   │       ├── projects/route.ts                # GET list, POST create
│   │       ├── projects/[id]/route.ts           # GET studio payload, PATCH, DELETE
│   │       ├── projects/[id]/scenes/route.ts    # POST append scene
│   │       ├── projects/[id]/hook/route.ts      # POST analyse / save hook revision
│   │       ├── projects/[id]/ideas/route.ts     # POST generate, PUT custom, PATCH select
│   │       ├── projects/[id]/checklist/route.ts # GET view, PATCH manual item
│   │       ├── projects/[id]/export/route.ts    # GET markdown | json
│   │       └── scenes/[id]/route.ts             # PATCH update/move, DELETE
│   ├── components/
│   │   ├── ScoreDial.tsx             # pure dial + rule breakdown (the reusable one)
│   │   ├── NewProjectForm.tsx
│   │   └── studio/
│   │       ├── StudioWorkspace.tsx   # tab shell, optimistic state, api client
│   │       ├── StoryboardTab.tsx     # timeline, beat coverage, scene cards
│   │       ├── HookLabTab.tsx        # live scoring + suggestions
│   │       ├── IdeasTab.tsx          # titles / captions / tags
│   │       ├── ChecklistTab.tsx      # auto + manual checks
│   │       ├── ProjectPanel.tsx      # settings, export, delete
│   │       └── types.ts              # StudioApi + TabProps
│   ├── db/
│   │   ├── index.ts                  # Drizzle client (node-postgres pool)
│   │   └── schema.ts                 # 5 tables, all cascade from projects
│   └── lib/
│       ├── hook/
│       │   ├── signals.ts            # pure text signals: tokens, lists, timing
│       │   ├── rules.ts              # the 9 weighted rules + deductions
│       │   ├── score.ts              # scoreHook() → HookReport, bands, suggestions
│       │   └── ideas.ts              # title / caption / tag scaffolds
│       ├── storyboard.ts             # beat coverage + pacing warnings
│       ├── checklist.ts              # auto + manual pre-publish checks
│       ├── export.ts                 # markdown + JSON hand-off
│       ├── presets.ts                # platforms, beats, shot types, hook patterns
│       ├── payload.ts                # StudioPayload client/server contract
│       ├── serialize.ts              # row → view mappers (JSON-safe)
│       └── studio.ts                 # the only module that touches the database
├── tests/                            # vitest: hook, storyboard, checklist, export
├── drizzle.config.json
└── README.md
```

**Dependency direction:** `app → components → lib ← db`. Nothing in `src/lib/hook/*` imports React, the database, or `fetch`.

## 7. Data model

Five tables, all cascading from `projects`. Dates are `timestamptz`; ids are UUIDs.

```
projects ─┬─ scenes          (ordered by order_index, server-owned)
          ├─ hook_analyses   (append-only revision history)
          ├─ title_ideas     (kind: title | caption | hashtag | description)
          └─ checklist_items (unique (project_id, key); only manual rows stored)
```

| Table | Columns | Notes |
| --- | --- | --- |
| `projects` | `id, name, topic, platform, goal, audience, target_duration_ms, status, notes, created_at, updated_at` | One row = one vertical reel. `status ∈ draft \| ready \| published` |
| `scenes` | `id, project_id, order_index, beat, heading, shot_type, duration_ms, on_screen_text, voiceover, broll_notes, transition, is_loop_point` | `duration_ms` is an integer so sliders stay exact; ordering changes go through the API |
| `hook_analyses` | `id, project_id, revision, score, verdict, spoken, on_screen_text, first_frame, report (jsonb)` | The full `HookReport` is stored so any past revision can be diffed later |
| `title_ideas` | `id, project_id, kind, body, rationale, pattern, selected` | One `selected = true` per kind, enforced in `selectIdea()` |
| `checklist_items` | `id, project_id, key, category, kind, label, done, note` | Automatic checks are **never** persisted — they are recomputed on read so they cannot go stale |

Intentionally absent in the MVP: users/auth, media files, comments, analytics, tags tables. Adding a `user_id` column to `projects` is the first auth step.

## 8. The hook score

`scoreHook(input, context)` → `HookReport`. Pure, deterministic, dependency-free.

```ts
import { scoreHook } from "@/lib/hook/score";

const report = scoreHook(
  {
    spoken: "You are doing cold brew the slow way.",
    onScreenText: "the 10-second fix",
    firstFrame: "hands pouring cold brew over ice, messy kitchen counter",
  },
  {
    platform: "reels",
    hookBudgetMs: 3000,
    goal: "watch_time",
    topic: "cold brew at home",
    hasPayoffScene: true,
    hasLoopPoint: false,
    sceneCount: 5,
  },
);

report.score;       // 0–100
report.band.label;  // "Weak" | "Fragile" | "Workable" | "Strong" | "Thumb-stopper"
report.rules;       // per-rule earned/weight, status, evidence[], tips[]
report.deductions;  // visible penalties with reasons
report.suggestions; // fixes + structural rewrites
report.metrics;     // spoken ms, read ms, budget, word count, avg word length
```

### Rules (weights sum to exactly 100)

| Rule | Points | Viewer question it answers | Signals used |
| --- | --- | --- | --- |
| Concrete promise | 16 | Is the promise specific enough to check? | digits, measurable vocabulary |
| Curiosity gap | 14 | Do I now own an unanswered question? | question mark, curiosity words, unresolved ending |
| Cost of scrolling | 12 | Does ignoring this cost me something? | stakes/loss vocabulary |
| Three-second budget | 12 | Can I hear *and* read it in time? | 2.6 words/s speech, 15 chars/s reading, vs platform budget |
| Direct address | 10 | Is this spoken to *me*? | second-person and inclusive pronouns |
| Visual anchor | 14 | Does frame one prove the words? | first-frame description, visual vocabulary, word overlap with the promise |
| Pattern interrupt | 8 | Did that break what I expected? | contrast vocabulary |
| Open loop to payoff | 8 | Will this actually be delivered later? | storyboard has a payoff scene, a loop point is marked |
| Readability | 6 | Did I understand it without a rewind? | average word length, jargon, over-long words |

### Deductions (always listed in the UI)

| Trigger | Points |
| --- | --- |
| Hashtag inside the hook | −5 |
| Link inside the hook | −5 |
| Overclaim ("insane", "guaranteed", …) with no number | −6 |
| Shouty capitalisation (> 40% uppercase) | −4 |
| Emoji clutter (> 3 emoji in on-screen text) | −4 |
| Repeated punctuation (`!!`, `??`) | −3 |
| On-screen text duplicates the voiceover word for word | −3 |

### Score bands

`≥ 90 Thumb-stopper · ≥ 75 Strong hook · ≥ 60 Workable · ≥ 40 Fragile · < 40 Weak`

### Two rules for changing the score

1. **Every point must be traceable.** A rule returns `evidence[]` and `tips[]`. If you cannot write the evidence string, it is not a rule yet.
2. **Bump `REPORT_VERSION`** in `src/lib/hook/score.ts` whenever weights change, and update the fixtures in `tests/`. Stored reports stay comparable only if versions are honest.

## 9. Storyboard analysis

`analyzeStoryboard(project, scenes)` (in `src/lib/storyboard.ts`) returns beat coverage, runtime deltas and warnings:

- Scene 1 is not marked as the hook
- Scene 1 exceeds the platform hook budget
- No payoff scene (the hook's promise is never delivered)
- Value beat below 35% of runtime
- No CTA, or more than one CTA
- Any scene over 9 s, or under 0.7 s
- Scenes with neither on-screen text nor a voiceover line
- No loop point marked
- Runtime outside the platform sweet spot

Beat shares are guidance, not law: `hook 5–12%`, `context 10–25%`, `value 40–60%`, `payoff 12–25%`, `cta 3–10%`.

## 10. Title, caption and tag scaffolds

`generateIdeas({ name, topic, audience, goal, platform, scenes, totalMs })` returns titles, captions, hashtags and a chapter-style description built from your own scene headings. Every template is a **structure with a placeholder** (for example `{topic}`), never stock copy. Templates are goal-filtered: a "watch-through" project gets list and time-box shapes, a "clicks" project gets cost framing.

The generator's job is to give you a shape to argue with. If you publish a template's output without editing it, it will read as generic — that is expected and stated in the UI.

## 11. Pre-publish checklist

Two kinds of item, one rule: **automatic checks cannot be hand-ticked.**

- **Automatic (12)** — recomputed from project + scenes + hook report on every read: hook inside budget, hook score ≥ 70, first frame described, payoff present, value share 35–70%, exactly one CTA, no scene over 9 s, runtime in the sweet spot, on-screen text on every value scene, voiceover written for spoken scenes, title chosen, caption chosen.
- **Manual (7)** — stored in the DB with an optional note: safe zones, loudness check, export settings, music/footage/font rights, consent from anyone recognisable, every hook claim is true, project files backed up.

`evaluateChecklist()` returns `{ items, counts, progress, readyToPublish }`, where `readyToPublish` is `fail === 0 && todo === 0`.

## 12. HTTP API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness + `select 1` |
| `GET` | `/api/projects` | Project list with scene counts and total runtime |
| `POST` | `/api/projects` | Create project, seed 5 scenes + manual checklist rows |
| `GET` | `/api/projects/:id` | Full studio payload (project, scenes, analysis, checklist, ideas, hook history) |
| `PATCH` | `/api/projects/:id` | Update project fields |
| `DELETE` | `/api/projects/:id` | Cascade delete |
| `POST` | `/api/projects/:id/scenes` | Append a scene |
| `PATCH` | `/api/scenes/:id` | Update fields, or `{ "move": "up" \| "down" }` |
| `DELETE` | `/api/scenes/:id` | Delete and reindex |
| `POST` | `/api/projects/:id/hook` | `{ spoken, onScreenText, firstFrame, save? }` → server-computed report |
| `POST` | `/api/projects/:id/ideas` | Regenerate scaffolds (keeps selected ones) |
| `PUT` | `/api/projects/:id/ideas` | Store a creator-written title/caption |
| `PATCH` | `/api/projects/:id/ideas` | Mark one idea as chosen for its kind |
| `GET` | `/api/projects/:id/checklist` | Checklist view with counts |
| `PATCH` | `/api/projects/:id/checklist` | Toggle a manual item / save its note |
| `GET` | `/api/projects/:id/export?format=markdown\|json` | Download the hand-off file |

The hook route always recomputes the score server-side. A client cannot store an inflated report.

## 13. Core code skeleton

Two files to read first. Everything else is plumbing around them.

### `src/lib/hook/rules.ts` — one rule, in full

```ts
{
  id: "economy",
  label: "Three-second budget",
  weight: 12,
  question: "Can the hook be spoken and read inside the platform budget?",
  evaluate: (input, ctx) => {
    const spokenMs = speechDurationMs(input.spoken);          // 2.6 words / second
    const readMs = readingDurationMs(input.onScreenText);     // 15 chars / second
    const usedMs = Math.max(spokenMs, readMs);                // channels run in parallel
    const ratio =
      usedMs <= ctx.hookBudgetMs * 0.75 ? 1 :
      usedMs <= ctx.hookBudgetMs         ? 0.8 :
      usedMs <= ctx.hookBudgetMs * 1.4   ? 0.5 : 0.15;

    return {
      earned: Math.round(ratio * 12),
      status: ratio >= 0.8 ? "pass" : ratio >= 0.5 ? "partial" : "fail",
      evidence: [
        `spoken ≈ ${(spokenMs / 1000).toFixed(1)}s`,
        `on-screen read ≈ ${(readMs / 1000).toFixed(1)}s`,
        `budget ${(ctx.hookBudgetMs / 1000).toFixed(1)}s`,
      ],
      tips: ["Cut to ≤ 12 spoken words, ≤ 40 characters on screen."],
    };
  },
}
```

### `src/components/ScoreDial.tsx` — pure, presentational, reusable

```tsx
// numbers in, pixels out: no fetch, no state, no store
<ScoreDial
  score={report.score}
  bandLabel={report.band.label}
  bandDetail={report.band.detail}
  deductionTotal={report.deductionTotal}
/>
<RuleBreakdown rules={report.rules} deductions={report.deductions} />
```

Because `ScoreDial` never touches the data layer, it can be reused in a docs page, a CLI table, or an export preview without dragging the database client into the bundle.

## 14. Extending Reelwright

**Add a hook rule** — `src/lib/hook/rules.ts`

1. Add an entry to `HOOK_RULES` with `id`, `label`, `weight`, `question`, `evaluate`.
2. Keep the total at 100: reduce another weight or add a matching deduction.
3. Add a `FIXES[rule.id]` entry in `score.ts` so the suggestion engine can explain it.
4. Add a fixture to `tests/hook-score.test.ts` proving 0 points when the signal is absent and full points when it is present.

**Add an automatic checklist item** — `src/lib/checklist.ts`

```ts
{
  key: "hook-single-sentence",
  label: "The hook is one sentence",
  category: "hook",
  kind: "auto",
  evaluate: ({ scenes }) => {
    const first = [...scenes].sort((a, b) => a.orderIndex - b.orderIndex)[0];
    const sentences = (first?.voiceover ?? "").split(/[.!?]/).filter((s) => s.trim().length > 1);
    return {
      state: sentences.length <= 1 ? "pass" : "fail",
      detail: `${sentences.length} sentence(s) in the hook line`,
    };
  },
}
```

**Add a platform preset** — `src/lib/presets.ts`: aspect ratio, max duration, sweet-spot range, hook budget, title/caption limits, safe-zone note. Every engine reads from this file, so new presets need no logic changes.

**Add a shot type** — `src/lib/presets.ts`: label, hint, and `wordsPerSecond` (used to warn when a scripted line is too long for the shot).

**Add a hook pattern** — `src/lib/presets.ts`: `key`, `label`, `structure`, `template` (with `{topic}` / `{outcome}` placeholders), `worksBecause`, `bestFor` (goal keys). Original structures only.

**Localise the heuristics** — the word lists and pacing constants live in `src/lib/hook/signals.ts`. Ship a per-language signal file rather than editing the engine; that keeps `scoreHook()` signature-stable.

## 15. MVP roadmap

**MVP — shipped here**
Dashboard · scene editor · timeline + beat coverage · pacing warnings · hook score with evidence · deductions · suggestion engine · hook patterns · title/caption/tag/description scaffolds · pre-publish checklist (auto + manual) · markdown/JSON export · revision history · health endpoint.

**v0.2 — small, high-leverage**
Drag-and-drop reordering · whole-project JSON import/export for backup and sharing · read-only share link · per-platform rubric files (YAML) so creators can fork the scoring · golden-file report snapshots.

**v0.3 — collaboration and reuse**
Lightweight auth for multi-device use · reusable storyboard templates (process reel, before/after, story + lesson) · shoot-day punch list grouped by location · optional local speech-timing check (self-hosted Whisper, still no cloud keys).

**Later / out of scope**
Auto-editing or rendering · publishing to platforms · reading platform analytics · model-backed copywriting · team review, brand kits, asset libraries.

## 16. Tests

Run with `npx vitest run`. Tests import only the pure engines, so they need no database.

| File | Cases |
| --- | --- |
| `tests/hook-score.test.ts` | purity (same input → same report), empty hook scores 0, per-rule zero/full credit, budget cap at 0.5, duplicate-channel deduction, hashtag deduction, score never exceeds 100, `bandFor()` boundaries |
| `tests/storyboard.test.ts` | coverage percentages sum to 100, missing payoff warning, over-budget hook warning, blocking warning for an empty storyboard, long-scene warning |
| `tests/checklist.test.ts` | auto checks fail with no report, auto checks pass with report ≥ 70 and chosen title/caption, manual checks never auto-complete, `readyToPublish` gating |
| `tests/ideas.test.ts` | at least one idea per kind, no empty subjects, selected ideas survive regeneration |
| `tests/export.test.ts` | markdown contains every scene and the chosen title, JSON round-trips, pipes are escaped inside table cells |

Integration tests worth adding once the data layer is stable (require Postgres):

- `POST /api/projects` seeds exactly 5 scenes and the manual checklist rows
- `PATCH /api/scenes/:id` clamps duration to 300–60000 ms
- `POST /api/projects/:id/hook` ignores any client-supplied score
- moving two scenes swaps `order_index` exactly
- `GET /api/projects/:id/export?format=json` round-trips through `JSON.parse`

## 17. Risks and limitations

| Risk | Reality check / mitigation |
| --- | --- |
| **The score is a heuristic, not a prediction** | Signals are lexical. Sarcasm, visual punchlines, and non-verbal hooks can score low and perform well. The UI says "writing checklist", never "predicted views". |
| **English-only in v1** | Word lists, 15 chars/s reading and 2.6 words/s speech are English-tuned. Localisation means per-language signal files, not an engine rewrite. |
| **Rubric gaming** | Any public rubric invites keyword stuffing. Deductions and visible evidence strings make a stuffed hook look hollow. |
| **No auth in the MVP** | Anyone with the URL can read and edit. Fine on localhost or a private network; auth is the first v0.3 item. |
| **Suggestion quality ceiling** | Templates are structural on purpose and will read as generic if published unedited. |
| **Timing maths is approximate** | Words-per-second and characters-per-second are averages across speakers. Use them to trim, not as a stopwatch. |
| **Rule weights are a product decision** | Changes must bump `REPORT_VERSION` and update fixtures, or stored reports become incomparable. |
| **Single-writer model** | Two browser tabs editing the same scene will last-write-win. Acceptable for a solo tool; document it, do not hide it. |

## 18. Contributing and licence

- **Licence:** MIT. No CLA.
- **Good first issues:** a new hook rule, a new platform preset, a new checklist item with an evaluator, a new shot type.
- **House rules:**
  - Engines stay pure: no `fetch`, no database, no clock inside `src/lib/hook/**`.
  - Every new rule or checklist item ships with a test.
  - No API keys, no paid services, no telemetry — PRs adding them will be declined.
  - Never commit real channel data, screenshots of private accounts, or copyrighted scripts. Fixtures must be invented.
  - Accessibility is not optional: every interactive element needs a label, and colour is never the only signal.

---

*Reelwright — plan it before you shoot it.*

> Built with AI assistance via Arena, maintained by empirebyyuvi.
