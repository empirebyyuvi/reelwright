import { notFound } from "next/navigation";
import Link from "next/link";
import { StudioWorkspace } from "@/components/studio/StudioWorkspace";
import { evaluateChecklist } from "@/lib/checklist";
import type { StudioPayload } from "@/lib/payload";
import { buildStudioData, ensureChecklistSeed, getStudio } from "@/lib/studio";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();

  const record = await getStudio(id);
  if (!record) notFound();
  await ensureChecklistSeed(id);

  const studio = await buildStudioData(record);
  const checklist = evaluateChecklist(
    {
      project: studio.project,
      scenes: studio.scenes,
      report: record.report,
      titles: studio.titles,
    },
    record.manual,
  );

  const initial: StudioPayload = { ...studio, analysis: record.analysis, checklist };

  return (
    <div className="space-y-4">
      <Link href="/" className="inline-block text-xs text-slate-500 transition hover:text-sky-300">
        ← all projects
      </Link>
      <StudioWorkspace initial={initial} />
    </div>
  );
}
