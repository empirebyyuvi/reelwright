import { createProject, listProjects } from "@/lib/studio";

export const dynamic = "force-dynamic";

export async function GET() {
  const projects = await listProjects();
  return Response.json({ projects });
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return Response.json({ error: "A project name is required" }, { status: 400 });
  }

  const project = await createProject({
    name,
    topic: typeof body.topic === "string" ? body.topic : "",
    platform: typeof body.platform === "string" ? body.platform : "generic",
    goal: typeof body.goal === "string" ? body.goal : "watch_time",
    audience: typeof body.audience === "string" ? body.audience : "",
    targetDurationMs:
      typeof body.targetDurationMs === "number" ? body.targetDurationMs : 45000,
    seedScenes: body.seedScenes !== false,
  });

  return Response.json({ project }, { status: 201 });
}
