import { NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { HttpError, readJson, requireDocId, requireUser, route } from "@/lib/auth";
import { getOwnedProject, serializeProject } from "@/lib/firestoreCsv";

type Ctx = { params: Promise<{ id: string }> };

/** POST /api/projects/:id/complete { rowCount, chunkCount } → step 3: verify everything arrived, mark "ready" */
export const POST = route(async (req, { params }: Ctx) => {
  const { uid } = await requireUser(req);
  const id = requireDocId((await params).id, "project id");
  const body = await readJson<{ rowCount?: unknown; chunkCount?: unknown }>(req);

  const { ref } = await getOwnedProject(uid, id);
  const chunksSnap = await ref.collection("chunks").get();

  let rows = 0;
  for (const doc of chunksSnap.docs) {
    rows += Number(doc.data().rowCount) || 0;
  }
  const chunks = chunksSnap.size;
  const now = Timestamp.now();

  if (rows !== Number(body.rowCount) || chunks !== Number(body.chunkCount)) {
    await ref.update({
      status: "error",
      errorMessage: `Upload incomplete: expected ${body.rowCount} rows, received ${rows}.`,
      updatedAt: now,
    });
    throw new HttpError(400, "The upload did not finish correctly. Please try again.");
  }

  await ref.update({
    status: "ready",
    rowCount: rows,
    chunkCount: chunks,
    errorMessage: FieldValue.delete(),
    updatedAt: now,
  });

  const updatedSnap = await ref.get();
  return NextResponse.json({ project: serializeProject(updatedSnap, { includeErrorMessage: true }) });
});
