/**
 * Deterministic text signals used by the hook scoring rules.
 *
 * Everything here is pure string maths: no network, no model, no randomness.
 * That is a deliberate constraint — the score must be reproducible and
 * explainable, so a creator can see exactly which signal earned which point.
 */

export const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "but", "if", "then", "than", "so", "to", "of",
  "in", "on", "at", "for", "with", "about", "into", "from", "by", "is", "are",
  "was", "were", "be", "been", "being", "am", "do", "does", "did", "doing",
  "have", "has", "had", "i", "im", "ive", "ill", "it", "its", "this", "that",
  "these", "those", "there", "here", "as", "we", "our", "you", "your", "yours",
]);

/** Words that imply a measurable, checkable outcome. */
export const MEASURABLE = [
  "saved", "wasted", "grew", "dropped", "cut", "doubled", "halved", "fixed",
  "built", "broke", "lost", "gained", "shipped", "finished", "reduced",
  "minutes", "minute", "hours", "hour", "days", "day", "weeks", "week",
  "steps", "step", "times", "money", "dollars", "percent", "reps", "pages",
  "calories", "views", "followers", "errors", "bugs",
];

/** Words that create tension, loss, or urgency. */
export const STAKES = [
  "mistake", "wrong", "stop", "quit", "losing", "lose", "cost", "costs",
  "waste", "wasting", "risk", "ruin", "ruining", "fail", "failing", "broke",
  "never", "avoid", "before", "warning", "regret", "damage", "harm", "danger",
];

/** Words that open a loop the viewer wants closed. */
export const CURIOSITY = [
  "why", "how", "what", "which", "who", "nobody", "no-one", "noone", "everyone",
  "actually", "reason", "real", "truth", "found", "discovered", "learned",
  "figured", "happens", "reveal", "secret", "trick", "hidden", "surprised",
];

/** Words that signal a pattern interrupt or contrast. */
export const CONTRAST = [
  "but", "actually", "instead", "versus", "vs", "until", "suddenly", "then",
  "stopped", "switched", "changed", "however", "although", "yet", "while",
  "before", "after", "without", "only", "just",
];

/** Visual vocabulary that suggests the hook can be *shown*, not just said. */
export const VISUAL = [
  "closeup", "close-up", "hands", "screen", "chart", "graph", "product",
  "kitchen", "desk", "whiteboard", "mirror", "before", "after", "side",
  "holding", "wearing", "open", "empty", "messy", "clean", "first", "frame",
  "receipt", "notebook", "phone", "tool", "room", "table",
];

/** Words that read as corporate filler in a spoken hook. */
export const JARGON = [
  "synergy", "leverage", "ecosystem", "holistic", "utilize", "optimize",
  "paradigm", "stakeholders", "value-add", "best-in-class", "world-class",
  "seamless", "robust", "scalable", "innovative", "revolutionary",
];

/** Superlatives that promise something the footage may not deliver. */
export const OVERCLAIM = [
  "best", "greatest", "insane", "crazy", "shocking", "unbelievable",
  "life-changing", "guaranteed", "instant", "magic", "ultimate", "perfect",
];

const SECOND_PERSON = ["you", "your", "youre", "youve", "youll", "yourself", "yours"];
const INCLUSIVE = ["we", "us", "our", "ours", "lets"];

/** How much of a rule's weight was earned. */
export type RuleStatus = "pass" | "partial" | "fail" | "skip";

export function normalise(text: string): string {
  return text.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();
}

export function words(text: string): string[] {
  const cleaned = normalise(text)
    .replace(/[^\p{L}\p{N}'%$#\s-]/gu, " ")
    .replace(/#/g, " ");
  return cleaned.split(" ").filter(Boolean);
}

export function tokens(text: string): string[] {
  return words(text).map((w) => w.replace(/['-]/g, "")).filter((w) => w.length > 0);
}

export function contentTokens(text: string): string[] {
  return tokens(text).filter((t) => t.length > 2 && !STOPWORDS.has(t));
}

export function countMatches(list: string[], found: string[]): string[] {
  const set = new Set(found);
  return list.filter((item) => set.has(item));
}

export function secondPersonHits(text: string): string[] {
  const found = tokens(text);
  return SECOND_PERSON.filter((p) => found.includes(p));
}

export function inclusiveHits(text: string): string[] {
  const found = tokens(text);
  return INCLUSIVE.filter((p) => found.includes(p));
}

export function numbersIn(text: string): string[] {
  return normalise(text).match(/\b\d+([\.,]\d+)?\b/g) ?? [];
}

/** Average letters per word — a cheap proxy for cognitive load. */
export function averageWordLength(list: string[]): number {
  if (list.length === 0) return 0;
  const total = list.reduce((sum, w) => sum + w.replace(/[^a-z]/g, "").length, 0);
  return Math.round((total / list.length) * 10) / 10;
}

/**
 * Rough speech duration. ~2.6 spoken words/second is a comfortable pace for a
 * direct-address hook; tune per project if your delivery is faster.
 */
export const WORDS_PER_SECOND = 2.6;

export function speechDurationMs(text: string): number {
  const count = words(text).length;
  if (count === 0) return 0;
  return Math.round((count / WORDS_PER_SECOND) * 1000);
}

/** ~15 characters per second is a fair on-screen reading speed. */
export const CHARS_PER_SECOND = 15;

export function readingDurationMs(text: string): number {
  const chars = text.replace(/\s+/g, " ").trim().length;
  if (chars === 0) return 0;
  return Math.round((chars / CHARS_PER_SECOND) * 1000);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function uppercaseRatio(text: string): number {
  const letters = text.replace(/[^a-zA-Z]/g, "");
  if (letters.length < 6) return 0;
  const upper = letters.replace(/[^A-Z]/g, "").length;
  return upper / letters.length;
}

export function overlap(a: string[], b: string[]): string[] {
  const setB = new Set(b);
  const seen = new Set<string>();
  const shared: string[] = [];
  for (const item of a) {
    if (setB.has(item) && !seen.has(item)) {
      seen.add(item);
      shared.push(item);
    }
  }
  return shared;
}

export function keyword(text: string, fallback = "this"): string {
  const list = contentTokens(text);
  return list[0] ?? fallback;
}

export function keywordList(text: string, limit = 4): string[] {
  return contentTokens(text).slice(0, limit);
}
