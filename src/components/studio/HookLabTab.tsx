"use client";

import { useEffect, useRef, useState } from "react";
import { ScoreDial, RuleBreakdown } from "@/components/ScoreDial";
import { cleanOnScreenText, type HookReport } from "@/lib/hook/score";
import { HOOK_PATTERNS } from "@/lib/presets";
import type { HookDraft } from "@/lib/serialize";
import type { TabProps } from "./types";

export function HookLabTab({ data, api, report: initialReport }: TabProps) {
  const [draft, setDraft] = useState<HookDraft>(data.hookDraft);
  const [report, setReport] = useState<HookReport | null>(initialReport);
  const [live, setLive] = useState(false);
  const [savedRevision, setSavedRevision] = useState<number | null>(null);
  const firstRender = useRef(true);

  // Re-score locally as the creator types, debounced so keystrokes stay cheap.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setLive(true);
    const handle = window.setTimeout(async () => {
      const next = await api.analyseHook(draft);
      setReport(next);
      setLive(false);
    }, 260);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const spoken = draft.spoken.trim().split(/\s+/).filter(Boolean).length;
  const overBudget = report ? report.metrics.usedMs > report.metrics.budgetMs : false;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
      <div className="space-y-4">
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">First three seconds</h2>
          <p className="mt-1 text-xs text-slate-500">
            Two channels run in parallel: what you say and what the viewer reads. The engine measures the slower one.
          </p>

          <label className="mt-4 block text-sm">
            <span className="text-slate-300">Spoken line</span>
            <textarea
              value={draft.spoken}
              onChange={(e) => setDraft({ ...draft, spoken: e.target.value })}
              rows={3}
              placeholder="Say the promise out loud, exactly as you would film it."
              className="mt-1.5 w-full resize-y rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
            />
          </label>

          <div className="relative mt-3">
            <label className="block text-sm">
              <span className="text-slate-300">On-screen text</span>
              <input
                value={draft.onScreenText}
                onChange={(e) => setDraft({ ...draft, onScreenText: e.target.value })}
                className="mt-1.5 w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 pr-24 text-sm outline-none focus:border-sky-400/60"
              />
            </label>
            <button
              type="button"
              onClick={() => setDraft({ ...draft, onScreenText: cleanOnScreenText(draft.onScreenText) })}
              className="absolute bottom-2 right-2 rounded-md border border-white/10 px-2 py-1 text-[11px] text-slate-400 transition hover:border-sky-400/40 hover:text-sky-200"
            >
              clean ≤40
            </button>
          </div>

          <label className="mt-3 block text-sm">
            <span className="text-slate-300">First frame description</span>
            <textarea
              value={draft.firstFrame}
              onChange={(e) => setDraft({ ...draft, firstFrame: e.target.value })}
              rows={2}
              placeholder="Object + setting + state. e.g. 'unmade desk, three cold coffee cups, laptop open on the shot list'"
              className="mt-1.5 w-full resize-y rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
            />
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void api.saveHook(draft).then(() => setSavedRevision(Date.now()))}
              className="rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:brightness-110"
            >
              Save as revision
            </button>
            <button
              type="button"
              onClick={() => setDraft({ spoken: "", onScreenText: "", firstFrame: "" })}
              className="rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300 transition hover:border-white/25"
            >
              Clear
            </button>
            <span className="text-[11px] text-slate-500">
              {live ? "scoring…" : "scored in the browser, recomputed on save"}
              {savedRevision ? " · saved, storyboard scene 1 updated" : ""}
            </span>
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Measurement</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Metric
              label="Spoken"
              value={`${((report?.metrics.spokenMs ?? 0) / 1000).toFixed(1)}s`}
              hint={`${spoken} words @ 2.6 words/s`}
              warn={overBudget}
            />
            <Metric
              label="On-screen read"
              value={`${((report?.metrics.onScreenMs ?? 0) / 1000).toFixed(1)}s`}
              hint={`${report?.metrics.onScreenChars ?? 0} characters @ 15 chars/s`}
              warn={overBudget}
            />
            <Metric
              label="Budget"
              value={`${((report?.metrics.budgetMs ?? 0) / 1000).toFixed(1)}s`}
              hint={data.project.platform + " hook window"}
            />
            <Metric
              label="Average word length"
              value={`${report?.metrics.averageWordLength ?? 0}`}
              hint="≤ 6 reads cleanly"
              warn={(report?.metrics.averageWordLength ?? 0) > 6}
            />
          </div>

          {data.history.length > 1 ? (
            <div className="mt-4">
              <p className="text-xs text-slate-500">Revision history</p>
              <div className="mt-2 flex items-end gap-1.5">
                {[...data.history].reverse().map((entry) => (
                  <div key={entry.revision} className="flex flex-col items-center gap-1">
                    <div
                      className="w-5 rounded-t bg-gradient-to-t from-sky-500/40 to-sky-300"
                      style={{ height: `${Math.max(6, entry.score * 0.6)}px` }}
                      title={`rev ${entry.revision}: ${entry.score}`}
                    />
                    <span className="text-[9px] text-slate-500">{entry.revision}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Hook patterns</h2>
          <p className="mt-1 text-xs text-slate-500">
            Structural recipes, not scripts. Clicking one loads its skeleton so you can rewrite it in your own words.
          </p>
          <ul className="mt-3 space-y-2">
            {HOOK_PATTERNS.map((pattern) => (
              <li key={pattern.key} className="rounded-xl border border-white/10 bg-slate-900/50 p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-slate-100">{pattern.label}</p>
                    <p className="text-[11px] text-slate-500">{pattern.structure}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        spoken: pattern.template.replace("{topic}", data.project.topic || "this"),
                      })
                    }
                    className="shrink-0 rounded-md border border-white/10 px-2 py-1 text-[11px] text-slate-400 transition hover:border-sky-400/40 hover:text-sky-200"
                  >
                    use
                  </button>
                </div>
                <p className="mt-2 text-[12px] text-slate-300">“{pattern.template.replace("{topic}", data.project.topic || "this")}”</p>
                <p className="mt-1 text-[11px] text-slate-500">{pattern.worksBecause}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="space-y-4">
        <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <ScoreDial
            score={report?.score ?? 0}
            bandLabel={report?.band.label ?? "Not scored yet"}
            bandDetail={report?.band.detail ?? "Type a spoken line to score the hook."}
            deductionTotal={report?.deductionTotal ?? 0}
          />
          {report ? (
            <p className="mt-3 text-[11px] text-slate-500">
              base {report.baseScore} − deductions {report.deductionTotal} = {report.score} · engine v{report.version}
            </p>
          ) : null}
        </section>

        {report ? (
          <>
            <section>
              <h3 className="mb-2 text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Rule by rule</h3>
              <RuleBreakdown rules={report.rules} deductions={report.deductions} />
            </section>

            <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">What to change</h3>
              <ul className="mt-3 space-y-2">
                {report.suggestions.map((suggestion) => (
                  <li key={suggestion.id} className="rounded-xl border border-white/10 bg-slate-900/50 p-3">
                    <p className="text-sm font-medium text-slate-100">
                      <span className={suggestion.kind === "rewrite" ? "text-emerald-300" : "text-sky-300"}>
                        {suggestion.kind === "rewrite" ? "rewrite" : "fix"}
                      </span>{" "}
                      {suggestion.title}
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-slate-400">{suggestion.detail}</p>
                  </li>
                ))}
                {report.suggestions.length === 0 ? (
                  <li className="text-[13px] text-emerald-300">Nothing to fix — every rule is earning full points.</li>
                ) : null}
              </ul>
            </section>
          </>
        ) : null}
      </div>
    </div>
  );
}

function Metric({ label, value, hint, warn }: { label: string; value: string; hint: string; warn?: boolean }) {
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/50 px-3 py-2">
      <p className="text-[10px] uppercase tracking-[0.14em] text-slate-500">{label}</p>
      <p className={`text-base font-semibold ${warn ? "text-amber-300" : "text-slate-100"}`}>{value}</p>
      <p className="text-[11px] text-slate-500">{hint}</p>
    </div>
  );
}
