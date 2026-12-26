import Link from "next/link";
import { HOOK_RULES, HOOK_RULE_WEIGHT_TOTAL } from "@/lib/hook/rules";
import { BANDS } from "@/lib/hook/score";
import { HOOK_PATTERNS, PLATFORMS } from "@/lib/presets";
import { CHECKLIST } from "@/lib/checklist";

export const metadata = {
  title: "Reelwright — design doc, roadmap and limits",
};

const FOLDER_TREE = `reelwright/
├── src/
│   ├── app/
│   │   ├── page.tsx                  # dashboard: project list + create
│   │   ├── studio/[id]/page.tsx      # server component → StudioWorkspace
│   │   ├── docs/page.tsx             # this page (the design doc)
│   │   └── api/
│   │       ├── health/route.ts               # GET  liveness + db ping
│   │       ├── projects/route.ts             # GET list, POST create
│   │       ├── projects/[id]/route.ts        # GET studio payload, PATCH, DELETE
│   │       ├── projects/[id]/scenes/route.ts # POST append scene
│   │       ├── projects/[id]/hook/route.ts   # POST analyse / save hook revision
│   │       ├── projects/[id]/ideas/route.ts  # POST generate, PUT custom, PATCH select
│   │       ├── projects/[id]/checklist/route.ts # GET view, PATCH manual item
│   │       ├── projects/[id]/export/route.ts    # GET markdown | json
│   │       └── scenes/[id]/route.ts          # PATCH update/move, DELETE
│   ├── components/
│   │   ├── ScoreDial.tsx             # pure dial + rule breakdown (reusable)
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
│   │   └── schema.ts                 # projects, scenes, hook_analyses, ...
│   └── lib/
│       ├── hook/
│       │   ├── signals.ts            # pure text signals (tokens, lists, timing)
│       │   ├── rules.ts              # the 9 weighted rules + deductions
│       │   ├── score.ts              # scoreHook() → HookReport, bands, suggestions
│       │   └── ideas.ts              # title / caption / tag scaffolds
│       ├── storyboard.ts             # beat coverage, pacing warnings
│       ├── checklist.ts              # auto + manual pre-publish checks
│       ├── export.ts                 # markdown + json hand-off
│       ├── presets.ts                # platforms, beats, shot types, hook patterns
│       ├── payload.ts                # StudioPayload (client/server contract)
│       ├── serialize.ts              # row → view mappers
│       └── studio.ts                 # all database access (server only)
├── tests/                            # vitest: scoring, storyboard, checklist, export
├── drizzle.config.json
└── README.md`;

const ROADMAP = [
  {
    milestone: "MVP — shipped in this repo",
    items: [
      "Project dashboard with 5-scene starter storyboard",
      "Scene-by-scene editor: beat, shot type, duration, on-screen text, voiceover, notes, transition, loop point",
      "Timeline with beat-coverage percentages and pacing warnings",
      "Hook score (9 weighted rules, 100 points) with rule-by-rule evidence and tips",
      "Visible deductions (hashtags, links, shouting, emoji clutter, overclaims, duplicated channels)",
      "Title / caption / tag / description scaffolds generated from the storyboard",
      "Pre-publish checklist: 12 automatic checks + 7 manual decisions",
      "Markdown and JSON export, hook revision history",
    ],
  },
  {
    milestone: "v0.2 — small, high-leverage",
    items: [
      "Drag-and-drop scene reordering (server already owns ordering)",
      "Import/export a whole project as JSON for backup and sharing",
      "Shareable read-only storyboard link",
      "Per-platform rule tuning files (YAML) so creators can fork the rubric",
      "Golden-file tests: snapshot a report for a set of fixture hooks",
    ],
  },
  {
    milestone: "v0.3 — collaboration & reuse",
    items: [
      "Lightweight auth (single-user passcode or OAuth) for multi-device use",
      "Reusable storyboard templates ('process reel', 'before/after', 'story + lesson')",
      "Punch list per shoot day, grouped by location",
      "Optional self-hosted speech-timing check using local Whisper — no cloud keys",
    ],
  },
  {
    milestone: "Later / explicitly out of scope for MVP",
    items: [
      "Auto-editing or rendering video (Reelwright plans; it does not edit)",
      "Publishing to any platform or reading platform analytics",
      "Model-backed copywriting (kept out so the tool stays free and offline)",
      "Team/comment features, brand kits, asset libraries",
    ],
  },
];

const TESTS = [
  {
    file: "tests/hook-score.test.ts",
    cases: [
      "scoreHook is pure: identical input and context produce an identical report",
      "an empty hook scores 0 and returns no crash",
      "each rule awards exactly 0 when its signal is absent",
      "a hook with a number plus a measurable word earns the full concrete-promise weight",
      "on-screen text longer than the budget caps the economy rule at 0.5",
      "duplicate spoken/on-screen text triggers the duplicate-channels deduction",
      "a hashtag in the hook triggers the hashtag deduction",
      "total earned points never exceed 100 even with every rule passing plus deductions",
      "bandFor() returns the documented band for each boundary score",
    ],
  },
  {
    file: "tests/storyboard.test.ts",
    cases: [
      "beat coverage percentages sum to 100 for a non-empty storyboard",
      "a storyboard without a payoff scene produces the no-payoff warning",
      "scene 1 longer than the hook budget produces the hook-too-long warning",
      "empty storyboard produces a blocking warning",
      "a 9-second scene produces the scene-too-long warning",
    ],
  },
  {
    file: "tests/checklist.test.ts",
    cases: [
      "auto checks fail when there is no report and no selected title",
      "auto checks pass once a report ≥ 70 and a selected title/caption exist",
      "manual checks stay 'todo' until toggled and never auto-complete",
      "readyToPublish is true only when fail = 0 and todo = 0",
    ],
  },
  {
    file: "tests/ideas.test.ts",
    cases: [
      "generateIdeas returns at least one title, caption, tag set and description",
      "templates never emit an empty subject (falls back to the project name)",
      "selected ideas are preserved when ideas are regenerated",
    ],
  },
  {
    file: "tests/export.test.ts",
    cases: [
      "markdown export contains every scene row and the chosen title",
      "json export round-trips through JSON.parse without losing scenes",
      "markdown escapes pipes inside table cells",
    ],
  },
  {
    file: "tests/api.test.ts (integration, needs Postgres)",
    cases: [
      "POST /api/projects seeds 5 scenes and the manual checklist rows",
      "PATCH /api/scenes/:id clamps duration to 300–60000 ms",
      "POST /api/projects/:id/hook never trusts a client-supplied score",
      "GET /api/projects/:id/export?format=json returns application/json",
    ],
  },
];

const RISKS = [
  {
    title: "The hook score is a heuristic, not a prediction",
    detail:
      "Signals are lexical. Sarcasm, accents, visual punchlines and non-English scripts can score badly while performing well. The UI must keep saying 'writing checklist', never 'predicted views'.",
  },
  {
    title: "English-only heuristics in v1",
    detail:
      "Word lists, reading speed (15 chars/s) and speech pace (2.6 words/s) are tuned for English. Localisation means shipping per-language signal files, not changing the engine.",
  },
  {
    title: "Score gaming",
    detail:
      "Any public rubric invites keyword stuffing. Deductions exist for that, and the report shows evidence strings so a stuffed hook is visibly hollow.",
  },
  {
    title: "Single-user, no auth in MVP",
    detail:
      "Anyone with the URL can read and edit a project. Fine for localhost and self-hosting on a private network; the first auth milestone exists for that reason.",
  },
  {
    title: "Suggestion quality ceiling",
    detail:
      "Templates are structural on purpose. They will read as generic unless the creator edits them — which is the intended workflow, but it should be stated in the UI.",
  },
  {
    title: "Timing maths is approximate",
    detail:
      "Words-per-second and characters-per-second are averages. Real pace varies with delivery; the numbers are guidance for trimming, not a stopwatch.",
  },
  {
    title: "Maintenance surface",
    detail:
      "Rule weights are a product decision. Changes must bump REPORT_VERSION so stored reports stay comparable, and every weight change needs a test fixture update.",
  },
];

export default function DocsPage() {
  return (
    <div className="space-y-10">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">Design doc</p>
        <h1 className="mt-3 text-[clamp(1.8rem,3.6vw,2.6rem)] font-semibold tracking-tight">
          Reelwright: an open-source planning studio for vertical story reels
        </h1>
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-slate-300">
          This page is the living version of the project brief. The same content, in repository form, lives in{" "}
          <code className="rounded bg-white/5 px-1.5 py-0.5 text-[13px]">README.md</code>. Everything here is
          original and generic: no channel data, no copied scripts, no API keys, no paid services.
        </p>
      </header>

      <Section title="1. Problem" id="problem">
        <p>
          Short vertical video is decided in the first three seconds, but the planning tools creators actually use
          are notes apps and spreadsheets. That means three recurring failures:
        </p>
        <ul className="mt-3 space-y-2 text-[14px] text-slate-300">
          <li>• The hook is written after the footage exists, when it is too late to restructure.</li>
          <li>• Nobody can say <em>why</em> a hook feels weak, so feedback becomes taste-based.</li>
          <li>• Structural work (scene order, payoff, single CTA, safe zones) is re-decided from scratch every time.</li>
        </ul>
        <p className="mt-3">
          Reelwright moves that work before the shoot: plan the scenes, score the hook against rules you can read,
          and clear a checklist that verifies the work exists rather than asking you to remember it.
        </p>
      </Section>

      <Section title="2. Target users" id="users">
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            {
              who: "Solo creators (1–3 reels/week)",
              need: "A repeatable plan and an honest hook critique without posting and guessing.",
            },
            {
              who: "Educators & small businesses",
              need: "Explain a process clearly, in order, with on-screen text that survives muted playback.",
            },
            {
              who: "Editors & production assistants",
              need: "A storyboard they can hand off, with durations, shot types and notes in one place.",
            },
          ].map((card) => (
            <div key={card.who} className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
              <p className="text-sm font-semibold text-slate-100">{card.who}</p>
              <p className="mt-1.5 text-[13px] text-slate-400">{card.need}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-slate-400">
          Explicitly not a target user: teams that need multi-user review, brand governance, or analytics. That is a
          different product and it is deliberately out of MVP scope.
        </p>
      </Section>

      <Section title="3. Feature list — MVP vs later" id="features">
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-emerald-400/25 bg-emerald-400/[0.05] p-4">
            <p className="text-sm font-semibold text-emerald-200">In the MVP (built here)</p>
            <ul className="mt-2 space-y-1.5 text-[13px] text-slate-300">
              {ROADMAP[0].items.map((item) => (
                <li key={item}>✓ {item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
            <p className="text-sm font-semibold text-slate-200">Deferred, with the reason</p>
            <ul className="mt-2 space-y-1.5 text-[13px] text-slate-400">
              <li>• Drag-and-drop ordering — buttons already work, polish is cheap later</li>
              <li>• Auth / multi-device — MVP is a local, single-user tool</li>
              <li>• Templates library — needs real usage data to know what to template</li>
              <li>• Model-backed copywriting — would add a key, a cost, and a licence question</li>
              <li>• Auto-editing / rendering — a different product with a different risk profile</li>
              <li>• Publishing & analytics — touches account credentials, permanently out of scope</li>
            </ul>
          </div>
        </div>
      </Section>

      <Section title="4. Tech stack" id="stack">
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { k: "Framework", v: "Next.js 16 (App Router) + React 19 + TypeScript" },
            { k: "Styling", v: "Tailwind CSS v4, no component library" },
            { k: "Data", v: "PostgreSQL + Drizzle ORM (typed schema, drizzle-kit push)" },
            { k: "Logic", v: "Pure TypeScript modules — no runtime dependencies in the scoring path" },
            { k: "Tests", v: "Vitest for the engines; optional integration tests against Postgres" },
            { k: "Deploy", v: "Any Node host; DATABASE_URL is the only required variable" },
          ].map((row) => (
            <div key={row.k} className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
              <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500">{row.k}</p>
              <p className="mt-1 text-[13px] text-slate-200">{row.v}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-slate-400">
          Chosen for a solo developer: one language end to end, one deploy target, and scoring logic that runs
          unchanged in the browser, on the server, and in a test runner.
        </p>
      </Section>

      <Section title="5. Folder structure" id="structure">
        <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-slate-950/80 p-4 text-[11.5px] leading-relaxed text-slate-300">
          {FOLDER_TREE}
        </pre>
      </Section>

      <Section title="6. Data model" id="data-model">
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[13px]">
            <thead className="text-slate-500">
              <tr>
                <th className="pb-2">Table</th>
                <th className="pb-2">Key columns</th>
                <th className="pb-2">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              {[
                ["projects", "id, name, topic, platform, goal, audience, target_duration_ms, status, notes", "One row = one vertical reel"],
                ["scenes", "id, project_id→projects, order_index, beat, heading, shot_type, duration_ms, on_screen_text, voiceover, broll_notes, transition, is_loop_point", "Ordering owned by the server; cascade delete"],
                ["hook_analyses", "id, project_id, revision, score, verdict, spoken, on_screen_text, first_frame, report(jsonb)", "Append-only history, never overwritten"],
                ["title_ideas", "id, project_id, kind, body, rationale, pattern, selected", "kind ∈ title | caption | hashtag | description"],
                ["checklist_items", "id, project_id, key (unique per project), category, kind, label, done, note", "Only manual rows are stored; auto rows are recomputed"],
              ].map(([table, columns, note]) => (
                <tr key={table}>
                  <td className="py-2 pr-4 font-mono text-[12px] text-sky-200">{table}</td>
                  <td className="py-2 pr-4 text-[12px] text-slate-400">{columns}</td>
                  <td className="py-2 text-[12px] text-slate-500">{note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="7. Hook score — the transparent rules" id="scoring">
        <p className="mt-1 text-[14px] text-slate-300">
          {HOOK_RULES.length} rules, {HOOK_RULE_WEIGHT_TOTAL} points, plus visible deductions. The engine is{" "}
          <code className="rounded bg-white/5 px-1.5 py-0.5 text-[12px]">scoreHook(input, context)</code> in{" "}
          <code className="rounded bg-white/5 px-1.5 py-0.5 text-[12px]">src/lib/hook/score.ts</code> — pure,
          deterministic, and dependency-free.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[620px] text-left text-[13px]">
            <thead className="text-slate-500">
              <tr>
                <th className="pb-2">Rule</th>
                <th className="pb-2">Points</th>
                <th className="pb-2">Viewer question it answers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              {HOOK_RULES.map((rule) => (
                <tr key={rule.id}>
                  <td className="py-2 pr-4 font-medium">{rule.label}</td>
                  <td className="py-2 pr-4 tabular-nums text-sky-200">{rule.weight}</td>
                  <td className="py-2 text-slate-400">{rule.question}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {BANDS.map((band) => (
            <span key={band.key} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[12px] text-slate-300">
              ≥ {band.min} · {band.label}
            </span>
          ))}
        </div>
        <p className="mt-3 text-[13px] text-slate-400">
          Deductions (listed in the UI, never hidden): hashtag or link inside the hook −5, shouty caps −4, emoji
          clutter −4, repeated punctuation −3, overclaim with no number −6, duplicated voiceover/on-screen text −3.
        </p>
      </Section>

      <Section title="8. Hook patterns library" id="patterns">
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {HOOK_PATTERNS.map((pattern) => (
            <div key={pattern.key} className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
              <p className="text-sm font-semibold text-slate-100">{pattern.label}</p>
              <p className="text-[11px] text-slate-500">{pattern.structure}</p>
              <p className="mt-2 text-[12.5px] text-slate-300">{pattern.template}</p>
              <p className="mt-1.5 text-[11px] text-slate-500">{pattern.worksBecause}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-slate-500">
          Each pattern is a structure with a <code className="rounded bg-white/5 px-1">{"{topic}"}</code> placeholder —
          the studio fills it with the creator&apos;s own words and never with stock copy.
        </p>
      </Section>

      <Section title="9. Platform presets" id="platforms">
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[13px]">
            <thead className="text-slate-500">
              <tr>
                <th className="pb-2">Preset</th>
                <th className="pb-2">Aspect</th>
                <th className="pb-2">Sweet spot</th>
                <th className="pb-2">Hook budget</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-slate-300">
              {PLATFORMS.map((platform) => (
                <tr key={platform.key}>
                  <td className="py-2 pr-4">{platform.label}</td>
                  <td className="py-2 pr-4">{platform.aspectRatio}</td>
                  <td className="py-2 pr-4">
                    {platform.sweetSpotMs[0] / 1000}–{platform.sweetSpotMs[1] / 1000}s
                  </td>
                  <td className="py-2">{platform.hookBudgetMs / 1000}s</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="10. Pre-publish checklist" id="checklist">
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
            <p className="text-sm font-semibold text-sky-200">
              Automatic ({CHECKLIST.filter((c) => c.kind === "auto").length})
            </p>
            <ul className="mt-2 space-y-1 text-[13px] text-slate-400">
              {CHECKLIST.filter((c) => c.kind === "auto").map((item) => (
                <li key={item.key}>• {item.label}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
            <p className="text-sm font-semibold text-amber-200">
              Manual ({CHECKLIST.filter((c) => c.kind === "manual").length})
            </p>
            <ul className="mt-2 space-y-1 text-[13px] text-slate-400">
              {CHECKLIST.filter((c) => c.kind === "manual").map((item) => (
                <li key={item.key}>• {item.label}</li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section title="11. MVP roadmap" id="roadmap">
        <div className="mt-3 space-y-4">
          {ROADMAP.map((stage, index) => (
            <div key={stage.milestone} className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
              <p className="text-sm font-semibold text-slate-100">
                {index + 1}. {stage.milestone}
              </p>
              <ul className="mt-2 space-y-1 text-[13px] text-slate-400">
                {stage.items.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section title="12. Tests to write" id="tests">
        <div className="mt-3 space-y-3">
          {TESTS.map((group) => (
            <div key={group.file} className="rounded-xl border border-white/10 bg-slate-900/50 p-4">
              <p className="font-mono text-[12px] text-emerald-200">{group.file}</p>
              <ul className="mt-2 space-y-1 text-[13px] text-slate-400">
                {group.cases.map((item) => (
                  <li key={item}>• {item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </Section>

      <Section title="13. Risks & limitations" id="risks">
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {RISKS.map((risk) => (
            <div key={risk.title} className="rounded-xl border border-amber-400/20 bg-amber-400/[0.05] p-4">
              <p className="text-sm font-semibold text-amber-100">{risk.title}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-amber-50/70">{risk.detail}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section title="14. Contributing & licence" id="contributing">
        <ul className="mt-2 space-y-1.5 text-[14px] text-slate-300">
          <li>• MIT licensed. No CLA, no Contributor License Agreement.</li>
          <li>• Good first issues: a new hook rule, a new platform preset, a new checklist item with an evaluator.</li>
          <li>• Rule weight changes must bump <code className="rounded bg-white/5 px-1.5">REPORT_VERSION</code> and update fixtures.</li>
          <li>• Never commit real channel data, screenshots of private accounts, or copyrighted scripts.</li>
          <li>• Engines stay pure: no <code className="rounded bg-white/5 px-1.5">fetch</code>, no DB, no clock inside <code className="rounded bg-white/5 px-1.5">src/lib/hook</code>.</li>
        </ul>
        <p className="mt-4 text-[13px] text-slate-400">
          Ready to build something? Open the{" "}
          <Link href="/" className="text-sky-300 hover:underline">
            dashboard
          </Link>{" "}
          and create a project — the studio starts with a five-scene skeleton.
        </p>
      </Section>
    </div>
  );
}

function Section({ title, id, children }: { title: string; id: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="border-b border-white/10 pb-2 text-lg font-semibold tracking-tight text-slate-100">{title}</h2>
      <div className="mt-3 text-[14px] leading-relaxed text-slate-300">{children}</div>
    </section>
  );
}
