"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { evaluateChecklist } from "@/lib/checklist";
import type { HookReport } from "@/lib/hook/score";
import type { StudioPayload } from "@/lib/payload";
import type { HookDraft, SceneLike } from "@/lib/serialize";
import { formatDuration } from "@/lib/presets";
import { analyzeStoryboard, type StoryboardAnalysis } from "@/lib/storyboard";
import { ChecklistTab } from "./ChecklistTab";
import { HookLabTab } from "./HookLabTab";
import { IdeasTab } from "./IdeasTab";
import { ProjectPanel } from "./ProjectPanel";
import { StoryboardTab } from "./StoryboardTab";
import type { StudioApi } from "./types";

const TABS = [
  { key: "storyboard", label: "Storyboard" },
  { key: "hook", label: "Hook Lab" },
  { key: "ideas", label: "Titles & captions" },
  { key: "checklist", label: "Pre-publish" },
  { key: "project", label: "Project & export" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export function StudioWorkspace({ initial }: { initial: StudioPayload }) {
  const [data, setData] = useState<StudioPayload>(initial);
  const [tab, setTab] = useState<TabKey>("storyboard");
  const [busy, setBusy] = useState(false);
  const timers = useRef<Map<string, number>>(new Map());
  const router = useRouter();

  const projectId = data.project.id;

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/projects/${projectId}`, { cache: "no-store" });
    if (response.ok) setData((await response.json()) as StudioPayload);
  }, [projectId]);

  const patch = useCallback(
    (mutator: (current: StudioPayload) => StudioPayload) => setData((current) => mutator(current)),
    [],
  );

  const debouncedScenePatch = useCallback((id: string, body: Partial<SceneLike>) => {
    const timersMap = timers.current;
    const existing = timersMap.get(id);
    if (existing) window.clearTimeout(existing);
    const handle = window.setTimeout(async () => {
      timersMap.delete(id);
      await fetch(`/api/scenes/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    }, 500);
    timersMap.set(id, handle);
  }, []);

  const api: StudioApi = useMemo(
    () => ({
      patchProject: (projectPatch) => {
        patch((current) => ({ ...current, project: { ...current.project, ...projectPatch } }));
        void fetch(`/api/projects/${projectId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(projectPatch),
        });
      },
      patchScene: (id, scenePatch) => {
        patch((current) => ({
          ...current,
          scenes: current.scenes.map((scene) => (scene.id === id ? { ...scene, ...scenePatch } : scene)),
        }));
        debouncedScenePatch(id, scenePatch);
      },
      addScene: async () => {
        setBusy(true);
        await fetch(`/api/projects/${projectId}/scenes`, { method: "POST" });
        await refresh();
        setBusy(false);
      },
      moveScene: async (id, direction) => {
        setBusy(true);
        await fetch(`/api/scenes/${id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ move: direction }),
        });
        await refresh();
        setBusy(false);
      },
      deleteScene: async (id) => {
        setBusy(true);
        await fetch(`/api/scenes/${id}`, { method: "DELETE" });
        await refresh();
        setBusy(false);
      },
      analyseHook: async (draft: HookDraft) => {
        const response = await fetch(`/api/projects/${projectId}/hook`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...draft, save: false }),
        });
        if (!response.ok) return null;
        const payload = (await response.json()) as { report: HookReport };
        return payload.report;
      },
      saveHook: async (draft: HookDraft) => {
        setBusy(true);
        await fetch(`/api/projects/${projectId}/hook`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...draft, save: true }),
        });
        await refresh();
        setBusy(false);
        router.refresh();
      },
      generateIdeas: async () => {
        setBusy(true);
        await fetch(`/api/projects/${projectId}/ideas`, { method: "POST" });
        await refresh();
        setBusy(false);
      },
      selectIdea: async (ideaId, kind, selected) => {
        patch((current) => ({
          ...current,
          titles: current.titles.map((idea) =>
            idea.kind === kind ? { ...idea, selected: idea.id === ideaId ? selected : false } : idea,
          ),
        }));
        await fetch(`/api/projects/${projectId}/ideas`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ideaId, kind, selected }),
        });
      },
      addIdea: async (kind, body) => {
        setBusy(true);
        await fetch(`/api/projects/${projectId}/ideas`, {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind, body }),
        });
        await refresh();
        setBusy(false);
      },
      toggleChecklist: async (key, done, note) => {
        patch((current) => ({
          ...current,
          manualChecklist: current.manualChecklist.map((item) =>
            item.key === key ? { ...item, done, note: note ?? item.note } : item,
          ),
        }));
        await fetch(`/api/projects/${projectId}/checklist`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ key, done, note }),
        });
      },
      refresh,
      setStatus: async (status) => {
        await fetch(`/api/projects/${projectId}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status }),
        });
        patch((current) => ({ ...current, project: { ...current.project, status } }));
        router.refresh();
      },
    }),
    [debouncedScenePatch, patch, projectId, refresh, router],
  );

  // The scoring and checklist engines are pure modules, so the studio can
  // recompute them in the browser for instant feedback. The server recomputes
  // the same functions on save — one implementation, no drift.
  const analysis: StoryboardAnalysis = useMemo(
    () => analyzeStoryboard(data.project, data.scenes),
    [data.project, data.scenes],
  );

  const report = (data.latestAnalysis?.report ?? null) as HookReport | null;

  const checklist = useMemo(() => {
    const manual = new Map(data.manualChecklist.map((item) => [item.key, { done: item.done, note: item.note }]));
    return evaluateChecklist({ project: data.project, scenes: data.scenes, report, titles: data.titles }, manual);
  }, [data.manualChecklist, data.project, data.scenes, data.titles, report]);

  const tabProps = { data, api, analysis, checklist, report };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <input
              value={data.project.name}
              onChange={(e) => api.patchProject({ name: e.target.value })}
              className="w-full max-w-lg rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-2xl font-semibold tracking-tight outline-none transition hover:border-white/10 focus:border-sky-400/60"
            />
            <p className="mt-1.5 text-xs text-slate-400">
              {data.project.platform} · goal: {data.project.goal} · {analysis.sceneCount} scenes ·{" "}
              {formatDuration(analysis.totalMs)}
              <span className={analysis.withinSweetSpot ? " text-emerald-300" : " text-amber-300"}>
                {" "}
                ({analysis.withinSweetSpot ? "in sweet spot" : "outside sweet spot"})
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Stat label="Hook" value={`${report?.score ?? 0}`} hint={report?.band.label ?? "not scored"} />
            <Stat label="Checklist" value={`${checklist.progress}%`} hint={`${checklist.counts.pass}/${checklist.counts.total}`} />
            <Stat
              label="Runtime"
              value={formatDuration(analysis.totalMs)}
              hint={`${analysis.deltaMs >= 0 ? "+" : ""}${Math.round(analysis.deltaMs / 1000)}s vs target`}
            />
          </div>
        </div>

        <nav className="mt-5 flex flex-wrap gap-1.5 border-t border-white/5 pt-4">
          {TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                tab === item.key
                  ? "bg-sky-400/15 text-sky-200 ring-1 ring-sky-400/30"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              }`}
            >
              {item.label}
              {item.key === "checklist" && checklist.counts.fail > 0 ? (
                <span className="ml-2 rounded-full bg-rose-400/20 px-1.5 text-[11px] text-rose-200">
                  {checklist.counts.fail}
                </span>
              ) : null}
            </button>
          ))}
          <span className="ml-auto flex items-center gap-2 text-xs text-slate-500">
            {busy ? <span className="text-sky-300">saving…</span> : null}
            <span className={`rounded-full px-2 py-0.5 ${statusTone(data.project.status)}`}>{data.project.status}</span>
          </span>
        </nav>
      </div>

      {tab === "storyboard" ? <StoryboardTab {...tabProps} /> : null}
      {tab === "hook" ? <HookLabTab {...tabProps} /> : null}
      {tab === "ideas" ? <IdeasTab {...tabProps} /> : null}
      {tab === "checklist" ? <ChecklistTab {...tabProps} /> : null}
      {tab === "project" ? <ProjectPanel {...tabProps} /> : null}
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/60 px-3 py-2 text-right">
      <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500">{label}</p>
      <p className="text-lg font-semibold leading-tight text-slate-100">{value}</p>
      <p className="text-[11px] text-slate-500">{hint}</p>
    </div>
  );
}

function statusTone(status: string): string {
  if (status === "published") return "bg-emerald-400/15 text-emerald-200";
  if (status === "ready") return "bg-sky-400/15 text-sky-200";
  return "bg-slate-500/15 text-slate-300";
}
