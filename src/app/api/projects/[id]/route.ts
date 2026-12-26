import { evaluateChecklist } from "@/lib/checklist";
import {
  buildStudioData,
  deleteProject,
  ensureChecklistSeed,
  getStudio,
  updateProject,
} from "@/lib/studio";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  if (!UUID.test(id)) return Response.json({ error: "Not found" }, { status: 404 });

  const record = await getStudio(id);
  if (!record) return Response.json({ error: "Not found" }, { status: 404 });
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

  return Response.json({ ...studio, analysis: record.analysis, checklist });
}

export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const updated = await updateProject(id, {
    name: typeof body.name === "string" ? body.name : undefined,
    topic: typeof body.topic === "string" ? body.topic : undefined,
    platform: typeof body.platform === "string" ? body.platform : undefined,
    goal: typeof body.goal === "string" ? body.goal : undefined,
    audience: typeof body.audience === "string" ? body.audience : undefined,
    targetDurationMs:
      typeof body.targetDurationMs === "number" ? body.targetDurationMs : undefined,
    status: typeof body.status === "string" ? body.status : undefined,
    notes: typeof body.notes === "string" ? body.notes : undefined,
  });

  if (!updated) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ project: updated });
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const { id } = await params;
  await deleteProject(id);
  return Response.json({ ok: true });
}
