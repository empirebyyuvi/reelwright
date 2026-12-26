import { describe, expect, it } from "vitest";
import { evaluateChecklist } from "@/lib/checklist";
import { scoreHook } from "@/lib/hook/score";
import { toJson, toMarkdown, type ExportBundle } from "@/lib/export";
import { analyzeStoryboard } from "@/lib/storyboard";
import { healthyScenes, makeProject, strongContext, strongHook } from "./fixtures";

const project = makeProject();
const scenes = healthyScenes();

function bundle(): ExportBundle {
  return {
    project,
    scenes,
    analysis: analyzeStoryboard(project, scenes),
    report: scoreHook(strongHook(), strongContext()),
    checklist: evaluateChecklist(
      {
        project,
        scenes,
        report: scoreHook(strongHook(), strongContext()),
        titles: [
          { id: "t1", kind: "title", body: "Cold brew in three steps", rationale: "", pattern: "", selected: true },
        ],
      },
      new Map(),
    ),
    titles: [
      { id: "t1", kind: "title", body: "Cold brew in three steps", rationale: "", pattern: "", selected: true },
    ],
    exportedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("markdown export", () => {
  it("contains every scene as a table row", () => {
    const markdown = toMarkdown(bundle());
    expect(markdown).toContain("| 1 | Hook |");
    expect(markdown).toContain(`| ${scenes.length} |`);
    expect(markdown).toContain("step 1: grind coarser");
  });

  it("includes the hook score with rule detail", () => {
    const markdown = toMarkdown(bundle());
    expect(markdown).toContain("## Hook score");
    expect(markdown).toContain("Concrete promise");
    expect(markdown).toContain("evidence:");
  });

  it("includes the chosen title and the checklist", () => {
    const markdown = toMarkdown(bundle());
    expect(markdown).toContain("### title");
    expect(markdown).toContain("## Pre-publish checklist");
    expect(markdown).toContain("- [x] (auto)");
  });

  it("escapes pipes inside table cells", () => {
    const withPipe = toMarkdown({
      ...bundle(),
      scenes: scenes.map((scene, index) =>
        index === 0 ? { ...scene, onScreenText: "step 1 | grind coarser" } : scene,
      ),
    });
    expect(withPipe).toContain("step 1 \\| grind coarser");
  });
});

describe("json export", () => {
  it("round-trips without losing scenes", () => {
    const parsed = JSON.parse(toJson(bundle())) as ExportBundle;
    expect(parsed.scenes).toHaveLength(scenes.length);
    expect(parsed.project.id).toBe(project.id);
    expect(parsed.report?.score).toBe(bundle().report?.score);
  });

  it("keeps the analysis and checklist views", () => {
    const parsed = JSON.parse(toJson(bundle())) as ExportBundle;
    expect(parsed.analysis.coverage).toHaveLength(5);
    expect(parsed.checklist.items.length).toBeGreaterThan(0);
  });
});
