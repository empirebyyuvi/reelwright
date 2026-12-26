/**
 * The hook score: nine weighted rules, 100 points total.
 *
 * The rules are intentionally dumb and legible. Each rule answers one question
 * a viewer subconsciously asks during the first three seconds, awards partial
 * credit, and returns the evidence it found so the UI can show *why* the score
 * moved. Tuning the score is therefore a data change, not a logic rewrite.
 */
import type { PlatformKey } from "@/lib/presets";
import {
  CONTRAST,
  CURIOSITY,
  JARGON,
  MEASURABLE,
  OVERCLAIM,
  STAKES,
  VISUAL,
  averageWordLength,
  clamp,
  countMatches,
  inclusiveHits,
  numbersIn,
  overlap,
  readingDurationMs,
  secondPersonHits,
  speechDurationMs,
  uppercaseRatio,
  tokens,
  type RuleStatus,
} from "./signals";

export type HookRuleId =
  | "concrete-promise"
  | "curiosity-gap"
  | "stakes"
  | "economy"
  | "second-person"
  | "visual-anchor"
  | "contrast"
  | "open-loop"
  | "clarity";

export type HookInput = {
  spoken: string;
  onScreenText: string;
  firstFrame: string;
};

export type RuleContext = {
  platform: PlatformKey;
  hookBudgetMs: number;
  goal: string;
  topic: string;
  hasPayoffScene: boolean;
  hasLoopPoint: boolean;
  sceneCount: number;
};

export type RuleOutcome = {
  earned: number;
  status: RuleStatus;
  evidence: string[];
  tips: string[];
};

export type HookRule = {
  id: HookRuleId;
  label: string;
  /** Max points. The weights below sum to exactly 100. */
  weight: number;
  /** The viewer-side question this rule answers. */
  question: string;
  evaluate: (input: HookInput, ctx: RuleContext) => RuleOutcome;
};

const has = (list: string[], value: string) => list.includes(value);

export const HOOK_RULES: HookRule[] = [
  {
    id: "concrete-promise",
    label: "Concrete promise",
    weight: 16,
    question: "Does the hook promise something specific enough to check?",
    evaluate: (input) => {
      const combined = `${input.spoken} ${input.onScreenText}`;
      const nums = numbersIn(combined);
      const measurable = countMatches(
        MEASURABLE,
        `${combined}`.toLowerCase().replace(/[^\p{L}\s%$]/gu, " ").split(/\s+/).filter(Boolean),
      );
      const evidence: string[] = [];
      if (nums.length) evidence.push(`numbers found: ${nums.slice(0, 3).join(", ")}`);
      if (measurable.length) evidence.push(`measurable words: ${measurable.slice(0, 3).join(", ")}`);

      let ratio = 0;
      if (nums.length) ratio += 0.45;
      if (measurable.length) ratio += 0.35;
      if (nums.length && measurable.length) ratio += 0.2;
      if (input.spoken.trim().split(/\s+/).filter(Boolean).length <= 4 && ratio > 0) {
        ratio = Math.max(ratio, 0.4);
      }

      const status: RuleStatus = ratio >= 0.8 ? "pass" : ratio >= 0.4 ? "partial" : "fail";
      return {
        earned: Math.round(ratio * 16),
        status,
        evidence,
        tips: status === "pass"
          ? ["Keep the number — it is doing most of the work."]
          : [
              "Add one number the viewer can verify (steps, seconds, days, a price).",
              "Name the outcome before the method: what is true *after* the video?",
            ],
      };
    },
  },
  {
    id: "curiosity-gap",
    label: "Curiosity gap",
    weight: 14,
    question: "Is there an unanswered question the viewer now owns?",
    evaluate: (input) => {
      const combined = `${input.spoken} ${input.onScreenText}`;
      const found = countMatches(CURIOSITY, input.spoken.toLowerCase().split(/\s+/));
      const asks = input.spoken.includes("?") || input.onScreenText.includes("?");
      const evidence: string[] = [];
      if (asks) evidence.push("ends on an explicit question");
      if (found.length) evidence.push(`curiosity words: ${found.slice(0, 3).join(", ")}`);

      let ratio = asks ? 0.5 : 0;
      ratio += Math.min(0.35, found.length * 0.18);
      if (!/[.!?]$/.test(input.spoken.trim()) && input.spoken.trim().length > 0) ratio += 0.15;

      const status: RuleStatus = ratio >= 0.75 ? "pass" : ratio >= 0.35 ? "partial" : "fail";
      return {
        earned: Math.round(clamp(ratio, 0, 1) * 14),
        status,
        evidence,
        tips: status === "pass"
          ? ["Good — do not resolve the question in the same breath."]
          : [
              "Ask the question your viewer is already thinking, out loud.",
              "Or state a result and withhold the method until the payoff scene.",
            ],
      };
    },
  },
  {
    id: "stakes",
    label: "Cost of scrolling",
    weight: 12,
    question: "Does ignoring this video cost the viewer something?",
    evaluate: (input) => {
      const combined = `${input.spoken} ${input.onScreenText}`;
      const found = countMatches(STAKES, combined.toLowerCase().split(/\s+/));
      const evidence = found.length ? [`stakes words: ${found.slice(0, 3).join(", ")}`] : [];
      const ratio = found.length === 0 ? 0 : found.length === 1 ? 0.55 : 0.9;
      const status: RuleStatus = ratio >= 0.8 ? "pass" : ratio >= 0.4 ? "partial" : "fail";
      return {
        earned: Math.round(ratio * 12),
        status,
        evidence,
        tips: status === "pass"
          ? ["Stakes land — keep the rest of the reel calm and factual."]
          : [
              "Name the loss: time, money, effort, or progress already spent.",
              "Frame the mistake, not the lecture — show the cost in one phrase.",
            ],
      };
    },
  },
  {
    id: "economy",
    label: "Three-second budget",
    weight: 12,
    question: "Can the hook be spoken and read inside the platform budget?",
    evaluate: (input, ctx) => {
      const spokenMs = speechDurationMs(input.spoken);
      const readMs = readingDurationMs(input.onScreenText);
      // Spoken and on-screen text run in parallel; the budget applies to the
      // longer of the two channels.
      const usedMs = Math.max(spokenMs, readMs);
      const budget = ctx.hookBudgetMs;
      const wordCount = input.spoken.trim().split(/\s+/).filter(Boolean).length;
      const evidence = [
        `spoken ≈ ${(spokenMs / 1000).toFixed(1)}s (${wordCount} words @ 2.6 w/s)`,
        input.onScreenText ? `on-screen read ≈ ${(readMs / 1000).toFixed(1)}s` : "no on-screen text",
        `budget ${(budget / 1000).toFixed(1)}s`,
      ];
      // Nothing to say and nothing to read earns nothing.
      if (usedMs === 0) {
        return {
          earned: 0,
          status: "fail",
          evidence: ["no spoken line and no on-screen text"],
          tips: ["Write the promise in one breath before filming anything else."],
        };
      }
      const ratio = budget === 0
        ? 0
        : usedMs <= budget * 0.75
          ? 1
          : usedMs <= budget
            ? 0.8
            : usedMs <= budget * 1.4
              ? 0.5
              : 0.15;
      const status: RuleStatus = ratio >= 0.8 ? "pass" : ratio >= 0.5 ? "partial" : "fail";
      const tips = status === "pass"
        ? ["Fits comfortably — you have room for one visual beat."]
        : [
            wordCount > 12
              ? `Cut to ≤ 12 words (currently ${wordCount}).`
              : "Trim the on-screen text to ≤ 40 characters so it reads in one glance.",
          ];
      return { earned: Math.round(ratio * 12), status, evidence, tips };
    },
  },
  {
    id: "second-person",
    label: "Direct address",
    weight: 10,
    question: "Is the viewer addressed as \"you\"?",
    evaluate: (input) => {
      const you = secondPersonHits(`${input.spoken} ${input.onScreenText}`);
      const we = inclusiveHits(input.spoken);
      const evidence: string[] = [];
      if (you.length) evidence.push(`second person: ${you.slice(0, 3).join(", ")}`);
      if (we.length) evidence.push(`inclusive \"we\": ${we.slice(0, 2).join(", ")}`);
      const ratio = you.length ? 1 : we.length ? 0.5 : 0;
      const status: RuleStatus = ratio >= 0.8 ? "pass" : ratio >= 0.4 ? "partial" : "fail";
      return {
        earned: Math.round(ratio * 10),
        status,
        evidence,
        tips: status === "pass"
          ? ["Direct address is working."]
          : ["Replace \"I\" statements with \"you\" outcomes where it is honest to do so."],
      };
    },
  },
  {
    id: "visual-anchor",
    label: "Visual anchor",
    weight: 14,
    question: "Does frame one prove the promise on screen?",
    evaluate: (input) => {
      const evidence: string[] = [];
      let ratio = 0;
      if (input.firstFrame.trim().length > 0) {
        ratio += 0.4;
        evidence.push("first frame described");
        const visualWords = countMatches(VISUAL, input.firstFrame.toLowerCase().split(/[\s-]+/));
        if (visualWords.length) {
          ratio += 0.3;
          evidence.push(`visual vocabulary: ${visualWords.slice(0, 3).join(", ")}`);
        }
        // Tokenised on both sides so "coffee?" still matches "coffee".
        const shared = overlap(tokens(input.firstFrame), tokens(`${input.spoken} ${input.onScreenText}`)).filter(
          (w) => w.length > 3,
        );
        if (shared.length) {
          ratio += 0.3;
          evidence.push(`frame matches the words via: ${shared.slice(0, 3).join(", ")}`);
        }
      } else {
        evidence.push("no first-frame description yet");
      }
      const status: RuleStatus = ratio >= 0.8 ? "pass" : ratio >= 0.4 ? "partial" : "fail";
      return {
        earned: Math.round(clamp(ratio, 0, 1) * 14),
        status,
        evidence,
        tips: status === "pass"
          ? ["Frame and words agree — the hook is verifiable in one glance."]
          : [
              "Describe frame one in the Hook Lab (object + setting + state).",
              "Make the first frame *show* the outcome instead of a title card.",
            ],
      };
    },
  },
  {
    id: "contrast",
    label: "Pattern interrupt",
    weight: 8,
    question: "Does the hook break the viewer's expectation?",
    evaluate: (input) => {
      const found = countMatches(CONTRAST, `${input.spoken} ${input.onScreenText}`.toLowerCase().split(/\s+/));
      const ratio = found.length >= 2 ? 1 : found.length === 1 ? 0.6 : 0;
      const status: RuleStatus = ratio >= 0.8 ? "pass" : ratio >= 0.4 ? "partial" : "fail";
      return {
        earned: Math.round(ratio * 8),
        status,
        evidence: found.length ? [`contrast words: ${found.slice(0, 3).join(", ")}`] : [],
        tips: status === "pass"
          ? ["Interrupt present — one is enough, do not stack more."]
          : ["Add one turn: what the viewer expected vs. what actually happened."],
      };
    },
  },
  {
    id: "open-loop",
    label: "Open loop to the payoff",
    weight: 8,
    question: "Does the hook promise a payoff that a later scene closes?",
    evaluate: (_input, ctx) => {
      const evidence: string[] = [];
      let ratio = 0;
      if (ctx.hasPayoffScene) {
        ratio += 0.5;
        evidence.push("storyboard has a payoff scene");
      } else {
        evidence.push("no payoff scene in the storyboard");
      }
      if (ctx.hasLoopPoint) {
        ratio += 0.5;
        evidence.push("a scene is marked as the loop point");
      }
      const status: RuleStatus = ratio >= 0.8 ? "pass" : ratio >= 0.4 ? "partial" : "fail";
      return {
        earned: Math.round(ratio * 8),
        status,
        evidence,
        tips: status === "pass"
          ? ["Loop is wired up end to end."]
          : [
              "Mark the payoff scene so the hook has something to point at.",
              "Set the last value beat as the loop point to earn the replay.",
            ],
      };
    },
  },
  {
    id: "clarity",
    label: "Readability",
    weight: 6,
    question: "Can the hook be understood without a rewind?",
    evaluate: (input) => {
      const list = input.spoken.toLowerCase().split(/\s+/).filter(Boolean);
      if (list.length === 0) {
        return {
          earned: 0,
          status: "fail",
          evidence: ["nothing spoken"],
          tips: ["An empty hook cannot be clear — write it first, score it after."],
        };
      }
      const avg = averageWordLength(list);
      const jargon = countMatches(JARGON, list);
      const longWords = list.filter((w) => w.length > 11).length;
      const evidence: string[] = [
        `average word length ${avg}`,
        ...(jargon.length ? [`jargon: ${jargon.slice(0, 3).join(", ")}`] : []),
        ...(longWords > 0 ? [`${longWords} word(s) longer than 11 letters`] : []),
      ];
      let ratio = 1;
      if (avg > 6) ratio -= 0.35;
      if (avg > 7.5) ratio -= 0.25;
      if (jargon.length) ratio -= 0.3 * Math.min(2, jargon.length);
      if (longWords > 2) ratio -= 0.2;
      ratio = clamp(ratio, 0, 1);
      const status: RuleStatus = ratio >= 0.8 ? "pass" : ratio >= 0.4 ? "partial" : "fail";
      return {
        earned: Math.round(ratio * 6),
        status,
        evidence,
        tips: status === "pass"
          ? ["Reads cleanly on the first pass."]
          : ["Swap any abstract noun for the object the viewer will actually see."],
      };
    },
  },
];

export const HOOK_RULE_WEIGHT_TOTAL = HOOK_RULES.reduce((sum, rule) => sum + rule.weight, 0);

export type Deduction = {
  id: string;
  label: string;
  points: number;
  reason: string;
};

/** Visible penalties. Never hidden inside a rule — the UI lists them. */
export function evaluateDeductions(input: HookInput): Deduction[] {
  const out: Deduction[] = [];
  const onScreen = input.onScreenText;
  const spoken = input.spoken;

  if (/#\w/.test(`${spoken} ${onScreen}`)) {
    out.push({
      id: "hashtag-in-hook",
      label: "Hashtag inside the hook",
      points: 5,
      reason: "Hashtags consume reading time and are parsed later, in the caption.",
    });
  }
  if (/https?:\/\/|www\./i.test(`${spoken} ${onScreen}`)) {
    out.push({
      id: "link-in-hook",
      label: "Link inside the hook",
      points: 5,
      reason: "Links belong in the caption or profile, not in the first three seconds.",
    });
  }
  const caps = uppercaseRatio(onScreen);
  if (caps > 0.4) {
    out.push({
      id: "all-caps",
      label: "Shouty capitalisation",
      points: 4,
      reason: `${Math.round(caps * 100)}% of on-screen letters are uppercase.`,
    });
  }
  const emoji = (onScreen.match(/\p{Extended_Pictographic}/gu) ?? []).length;
  if (emoji > 3) {
    out.push({
      id: "emoji-spam",
      label: "Emoji clutter",
      points: 4,
      reason: `${emoji} emoji compete with the words for the same three seconds.`,
    });
  }
  if (/(!{2,}|\?{2,})/.test(`${spoken} ${onScreen}`)) {
    out.push({
      id: "punctuation-spam",
      label: "Repeated punctuation",
      points: 3,
      reason: "Double punctuation reads as noise and adds nothing to the promise.",
    });
  }
  const overclaim = countMatches(OVERCLAIM, `${spoken} ${onScreen}`.toLowerCase().split(/\s+/));
  if (overclaim.length && !numbersIn(`${spoken} ${onScreen}`).length) {
    out.push({
      id: "unverifiable-overclaim",
      label: "Overclaim without a number",
      points: 6,
      reason: `Contains "${overclaim[0]}" with nothing measurable to back it up.`,
    });
  }
  const spokenClean = spoken.trim().replace(/\s+/g, " ").toLowerCase();
  const onScreenClean = onScreen.trim().replace(/\s+/g, " ").toLowerCase();
  if (spokenClean.length > 8 && spokenClean === onScreenClean) {
    out.push({
      id: "duplicate-channels",
      label: "On-screen text duplicates the voiceover",
      points: 3,
      reason: "Two channels saying the identical words waste the second channel.",
    });
  }
  return out;
}
