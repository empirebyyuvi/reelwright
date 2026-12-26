/**
 * Server-side studio service. The only module that talks to the database.
 * Route handlers stay thin: parse input → call a function here → return JSON.
 */
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  checklistItems,
  hookAnalyses,
  projects,
  scenes as scenesTable,
  titleIdeas,
  type ProjectRow,
} from "@/db/schema";
import { manualKeys } from "@/lib/checklist";
import { generateIdeas } from "@/lib/hook/ideas";
import { scoreHook, type HookReport, type HookInput } from "@/lib/hook/score";
import { toProjectLike, toSceneLike, type ProjectLike, type SceneLike, type StudioData } from "@/lib/serialize";
import { analyzeStoryboard, type StoryboardAnalysis } from "@/lib/storyboard";

export type ProjectSummary = ProjectLike & { sceneCount: number; totalMs: number; updatedAt: string };

export type StudioRecord = {
  project: ProjectRow;
  scenes: SceneLike[];
  analysis: StoryboardAnalysis;
  report: HookReport | null;
  titles: StudioData["titles"];
  manual: Map<string, { done: boolean; note: string }>;
};

export async function listProjects(): Promise<ProjectSummary[]> {
  const rows = await db.select().from(projects).orderBy(desc(projects.updatedAt));
  if (rows.length === 0) return [];
  const sceneRows = await db
    .select()
    .from(scenesTable)
    .where(inArray(scenesTable.projectId, rows.map((r) => r.id)))
    .orderBy(asc(scenesTable.orderIndex));

  return rows.map((row) => {
    const mine = sceneRows.filter((s) => s.projectId === row.id);
    return {
      ...toProjectLike(row),
      updatedAt: row.updatedAt.toISOString(),
      sceneCount: mine.length,
      totalMs: mine.reduce((sum, s) => sum + s.durationMs, 0),
    };
  });
}

const DEFAULT_DURATIONS: Record<string, number> = {
  hook: 3000,
  context: 5000,
  value: 12000,
  payoff: 7000,
  cta: 3000,
};

export async function createProject(input: {
  name: string;
  topic?: string;
  platform?: string;
  goal?: string;
  audience?: string;
  targetDurationMs?: number;
  seedScenes?: boolean;
}): Promise<ProjectRow> {
  const [project] = await db
    .insert(projects)
    .values({
      name: input.name.slice(0, 120) || "Untitled reel",
      topic: (input.topic ?? "").slice(0, 200),
      platform: input.platform ?? "generic",
      goal: input.goal ?? "watch_time",
      audience: (input.audience ?? "").slice(0, 200),
      targetDurationMs: clampNumber(input.targetDurationMs ?? 45000, 5000, 180000),
    })
    .returning();

  if (input.seedScenes !== false) {
    const beats = ["hook", "context", "value", "payoff", "cta"];
    await db.insert(scenesTable).values(
      beats.map((beat, index) => ({
        projectId: project.id,
        orderIndex: index,
        beat,
        heading: beat === "hook" ? "First three seconds" : `${beat[0].toUpperCase()}${beat.slice(1)} beat`,
        shotType: beat === "hook" ? "medium" : beat === "value" ? "broll" : "medium",
        durationMs: DEFAULT_DURATIONS[beat] ?? 5000,
        onScreenText: "",
        voiceover: "",
        brollNotes: "",
        transition: "cut",
      })),
    );
  }

  await db
    .insert(checklistItems)
    .values(
      manualKeys().map((key) => ({
        projectId: project.id,
        key,
        kind: "manual" as const,
        category: categoryForKey(key),
        label: labelForKey(key),
      })),
    )
    .onConflictDoNothing();

  return project;
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

// Kept in sync with src/lib/checklist.ts definitions.
const MANUAL_META: Record<string, { category: string; label: string }> = {
  "technical-safe-zones": { category: "technical", label: "Text sits inside the platform safe zones" },
  "technical-loudness": { category: "audio", label: "Audio loudness checked on headphones and phone speaker" },
  "technical-export": { category: "technical", label: "Export at the platform resolution and frame rate" },
  "audio-rights": { category: "audio", label: "Music, footage and fonts are licensed or self-made" },
  "consent-people": { category: "accessibility", label: "Anyone recognisable in frame has agreed to appear" },
  "claims-verified": { category: "hook", label: "Every claim in the hook is true and verifiable" },
  "backup-assets": { category: "technical", label: "Project files named, backed up and reusable" },
};

function categoryForKey(key: string): string {
  return MANUAL_META[key]?.category ?? "general";
}

function labelForKey(key: string): string {
  return MANUAL_META[key]?.label ?? key;
}

export async function getStudio(id: string): Promise<StudioRecord | null> {
  const [project] = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  if (!project) return null;

  const sceneRows = await db
    .select()
    .from(scenesTable)
    .where(eq(scenesTable.projectId, id))
    .orderBy(asc(scenesTable.orderIndex));

  const [analysis, manual] = await Promise.all([
    loadAnalysis(project, sceneRows.map(toSceneLike)),
    db.select().from(checklistItems).where(eq(checklistItems.projectId, id)),
  ]);

  const titles = await db
    .select()
    .from(titleIdeas)
    .where(eq(titleIdeas.projectId, id))
    .orderBy(desc(titleIdeas.createdAt));

  return {
    project,
    scenes: sceneRows.map(toSceneLike),
    analysis: analysis.analysis,
    report: analysis.report,
    titles: titles.map((t) => ({
      id: t.id,
      kind: t.kind,
      body: t.body,
      rationale: t.rationale,
      pattern: t.pattern,
      selected: t.selected,
    })),
    manual: new Map(manual.filter((m) => m.kind === "manual").map((m) => [m.key, { done: m.done, note: m.note }])),
  };
}

export async function loadAnalysis(
  project: ProjectRow,
  sceneList: SceneLike[],
): Promise<{ analysis: StoryboardAnalysis; report: HookReport | null }> {
  const analysis = analyzeStoryboard(toProjectLike(project), sceneList);
  const [latest] = await db
    .select()
    .from(hookAnalyses)
    .where(eq(hookAnalyses.projectId, project.id))
    .orderBy(desc(hookAnalyses.revision))
    .limit(1);

  const draft: HookInput = latest
    ? { spoken: latest.spoken, onScreenText: latest.onScreenText, firstFrame: latest.firstFrame }
    : hookDraftFromScenes(sceneList);

  return {
    analysis,
    report: scoreHook(draft, hookContext(project, sceneList)),
  };
}

export function hookDraftFromScenes(sceneList: SceneLike[]): HookInput {
  const hookScene = [...sceneList].sort((a, b) => a.orderIndex - b.orderIndex)[0];
  return {
    spoken: hookScene?.voiceover ?? "",
    onScreenText: hookScene?.onScreenText ?? "",
    firstFrame: hookScene?.brollNotes ?? "",
  };
}

export function hookContext(project: ProjectRow, sceneList: SceneLike[]) {
  return {
    platform: project.platform as ReturnType<typeof platformKey>,
    hookBudgetMs: platformBudget(project.platform),
    goal: project.goal,
    topic: project.topic || project.name,
    hasPayoffScene: sceneList.some((s) => s.beat === "payoff"),
    hasLoopPoint: sceneList.some((s) => s.isLoopPoint),
    sceneCount: sceneList.length,
  };
}

function platformKey(platform: string) {
  return platform as "shorts" | "reels" | "tiktok" | "generic";
}

function platformBudget(platform: string): number {
  const budgets: Record<string, number> = { shorts: 3000, reels: 3000, tiktok: 2500, generic: 3000 };
  return budgets[platform] ?? 3000;
}

export async function updateProject(id: string, patch: Partial<ProjectLike>): Promise<ProjectRow | null> {
  const next: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.name !== undefined) next.name = patch.name.slice(0, 120);
  if (patch.topic !== undefined) next.topic = patch.topic.slice(0, 200);
  if (patch.platform !== undefined) next.platform = patch.platform;
  if (patch.goal !== undefined) next.goal = patch.goal;
  if (patch.audience !== undefined) next.audience = patch.audience.slice(0, 200);
  if (patch.targetDurationMs !== undefined) next.targetDurationMs = clampNumber(patch.targetDurationMs, 5000, 180000);
  if (patch.status !== undefined) next.status = patch.status;
  if (patch.notes !== undefined) next.notes = patch.notes.slice(0, 2000);

  const [row] = await db.update(projects).set(next).where(eq(projects.id, id)).returning();
  return row ?? null;
}

export async function deleteProject(id: string): Promise<void> {
  await db.delete(projects).where(eq(projects.id, id));
}

export async function createScene(projectId: string): Promise<SceneLike | null> {
  const existing = await db
    .select()
    .from(scenesTable)
    .where(eq(scenesTable.projectId, projectId))
    .orderBy(asc(scenesTable.orderIndex));
  if (existing.length === 0) return null;

  const [row] = await db
    .insert(scenesTable)
    .values({
      projectId,
      orderIndex: existing.length,
      beat: existing[existing.length - 1].beat,
      heading: "",
      shotType: "medium",
      durationMs: 4000,
    })
    .returning();
  return toSceneLike(row);
}

export async function updateScene(
  sceneId: string,
  patch: Partial<SceneLike>,
): Promise<SceneLike | null> {
  const next: Record<string, unknown> = { updatedAt: new Date() };
  if (patch.beat !== undefined) next.beat = patch.beat;
  if (patch.heading !== undefined) next.heading = patch.heading.slice(0, 160);
  if (patch.shotType !== undefined) next.shotType = patch.shotType;
  if (patch.durationMs !== undefined) next.durationMs = clampNumber(patch.durationMs, 300, 60000);
  if (patch.onScreenText !== undefined) next.onScreenText = patch.onScreenText.slice(0, 300);
  if (patch.voiceover !== undefined) next.voiceover = patch.voiceover.slice(0, 600);
  if (patch.brollNotes !== undefined) next.brollNotes = patch.brollNotes.slice(0, 600);
  if (patch.transition !== undefined) next.transition = patch.transition;
  if (patch.isLoopPoint !== undefined) next.isLoopPoint = patch.isLoopPoint;

  const [row] = await db.update(scenesTable).set(next).where(eq(scenesTable.id, sceneId)).returning();
  return row ? toSceneLike(row) : null;
}

export async function deleteScene(sceneId: string): Promise<void> {
  const [row] = await db.select().from(scenesTable).where(eq(scenesTable.id, sceneId)).limit(1);
  if (!row) return;
  await db.delete(scenesTable).where(eq(scenesTable.id, sceneId));
  await db.execute(sql`
    update scenes set order_index = order_index - 1
    where project_id = ${row.projectId} and order_index > ${row.orderIndex}
  `);
}

export async function moveScene(projectId: string, sceneId: string, direction: "up" | "down"): Promise<void> {
  const rows = await db
    .select()
    .from(scenesTable)
    .where(eq(scenesTable.projectId, projectId))
    .orderBy(asc(scenesTable.orderIndex));
  const index = rows.findIndex((r) => r.id === sceneId);
  if (index === -1) return;
  const swapWith = direction === "up" ? index - 1 : index + 1;
  if (swapWith < 0 || swapWith >= rows.length) return;

  const a = rows[index];
  const b = rows[swapWith];
  await db.update(scenesTable).set({ orderIndex: b.orderIndex }).where(eq(scenesTable.id, a.id));
  await db.update(scenesTable).set({ orderIndex: a.orderIndex }).where(eq(scenesTable.id, b.id));
}

export async function saveHookAnalysis(
  projectId: string,
  draft: HookInput,
  report: HookReport,
): Promise<{ revision: number; report: HookReport }> {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(hookAnalyses)
    .where(eq(hookAnalyses.projectId, projectId));

  const revision = Number(count) + 1;
  await db.insert(hookAnalyses).values({
    projectId,
    revision,
    score: report.score,
    verdict: report.band.label,
    spoken: draft.spoken,
    onScreenText: draft.onScreenText,
    firstFrame: draft.firstFrame,
    report,
  });

  // Keep the storyboard's first scene in sync so the export never drifts.
  const rows = await db
    .select()
    .from(scenesTable)
    .where(eq(scenesTable.projectId, projectId))
    .orderBy(asc(scenesTable.orderIndex))
    .limit(1);
  if (rows[0]) {
    await db
      .update(scenesTable)
      .set({
        voiceover: draft.spoken,
        onScreenText: draft.onScreenText,
        brollNotes: draft.firstFrame,
        beat: "hook",
        updatedAt: new Date(),
      })
      .where(eq(scenesTable.id, rows[0].id));
  }

  return { revision, report };
}

export async function hookHistory(projectId: string) {
  const rows = await db
    .select({ revision: hookAnalyses.revision, score: hookAnalyses.score, createdAt: hookAnalyses.createdAt })
    .from(hookAnalyses)
    .where(eq(hookAnalyses.projectId, projectId))
    .orderBy(desc(hookAnalyses.revision))
    .limit(12);
  return rows.map((r) => ({ revision: r.revision, score: r.score, createdAt: r.createdAt.toISOString() }));
}

export async function latestHookDraft(projectId: string) {
  const [row] = await db
    .select()
    .from(hookAnalyses)
    .where(eq(hookAnalyses.projectId, projectId))
    .orderBy(desc(hookAnalyses.revision))
    .limit(1);
  return row
    ? { spoken: row.spoken, onScreenText: row.onScreenText, firstFrame: row.firstFrame }
    : null;
}

export async function saveIdeas(
  projectId: string,
  ideas: Array<{ kind: string; body: string; rationale: string; pattern: string }>,
): Promise<number> {
  const kinds = [...new Set(ideas.map((i) => i.kind))];
  if (kinds.length) {
    await db
      .delete(titleIdeas)
      .where(and(eq(titleIdeas.projectId, projectId), inArray(titleIdeas.kind, kinds), eq(titleIdeas.selected, false)));
  }
  if (!ideas.length) return 0;
  const inserted = await db
    .insert(titleIdeas)
    .values(ideas.map((idea) => ({ projectId, ...idea, body: idea.body.slice(0, 1200) })))
    .returning({ id: titleIdeas.id });
  return inserted.length;
}

export async function selectIdea(projectId: string, ideaId: string, kind: string, selected: boolean) {
  if (selected) {
    await db
      .update(titleIdeas)
      .set({ selected: false })
      .where(and(eq(titleIdeas.projectId, projectId), eq(titleIdeas.kind, kind)));
  }
  await db.update(titleIdeas).set({ selected }).where(eq(titleIdeas.id, ideaId));
}

export async function addIdea(projectId: string, idea: { kind: string; body: string; rationale?: string }) {
  await db.insert(titleIdeas).values({
    projectId,
    kind: idea.kind,
    body: idea.body.slice(0, 1200),
    rationale: (idea.rationale ?? "Written by the creator.").slice(0, 400),
    pattern: "custom",
  });
}

export async function toggleChecklistItem(projectId: string, key: string, done: boolean, note?: string) {
  const patch: Record<string, unknown> = { done, updatedAt: new Date() };
  if (note !== undefined) patch.note = note.slice(0, 400);
  await db
    .update(checklistItems)
    .set(patch)
    .where(and(eq(checklistItems.projectId, projectId), eq(checklistItems.key, key)));
}

export async function ensureChecklistSeed(projectId: string): Promise<void> {
  await db
    .insert(checklistItems)
    .values(
      manualKeys().map((key) => ({
        projectId,
        key,
        kind: "manual" as const,
        category: categoryForKey(key),
        label: labelForKey(key),
      })),
    )
    .onConflictDoNothing();
}

export async function buildStudioData(record: StudioRecord): Promise<StudioData> {
  const { project, scenes, titles, manual, report } = record;
  const [history, latestDraft] = await Promise.all([hookHistory(project.id), latestHookDraft(project.id)]);
  const draft = latestDraft ?? { spoken: "", onScreenText: "", firstFrame: "" };

  return {
    project: toProjectLike(project),
    scenes,
    hookDraft: draft,
    latestAnalysis: report
      ? {
          id: "latest",
          revision: history[0]?.revision ?? 0,
          score: report.score,
          verdict: report.band.label,
          createdAt: new Date().toISOString(),
          draft,
          report,
        }
      : null,
    history,
    titles,
    manualChecklist: [...manual.entries()].map(([key, value]) => ({
      key,
      label: labelForKey(key),
      category: categoryForKey(key),
      done: value.done,
      note: value.note,
    })),
  };
}

export async function generateIdeasForProject(projectId: string): Promise<number> {
  const record = await getStudio(projectId);
  if (!record) return 0;
  const project = toProjectLike(record.project);
  const ideas = generateIdeas({
    name: project.name,
    topic: project.topic,
    audience: project.audience,
    goal: project.goal,
    platform: project.platform,
    scenes: record.scenes,
    totalMs: record.analysis.totalMs,
  });
  return saveIdeas(projectId, ideas);
}
