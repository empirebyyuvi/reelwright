import type { ChecklistView } from "@/lib/checklist";
import type { StudioData } from "@/lib/serialize";
import type { StoryboardAnalysis } from "@/lib/storyboard";

/** The one payload shape the studio UI needs. Returned by GET /api/projects/:id. */
export type StudioPayload = StudioData & {
  analysis: StoryboardAnalysis;
  checklist: ChecklistView;
};
