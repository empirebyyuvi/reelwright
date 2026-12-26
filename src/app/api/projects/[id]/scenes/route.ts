import { createScene } from "@/lib/studio";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Ctx) {
  const { id } = await params;
  const scene = await createScene(id);
  if (!scene) {
    return Response.json({ error: "Create the first scene in the UI" }, { status: 400 });
  }
  return Response.json({ scene }, { status: 201 });
}
