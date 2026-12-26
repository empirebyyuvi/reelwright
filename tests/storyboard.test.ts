import { describe, expect, it } from "vitest";
import { analyzeStoryboard } from "@/lib/storyboard";
import { healthyScenes, makeProject, makeScene } from "./fixtures";

const project = makeProject();

describe("storyboard analysis", () => {
  it("sums beat coverage to 100% for a non-empty storyboard", () => {
    const analysis = analyzeStoryboard(project, healthyScenes());
    const total = analysis.coverage.reduce((sum, cov) => sum + cov.share, 0);
    expect(total).toBe(100);
    expect(analysis.sceneCount).toBe(6);
  });

  it("reports the runtime delta against the project target", () => {
    const analysis = analyzeStoryboard(project, healthyScenes());
    expect(analysis.totalMs).toBe(30000);
    expect(analysis.deltaMs).toBe(0);
    expect(analysis.withinSweetSpot).toBe(true);
  });

  it("flags a storyboard with no payoff scene", () => {
    const scenes = healthyScenes().filter((scene) => scene.beat !== "payoff");
    const analysis = analyzeStoryboard(project, scenes);
    expect(analysis.warnings.find((w) => w.id === "no-payoff")).toBeDefined();
  });

  it("flags scene 1 when it runs past the hook budget", () => {
    const scenes = [makeScene({ durationMs: 9000 }), ...healthyScenes().slice(1)];
    const analysis = analyzeStoryboard(project, scenes);
    const warning = analysis.warnings.find((w) => w.id === "hook-too-long");
    expect(warning).toBeDefined();
    expect(warning?.severity).toBe("warn");
  });

  it("flags a scene that is too long to keep the edit moving", () => {
    const scenes = [makeScene({ durationMs: 12000, beat: "value" })];
    const analysis = analyzeStoryboard(project, scenes);
    expect(analysis.warnings.find((w) => w.id === "scene-too-long")).toBeDefined();
    expect(analysis.longestScene?.ms).toBe(12000);
  });

  it("blocks an empty storyboard instead of guessing", () => {
    const analysis = analyzeStoryboard(project, []);
    expect(analysis.warnings[0]?.severity).toBe("block");
    expect(analysis.totalMs).toBe(0);
  });

  it("flags scenes with neither on-screen text nor a voiceover", () => {
    const analysis = analyzeStoryboard(project, [
      makeScene({ beat: "context", durationMs: 4000 }),
    ]);
    expect(analysis.warnings.find((w) => w.id === "silent-scenes")).toBeDefined();
  });

  it("stops complaining about the loop point once one is marked", () => {
    const analysis = analyzeStoryboard(project, healthyScenes());
    expect(analysis.warnings.find((w) => w.id === "no-loop")).toBeUndefined();
  });

  it("warns when the value beat is too thin", () => {
    const analysis = analyzeStoryboard(makeProject({ targetDurationMs: 30000 }), healthyScenes());
    const thin = analyzeStoryboard(project, [
      makeScene({ orderIndex: 0, beat: "hook", durationMs: 3000 }),
      makeScene({ orderIndex: 1, beat: "context", durationMs: 20000 }),
      makeScene({ orderIndex: 2, beat: "value", durationMs: 4000 }),
      makeScene({ orderIndex: 3, beat: "cta", durationMs: 3000 }),
    ]);
    expect(thin.warnings.find((w) => w.id === "thin-value")).toBeDefined();
    expect(analysis.warnings.find((w) => w.id === "thin-value")).toBeUndefined();
  });
});
