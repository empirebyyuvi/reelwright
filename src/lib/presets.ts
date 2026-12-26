/**
 * Shared vocabulary for the studio. All of it is plain data — no network calls,
 * no API keys, no third-party services. Extend these arrays to customise the app.
 */

export type PlatformKey = "shorts" | "reels" | "tiktok" | "generic";

export type PlatformSpec = {
  key: PlatformKey;
  label: string;
  aspectRatio: string;
  maxDurationMs: number;
  sweetSpotMs: [number, number];
  /** Reasonable budget for the first scene before viewers bail. */
  hookBudgetMs: number;
  titleMaxLength: number;
  captionMaxLength: number;
  safeZoneNote: string;
};

export const PLATFORMS: PlatformSpec[] = [
  {
    key: "shorts",
    label: "Short-form vertical (generic)",
    aspectRatio: "9:16",
    maxDurationMs: 90000,
    sweetSpotMs: [20000, 45000],
    hookBudgetMs: 3000,
    titleMaxLength: 80,
    captionMaxLength: 800,
    safeZoneNote: "Keep text inside the middle 80%: UI overlays cover the bottom third.",
  },
  {
    key: "reels",
    label: "Vertical story reel",
    aspectRatio: "9:16",
    maxDurationMs: 90000,
    sweetSpotMs: [15000, 40000],
    hookBudgetMs: 3000,
    titleMaxLength: 100,
    captionMaxLength: 1000,
    safeZoneNote: "Leave headroom for a username chip at the top-left.",
  },
  {
    key: "tiktok",
    label: "Fast-cut vertical story",
    aspectRatio: "9:16",
    maxDurationMs: 180000,
    sweetSpotMs: [15000, 60000],
    hookBudgetMs: 2500,
    titleMaxLength: 100,
    captionMaxLength: 2200,
    safeZoneNote: "Right rail holds action buttons — never put captions there.",
  },
  {
    key: "generic",
    label: "Platform-agnostic draft",
    aspectRatio: "9:16",
    maxDurationMs: 120000,
    sweetSpotMs: [20000, 50000],
    hookBudgetMs: 3000,
    titleMaxLength: 90,
    captionMaxLength: 900,
    safeZoneNote: "Design for the 9:16 crop, export a 1:1 fallback later.",
  },
];

export function platformSpec(key: string): PlatformSpec {
  return PLATFORMS.find((p) => p.key === key) ?? PLATFORMS[PLATFORMS.length - 1];
}

export type BeatKey = "hook" | "context" | "value" | "payoff" | "cta";

export type BeatSpec = {
  key: BeatKey;
  label: string;
  purpose: string;
  /** Share of the total runtime this beat should occupy (guidance, not a rule). */
  share: [number, number];
  color: string;
};

export const BEATS: BeatSpec[] = [
  {
    key: "hook",
    label: "Hook",
    purpose: "Stop the scroll and state the promise in one breath.",
    share: [0.05, 0.12],
    color: "#f97316",
  },
  {
    key: "context",
    label: "Context",
    purpose: "Give just enough backstory to make the promise believable.",
    share: [0.1, 0.25],
    color: "#facc15",
  },
  {
    key: "value",
    label: "Value",
    purpose: "Deliver the actual steps, proof, or demonstration.",
    share: [0.4, 0.6],
    color: "#38bdf8",
  },
  {
    key: "payoff",
    label: "Payoff",
    purpose: "Close the loop opened by the hook; show the result.",
    share: [0.12, 0.25],
    color: "#34d399",
  },
  {
    key: "cta",
    label: "CTA",
    purpose: "One clear next action, stated once.",
    share: [0.03, 0.1],
    color: "#c084fc",
  },
];

export function beatSpec(key: string): BeatSpec {
  return BEATS.find((b) => b.key === key) ?? BEATS[1];
}

export type ShotType = {
  key: string;
  label: string;
  hint: string;
  /** Roughly how much talking this shot supports, in words per second. */
  wordsPerSecond: number;
};

export const SHOT_TYPES: ShotType[] = [
  { key: "macro", label: "Macro / insert", hint: "Hands, texture, product detail.", wordsPerSecond: 1.4 },
  { key: "pov", label: "POV handheld", hint: "Camera is the creator's eyes.", wordsPerSecond: 2.4 },
  { key: "medium", label: "Medium talking head", hint: "Chest-up, direct address.", wordsPerSecond: 2.6 },
  { key: "wide", label: "Wide establishing", hint: "Sets the location, no dialogue.", wordsPerSecond: 1.0 },
  { key: "overhead", label: "Overhead flat-lay", hint: "Process, recipe, layout.", wordsPerSecond: 1.8 },
  { key: "screen", label: "Screen capture", hint: "App, tool, or document walkthrough.", wordsPerSecond: 2.2 },
  { key: "split", label: "Split / before-after", hint: "Two frames compared side by side.", wordsPerSecond: 1.8 },
  { key: "motion-text", label: "Motion text only", hint: "Silent beat carried by kinetic type.", wordsPerSecond: 0 },
  { key: "broll", label: "B-roll montage", hint: "Fast clips under a voiceover.", wordsPerSecond: 2.6 },
];

export function shotTypeSpec(key: string): ShotType | undefined {
  return SHOT_TYPES.find((s) => s.key === key);
}

export const TRANSITIONS = ["cut", "whip", "match", "mask", "handoff", "hold"] as const;
export type TransitionKey = (typeof TRANSITIONS)[number];

/**
 * Original, generic hook patterns. Each is a structural recipe — not a copy of
 * anyone's script. `template` uses `{topic}` / `{outcome}` placeholders that the
 * suggestion engine fills with the creator's own words.
 */
export type HookPattern = {
  key: string;
  label: string;
  structure: string;
  template: string;
  worksBecause: string;
  bestFor: string[];
};

export const HOOK_PATTERNS: HookPattern[] = [
  {
    key: "wrong-way",
    label: "Wrong-way correction",
    structure: "state the common error → show the fix",
    template: "You are doing {topic} the slow way. Here is the 10-second fix.",
    worksBecause: "Names a mistake the viewer might be making right now, so leaving feels risky.",
    bestFor: ["education", "watch_time"],
  },
  {
    key: "counted-promise",
    label: "Counted promise",
    structure: "number + concrete outcome + time box",
    template: "Three changes to {topic} that saved me an hour a day.",
    worksBecause: "A number implies a list, which implies a reason to keep watching.",
    bestFor: ["watch_time", "saves"],
  },
  {
    key: "cost-of-inaction",
    label: "Cost of inaction",
    structure: "what it costs today → what it costs next month",
    template: "Every day you skip {topic}, this is what it quietly costs you.",
    worksBecause: "Loss aversion: the price of doing nothing is more motivating than the gain.",
    bestFor: ["clicks", "sales"],
  },
  {
    key: "before-after",
    label: "Before / after reveal",
    structure: "show the end state first, then rewind",
    template: "This is {outcome}. Two weeks earlier it looked nothing like this.",
    worksBecause: "The visible result creates an instant question: how did that happen?",
    bestFor: ["follows", "watch_time"],
  },
  {
    key: "question-mirror",
    label: "Question mirror",
    structure: "ask the question the viewer is already asking",
    template: "Why does {topic} work for everyone else and not for you?",
    worksBecause: "Mirrors an existing thought, so the answer feels personally relevant.",
    bestFor: ["education", "follows"],
  },
  {
    key: "proof-first",
    label: "Proof-first",
    structure: "show the receipt before the claim",
    template: "No theory here — this is what happened when I tried {topic} for 30 days.",
    worksBecause: "Evidence in frame one buys credibility for everything after it.",
    bestFor: ["saves", "follows"],
  },
  {
    key: "constraint",
    label: "Constraint challenge",
    structure: "tight constraint + unexpected result",
    template: "I rebuilt {topic} with only what was already in the room.",
    worksBecause: "A rule the viewer did not expect makes the outcome unpredictable.",
    bestFor: ["watch_time", "education"],
  },
  {
    key: "objection",
    label: "Objection first",
    structure: "voice the doubt → answer it with action",
    template: "You probably think {topic} takes months. Watch the first minute.",
    worksBecause: "Answering the viewer's silent objection removes the reason to scroll.",
    bestFor: ["education", "clicks"],
  },
];

export const GOALS = [
  { key: "watch_time", label: "Maximise watch-through" },
  { key: "follows", label: "Turn viewers into followers" },
  { key: "clicks", label: "Drive a click / link tap" },
  { key: "saves", label: "Get saved for later" },
  { key: "education", label: "Teach something specific" },
] as const;

export function goalLabel(key: string): string {
  return GOALS.find((g) => g.key === key)?.label ?? key;
}

export function msToSeconds(ms: number): number {
  return Math.round(ms / 100) / 10;
}

export function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return m > 0 ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}
