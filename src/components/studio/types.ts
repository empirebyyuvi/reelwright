import type { ChecklistView } from "@/lib/checklist";
import type { HookReport } from "@/lib/hook/score";
import type { StudioPayload } from "@/lib/payload";
import type { HookDraft, ProjectLike, SceneLike } from "@/lib/serialize";
import type { StoryboardAnalysis } from "@/lib/storyboard";

/** Everything the studio tabs can do, expressed as one small interface. */
export type StudioApi = {
  patchProject: (patch: Partial<ProjectLike>) => void;
  patchScene: (id: string, patch: Partial<SceneLike>) => void;
  addScene: () => Promise<void>;
  moveScene: (id: string, direction: "up" | "down") => Promise<void>;
  deleteScene: (id: string) => Promise<void>;
  analyseHook: (draft: HookDraft) => Promise<HookReport | null>;
  saveHook: (draft: HookDraft) => Promise<void>;
  generateIdeas: () => Promise<void>;
  selectIdea: (ideaId: string, kind: string, selected: boolean) => Promise<void>;
  addIdea: (kind: string, body: string) => Promise<void>;
  toggleChecklist: (key: string, done: boolean, note?: string) => Promise<void>;
  refresh: () => Promise<void>;
  setStatus: (status: string) => Promise<void>;
};

export type TabProps = {
  data: StudioPayload;
  api: StudioApi;
  analysis: StoryboardAnalysis;
  checklist: ChecklistView;
  report: HookReport | null;
};
