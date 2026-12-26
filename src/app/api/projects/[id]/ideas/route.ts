import { generateIdeasForProject, addIdea, selectIdea } from "@/lib/studio";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** POST generates fresh title/caption/tag scaffolds from the storyboard. */
export async function POST(_request: Request, { params }: Ctx) {
  const { id } = await params;
  const count = await generateIdeasForProject(id);
  return Response.json({ generated: count });
}

/** PUT stores a title or caption the creator wrote themselves. */
export async function PUT(request: Request, { params }: Ctx) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const kind = typeof body.kind === "string" ? body.kind : "title";
  const text = typeof body.body === "string" ? body.body.trim() : "";
  if (!text) return Response.json({ error: "Nothing to save" }, { status: 400 });

  await addIdea(id, { kind, body: text });
  return Response.json({ ok: true }, { status: 201 });
}

/** PATCH marks one idea as the chosen one for its kind. */
export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const ideaId = typeof body.ideaId === "string" ? body.ideaId : "";
  const kind = typeof body.kind === "string" ? body.kind : "";
  if (!ideaId || !kind) return Response.json({ error: "ideaId and kind are required" }, { status: 400 });

  await selectIdea(id, ideaId, kind, body.selected !== false);
  return Response.json({ ok: true });
}
