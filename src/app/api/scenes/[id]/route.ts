import { deleteScene, moveScene, updateScene } from "@/lib/studio";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (body.move === "up" || body.move === "down") {
    const scene = await updateScene(id, {});
    if (!scene) return Response.json({ error: "Not found" }, { status: 404 });
    await moveScene(scene.projectId, id, body.move);
    return Response.json({ ok: true });
  }

  const scene = await updateScene(id, {
    beat: typeof body.beat === "string" ? body.beat : undefined,
    heading: typeof body.heading === "string" ? body.heading : undefined,
    shotType: typeof body.shotType === "string" ? body.shotType : undefined,
    durationMs: typeof body.durationMs === "number" ? body.durationMs : undefined,
    onScreenText: typeof body.onScreenText === "string" ? body.onScreenText : undefined,
    voiceover: typeof body.voiceover === "string" ? body.voiceover : undefined,
    brollNotes: typeof body.brollNotes === "string" ? body.brollNotes : undefined,
    transition: typeof body.transition === "string" ? body.transition : undefined,
    isLoopPoint: typeof body.isLoopPoint === "boolean" ? body.isLoopPoint : undefined,
  });

  if (!scene) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ scene });
}

export async function DELETE(_request: Request, { params }: Ctx) {
  const { id } = await params;
  await deleteScene(id);
  return Response.json({ ok: true });
}
