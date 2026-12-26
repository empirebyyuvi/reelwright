/**
 * Title, caption, description and tag scaffolds.
 *
 * These are structural templates filled with the creator's own words. The
 * generator never ships copy from an external source and needs no API key.
 */
import type { SceneRowLike } from "@/lib/serialize";
import {
  STOPWORDS,
  overlap,
  tokens,
} from "@/lib/hook/signals";

export type IdeaKind = "title" | "caption" | "hashtag" | "description";

export type GeneratedIdea = {
  kind: IdeaKind;
  body: string;
  pattern: string;
  rationale: string;
};

type IdeaContext = {
  name: string;
  topic: string;
  audience: string;
  goal: string;
  platform: string;
  scenes: SceneRowLike[];
  totalMs: number;
};

function titleCase(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Most frequent meaningful words across the whole storyboard. */
export function keywords(ctx: IdeaContext, limit = 5): string[] {
  const corpus = [
    ctx.topic,
    ctx.name,
    ctx.audience,
    ...ctx.scenes.flatMap((s) => [s.heading, s.onScreenText, s.voiceover]),
  ]
    .join(" ")
    .toLowerCase();
  const counts = new Map<string, number>();
  for (const word of tokens(corpus)) {
    if (word.length < 3 || STOPWORDS.has(word) || /^\d+$/.test(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || b[0].length - a[0].length);
  return ranked.slice(0, limit).map(([word]) => word);
}

function subject(ctx: IdeaContext): string {
  const kw = keywords(ctx, 3);
  return kw.length ? kw.join(" ") : ctx.topic || ctx.name;
}

function sceneValue(ctx: IdeaContext): string {
  const valueScene = ctx.scenes.find((s) => s.beat === "value" && s.heading.trim().length > 0);
  if (valueScene) return valueScene.heading.trim();
  const firstText = ctx.scenes.map((s) => s.onScreenText).find((t) => t.trim().length > 0);
  return firstText ? firstText.trim() : subject(ctx);
}

function payoff(ctx: IdeaContext): string {
  const payoffScene = ctx.scenes.find((s) => s.beat === "payoff");
  if (payoffScene?.heading.trim()) return payoffScene.heading.trim();
  if (payoffScene?.onScreenText.trim()) return payoffScene.onScreenText.trim();
  return subject(ctx);
}

function seconds(ctx: IdeaContext): number {
  return Math.max(1, Math.round(ctx.totalMs / 1000));
}

const TITLE_TEMPLATES: Array<{
  pattern: string;
  build: (ctx: IdeaContext) => string;
  rationale: string;
  goals: string[];
}> = [
  {
    pattern: "counted-steps",
    build: (c) => `${titleCase(subject(c))}: ${3} steps that held up`,
    rationale: "A number plus an outcome gives the viewer a list-shaped promise.",
    goals: ["watch_time", "saves"],
  },
  {
    pattern: "time-boxed-fix",
    build: (c) => `How I fixed ${subject(c)} in ${Math.max(2, Math.round(seconds(c) / 10))} minutes`,
    rationale: "Time-boxed claims are cheap to verify and hard to scroll past.",
    goals: ["watch_time", "education"],
  },
  {
    pattern: "cost-framing",
    build: (c) => `The ${subject(c)} mistake that cost me a week`,
    rationale: "Loss framing outperforms gain framing for cold audiences.",
    goals: ["clicks", "education"],
  },
  {
    pattern: "do-differently",
    build: (c) => `What I would change about ${subject(c)} now`,
    rationale: "Hindsight framing signals experience instead of theory.",
    goals: ["follows", "education"],
  },
  {
    pattern: "precondition",
    build: (c) => `Before you touch ${subject(c)}, watch this`,
    rationale: "A precondition hook interrupts the plan the viewer already had.",
    goals: ["watch_time", "clicks"],
  },
  {
    pattern: "result-first",
    build: (c) => `${titleCase(payoff(c))} — here is the shortest path`,
    rationale: "Showing the end state first makes the method the missing piece.",
    goals: ["follows", "saves"],
  },
  {
    pattern: "decay-question",
    build: (c) => `Why ${subject(c)} stops working after a while`,
    rationale: "Questions the viewer has already asked feel personally relevant.",
    goals: ["education", "follows"],
  },
  {
    pattern: "constraint-test",
    build: (c) => `The cheapest way to test ${subject(c)}`,
    rationale: "Constraint framing promises a low-risk experiment.",
    goals: ["saves", "clicks"],
  },
  {
    pattern: "plain-recap",
    build: (c) => `${titleCase(sceneValue(c))}`,
    rationale: "Sometimes the clearest title is the storyboard's own value line.",
    goals: ["saves", "education"],
  },
];

const CAPTION_TEMPLATES: Array<{
  pattern: string;
  build: (ctx: IdeaContext) => string;
  rationale: string;
}> = [
  {
    pattern: "echo-promise",
    build: (c) => `${titleCase(sceneValue(c))}\n\nWhat is in this reel: ${keywords(c, 3).join(", ")}.\nSave it for the next time you are stuck.`,
    rationale: "Echoes the on-screen promise, then restates it for silent viewers.",
  },
  {
    pattern: "question-first",
    build: (c) => `Which part of ${subject(c)} slows you down?\n\nThis covers the short version — the full breakdown is in the storyboard notes.`,
    rationale: "A caption question is a low-effort comment prompt.",
  },
  {
    pattern: "steps-list",
    build: (c) => `Quick recap:\n1. ${titleCase(sceneValue(c))}\n2. ${titleCase(payoff(c))}\n3. Try it once before you change anything else.`,
    rationale: "Numbered captions get saved; saves are the strongest long-tail signal.",
  },
  {
    pattern: "honest-scope",
    build: (c) => `${titleCase(subject(c))} in ${seconds(c)} seconds.\n\nNot a full tutorial — this is the smallest useful version. Ask for the long one.`,
    rationale: "Stating the scope sets expectations and reduces drop-off complaints.",
  },
];

function tags(ctx: IdeaContext): string {
  const base = keywords(ctx, 3).map((k) => `#${k.replace(/[^a-z0-9]/g, "")}`);
  const generic = ["#howto", "#shortform", "#storyreel", "#process"];
  const all = [...new Set([...base, ...generic])].slice(0, 6);
  return all.join(" ");
}

export function generateIdeas(ctx: IdeaContext): GeneratedIdea[] {
  const out: GeneratedIdea[] = [];

  const titles = TITLE_TEMPLATES.filter((t) => t.goals.includes(ctx.goal));
  const titlePool = titles.length ? titles : TITLE_TEMPLATES;
  for (const template of titlePool.slice(0, 5)) {
    out.push({
      kind: "title",
      body: template.build(ctx),
      pattern: template.pattern,
      rationale: template.rationale,
    });
  }

  for (const template of CAPTION_TEMPLATES.slice(0, 3)) {
    out.push({
      kind: "caption",
      body: template.build(ctx),
      pattern: template.pattern,
      rationale: template.rationale,
    });
  }

  out.push({
    kind: "hashtag",
    body: tags(ctx),
    pattern: "keyword-tags",
    rationale: "Three topic tags from your own storyboard plus four broad format tags. Keep the list short.",
  });

  const chapters = ctx.scenes
    .filter((s) => s.heading.trim().length > 0)
    .map((s, index) => `${index + 1}. ${s.heading.trim()}`)
    .join("\n");
  out.push({
    kind: "description",
    body: `${titleCase(sceneValue(ctx))}\n\nRuntime: ${seconds(ctx)}s · ${ctx.scenes.length} scenes\n${chapters}`,
    pattern: "chapter-list",
    rationale: "Generated straight from the storyboard headings, so it never drifts from the edit.",
  });

  return out;
}

/**
 * Very small relevance check so the studio can warn when a title no longer
 * matches the storyboard it was written for.
 */
export function titleRelevance(title: string, ctx: IdeaContext): { score: number; shared: string[] } {
  const shared = overlap(tokens(title), keywords(ctx, 12));
  const score = Math.round((shared.length / Math.max(1, Math.min(4, tokens(title).length))) * 100);
  return { score: Math.min(100, score), shared };
}
