"use client";

import { useState } from "react";
import type { TabProps } from "./types";

const KINDS = [
  { key: "title", label: "Titles", hint: "Shown on the platform card and in search." },
  { key: "caption", label: "Captions", hint: "First line is the only guaranteed visible text." },
  { key: "hashtag", label: "Tags", hint: "Three topic tags beat twenty generic ones." },
  { key: "description", label: "Description", hint: "Generated from your own scene headings." },
] as const;

export function IdeasTab({ data, api }: TabProps) {
  const [customTitle, setCustomTitle] = useState("");
  const [customCaption, setCustomCaption] = useState("");
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text.slice(0, 24));
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Generated scaffolds</h2>
            <p className="mt-1 text-xs text-slate-500">
              Built from your topic, goal, and scene headings. Templates are structural — rewrite the output before
              you publish.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void api.generateIdeas()}
            className="rounded-xl bg-gradient-to-r from-sky-400 to-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:brightness-110"
          >
            Generate ideas
          </button>
        </div>
      </section>

      {KINDS.map((group) => {
        const ideas = data.titles.filter((idea) => idea.kind === group.key);
        if (ideas.length === 0) return null;
        return (
          <section key={group.key} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="text-sm font-semibold text-slate-200">
              {group.label} <span className="ml-2 text-[11px] font-normal text-slate-500">{group.hint}</span>
            </h3>
            <ul className="mt-3 space-y-2">
              {ideas.map((idea) => (
                <li
                  key={idea.id}
                  className={`rounded-xl border p-3 transition ${
                    idea.selected ? "border-emerald-400/40 bg-emerald-400/[0.07]" : "border-white/10 bg-slate-900/50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-100">{idea.body}</p>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void copy(idea.body)}
                        className="rounded-md border border-white/10 px-2 py-1 text-[11px] text-slate-400 transition hover:border-sky-400/40 hover:text-sky-200"
                      >
                        {copied === idea.body.slice(0, 24) ? "copied" : "copy"}
                      </button>
                      <button
                        type="button"
                        onClick={() => void api.selectIdea(idea.id, idea.kind, !idea.selected)}
                        className={`rounded-md px-2 py-1 text-[11px] transition ${
                          idea.selected
                            ? "bg-emerald-400/20 text-emerald-200"
                            : "border border-white/10 text-slate-400 hover:border-emerald-400/40 hover:text-emerald-200"
                        }`}
                      >
                        {idea.selected ? "chosen" : "use"}
                      </button>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-slate-500">
                    {idea.pattern} · {idea.rationale}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="text-sm font-semibold text-slate-200">Add your own title</h3>
          <textarea
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            rows={3}
            placeholder="Write it your way — the studio just stores it."
            className="mt-2 w-full resize-y rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
          />
          <button
            type="button"
            disabled={!customTitle.trim()}
            onClick={() => void api.addIdea("title", customTitle.trim()).then(() => setCustomTitle(""))}
            className="mt-3 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 transition hover:border-sky-400/40 hover:text-sky-200 disabled:opacity-40"
          >
            Save title
          </button>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h3 className="text-sm font-semibold text-slate-200">Add your own caption</h3>
          <textarea
            value={customCaption}
            onChange={(e) => setCustomCaption(e.target.value)}
            rows={3}
            placeholder="Hook line, value line, one clear ask."
            className="mt-2 w-full resize-y rounded-lg border border-white/10 bg-slate-900/70 px-3 py-2 text-sm outline-none focus:border-sky-400/60"
          />
          <button
            type="button"
            disabled={!customCaption.trim()}
            onClick={() => void api.addIdea("caption", customCaption.trim()).then(() => setCustomCaption(""))}
            className="mt-3 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 transition hover:border-sky-400/40 hover:text-sky-200 disabled:opacity-40"
          >
            Save caption
          </button>
        </div>
      </section>
    </div>
  );
}
