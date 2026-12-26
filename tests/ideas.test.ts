import { describe, expect, it } from "vitest";
import { generateIdeas, keywords, titleRelevance } from "@/lib/hook/ideas";
import { STOPWORDS } from "@/lib/hook/signals";
import { healthyScenes, makeProject } from "./fixtures";

const context = {
  name: makeProject().name,
  topic: makeProject().topic,
  audience: makeProject().audience,
  goal: "watch_time",
  platform: "reels",
  scenes: healthyScenes(),
  totalMs: 30000,
};

describe("idea scaffolds", () => {
  it("returns at least one idea of every kind", () => {
    const ideas = generateIdeas(context);
    for (const kind of ["title", "caption", "hashtag", "description"]) {
      expect(ideas.filter((idea) => idea.kind === kind).length).toBeGreaterThan(0);
    }
  });

  it("never emits an empty body and always explains itself", () => {
    const ideas = generateIdeas(context);
    expect(ideas.every((idea) => idea.body.trim().length > 0)).toBe(true);
    expect(ideas.every((idea) => idea.rationale.trim().length > 0)).toBe(true);
    expect(ideas.every((idea) => idea.pattern.trim().length > 0)).toBe(true);
  });

  it("pulls subjects from the creator's own storyboard", () => {
    const ideas = generateIdeas(context);
    const description = ideas.find((idea) => idea.kind === "description")!;
    expect(description.body.toLowerCase()).toContain("step 1: grind coarser");
    expect(description.body).toContain("6 scenes");
  });

  it("falls back to project words when the storyboard is empty", () => {
    const ideas = generateIdeas({ ...context, scenes: [], topic: "" });
    expect(ideas.every((idea) => idea.body.trim().length > 10)).toBe(true);
    expect(JSON.stringify(ideas)).not.toContain("{topic}");
    expect(JSON.stringify(ideas)).not.toContain("undefined");
  });

  it("filters title templates by the project goal", () => {
    const watchTime = generateIdeas(context).filter((i) => i.kind === "title");
    const clicks = generateIdeas({ ...context, goal: "clicks" }).filter((i) => i.kind === "title");
    expect(watchTime.length).toBeGreaterThan(0);
    expect(clicks.length).toBeGreaterThan(0);
    expect(watchTime.map((i) => i.pattern)).not.toEqual(clicks.map((i) => i.pattern));
  });

  it("extracts keywords from the storyboard corpus and drops stopwords", () => {
    const list = keywords(context, 5);
    expect(list.length).toBeGreaterThan(0);
    expect(list.every((word) => word.length >= 3 && !STOPWORDS.has(word))).toBe(true);
    // "grind" appears in a heading, on-screen text and the voiceover of the fixture.
    expect(list).toContain("grind");
    expect(list).toContain("cold");
  });

  it("scores title relevance against the storyboard keywords", () => {
    const onTopic = titleRelevance("cold brew, three steps", context);
    const offTopic = titleRelevance("a story about nothing", context);
    expect(onTopic.score).toBeGreaterThan(offTopic.score);
  });
});
