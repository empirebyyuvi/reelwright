import { evaluateChecklist } from "@/lib/checklist";
import { getStudio, toggleChecklistItem } from "@/lib/studio";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Ctx) {
  const { id } = await params;
  const record = await getStudio(id);
  if (!record) return Response.json({ error: "Not found" }, { status: 404 });

  const checklist = evaluateChecklist(
    {
      project: {
        id: record.project.id,
        name: record.project.name,
        topic: record.project.topic,
        platform: record.project.platform,
        goal: record.project.goal,
        audience: record.project.audience,
        targetDurationMs: record.project.targetDurationMs,
        status: record.project.status,
        notes: record.project.notes,
      },
      scenes: record.scenes,
      report: record.report,
      titles: record.titles,
    },
    record.manual,
  );

  return Response.json({ checklist });
}

export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const key = typeof body.key === "string" ? body.key : "";
  if (!key) return Response.json({ error: "key is required" }, { status: 400 });

  await toggleChecklistItem(
    id,
    key,
    body.done === true,
    typeof body.note === "string" ? body.note : undefined,
  );
  return Response.json({ ok: true });
}
