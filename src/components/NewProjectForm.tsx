"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { GOALS, PLATFORMS } from "@/lib/presets";

const TOPICS = [
  "a 3-step process I keep repeating",
  "the mistake beginners make first",
  "what I would do differently",
  "a before/after of my setup",
];

export function NewProjectForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [topic, setTopic] = useState("");
  const [platform, setPlatform] = useState("reels");
  const [goal, setGoal] = useState("watch_time");
  const [target, setTarget] = useState(45);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || "Untitled reel",
          topic: topic.trim(),
          platform,
          goal,
          targetDurationMs: Math.round(target * 1000),
        }),
      });
      const data = (await response.json()) as { project?: { id: string }; error?: string };
      if (!response.ok || !data.project) {
        setError(data.error ?? "Could not create the project");
        return;
      }
      startTransition(() => router.push(`/studio/${data.project!.id}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 shadow-[0_20px_50px_rgba(2,6,23,0.5)]"
    >
      <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">New reel project</h2>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block text-sm">
          <span className="text-slate-300">Working title</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Cold brew in 3 steps"
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none transition focus:border-sky-400/60"
          />
        </label>

        <label className="block text-sm">
          <span className="text-slate-300">Topic in one phrase</span>
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            list="reelwright-topics"
            placeholder="cold brew at home"
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none transition focus:border-sky-400/60"
          />
          <datalist id="reelwright-topics">
            {TOPICS.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        </label>

        <label className="block text-sm">
          <span className="text-slate-300">Format</span>
          <select
            value={platform}
            onChange={(e) => setPlatform(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none transition focus:border-sky-400/60"
          >
            {PLATFORMS.map((p) => (
              <option key={p.key} value={p.key}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm">
          <span className="text-slate-300">Primary goal</span>
          <select
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none transition focus:border-sky-400/60"
          >
            {GOALS.map((g) => (
              <option key={g.key} value={g.key}>
                {g.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm sm:col-span-2">
          <span className="text-slate-300">
            Target runtime: <span className="font-semibold text-sky-300">{target}s</span>
          </span>
          <input
            type="range"
            min={10}
            max={120}
            step={5}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            className="mt-2 w-full accent-sky-400"
          />
        </label>
      </div>

      {error ? <p className="mt-3 text-sm text-rose-300">{error}</p> : null}

      <button
        type="submit"
        disabled={busy || pending}
        className="mt-5 w-full rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:brightness-110 disabled:opacity-60 sm:w-auto"
      >
        {busy || pending ? "Creating…" : "Create project + starter storyboard"}
      </button>
      <p className="mt-2 text-xs text-slate-500">
        Creates five placeholder scenes (hook → context → value → payoff → CTA) and seeds the manual checklist.
      </p>
    </form>
  );
}
