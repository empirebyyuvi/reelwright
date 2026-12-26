import Link from "next/link";
import { NewProjectForm } from "@/components/NewProjectForm";
import { HOOK_RULES } from "@/lib/hook/rules";
import { formatDuration } from "@/lib/presets";
import { listProjects } from "@/lib/studio";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const projects = await listProjects();
  const weightTotal = HOOK_RULES.reduce((sum, r) => sum + r.weight, 0);

  return (
    <div className="space-y-10">
      <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">
            Open-source creator toolkit
          </p>
          <h1 className="mt-3 text-[clamp(2rem,4.6vw,3.1rem)] font-semibold leading-[1.05] tracking-tight">
            Plan vertical story reels before you shoot them.
          </h1>
          <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-300">
            Most short-form video fails in the first three seconds, and most creators find that out only after
            publishing. Reelwright is a planning studio: write the storyboard scene by scene, score the hook against
            nine transparent rules, generate title and caption scaffolds, and clear a pre-publish checklist — all with
            local data and no third-party accounts.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs">
            {["Storyboard planner", "Hook score (0–100)", "Title & caption scaffolds", "Pre-publish checklist", "Markdown / JSON export"].map(
              (tag) => (
                <span key={tag} className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-slate-300">
                  {tag}
                </span>
              ),
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Hook score rules</h2>
          <p className="mt-1 text-xs text-slate-500">
            {HOOK_RULES.length} rules · {weightTotal} points · every point is traceable to a signal
          </p>
          <ul className="mt-4 space-y-2 text-sm">
            {HOOK_RULES.map((rule) => (
              <li key={rule.id} className="flex items-start justify-between gap-3">
                <span>
                  <span className="font-medium text-slate-200">{rule.label}</span>
                  <span className="block text-[11px] leading-snug text-slate-500">{rule.question}</span>
                </span>
                <span className="shrink-0 rounded-md bg-sky-400/10 px-2 py-0.5 text-xs font-semibold text-sky-300">
                  {rule.weight}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
        <NewProjectForm />

        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">Your reels</h2>
          {projects.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">
              No projects yet. Create one on the left — the studio opens with a five-scene skeleton you can edit.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-white/5">
              {projects.map((project) => (
                <li key={project.id} className="flex items-center justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <Link href={`/studio/${project.id}`} className="truncate font-medium text-slate-100 hover:text-sky-300">
                      {project.name}
                    </Link>
                    <p className="truncate text-xs text-slate-500">
                      {project.platform} · {project.sceneCount} scenes · {formatDuration(project.totalMs)} ·{" "}
                      {project.topic || "no topic set"}
                    </p>
                  </div>
                  <Link
                    href={`/studio/${project.id}`}
                    className="shrink-0 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300 transition hover:border-sky-400/40 hover:text-white"
                  >
                    Open studio
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-slate-300">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-slate-400">What Reelwright deliberately does not do</h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <p className="rounded-xl border border-white/5 bg-slate-900/50 p-3 text-[13px] text-slate-400">
            It never publishes for you, touches your accounts, or reads your analytics. Planning stays offline.
          </p>
          <p className="rounded-xl border border-white/5 bg-slate-900/50 p-3 text-[13px] text-slate-400">
            It never guesses performance from real channel data. The hook score is a writing checklist, not a
            prediction.
          </p>
          <p className="rounded-xl border border-white/5 bg-slate-900/50 p-3 text-[13px] text-slate-400">
            It never needs an API key, a subscription, or a model provider. Every suggestion is a local template.
          </p>
        </div>
      </section>
    </div>
  );
}
