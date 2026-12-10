import { NextResponse } from "next/server";
import { HttpError, requireDocId, requireUser, route } from "@/lib/auth";
import { executeSettings, loadSavedOutputRows } from "@/lib/converter/server";
import { outputFileName, sanitizeSettings } from "@/lib/converter/settings";
import { toCsvString, toXlsxBuffer } from "@/lib/converter/exporters";
import { getOwnedJob } from "@/lib/firestoreCsv";

export const maxDuration = 60;
type Ctx = { params: Promise<{ id: string; index: string }> };

/** GET /api/jobs/:id/files/:index → downloads output file #index (0-based) */
export const GET = route(async (req, { params }: Ctx) => {
  const { uid } = await requireUser(req);
  const { id: rawId, index: rawIndex } = await params;
  const id = requireDocId(rawId, "job id");
  const index = Number(rawIndex);
  if (!Number.isInteger(index) || index < 0) throw new HttpError(400, "Invalid file number.");

  const { data: job } = await getOwnedJob(uid, id);

  const settings = sanitizeSettings(job.settings);
  const override = new URL(req.url).searchParams.get("format");
  const format = override === "csv" || override === "xlsx" ? override : settings.format;

  const outputs = job.outputs ?? [];
  const totalOutputs = outputs.length || settings.outputFiles;
  const targetMeta = outputs.find((o) => o.index === index) ?? outputs[index];

  let labels: string[] | null = null;
  let rows: string[][] | null = null;

  if (targetMeta) {
    const saved = await loadSavedOutputRows(uid, id, targetMeta.fileName);
    if (saved) {
      labels = saved.columns;
      rows = saved.rows;
    }
  }

  if (!labels || !rows) {
    const result = await executeSettings(uid, settings);
    const computedRows = result.files[index];
    if (!computedRows) throw new HttpError(404, "That output file does not exist.");
    labels = result.columns.map((c) => c.label);
    rows = computedRows;
  }

  const fileName = outputFileName(settings.namePrefix, index, totalOutputs, format);

  const body =
    format === "csv"
      ? new TextEncoder().encode(toCsvString(labels, rows))
      : new Uint8Array(toXlsxBuffer(labels, rows, settings.namePrefix));

  return new NextResponse(body as BodyInit, {
    headers: {
      "Content-Type":
        format === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      "Cache-Control": "no-store",
      "Access-Control-Expose-Headers": "Content-Disposition",
    },
  });
});
