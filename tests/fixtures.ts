/**
 * Shared fixtures for the engine tests.
 *
 * Everything here is invented. No real channel, creator, or published text is
 * used anywhere in the test suite.
 */
import type { HookInput, RuleContext } from "@/lib/hook/rules";
import type { ProjectLike, SceneLike } from "@/lib/serialize";

export function makeProject(overrides: Partial<ProjectLike> = {}): ProjectLike {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Cold brew in three steps",
    topic: "cold brew at home",
    platform: "reels",
    goal: "watch_time",
    audience: "people who drink bad coffee",
    targetDurationMs: 30000,
    status: "draft",
    notes: "",
    ...overrides,
  };
}

export function makeScene(overrides: Partial<SceneLike> = {}): SceneLike {
  return {
    id: "00000000-0000-4000-8000-0000000000aa",
    projectId: makeProject().id,
    orderIndex: 0,
    beat: "hook",
    heading: "First three seconds",
    shotType: "medium",
    durationMs: 3000,
    onScreenText: "",
    voiceover: "",
    brollNotes: "",
    transition: "cut",
    isLoopPoint: false,
    ...overrides,
  };
}

/** A storyboard that passes every structural check in the MVP. */
export function healthyScenes(): SceneLike[] {
  return [
    makeScene({
      id: "00000000-0000-4000-8000-0000000000a1",
      orderIndex: 0,
      beat: "hook",
      heading: "Promise: bitter cold brew",
      durationMs: 3000,
      onScreenText: "wasting coffee? 3 steps",
      voiceover: "Your cold brew, 3 steps.",
      brollNotes: "hands pouring coffee over ice",
    }),
    makeScene({
      id: "00000000-0000-4000-8000-0000000000a2",
      orderIndex: 1,
      beat: "context",
      heading: "Why the grind was wrong",
      durationMs: 5000,
      onScreenText: "what went wrong first",
      voiceover: "The beans were ground too fine.",
      shotType: "macro",
    }),
    makeScene({
      id: "00000000-0000-4000-8000-0000000000a3",
      orderIndex: 2,
      beat: "value",
      heading: "Step 1: grind coarser",
      durationMs: 6000,
      onScreenText: "step 1: grind coarser",
      voiceover: "Grind coarser than you think you need.",
      shotType: "overhead",
    }),
    makeScene({
      id: "00000000-0000-4000-8000-0000000000a4",
      orderIndex: 3,
      beat: "value",
      heading: "Step 2: twelve hours",
      durationMs: 6000,
      onScreenText: "step 2: twelve hours",
      voiceover: "Steep it for twelve hours, not overnight.",
      shotType: "macro",
    }),
    makeScene({
      id: "00000000-0000-4000-8000-0000000000a5",
      orderIndex: 4,
      beat: "payoff",
      heading: "Payoff: side by side",
      durationMs: 7000,
      onScreenText: "the result, side by side",
      voiceover: "Same beans, no bitterness.",
      shotType: "split",
      isLoopPoint: true,
    }),
    makeScene({
      id: "00000000-0000-4000-8000-0000000000a6",
      orderIndex: 5,
      beat: "cta",
      heading: "Save it for tomorrow",
      durationMs: 3000,
      onScreenText: "save this for tomorrow",
      voiceover: "Save it for tomorrow morning.",
    }),
  ];
}

/** Engine context that matches healthyScenes(). */
export function strongContext(): RuleContext {
  return {
    platform: "reels",
    hookBudgetMs: 3000,
    goal: "watch_time",
    topic: "cold brew at home",
    hasPayoffScene: true,
    hasLoopPoint: true,
    sceneCount: 6,
  };
}

/** A deliberately tight hook: short, numbered, addressed, visually anchored. */
export function strongHook(): HookInput {
  return {
    spoken: "Your cold brew, 3 steps.",
    onScreenText: "wasting coffee? 3 steps",
    firstFrame: "hands pouring coffee over ice",
  };
}
