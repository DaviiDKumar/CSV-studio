import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { HttpError, readJson, requireDocId, requireUser, route } from "@/lib/auth";
import { MAX_CHUNK_BYTES, MAX_ROWS_PER_CHUNK } from "@/lib/converter/chunking";
import { getOwnedProject } from "@/lib/firestoreCsv";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/projects/:id/chunks  { index, rows: string[][] } → step 2 (repeat for every slice) */
export const POST = route(async (req, { params }: Ctx) => {
  const { uid } = await requireUser(req);
  const id = requireDocId((await params).id, "project id");
  const body = await readJson<{ index?: unknown; rows?: unknown }>(req);

  const { ref, data } = await getOwnedProject(uid, id, "Project not found or already finished.");
  if (data.status !== "processing") {
    throw new HttpError(404, "Project not found or already finished.");
  }

  const index = Number(body.index);
  if (!Number.isInteger(index) || index < 0) throw new HttpError(400, "Invalid chunk index.");
  if (!Array.isArray(body.rows) || !body.rows.length || body.rows.length > MAX_ROWS_PER_CHUNK) {
    throw new HttpError(400, `A chunk must contain 1–${MAX_ROWS_PER_CHUNK} rows.`);
  }

  const width = Array.isArray(data.columns) ? data.columns.length : 0;
  // Force every row to be exactly `width` strings
  const rows = body.rows.map((row) => {
    const src = Array.isArray(row) ? row : [];
    return Array.from({ length: width }, (_, c) => String(src[c] ?? ""));
  });

  const rowsJson = JSON.stringify(rows);
  if (Buffer.byteLength(rowsJson, "utf8") > MAX_CHUNK_BYTES) {
    throw new HttpError(400, "Chunk exceeds the 700 KB size limit. Please split into smaller chunks.");
  }

  const now = Timestamp.now();
  // Doc ID = String(index) → retrying the same chunk is idempotent
  await ref.collection("chunks").doc(String(index)).set({
    userId: uid,
    index,
    rowCount: rows.length,
    rowsJson,
    createdAt: now,
    updatedAt: now,
  });

  return NextResponse.json({ ok: true, index, rows: rows.length });
});
