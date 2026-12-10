import { NextResponse } from "next/server";
import { HttpError, requireDocId, requireUser, route } from "@/lib/auth";
import { executeSettings, loadSavedOutputRows } from "@/lib/converter/server";
import { sanitizeSettings } from "@/lib/converter/settings";
import { getOwnedJob, serializeJob } from "@/lib/firestoreCsv";

export const maxDuration = 60;
type Ctx = { params: Promise<{ id: string }> };

/** GET /api/jobs/:id?file=0&limit=25 → saved job + a preview of one output file */
export const GET = route(async (req, { params }: Ctx) => {
  const { uid } = await requireUser(req);
  const id = requireDocId((await params).id, "job id");
  const { snap, data: jobData } = await getOwnedJob(uid, id);

  const url = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit")) || 25));
  const file = Math.max(0, Number(url.searchParams.get("file")) || 0);

  let preview: { file: number; columns: string[]; rows: string[][] } | null = null;
  let sourceMissing = false;

  const outputs = jobData.outputs ?? [];
  const safeIndex = outputs.length ? Math.min(file, outputs.length - 1) : 0;
  const targetOutput = outputs[safeIndex];

  if (targetOutput) {
    const saved = await loadSavedOutputRows(uid, id, targetOutput.fileName, limit);
    if (saved) {
      preview = { file: safeIndex, columns: saved.columns, rows: saved.rows };
    }
  }

  if (!preview) {
    try {
      const result = await executeSettings(uid, sanitizeSettings(jobData.settings));
      const index = Math.min(file, result.files.length - 1);
      preview = {
        file: index,
        columns: result.columns.map((c) => c.label),
        rows: result.files[index].slice(0, limit),
      };
    } catch (error) {
      if (error instanceof HttpError && error.status === 404) sourceMissing = true;
      else throw error;
    }
  }

  return NextResponse.json({ job: serializeJob(snap), preview, sourceMissing });
});

/** DELETE /api/jobs/:id */
export const DELETE = route(async (req, { params }: Ctx) => {
  const { uid } = await requireUser(req);
  const id = requireDocId((await params).id, "job id");
  const { ref } = await getOwnedJob(uid, id);

  await ref.delete();
  return NextResponse.json({ ok: true });
});
