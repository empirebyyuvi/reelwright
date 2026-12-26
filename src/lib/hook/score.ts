/**
 * Hook scoring engine.
 *
 * scoreHook() is the only entry point the app and the tests need. It is pure:
 * same input + same context => same report, byte for byte. Persist the returned
 * report in `hook_analyses.report` (jsonb) to keep a history of drafts.
 */
import { HOOK_PATTERNS, platformSpec, type PlatformKey } from "@/lib/presets";
import { HOOK_RULES, evaluateDeductions, type HookInput, type HookRuleId, type RuleContext } from "./rules";

export type { HookInput, RuleContext } from "./rules";
import {
  WORDS_PER_SECOND,
  type RuleStatus,
  averageWordLength,
  numbersIn,
  readingDurationMs,
  round1,
  speechDurationMs,
  words as wordsOf,
} from "./signals";

export const REPORT_VERSION = "1.0.0";

export type ScoredRule = {
  id: HookRuleId;
  label: string;
  question: string;
  weight: number;
  earned: number;
  status: RuleStatus;
  evidence: string[];
  tips: string[];
};

export type Suggestion = {
  id: string;
  title: string;
  detail: string;
  ruleId?: HookRuleId;
  kind: "fix" | "rewrite";
};

export type HookReport = {
  version: string;
  score: number;
  baseScore: number;
  deductionTotal: number;
  maxScore: number;
  band: Band;
  rules: ScoredRule[];
  deductions: { id: string; label: string; points: number; reason: string }[];
  suggestions: Suggestion[];
  metrics: {
    spokenWords: number;
    spokenMs: number;
    onScreenChars: number;
    onScreenMs: number;
    usedMs: number;
    budgetMs: number;
    averageWordLength: number;
    numbers: string[];
    paceWordsPerSecond: number;
  };
};

export type Band = {
  key: "weak" | "fragile" | "workable" | "strong" | "thumb-stopper";
  label: string;
  detail: string;
};

/** Public, documented bands. Change these in one place and the UI follows. */
export const BANDS: Array<Band & { min: number }> = [
  { key: "thumb-stopper", min: 90, label: "Thumb-stopper", detail: "Ship it. Keep the first frame exactly as described." },
  { key: "strong", min: 75, label: "Strong hook", detail: "Minor polish only. Record it before you over-edit." },
  { key: "workable", min: 60, label: "Workable", detail: "Worth filming, but the promise can be sharpened." },
  { key: "fragile", min: 40, label: "Fragile", detail: "Viewers will need a reason to stay past second three." },
  { key: "weak", min: 0, label: "Weak", detail: "Rewrite before shooting — footage will not rescue this." },
];

export function bandFor(score: number): Band {
  return BANDS.find((band) => score >= band.min) ?? BANDS[BANDS.length - 1];
}

export function hookBudgetMs(platform: string): number {
  return platformSpec(platform).hookBudgetMs;
}

/** Human summaries for the top of the Hook Lab. */
export function emptyInput(): HookInput {
  return { spoken: "", onScreenText: "", firstFrame: "" };
}

export function normaliseInput(raw: Partial<HookInput> | undefined): HookInput {
  return {
    spoken: (raw?.spoken ?? "").toString().slice(0, 600),
    onScreenText: (raw?.onScreenText ?? "").toString().slice(0, 300),
    firstFrame: (raw?.firstFrame ?? "").toString().slice(0, 300),
  };
}

export function scoreHook(input: HookInput, ctx: RuleContext): HookReport {
  const spokenWords = wordsOf(input.spoken);
  const spokenMs = speechDurationMs(input.spoken);
  const onScreenChars = input.onScreenText.replace(/\s+/g, " ").trim().length;
  const onScreenMs = readingDurationMs(input.onScreenText);
  const usedMs = Math.max(spokenMs, onScreenMs);
  const budget = ctx.hookBudgetMs;

  const rules: ScoredRule[] = HOOK_RULES.map((rule) => {
    const outcome = rule.evaluate(input, ctx);
    return {
      id: rule.id,
      label: rule.label,
      question: rule.question,
      weight: rule.weight,
      earned: Math.min(rule.weight, Math.max(0, outcome.earned)),
      status: outcome.status,
      evidence: outcome.evidence,
      tips: outcome.tips,
    };
  });

  const baseScore = rules.reduce((sum, rule) => sum + rule.earned, 0);
  const deductions = evaluateDeductions(input);
  const deductionTotal = deductions.reduce((sum, d) => sum + d.points, 0);
  const score = Math.max(0, Math.min(100, baseScore - deductionTotal));
  const band = bandFor(score);

  return {
    version: REPORT_VERSION,
    score,
    baseScore,
    deductionTotal,
    maxScore: 100,
    band,
    rules,
    deductions,
    suggestions: buildSuggestions(rules, deductions, input, ctx),
    metrics: {
      spokenWords: spokenWords.length,
      spokenMs,
      onScreenChars,
      onScreenMs,
      usedMs,
      budgetMs: budget,
      averageWordLength: averageWordLength(spokenWords),
      numbers: numbersIn(`${input.spoken} ${input.onScreenText}`),
      paceWordsPerSecond:
        spokenMs > 0 ? round1((spokenWords.length / spokenMs) * 1000) : WORDS_PER_SECOND,
    },
  };
}

const FIXES: Record<HookRuleId, { title: string; detail: string }> = {
  "concrete-promise": {
    title: "Put a checkable number in the first sentence",
    detail: "Say what changes and by how much: steps, seconds, days, or a price. \"Faster\" is an opinion; \"12 minutes instead of 40\" is a fact.",
  },
  "curiosity-gap": {
    title: "Leave one question open",
    detail: "Either ask the question the viewer already has, or show the end result and withhold the method until the payoff scene.",
  },
  stakes: {
    title: "Name the cost of doing nothing",
    detail: "One phrase is enough: the minutes lost, the money wasted, the progress that quietly resets if the viewer keeps doing it the old way.",
  },
  economy: {
    title: "Cut the hook to fit the budget",
    detail: "Aim for 6–10 spoken words and ≤ 40 characters of on-screen text. Anything past the budget is content for scene two, not the hook.",
  },
  "second-person": {
    title: "Speak to one person",
    detail: "Rewrite \"I did X\" as \"you can do X\" or \"your X\". Direct address is the cheapest relevance win available.",
  },
  "visual-anchor": {
    title: "Make frame one prove the words",
    detail: "Describe the first frame as object + setting + state (e.g. \"unmade desk, three cold coffee cups, laptop open\"). If the frame cannot show it, the promise is too abstract.",
  },
  contrast: {
    title: "Break the expected pattern once",
    detail: "Set up the assumption, then turn it: \"everyone does A — here is why B took me half the time\". One turn, not five.",
  },
  "open-loop": {
    title: "Wire the hook to the payoff",
    detail: "Mark a payoff scene in the storyboard and flag the loop point. The hook is a promise; the storyboard is where it gets kept.",
  },
  clarity: {
    title: "Replace abstract nouns with visible objects",
    detail: "Swap \"workflow\", \"strategy\", and \"system\" for the thing the viewer will actually see in the frame.",
  },
};

function buildSuggestions(
  rules: ScoredRule[],
  deductions: { id: string; label: string; points: number; reason: string }[],
  input: HookInput,
  ctx: RuleContext,
): Suggestion[] {
  const suggestions: Suggestion[] = [];

  for (const rule of rules) {
    if (rule.status === "pass") continue;
    const fix = FIXES[rule.id];
    suggestions.push({
      id: `fix-${rule.id}`,
      title: fix.title,
      detail: fix.detail,
      ruleId: rule.id,
      kind: "fix",
    });
  }

  for (const d of deductions) {
    suggestions.push({
      id: `dedupe-${d.id}`,
      title: `Remove: ${d.label} (−${d.points})`,
      detail: d.reason,
      kind: "fix",
    });
  }

  for (const alt of altHooks(input, ctx)) {
    suggestions.push(alt);
  }

  return suggestions.slice(0, 8);
}

/**
 * Rewrite scaffolds filled only with the creator's own words. Nothing here is
 * copied from any channel — these are structural templates.
 */
export function altHooks(input: HookInput, ctx: RuleContext): Suggestion[] {
  const topicSource = ctx.topic || input.spoken || input.firstFrame || "your topic";
  const topic = topicSource.split(/\s+/).slice(0, 3).join(" ");
  const goal = ctx.goal;
  const number = numbersIn(input.spoken)[0] ?? "3";

  const candidates = HOOK_PATTERNS.filter((p) => p.bestFor.includes(goal));
  const pool = candidates.length ? candidates : HOOK_PATTERNS;

  return pool.slice(0, 3).map((pattern) => ({
    id: `alt-${pattern.key}`,
    title: `Try the "${pattern.label}" pattern`,
    detail: `${pattern.template.replace("{topic}", topic).replace("{outcome}", topic)} — ${pattern.worksBecause}`,
    kind: "rewrite" as const,
  }));
}

/** Copyable rewrite of the on-screen text: trimmed, no shouting, no emoji. */
export function cleanOnScreenText(text: string, maxChars = 40): string {
  const stripped = text
    .replace(/\p{Extended_Pictographic}/gu, "")
    .replace(/#\w+/g, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/!{2,}/g, "!")
    .replace(/\s+/g, " ")
    .trim();
  if (stripped.length <= maxChars) return stripped;
  const cut = stripped.slice(0, maxChars);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > 20 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}
