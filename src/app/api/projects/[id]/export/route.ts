import { evaluateChecklist } from "@/lib/checklist";
import { toJson, toMarkdown, type ExportBundle } from "@/lib/export";
import { buildStudioData, getStudio } from "@/lib/studio";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/projects/:id/export?format=markdown|json
 * Produces a storyboard hand-off file. No external service involved.
 */
export async function GET(request: Request, { params }: Ctx) {
  const { id } = await params;
  const record = await getStudio(id);
  if (!record) return Response.json({ error: "Not found" }, { status: 404 });

  const studio = await buildStudioData(record);
  const bundle: ExportBundle = {
    project: studio.project,
    scenes: studio.scenes,
    analysis: record.analysis,
    report: record.report,
    checklist: evaluateChecklist(
      { project: studio.project, scenes: studio.scenes, report: record.report, titles: studio.titles },
      record.manual,
    ),
    titles: studio.titles,
    exportedAt: new Date().toISOString(),
  };

  const format = new URL(request.url).searchParams.get("format") ?? "markdown";

  if (format === "json") {
    return new Response(toJson(bundle), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="${slug(studio.project.name)}-reelwright.json"`,
      },
    });
  }

  return new Response(toMarkdown(bundle), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="${slug(studio.project.name)}-storyboard.md"`,
    },
  });
}

function slug(value: string): string {
  return (value || "reel").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
}
