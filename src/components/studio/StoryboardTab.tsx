"use client";

import { BEATS, SHOT_TYPES, TRANSITIONS, beatSpec, formatDuration, msToSeconds, shotTypeSpec } from "@/lib/presets";
import type { SceneLike } from "@/lib/serialize";
import type { TabProps } from "./types";

export function StoryboardTab({ data, api, analysis }: TabProps) {
  const scenes = [...data.scenes].sort((a, b) => a.orderIndex - b.orderIndex);
  const scaleMax = Math.max(analysis.totalMs, data.project.targetDurationMs, 1000);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Timeline</h2>
          <p className="text-xs text-slate-500">
            {formatDuration(analysis.totalMs)} planned · target {formatDuration(data.project.targetDurationMs)}
          </p>
        </div>

        <div className="relative mt-4 h-10 w-full overflow-hidden rounded-xl border border-white/10 bg-slate-900/70">
          <div className="flex h-full">
            {scenes.map((scene) => (
              <div
                key={scene.id}
                title={`#${scene.orderIndex + 1} ${scene.heading || beatSpec(scene.beat).label} · ${msToSeconds(scene.durationMs)}s`}
                className="group relative h-full border-r border-slate-950/60"
                style={{
                  width: `${(scene.durationMs / scaleMax) * 100}%`,
                  background: beatSpec(scene.beat).color,
                  opacity: 0.85,
                }}
              >
                <span className="absolute inset-0 grid place-items-center text-[10px] font-bold text-slate-950">
                  {scene.durationMs / scaleMax > 0.07 ? scene.orderIndex + 1 : ""}
                </span>
              </div>
            ))}
          </div>
          <div
            className="absolute top-0 h-full w-0.5 bg-white/70"
            style={{ left: `${(data.project.targetDurationMs / scaleMax) * 100}%` }}
            title="Target runtime"
          />
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-5">
          {analysis.coverage.map((cov) => {
            const inRange = cov.share >= cov.recommended[0] * 100 && cov.share <= cov.recommended[1] * 100;
            return (
              <div key={cov.key} className="rounded-xl border border-white/10 bg-slate-900/50 p-3">
                <p className="text-xs font-medium" style={{ color: cov.color }}>
                  {cov.label}
                </p>
                <p className="mt-1 text-sm font-semibold text-slate-100">
                  {cov.present ? `${msToSeconds(cov.ms)}s` : "missing"}
                </p>
                <p className={`text-[11px] ${inRange ? "text-emerald-300" : "text-slate-500"}`}>
                  {cov.share}% · target {Math.round(cov.recommended[0] * 100)}–{Math.round(cov.recommended[1] * 100)}%
                </p>
              </div>
            );
          })}
        </div>

        {analysis.warnings.length ? (
          <ul className="mt-4 space-y-1.5">
            {analysis.warnings.map((warning) => (
              <li key={warning.id} className="flex gap-2 text-[13px]">
                <span
                  className={
                    warning.severity === "block"
                      ? "text-rose-300"
                      : warning.severity === "warn"
                        ? "text-amber-300"
                        : "text-sky-300"
                  }
                >
                  ●
                </span>
                <span className="text-slate-300">{warning.message}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-[13px] text-emerald-300">No structural warnings — the storyboard shape holds up.</p>
        )}
      </section>

      <section className="space-y-4">
        {scenes.map((scene) => (
          <SceneCard
            key={scene.id}
            scene={scene}
            isFirst={scene.orderIndex === 0}
            hookBudgetSeconds={msToSeconds(hookBudgetFor(data.project.platform))}
            onChange={(patch) => api.patchScene(scene.id, patch)}
            onMove={(direction) => void api.moveScene(scene.id, direction)}
            onDelete={() => void api.deleteScene(scene.id)}
          />
        ))}

        <button
          type="button"
          onClick={() => void api.addScene()}
          className="w-full rounded-2xl border border-dashed border-white/15 py-4 text-sm text-slate-400 transition hover:border-sky-400/40 hover:text-sky-200"
        >
          + Add scene
        </button>
      </section>
    </div>
  );
}

function hookBudgetFor(platform: string): number {
  if (platform === "tiktok") return 2500;
  return 3000;
}

type SceneCardProps = {
  scene: SceneLike;
  isFirst: boolean;
  hookBudgetSeconds: number;
  onChange: (patch: Partial<SceneLike>) => void;
  onMove: (direction: "up" | "down") => void;
  onDelete: () => void;
};

function SceneCard({ scene, isFirst, hookBudgetSeconds, onChange, onMove, onDelete }: SceneCardProps) {
  const spec = shotTypeSpec(scene.shotType);
  const words = scene.voiceover.trim().split(/\s+/).filter(Boolean).length;
  const speechSeconds = spec && spec.wordsPerSecond > 0 ? words / spec.wordsPerSecond : 0;
  const over = speechSeconds > scene.durationMs / 1000;
  const seconds = msToSeconds(scene.durationMs);
  const tooLong = isFirst && seconds > hookBudgetSeconds + 1.5;

  return (
    <article className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-sm font-bold text-slate-950"
          style={{ background: beatSpec(scene.beat).color }}
        >
          {scene.orderIndex + 1}
        </span>

        <select
          value={scene.beat}
          onChange={(e) => onChange({ beat: e.target.value })}
          className="rounded-lg border border-white/10 bg-slate-900/70 px-2 py-1.5 text-xs outline-none focus:border-sky-400/60"
        >
          {BEATS.map((beat) => (
            <option key={beat.key} value={beat.key}>
              {beat.label}
            </option>
          ))}
        </select>

        <select
          value={scene.shotType}
          onChange={(e) => onChange({ shotType: e.target.value })}
          className="rounded-lg border border-white/10 bg-slate-900/70 px-2 py-1.5 text-xs outline-none focus:border-sky-400/60"
        >
          {SHOT_TYPES.map((shot) => (
            <option key={shot.key} value={shot.key}>
              {shot.label}
            </option>
          ))}
        </select>

        <select
          value={scene.transition}
          onChange={(e) => onChange({ transition: e.target.value })}
          className="rounded-lg border border-white/10 bg-slate-900/70 px-2 py-1.5 text-xs outline-none focus:border-sky-400/60"
        >
          {TRANSITIONS.map((transition) => (
            <option key={transition} value={transition}>
              {transition}
            </option>
          ))}
        </select>

        <label className="flex items-center gap-2 text-[11px] text-slate-400">
          <input
            type="range"
            min={300}
            max={20000}
            step={100}
            value={scene.durationMs}
            onChange={(e) => onChange({ durationMs: Number(e.target.value) })}
            className="w-32 accent-sky-400"
          />
          <span className={tooLong ? "text-amber-300" : "text-slate-200"}>{seconds}s</span>
        </label>

        <label className="flex items-center gap-1.5 text-[11px] text-slate-400">
          <input
            type="checkbox"
            checked={scene.isLoopPoint}
            onChange={(e) => onChange({ isLoopPoint: e.target.checked })}
            className="accent-emerald-400"
          />
          loop point
        </label>

        <div className="ml-auto flex items-center gap-1">
          <IconButton label="Move up" onClick={() => onMove("up")}>
            ↑
          </IconButton>
          <IconButton label="Move down" onClick={() => onMove("down")}>
            ↓
          </IconButton>
          <IconButton label="Delete scene" onClick={onDelete} danger>
            ✕
          </IconButton>
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-[1fr_190px]">
        <div className="space-y-2.5">
          <input
            value={scene.heading}
            onChange={(e) => onChange({ heading: e.target.value })}
            placeholder="Scene heading (what happens)"
            className="w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
          />
          <div className="relative">
            <input
              value={scene.onScreenText}
              onChange={(e) => onChange({ onScreenText: e.target.value })}
              placeholder="On-screen text (≤ 40 characters reads in one glance)"
              maxLength={120}
              className="w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 pr-16 text-sm outline-none focus:border-sky-400/60"
            />
            <span
              className={`absolute right-2 top-2 text-[11px] tabular-nums ${
                scene.onScreenText.length > 40 ? "text-amber-300" : "text-slate-500"
              }`}
            >
              {scene.onScreenText.length}/40
            </span>
          </div>
          <textarea
            value={scene.voiceover}
            onChange={(e) => onChange({ voiceover: e.target.value })}
            rows={2}
            placeholder="Voiceover line"
            className="w-full resize-y rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
          />
          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <span className={over ? "text-amber-300" : "text-slate-500"}>
              {words} words ≈ {speechSeconds.toFixed(1)}s spoken in a {spec?.label ?? "shot"}
            </span>
            {over ? <span className="text-amber-300">· tight for this shot type</span> : null}
          </div>
          <textarea
            value={scene.brollNotes}
            onChange={(e) => onChange({ brollNotes: e.target.value })}
            rows={2}
            placeholder="B-roll / first-frame notes (object, setting, state)"
            className="w-full resize-y rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
          />
        </div>

        <div className="grid place-items-center">
          <div className="relative aspect-[9/16] w-[150px] overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950">
            <div className="absolute inset-2 rounded-lg border border-dashed border-white/15" />
            <p className="absolute inset-0 grid place-items-center px-4 text-center text-[13px] font-semibold leading-snug text-white">
              {scene.onScreenText || <span className="text-slate-600">no on-screen text</span>}
            </p>
            <span className="absolute bottom-1.5 left-2 text-[9px] uppercase tracking-widest text-slate-500">
              {scene.beat}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}

function IconButton({
  children,
  onClick,
  label,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  label: string;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-7 w-7 place-items-center rounded-lg border text-xs transition ${
        danger
          ? "border-white/10 text-slate-400 hover:border-rose-400/40 hover:text-rose-300"
          : "border-white/10 text-slate-400 hover:border-sky-400/40 hover:text-sky-200"
      }`}
    >
      {children}
    </button>
  );
}
