import { cleanOnScreenText, normaliseInput, scoreHook } from "@/lib/hook/score";
import { getStudio, hookContext, hookDraftFromScenes, saveHookAnalysis } from "@/lib/studio";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/**
 * POST /api/projects/:id/hook
 * body: { spoken, onScreenText, firstFrame, save?, }
 *
 * The score is always computed server-side from the submitted text so a stale
 * client cannot store an inflated report.
 */
export async function POST(request: Request, { params }: Ctx) {
  const { id } = await params;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const record = await getStudio(id);
  if (!record) return Response.json({ error: "Not found" }, { status: 404 });

  // Fall back to whatever scene 1 currently holds, so scoring works before the
  // creator has typed anything into the Hook Lab.
  const fallback = hookDraftFromScenes(record.scenes);
  const draft = normaliseInput({
    spoken: typeof body.spoken === "string" ? body.spoken : fallback.spoken,
    onScreenText: typeof body.onScreenText === "string" ? body.onScreenText : fallback.onScreenText,
    firstFrame: typeof body.firstFrame === "string" ? body.firstFrame : fallback.firstFrame,
  });

  const report = scoreHook(draft, hookContext(record.project, record.scenes));

  let revision: number | null = null;
  if (body.save === true) {
    const saved = await saveHookAnalysis(id, draft, report);
    revision = saved.revision;
  }

  return Response.json({
    report,
    revision,
    cleanedOnScreenText: cleanOnScreenText(draft.onScreenText),
  });
}
