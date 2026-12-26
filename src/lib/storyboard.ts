/**
 * Storyboard analysis: pacing, beat coverage, and structural warnings.
 *
 * This is the "does the shape of the reel make sense" layer. It is separate from
 * the hook score on purpose — a great hook cannot save a reel with no payoff.
 */
import { beatSpec, platformSpec } from "@/lib/presets";
import type { ProjectLike, SceneLike } from "@/lib/serialize";

export type BeatCoverage = {
  key: string;
  label: string;
  color: string;
  present: boolean;
  ms: number;
  share: number;
  recommended: [number, number];
  sceneIds: string[];
};

export type Warning = {
  id: string;
  severity: "info" | "warn" | "block";
  message: string;
  sceneId?: string;
};

export type StoryboardAnalysis = {
  totalMs: number;
  targetMs: number;
  deltaMs: number;
  sceneCount: number;
  coverage: BeatCoverage[];
  warnings: Warning[];
  averageSceneMs: number;
  longestScene: { id: string; ms: number } | null;
  withinSweetSpot: boolean;
};

const MAX_SCENE_MS = 9000;
const MIN_SCENE_MS = 700;

export function analyzeStoryboard(
  project: ProjectLike,
  scenes: SceneLike[],
): StoryboardAnalysis {
  const ordered = [...scenes].sort((a, b) => a.orderIndex - b.orderIndex);
  const totalMs = ordered.reduce((sum, s) => sum + Math.max(0, s.durationMs), 0);
  const spec = platformSpec(project.platform);

  const coverage: BeatCoverage[] = ["hook", "context", "value", "payoff", "cta"].map((key) => {
    const inBeat = ordered.filter((s) => s.beat === key);
    const ms = inBeat.reduce((sum, s) => sum + s.durationMs, 0);
    const specBeat = beatSpec(key);
    return {
      key,
      label: specBeat.label,
      color: specBeat.color,
      present: inBeat.length > 0,
      ms,
      share: totalMs > 0 ? Math.round((ms / totalMs) * 100) : 0,
      recommended: specBeat.share,
      sceneIds: inBeat.map((s) => s.id),
    };
  });

  const warnings: Warning[] = [];
  const longest = ordered.reduce<{ id: string; ms: number } | null>((acc, s) => {
    if (!acc || s.durationMs > acc.ms) return { id: s.id, ms: s.durationMs };
    return acc;
  }, null);

  if (ordered.length === 0) {
    warnings.push({ id: "empty", severity: "block", message: "No scenes yet. Add a hook scene first." });
  } else {
    const hook = ordered[0];
    if (hook.beat !== "hook") {
      warnings.push({ id: "first-not-hook", severity: "warn", message: "Scene 1 is not marked as the hook. Move the promise to the front.", sceneId: hook.id });
    }
    if (hook.durationMs > spec.hookBudgetMs + 1500) {
      warnings.push({
        id: "hook-too-long",
        severity: "warn",
        message: `Scene 1 runs ${(hook.durationMs / 1000).toFixed(1)}s. Keep the promise inside ${(spec.hookBudgetMs / 1000).toFixed(1)}s.`,
        sceneId: hook.id,
      });
    }
    if (!coverage.find((c) => c.key === "payoff")?.present) {
      warnings.push({ id: "no-payoff", severity: "warn", message: "No payoff scene. The hook promises something that is never delivered." });
    }
    const ctaCount = ordered.filter((s) => s.beat === "cta").length;
    if (ctaCount === 0) {
      warnings.push({ id: "no-cta", severity: "info", message: "No CTA scene. One clear ask beats three vague ones." });
    }
    if (ctaCount > 1) {
      warnings.push({ id: "many-cta", severity: "info", message: "More than one CTA scene. Pick the single action you actually want." });
    }
    if (longest && longest.ms > MAX_SCENE_MS) {
      warnings.push({
        id: "scene-too-long",
        severity: "warn",
        message: `A scene runs ${(longest.ms / 1000).toFixed(1)}s. Consider splitting it so the edit keeps moving.`,
        sceneId: longest.id,
      });
    }
    const tooShort = ordered.find((s) => s.durationMs < MIN_SCENE_MS);
    if (tooShort) {
      warnings.push({ id: "scene-too-short", severity: "info", message: "A scene is under 0.7s — it will read as a flash frame.", sceneId: tooShort.id });
    }
    const silent = ordered.filter((s) => s.beat !== "hook" && !s.onScreenText.trim() && !s.voiceover.trim());
    if (silent.length) {
      warnings.push({
        id: "silent-scenes",
        severity: "info",
        message: `${silent.length} scene(s) have neither on-screen text nor a voiceover line.`,
        sceneId: silent[0].id,
      });
    }
    if (!ordered.some((s) => s.isLoopPoint)) {
      warnings.push({ id: "no-loop", severity: "info", message: "No loop point set. Marking one earns replays on short-form." });
    }
  }

  const valueShare = coverage.find((c) => c.key === "value")?.share ?? 0;
  if (ordered.length > 2 && valueShare < 35) {
    warnings.push({ id: "thin-value", severity: "warn", message: `Only ${valueShare}% of the runtime is value. Aim for 40–60%.` });
  }

  return {
    totalMs,
    targetMs: project.targetDurationMs,
    deltaMs: totalMs - project.targetDurationMs,
    sceneCount: ordered.length,
    coverage,
    warnings,
    averageSceneMs: ordered.length ? Math.round(totalMs / ordered.length) : 0,
    longestScene: longest,
    withinSweetSpot: totalMs >= spec.sweetSpotMs[0] && totalMs <= spec.sweetSpotMs[1],
  };
}
