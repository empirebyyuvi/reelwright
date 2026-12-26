import { describe, expect, it } from "vitest";
import { CHECKLIST, evaluateChecklist, manualKeys } from "@/lib/checklist";
import { scoreHook } from "@/lib/hook/score";
import { healthyScenes, makeProject, strongContext, strongHook } from "./fixtures";

const project = makeProject();
const scenes = healthyScenes();
const report = scoreHook(strongHook(), strongContext());

const selectedTitles = [
  { id: "t1", kind: "title", body: "Cold brew in three steps", rationale: "", pattern: "", selected: true },
  { id: "t2", kind: "caption", body: "Three changes, no bitterness.", rationale: "", pattern: "", selected: true },
  { id: "t3", kind: "hashtag", body: "#coldbrew", rationale: "", pattern: "", selected: false },
];

function run(manual?: Record<string, { done: boolean; note: string }>) {
  return evaluateChecklist({ project, scenes, report, titles: selectedTitles }, new Map(Object.entries(manual ?? {})));
}

describe("pre-publish checklist", () => {
  it("defines exactly 7 manual decisions and 12 automatic checks", () => {
    expect(CHECKLIST.filter((c) => c.kind === "manual")).toHaveLength(7);
    expect(CHECKLIST.filter((c) => c.kind === "auto")).toHaveLength(12);
  });

  it("fails every automatic check when there is no report and no chosen copy", () => {
    const view = evaluateChecklist({ project, scenes, report: null, titles: [] }, new Map());
    expect(view.items.find((i) => i.key === "hook-score")?.state).toBe("fail");
    expect(view.items.find((i) => i.key === "title-chosen")?.state).toBe("fail");
    expect(view.items.find((i) => i.key === "caption-chosen")?.state).toBe("fail");
    expect(view.counts.fail).toBeGreaterThan(0);
    expect(view.readyToPublish).toBe(false);
  });

  it("passes every automatic check for a healthy project", () => {
    const view = run();
    const failing = view.items.filter((i) => i.kind === "auto" && i.state === "fail");
    expect(failing).toHaveLength(0);
    expect(view.counts.pass).toBe(12);
    expect(view.progress).toBe(Math.round((12 / 19) * 100));
  });

  it("never auto-completes a manual decision", () => {
    const view = run();
    expect(view.items.filter((i) => i.kind === "manual").every((i) => i.state === "todo")).toBe(true);
    expect(view.readyToPublish).toBe(false);
  });

  it("becomes ready only after every manual decision is made", () => {
    const allDone = Object.fromEntries(manualKeys().map((key) => [key, { done: true, note: "" }]));
    const view = run(allDone);
    expect(view.readyToPublish).toBe(true);
    expect(view.counts.todo).toBe(0);
    expect(view.progress).toBe(100);
  });

  it("keeps a note attached to a manual item", () => {
    const view = run({ "audio-rights": { done: false, note: "loop is self-recorded" } });
    expect(view.items.find((i) => i.key === "audio-rights")?.note).toBe("loop is self-recorded");
  });

  it("marks the hook budget check as failing when the hook runs long", () => {
    const longHook = scoreHook(
      { ...strongHook(), spoken: `${strongHook().spoken} and then a bit more talking` },
      strongContext(),
    );
    const view = evaluateChecklist({ project, scenes, report: longHook, titles: [] }, new Map());
    expect(view.items.find((i) => i.key === "hook-budget")?.state).toBe("fail");
  });
});
