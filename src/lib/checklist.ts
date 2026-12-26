/**
 * Pre-publish checklist.
 *
 * Two kinds of item:
 *  - `auto`   → recomputed from project + scenes + hook report on every read.
 *               These cannot be hand-ticked; they turn green when the work exists.
 *  - `manual` → a human decision (audio, permissions, backups) stored in the DB.
 */
import { platformSpec } from "@/lib/presets";
import type { HookReport } from "@/lib/hook/score";
import type { ChecklistItemView, ProjectLike, SceneLike, TitleIdeaView } from "@/lib/serialize";
import { analyzeStoryboard, type StoryboardAnalysis } from "@/lib/storyboard";

export type ChecklistCategory = "hook" | "story" | "audio" | "caption" | "technical" | "accessibility";

export type AutoContext = {
  project: ProjectLike;
  scenes: SceneLike[];
  analysis: StoryboardAnalysis;
  report: HookReport | null;
  titles: TitleIdeaView[];
};

type AutoResult = { state: "pass" | "fail"; detail: string };

type ChecklistDef = {
  key: string;
  label: string;
  category: ChecklistCategory;
  kind: "auto" | "manual";
  evaluate?: (ctx: AutoContext) => AutoResult;
};

const hasSelected = (titles: TitleIdeaView[], kind: string) =>
  titles.some((t) => t.kind === kind && t.selected);

export const CHECKLIST: ChecklistDef[] = [
  {
    key: "hook-budget",
    label: "Hook fits the platform time budget",
    category: "hook",
    kind: "auto",
    evaluate: ({ report }) =>
      !report
        ? { state: "fail", detail: "Run the Hook Lab once to measure this." }
        : report.metrics.usedMs <= report.metrics.budgetMs
          ? { state: "pass", detail: `Uses ${(report.metrics.usedMs / 1000).toFixed(1)}s of ${(report.metrics.budgetMs / 1000).toFixed(1)}s.` }
          : { state: "fail", detail: `Over budget by ${((report.metrics.usedMs - report.metrics.budgetMs) / 1000).toFixed(1)}s.` },
  },
  {
    key: "hook-score",
    label: "Hook score is at least 70",
    category: "hook",
    kind: "auto",
    evaluate: ({ report }) =>
      !report
        ? { state: "fail", detail: "No hook analysis saved yet." }
        : report.score >= 70
          ? { state: "pass", detail: `Score ${report.score} (${report.band.label}).` }
          : { state: "fail", detail: `Score ${report.score} (${report.band.label}). Fix the failing rules first.` },
  },
  {
    key: "hook-first-frame",
    label: "First frame is described and matches the promise",
    category: "hook",
    kind: "auto",
    evaluate: ({ report }) => {
      if (!report) return { state: "fail", detail: "No hook analysis saved yet." };
      const rule = report.rules.find((r) => r.id === "visual-anchor");
      return rule && rule.status === "pass"
        ? { state: "pass", detail: rule.evidence[0] ?? "Frame described." }
        : { state: "fail", detail: "Describe frame one in the Hook Lab (object + setting + state)." };
    },
  },
  {
    key: "story-payoff",
    label: "The hook's promise is paid off in the storyboard",
    category: "story",
    kind: "auto",
    evaluate: ({ analysis }) =>
      analysis.coverage.find((c) => c.key === "payoff")?.present
        ? { state: "pass", detail: "Payoff scene present." }
        : { state: "fail", detail: "Add a payoff scene that closes the hook." },
  },
  {
    key: "story-value-share",
    label: "Value occupies 35–70% of the runtime",
    category: "story",
    kind: "auto",
    evaluate: ({ analysis }) => {
      const share = analysis.coverage.find((c) => c.key === "value")?.share ?? 0;
      return share >= 35 && share <= 70
        ? { state: "pass", detail: `Value is ${share}% of the runtime.` }
        : { state: "fail", detail: `Value is ${share}% of the runtime.` };
    },
  },
  {
    key: "story-single-cta",
    label: "Exactly one CTA scene",
    category: "story",
    kind: "auto",
    evaluate: ({ scenes }) => {
      const count = scenes.filter((s) => s.beat === "cta").length;
      return count === 1
        ? { state: "pass", detail: "One clear ask." }
        : { state: "fail", detail: `${count} CTA scene(s). Keep the single action you actually want.` };
    },
  },
  {
    key: "story-scene-length",
    label: "No scene runs longer than 9 seconds",
    category: "story",
    kind: "auto",
    evaluate: ({ analysis }) =>
      analysis.longestScene && analysis.longestScene.ms > 9000
        ? { state: "fail", detail: `Longest scene is ${(analysis.longestScene.ms / 1000).toFixed(1)}s — split it.` }
        : { state: "pass", detail: "Scene lengths look editable." },
  },
  {
    key: "story-runtime",
    label: "Runtime inside the platform sweet spot",
    category: "story",
    kind: "auto",
    evaluate: ({ project, analysis }) =>
      analysis.withinSweetSpot
        ? { state: "pass", detail: `${(analysis.totalMs / 1000).toFixed(0)}s fits the ${(project.platform)} sweet spot.` }
        : { state: "fail", detail: `${(analysis.totalMs / 1000).toFixed(0)}s is outside the sweet spot for ${project.platform}.` },
  },
  {
    key: "text-every-scene",
    label: "Every value scene carries on-screen text",
    category: "accessibility",
    kind: "auto",
    evaluate: ({ scenes }) => {
      const missing = scenes.filter((s) => s.beat !== "hook" && s.beat !== "cta" && !s.onScreenText.trim());
      return missing.length === 0
        ? { state: "pass", detail: "All value scenes read without sound." }
        : { state: "fail", detail: `${missing.length} value scene(s) have no on-screen text.` };
    },
  },
  {
    key: "voiceover-written",
    label: "Voiceover written for every spoken scene",
    category: "audio",
    kind: "auto",
    evaluate: ({ scenes }) => {
      const missing = scenes.filter((s) => s.beat === "value" && !s.voiceover.trim() && s.shotType !== "motion-text");
      return missing.length === 0
        ? { state: "pass", detail: "Spoken lines are scripted." }
        : { state: "fail", detail: `${missing.length} value scene(s) have no scripted line.` };
    },
  },
  {
    key: "title-chosen",
    label: "A title is chosen",
    category: "caption",
    kind: "auto",
    evaluate: ({ titles }) =>
      hasSelected(titles, "title")
        ? { state: "pass", detail: titles.find((t) => t.kind === "title" && t.selected)?.body ?? "" }
        : { state: "fail", detail: "Pick one title from the Ideas panel." },
  },
  {
    key: "caption-chosen",
    label: "A caption is chosen",
    category: "caption",
    kind: "auto",
    evaluate: ({ titles }) =>
      hasSelected(titles, "caption")
        ? { state: "pass", detail: "Caption selected." }
        : { state: "fail", detail: "Pick a caption, then add your own links or credits." },
  },
  {
    key: "technical-safe-zones",
    label: "Text sits inside the platform safe zones",
    category: "technical",
    kind: "manual",
  },
  {
    key: "technical-loudness",
    label: "Audio loudness checked on headphones and phone speaker",
    category: "audio",
    kind: "manual",
  },
  {
    key: "technical-export",
    label: "Export at the platform resolution and frame rate",
    category: "technical",
    kind: "manual",
  },
  {
    key: "audio-rights",
    label: "Music, footage and fonts are licensed or self-made",
    category: "audio",
    kind: "manual",
  },
  {
    key: "consent-people",
    label: "Anyone recognisable in frame has agreed to appear",
    category: "accessibility",
    kind: "manual",
  },
  {
    key: "claims-verified",
    label: "Every claim in the hook is true and verifiable",
    category: "hook",
    kind: "manual",
  },
  {
    key: "backup-assets",
    label: "Project files named, backed up and reusable",
    category: "technical",
    kind: "manual",
  },
];

export const CHECKLIST_CATEGORIES: ChecklistCategory[] = [
  "hook",
  "story",
  "audio",
  "caption",
  "technical",
  "accessibility",
];

export type ChecklistView = {
  items: ChecklistItemView[];
  counts: { pass: number; fail: number; todo: number; total: number };
  progress: number;
  readyToPublish: boolean;
};

export function evaluateChecklist(
  ctx: Omit<AutoContext, "analysis"> & { analysis?: StoryboardAnalysis },
  manualState: Map<string, { done: boolean; note: string }>,
): ChecklistView {
  const analysis = ctx.analysis ?? analyzeStoryboard(ctx.project, ctx.scenes);
  const fullCtx: AutoContext = { ...ctx, analysis };

  const items: ChecklistItemView[] = CHECKLIST.map((def) => {
    if (def.kind === "auto" && def.evaluate) {
      const result = def.evaluate(fullCtx);
      return {
        key: def.key,
        label: def.label,
        category: def.category,
        kind: "auto" as const,
        state: result.state,
        detail: result.detail,
        done: result.state === "pass",
        note: "",
      };
    }
    const saved = manualState.get(def.key);
    return {
      key: def.key,
      label: def.label,
      category: def.category,
      kind: "manual" as const,
      state: saved?.done ? "pass" : "todo",
      detail: "",
      done: saved?.done ?? false,
      note: saved?.note ?? "",
    };
  });

  const counts = {
    pass: items.filter((i) => i.done).length,
    fail: items.filter((i) => i.kind === "auto" && i.state === "fail").length,
    todo: items.filter((i) => i.kind === "manual" && !i.done).length,
    total: items.length,
  };

  return {
    items,
    counts,
    progress: Math.round((counts.pass / counts.total) * 100),
    readyToPublish: counts.fail === 0 && counts.todo === 0,
  };
}

export function manualKeys(): string[] {
  return CHECKLIST.filter((d) => d.kind === "manual").map((d) => d.key);
}

export function platformLabel(platform: string): string {
  return platformSpec(platform).label;
}
