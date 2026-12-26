"use client";

import { useState } from "react";
import { CHECKLIST_CATEGORIES } from "@/lib/checklist";
import type { ChecklistItemView } from "@/lib/serialize";
import type { TabProps } from "./types";

const CATEGORY_LABELS: Record<string, string> = {
  hook: "Hook",
  story: "Story shape",
  audio: "Audio & rights",
  caption: "Caption & metadata",
  technical: "Technical",
  accessibility: "Accessibility & consent",
};

export function ChecklistTab({ checklist, api }: TabProps) {
  const manualNotes = new Map(
    checklist.items.filter((item) => item.kind === "manual").map((item) => [item.key, item.note]),
  );

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Pre-publish checklist</h2>
            <p className="mt-1 text-xs text-slate-500">
              Automatic checks turn green when the work actually exists in the storyboard. Manual checks are yours.
            </p>
          </div>
          <div className="text-right">
            <p className="text-3xl font-semibold text-slate-100">{checklist.progress}%</p>
            <p className="text-[11px] text-slate-500">
              {checklist.counts.pass}/{checklist.counts.total} cleared · {checklist.counts.fail} failing ·{" "}
              {checklist.counts.todo} manual
            </p>
          </div>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-white/5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all duration-500"
            style={{ width: `${checklist.progress}%` }}
          />
        </div>
        <p
          className={`mt-3 text-[13px] ${
            checklist.readyToPublish ? "text-emerald-300" : "text-amber-300"
          }`}
        >
          {checklist.readyToPublish
            ? "Ready to publish: every automatic check passes and every manual decision is made."
            : "Not ready yet — clear the failing checks below before you shoot or upload."}
        </p>
      </section>

      {CHECKLIST_CATEGORIES.map((category) => {
        const items = checklist.items.filter((item) => item.category === category);
        if (items.length === 0) return null;
        return (
          <section key={category} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="text-sm font-semibold text-slate-200">{CATEGORY_LABELS[category] ?? category}</h3>
            <ul className="mt-3 space-y-2">
              {items.map((item) => (
                <ChecklistRow
                  key={item.key}
                  item={item}
                  note={manualNotes.get(item.key) ?? ""}
                  onToggle={(done) => void api.toggleChecklist(item.key, done)}
                  onNote={(note) => void api.toggleChecklist(item.key, item.done, note)}
                />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function ChecklistRow({
  item,
  note,
  onToggle,
  onNote,
}: {
  item: ChecklistItemView;
  note: string;
  onToggle: (done: boolean) => void;
  onNote: (note: string) => void;
}) {
  const [noteDraft, setNoteDraft] = useState(note);
  const [editing, setEditing] = useState(false);

  if (item.kind === "auto") {
    const pass = item.state === "pass";
    return (
      <li className="flex items-start gap-3 rounded-xl border border-white/10 bg-slate-900/50 p-3">
        <span className={`mt-0.5 text-sm ${pass ? "text-emerald-300" : "text-rose-300"}`}>{pass ? "✓" : "✕"}</span>
        <div className="min-w-0">
          <p className="text-[13px] text-slate-100">{item.label}</p>
          {item.detail ? <p className="mt-0.5 text-[11px] text-slate-500">{item.detail}</p> : null}
        </div>
        <span className="ml-auto shrink-0 text-[10px] uppercase tracking-widest text-slate-600">auto</span>
      </li>
    );
  }

  return (
    <li className="rounded-xl border border-white/10 bg-slate-900/50 p-3">
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={item.done}
          onChange={(e) => onToggle(e.target.checked)}
          className="mt-1 accent-emerald-400"
        />
        <p className="text-[13px] text-slate-100">{item.label}</p>
        <button
          type="button"
          onClick={() => setEditing((current) => !current)}
          className="ml-auto shrink-0 text-[11px] text-slate-500 transition hover:text-sky-200"
        >
          {editing ? "hide note" : "note"}
        </button>
      </div>
      {editing ? (
        <div className="mt-2 flex gap-2">
          <input
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value)}
            placeholder="e.g. track name, licence link, export preset"
            className="w-full rounded-lg border border-white/10 bg-slate-900/70 px-3 py-1.5 text-[12px] outline-none focus:border-sky-400/60"
          />
          <button
            type="button"
            onClick={() => onNote(noteDraft)}
            className="shrink-0 rounded-lg border border-white/10 px-3 py-1.5 text-[12px] text-slate-300 transition hover:border-sky-400/40 hover:text-sky-200"
          >
            save
          </button>
        </div>
      ) : noteDraft ? (
        <p className="mt-1.5 pl-6 text-[11px] text-slate-500">{noteDraft}</p>
      ) : null}
    </li>
  );
}
