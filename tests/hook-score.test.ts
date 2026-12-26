import { describe, expect, it } from "vitest";
import { HOOK_RULES, HOOK_RULE_WEIGHT_TOTAL, evaluateDeductions } from "@/lib/hook/rules";
import { BANDS, bandFor, emptyInput, normaliseInput, scoreHook } from "@/lib/hook/score";
import { strongContext, strongHook } from "./fixtures";

const ctx = strongContext();

describe("hook score engine", () => {
  it("is pure: the same input and context produce an identical report", () => {
    const a = scoreHook(strongHook(), ctx);
    const b = scoreHook(strongHook(), ctx);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("scores an empty hook at zero and calls it weak", () => {
    const report = scoreHook(emptyInput(), { ...ctx, hasPayoffScene: false, hasLoopPoint: false });
    expect(report.score).toBe(0);
    expect(report.band.key).toBe("weak");
    expect(report.metrics.spokenWords).toBe(0);
  });

  it("weights sum to exactly 100 points", () => {
    expect(HOOK_RULE_WEIGHT_TOTAL).toBe(100);
    expect(HOOK_RULES).toHaveLength(9);
  });

  it("gives full credit to the concrete-promise rule when a number and a measurable word are present", () => {
    const report = scoreHook({ spoken: "3 steps to colder coffee", onScreenText: "", firstFrame: "" }, ctx);
    const rule = report.rules.find((r) => r.id === "concrete-promise")!;
    expect(rule.earned).toBe(16);
    expect(rule.evidence.length).toBeGreaterThan(0);
  });

  it("gives no credit when the hook has no numbers and no measurable vocabulary", () => {
    const report = scoreHook({ spoken: "something about coffee", onScreenText: "", firstFrame: "" }, ctx);
    expect(report.rules.find((r) => r.id === "concrete-promise")!.earned).toBe(0);
  });

  it("caps the three-second budget rule when the spoken line is far too long", () => {
    const long = { spoken: "word ".repeat(40).trim(), onScreenText: "", firstFrame: "" };
    const report = scoreHook(long, ctx);
    expect(report.rules.find((r) => r.id === "economy")!.earned).toBeLessThan(6);
    expect(report.metrics.spokenWords).toBe(40);
  });

  it("rewards a tight hook with full budget credit", () => {
    const report = scoreHook(strongHook(), ctx);
    expect(report.rules.find((r) => r.id === "economy")!.earned).toBe(12);
  });

  it("scores the visual anchor at zero when no first frame is described", () => {
    const report = scoreHook(strongHook(), ctx);
    expect(report.rules.find((r) => r.id === "visual-anchor")!.earned).toBe(14);

    const noFrame = scoreHook({ ...strongHook(), firstFrame: "" }, ctx);
    expect(noFrame.rules.find((r) => r.id === "visual-anchor")!.earned).toBe(0);
  });

  it("wires the open-loop rule to the storyboard instead of the words", () => {
    const wired = scoreHook(strongHook(), ctx);
    expect(wired.rules.find((r) => r.id === "open-loop")!.earned).toBe(8);

    const unwired = scoreHook(strongHook(), { ...ctx, hasPayoffScene: false, hasLoopPoint: false });
    expect(unwired.rules.find((r) => r.id === "open-loop")!.earned).toBe(0);
  });

  it("rewards direct address and penalises its absence", () => {
    const withYou = scoreHook({ spoken: "your morning coffee ritual", onScreenText: "", firstFrame: "" }, ctx);
    expect(withYou.rules.find((r) => r.id === "second-person")!.earned).toBe(10);

    const noYou = scoreHook({ spoken: "the morning coffee ritual", onScreenText: "", firstFrame: "" }, ctx);
    expect(noYou.rules.find((r) => r.id === "second-person")!.earned).toBe(0);
  });

  it("never exceeds 100 points even when every rule passes", () => {
    const report = scoreHook(strongHook(), ctx);
    const earned = report.rules.reduce((sum, rule) => sum + rule.earned, 0);
    expect(earned).toBeLessThanOrEqual(100);
    expect(report.score).toBeLessThanOrEqual(100);
  });

  it("returns at least one suggestion for a failing rule", () => {
    const report = scoreHook(emptyInput(), { ...ctx, hasPayoffScene: false, hasLoopPoint: false });
    expect(report.suggestions.length).toBeGreaterThan(0);
    expect(report.suggestions.every((s) => s.detail.length > 0)).toBe(true);
  });

  it("maps band boundaries exactly as documented", () => {
    expect(bandFor(100).key).toBe("thumb-stopper");
    expect(bandFor(90).key).toBe("thumb-stopper");
    expect(bandFor(89).key).toBe("strong");
    expect(bandFor(75).key).toBe("strong");
    expect(bandFor(74).key).toBe("workable");
    expect(bandFor(60).key).toBe("workable");
    expect(bandFor(59).key).toBe("fragile");
    expect(bandFor(40).key).toBe("fragile");
    expect(bandFor(39).key).toBe("weak");
    expect(bandFor(0).key).toBe("weak");
    expect(BANDS.map((b) => b.min)).toEqual([90, 75, 60, 40, 0]);
  });
});

describe("hook deductions", () => {
  it("flags a hashtag inside the hook", () => {
    const deductions = evaluateDeductions({ spoken: "#coffee hacks today", onScreenText: "", firstFrame: "" });
    expect(deductions.find((d) => d.id === "hashtag-in-hook")).toBeDefined();
  });

  it("flags a link inside the hook", () => {
    const deductions = evaluateDeductions({
      spoken: "read the guide at https://example.test",
      onScreenText: "",
      firstFrame: "",
    });
    expect(deductions.find((d) => d.id === "link-in-hook")).toBeDefined();
  });

  it("flags an overclaim that has no number to back it up", () => {
    const noNumber = evaluateDeductions({ spoken: "the insane way to make coffee", onScreenText: "", firstFrame: "" });
    expect(noNumber.find((d) => d.id === "unverifiable-overclaim")).toBeDefined();

    const withNumber = evaluateDeductions({ spoken: "the insane 3 minute coffee method", onScreenText: "", firstFrame: "" });
    expect(withNumber.find((d) => d.id === "unverifiable-overclaim")).toBeUndefined();
  });

  it("flags on-screen text that duplicates the voiceover", () => {
    const deductions = evaluateDeductions({
      spoken: "cold brew in three steps",
      onScreenText: "cold brew in three steps",
      firstFrame: "",
    });
    expect(deductions.find((d) => d.id === "duplicate-channels")).toBeDefined();
  });

  it("reduces the final score by the sum of deductions", () => {
    const input = { spoken: "#coffee, INSANE RESULTS!!!", onScreenText: "#coffee, INSANE RESULTS!!!", firstFrame: "" };
    const report = scoreHook(normaliseInput(input), ctx);
    const total = report.deductions.reduce((sum, d) => sum + d.points, 0);
    expect(report.deductionTotal).toBe(total);
    expect(report.score).toBe(Math.max(0, report.baseScore - total));
  });
});
