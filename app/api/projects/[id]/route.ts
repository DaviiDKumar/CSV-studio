import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { HttpError, readJson, requireDocId, requireUser, route } from "@/lib/auth";
import {
  deleteProjectWithChunks,
  getOwnedProject,
  parseChunkRows,
  serializeProject,
} from "@/lib/firestoreCsv";

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/projects/:id?preview=20 → project + the first rows */
export const GET = route(async (req, { params }: Ctx) => {
  const { uid } = await requireUser(req);
  const id = requireDocId((await params).id, "project id");
  const { ref, snap } = await getOwnedProject(uid, id);

  const previewCount = Math.min(100, Math.max(0, Number(new URL(req.url).searchParams.get("preview")) || 0));
  let rows: string[][] = [];
  if (previewCount) {
    const firstSnap = await ref.collection("chunks").orderBy("index", "asc").limit(1).get();
    if (!firstSnap.empty) {
      rows = parseChunkRows(firstSnap.docs[0].data()).slice(0, previewCount);
    }
  }

  return NextResponse.json({ project: serializeProject(snap, { includeErrorMessage: true }), rows });
});

/** PATCH /api/projects/:id → rename */
export const PATCH = route(async (req, { params }: Ctx) => {
  const { uid } = await requireUser(req);
  const id = requireDocId((await params).id, "project id");
  const body = await readJson<{ name?: unknown }>(req);

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 150) : "";
  if (!name) throw new HttpError(400, "Name cannot be empty.");

  const { ref } = await getOwnedProject(uid, id);
  await ref.update({ name, updatedAt: Timestamp.now() });
  const updatedSnap = await ref.get();

  return NextResponse.json({ project: serializeProject(updatedSnap, { includeErrorMessage: true }) });
});

/** DELETE /api/projects/:id → project + all its rows */
export const DELETE = route(async (req, { params }: Ctx) => {
  const { uid } = await requireUser(req);
  const id = requireDocId((await params).id, "project id");
  const { ref } = await getOwnedProject(uid, id);

  await deleteProjectWithChunks(ref);

  return NextResponse.json({ ok: true });
});
