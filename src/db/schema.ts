/**
 * Reelwright data model.
 *
 * Design notes
 * ------------
 * - Everything is scoped to a `project` (one vertical reel = one project).
 * - `scenes` are ordered by `orderIndex` (0-based). Reordering is an explicit
 *   API call so the client stays dumb and the server owns the ordering.
 * - `hookAnalyses` keeps every revision so a creator can see whether a hook
 *   actually improved between drafts. Nothing is overwritten.
 * - `checklistItems` stores the *manual* decisions; automatic checks are always
 *   recomputed from project + scenes at read time (see src/lib/checklist.ts).
 * - No third-party service ids, no analytics, no user accounts in the MVP.
 */
import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  topic: text("topic").notNull().default(""),
  platform: text("platform").notNull().default("generic"), // shorts | reels | tiktok | generic
  goal: text("goal").notNull().default("watch_time"), // watch_time | follows | clicks | saves | education
  audience: text("audience").notNull().default(""),
  targetDurationMs: integer("target_duration_ms").notNull().default(45000),
  status: text("status").notNull().default("draft"), // draft | ready | published
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const scenes = pgTable(
  "scenes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull().default(0),
    beat: text("beat").notNull().default("context"), // hook | context | value | payoff | cta
    heading: text("heading").notNull().default(""),
    shotType: text("shot_type").notNull().default("medium"), // see SHOT_TYPES
    durationMs: integer("duration_ms").notNull().default(4000),
    onScreenText: text("on_screen_text").notNull().default(""),
    voiceover: text("voiceover").notNull().default(""),
    brollNotes: text("broll_notes").notNull().default(""),
    transition: text("transition").notNull().default("cut"), // cut | whip | match | mask | handoff | hold
    isLoopPoint: boolean("is_loop_point").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("scenes_project_order_idx").on(table.projectId, table.orderIndex)],
);

export const hookAnalyses = pgTable(
  "hook_analyses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    revision: integer("revision").notNull().default(1),
    score: integer("score").notNull().default(0),
    verdict: text("verdict").notNull().default(""),
    spoken: text("spoken").notNull().default(""),
    onScreenText: text("on_screen_text").notNull().default(""),
    firstFrame: text("first_frame").notNull().default(""),
    report: jsonb("report").notNull(), // HookReport from src/lib/hook
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("hook_project_rev_idx").on(table.projectId, table.revision)],
);

export const titleIdeas = pgTable(
  "title_ideas",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // title | caption | hashtag | description
    body: text("body").notNull(),
    rationale: text("rationale").notNull().default(""),
    pattern: text("pattern").notNull().default(""),
    selected: boolean("selected").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("title_project_kind_idx").on(table.projectId, table.kind)],
);

export const checklistItems = pgTable(
  "checklist_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    category: text("category").notNull().default("general"),
    kind: text("kind").notNull().default("manual"), // auto | manual
    label: text("label").notNull(),
    done: boolean("done").notNull().default(false),
    note: text("note").notNull().default(""),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique("checklist_project_key_uniq").on(table.projectId, table.key)],
);

export const projectRelations = relations(projects, ({ many }) => ({
  scenes: many(scenes),
  hookAnalyses: many(hookAnalyses),
  titleIdeas: many(titleIdeas),
  checklistItems: many(checklistItems),
}));

export const sceneRelations = relations(scenes, ({ one }) => ({
  project: one(projects, { fields: [scenes.projectId], references: [projects.id] }),
}));

export type ProjectRow = typeof projects.$inferSelect;
export type SceneRow = typeof scenes.$inferSelect;
export type HookAnalysisRow = typeof hookAnalyses.$inferSelect;
export type TitleIdeaRow = typeof titleIdeas.$inferSelect;
export type ChecklistItemRow = typeof checklistItems.$inferSelect;
