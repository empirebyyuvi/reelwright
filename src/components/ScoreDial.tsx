"use client";

/**
 * ScoreDial — the single most reusable component in Reelwright.
 *
 * Pure and presentational: numbers in, pixels out. It never fetches, never
 * scores, and never stores anything, so it can be dropped into a docs page, a
 * CLI output, or an export preview without pulling in the data layer.
 */
import type { HookReport, ScoredRule } from "@/lib/hook/score";

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export type ScoreDialProps = {
  score: number;
  bandLabel: string;
  bandDetail?: string;
  deductionTotal?: number;
  size?: number;
};

export function ScoreDial({
  score,
  bandLabel,
  bandDetail,
  deductionTotal = 0,
  size = 140,
}: ScoreDialProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const offset = CIRCUMFERENCE * (1 - clamped / 100);
  const tone = dialTone(clamped);

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 128 128" width={size} height={size} role="img" aria-label={`Hook score ${clamped} of 100`}>
          <circle cx="64" cy="64" r={RADIUS} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="12" />
          <circle
            cx="64"
            cy="64"
            r={RADIUS}
            fill="none"
            stroke={tone}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={offset}
            transform="rotate(-90 64 64)"
            style={{ transition: "stroke-dashoffset 400ms ease, stroke 400ms ease" }}
          />
          <text x="64" y="60" textAnchor="middle" fontSize="30" fontWeight="700" fill="#f8fafc">
            {clamped}
          </text>
          <text x="64" y="80" textAnchor="middle" fontSize="11" fill="#94a3b8">
            / 100
          </text>
        </svg>
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold" style={{ color: tone }}>
          {bandLabel}
        </p>
        {bandDetail ? <p className="mt-1 text-xs leading-relaxed text-slate-400">{bandDetail}</p> : null}
        {deductionTotal > 0 ? (
          <p className="mt-1 text-[11px] text-amber-300/80">{deductionTotal} points lost to visible deductions</p>
        ) : null}
      </div>
    </div>
  );
}

function dialTone(score: number): string {
  if (score >= 90) return "#34d399";
  if (score >= 75) return "#a3e635";
  if (score >= 60) return "#38bdf8";
  if (score >= 40) return "#fbbf24";
  return "#fb7185";
}

const STATUS_STYLES: Record<ScoredRule["status"], { bar: string; chip: string; label: string }> = {
  pass: { bar: "bg-emerald-400", chip: "text-emerald-300", label: "earned" },
  partial: { bar: "bg-amber-400", chip: "text-amber-300", label: "partial" },
  fail: { bar: "bg-rose-400", chip: "text-rose-300", label: "missing" },
  skip: { bar: "bg-slate-500", chip: "text-slate-400", label: "skipped" },
};

export function RuleBreakdown({ rules, deductions }: { rules: HookReport["rules"]; deductions: HookReport["deductions"] }) {
  return (
    <div className="space-y-3">
      {rules.map((rule) => {
        const style = STATUS_STYLES[rule.status];
        const pct = Math.round((rule.earned / rule.weight) * 100);
        return (
          <div key={rule.id} className="rounded-xl border border-white/10 bg-slate-900/50 p-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-sm font-medium text-slate-100">{rule.label}</p>
              <p className="text-xs tabular-nums text-slate-400">
                <span className={`font-semibold ${style.chip}`}>{rule.earned}</span>
                <span className="text-slate-500">/{rule.weight}</span>
              </p>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500">{rule.question}</p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
              <div className={`h-full rounded-full ${style.bar} transition-all duration-300`} style={{ width: `${pct}%` }} />
            </div>

            {rule.evidence.length ? (
              <ul className="mt-2 space-y-1">
                {rule.evidence.map((ev) => (
                  <li key={ev} className="text-[11px] text-slate-400">
                    <span className="text-emerald-300/80">·</span> {ev}
                  </li>
                ))}
              </ul>
            ) : null}

            {rule.status !== "pass" && rule.tips.length ? (
              <ul className="mt-2 space-y-1">
                {rule.tips.map((tip) => (
                  <li key={tip} className="text-[11px] text-sky-200/80">
                    → {tip}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        );
      })}

      {deductions.length ? (
        <div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.06] p-3">
          <p className="text-sm font-medium text-amber-200">Deductions</p>
          <ul className="mt-2 space-y-1">
            {deductions.map((d) => (
              <li key={d.id} className="text-[11px] text-amber-100/80">
                −{d.points} · <span className="font-medium">{d.label}</span> — {d.reason}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
