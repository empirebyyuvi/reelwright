"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GOALS, PLATFORMS, formatDuration } from "@/lib/presets";
import type { TabProps } from "./types";

const STATUSES = ["draft", "ready", "published"];

export function ProjectPanel({ data, api, analysis, checklist }: TabProps) {
  const router = useRouter();
  const project = data.project;
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Project settings</h2>
        <div className="mt-4 space-y-3">
          <label className="block text-sm">
            <span className="text-slate-300">Topic</span>
            <input
              value={project.topic}
              onChange={(e) => api.patchProject({ topic: e.target.value })}
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
            />
          </label>
          <label className="block text-sm">
            <span className="text-slate-300">Audience</span>
            <input
              value={project.audience}
              onChange={(e) => api.patchProject({ audience: e.target.value })}
              placeholder="who this is for, in one phrase"
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="text-slate-300">Format</span>
              <select
                value={project.platform}
                onChange={(e) => api.patchProject({ platform: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
              >
                {PLATFORMS.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="text-slate-300">Goal</span>
              <select
                value={project.goal}
                onChange={(e) => api.patchProject({ goal: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
              >
                {GOALS.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-sm">
            <span className="text-slate-300">
              Target runtime: <span className="font-semibold text-sky-300">{formatDuration(project.targetDurationMs)}</span>
            </span>
            <input
              type="range"
              min={5000}
              max={180000}
              step={1000}
              value={project.targetDurationMs}
              onChange={(e) => api.patchProject({ targetDurationMs: Number(e.target.value) })}
              className="mt-2 w-full accent-sky-400"
            />
          </label>
          <label className="block text-sm">
            <span className="text-slate-300">Status</span>
            <select
              value={project.status}
              onChange={(e) => void api.setStatus(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
            >
              {STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-slate-300">Notes</span>
            <textarea
              value={project.notes}
              onChange={(e) => api.patchProject({ notes: e.target.value })}
              rows={3}
              placeholder="Location, props, delivery date, anything the shoot needs."
              className="mt-1.5 w-full resize-y rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
            />
          </label>
        </div>
      </section>

      <section className="space-y-6">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Hand-off</h2>
          <p className="mt-1 text-xs text-slate-500">
            Everything is generated locally from your project. No uploads, no accounts.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={`/api/projects/${project.id}/export?format=markdown`}
              className="rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:brightness-110"
            >
              Download storyboard (.md)
            </a>
            <a
              href={`/api/projects/${project.id}/export?format=json`}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:border-sky-400/40 hover:text-white"
            >
              Download data (.json)
            </a>
          </div>
          <dl className="mt-4 space-y-1 text-[12px] text-slate-400">
            <div className="flex justify-between gap-3">
              <dt>Scenes</dt>
              <dd>{analysis.sceneCount}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Runtime</dt>
              <dd>{formatDuration(analysis.totalMs)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Chosen title</dt>
              <dd className="max-w-[60%] truncate text-right">
                {data.titles.find((t) => t.kind === "title" && t.selected)?.body ?? "—"}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>Checklist</dt>
              <dd>{checklist.progress}% cleared</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-rose-400/20 bg-rose-400/[0.05] p-5">
          <h2 className="text-sm font-semibold text-rose-200">Delete project</h2>
          <p className="mt-1 text-[12px] text-rose-100/70">
            Removes the project, its scenes, hook history, ideas, and checklist. This cannot be undone.
          </p>
          {confirmDelete ? (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await fetch(`/api/projects/${project.id}`, { method: "DELETE" });
                  router.push("/");
                }}
                className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-400"
              >
                Yes, delete it
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="mt-3 rounded-lg border border-rose-400/30 px-3 py-1.5 text-xs text-rose-200 transition hover:bg-rose-400/10"
            >
              Delete this project
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
