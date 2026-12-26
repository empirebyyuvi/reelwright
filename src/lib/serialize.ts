/**
 * Plain (JSON-safe) view types shared by the server routes and the client UI.
 * Dates become ISO strings so the same shape can cross the network boundary.
 */
import type { ChecklistItemRow, HookAnalysisRow, ProjectRow, SceneRow, TitleIdeaRow } from "@/db/schema";

export type SceneLike = {
  id: string;
  projectId: string;
  orderIndex: number;
  beat: string;
  heading: string;
  shotType: string;
  durationMs: number;
  onScreenText: string;
  voiceover: string;
  brollNotes: string;
  transition: string;
  isLoopPoint: boolean;
};

export type ProjectLike = {
  id: string;
  name: string;
  topic: string;
  platform: string;
  goal: string;
  audience: string;
  targetDurationMs: number;
  status: string;
  notes: string;
};

/** Structural superset used by the idea generator so tests can pass plain objects. */
export type SceneRowLike = SceneLike;

export function toSceneLike(row: SceneRow): SceneLike {
  return {
    id: row.id,
    projectId: row.projectId,
    orderIndex: row.orderIndex,
    beat: row.beat,
    heading: row.heading,
    shotType: row.shotType,
    durationMs: row.durationMs,
    onScreenText: row.onScreenText,
    voiceover: row.voiceover,
    brollNotes: row.brollNotes,
    transition: row.transition,
    isLoopPoint: row.isLoopPoint,
  };
}

export function toProjectLike(row: ProjectRow): ProjectLike {
  return {
    id: row.id,
    name: row.name,
    topic: row.topic,
    platform: row.platform,
    goal: row.goal,
    audience: row.audience,
    targetDurationMs: row.targetDurationMs,
    status: row.status,
    notes: row.notes,
  };
}

export type HookDraft = {
  spoken: string;
  onScreenText: string;
  firstFrame: string;
};

export type HookAnalysisView = {
  id: string;
  revision: number;
  score: number;
  verdict: string;
  createdAt: string;
  draft: HookDraft;
  report: unknown;
};

export function toHookAnalysisView(row: HookAnalysisRow): HookAnalysisView {
  return {
    id: row.id,
    revision: row.revision,
    score: row.score,
    verdict: row.verdict,
    createdAt: row.createdAt.toISOString(),
    draft: { spoken: row.spoken, onScreenText: row.onScreenText, firstFrame: row.firstFrame },
    report: row.report,
  };
}

export type TitleIdeaView = {
  id: string;
  kind: string;
  body: string;
  rationale: string;
  pattern: string;
  selected: boolean;
};

export function toTitleIdeaView(row: TitleIdeaRow): TitleIdeaView {
  return {
    id: row.id,
    kind: row.kind,
    body: row.body,
    rationale: row.rationale,
    pattern: row.pattern,
    selected: row.selected,
  };
}

export type ChecklistItemView = {
  key: string;
  label: string;
  category: string;
  kind: "auto" | "manual";
  state: "pass" | "fail" | "todo";
  detail: string;
  done: boolean;
  note: string;
};

export function toChecklistRow(row: ChecklistItemRow): ChecklistItemView {
  return {
    key: row.key,
    label: row.label,
    category: row.category,
    kind: "manual",
    state: row.done ? "pass" : "todo",
    detail: "",
    done: row.done,
    note: row.note,
  };
}

export type StudioData = {
  project: ProjectLike;
  scenes: SceneLike[];
  hookDraft: HookDraft;
  latestAnalysis: HookAnalysisView | null;
  history: Array<{ revision: number; score: number; createdAt: string }>;
  titles: TitleIdeaView[];
  manualChecklist: Array<{ key: string; label: string; category: string; done: boolean; note: string }>;
};

export const EMPTY_STUDIO: StudioData = {
  project: {
    id: "",
    name: "Untitled reel",
    topic: "",
    platform: "generic",
    goal: "watch_time",
    audience: "",
    targetDurationMs: 45000,
    status: "draft",
    notes: "",
  },
  scenes: [],
  hookDraft: { spoken: "", onScreenText: "", firstFrame: "" },
  latestAnalysis: null,
  history: [],
  titles: [],
  manualChecklist: [],
};
