import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { HttpError, readJson, requireUser, route } from "@/lib/auth";
import { serializeProject, toMillis, type FirestoreProjectDoc } from "@/lib/firestoreCsv";

/** GET /api/projects → the signed-in user's projects (no rows) */
export const GET = route(async (req) => {
  const { uid } = await requireUser(req);
  const snap = await adminDb().collection("projects").where("userId", "==", uid).get();

  const projects = snap.docs
    .sort((a, b) => toMillis(b.data().updatedAt) - toMillis(a.data().updatedAt))
    .slice(0, 200)
    .map((doc) => serializeProject(doc));

  return NextResponse.json({ projects });
});

/** POST /api/projects → step 1 of an upload: create the project shell */
export const POST = route(async (req) => {
  const { uid } = await requireUser(req);
  const body = await readJson<{
    name?: unknown;
    fileName?: unknown;
    fileType?: unknown;
    columns?: unknown;
    fileSize?: unknown;
  }>(req);

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 150) : "";
  const fileName = typeof body.fileName === "string" ? body.fileName.trim().slice(0, 255) : "";
  if (!name) throw new HttpError(400, "Please give the project a name.");
  if (!fileName) throw new HttpError(400, "Missing file name.");

  if (!Array.isArray(body.columns) || !body.columns.length || body.columns.length > 1000) {
    throw new HttpError(400, "The file must have between 1 and 1000 columns.");
  }
  const columns = body.columns.map((c) => String(c ?? "").slice(0, 300));

  const fileType = body.fileType === "xlsx" || body.fileType === "xls" ? body.fileType : "csv";
  const fileSize = Math.max(0, Number(body.fileSize) || 0);

  const now = Timestamp.now();
  const ref = adminDb().collection("projects").doc();
  const docData: FirestoreProjectDoc = {
    userId: uid,
    name,
    fileName,
    fileType,
    fileSize,
    columns,
    rowCount: 0,
    chunkCount: 0,
    status: "processing",
    isConverted: false,
    createdAt: now,
    updatedAt: now,
  };

  await ref.set(docData);
  const snap = await ref.get();

  return NextResponse.json({ project: serializeProject(snap) }, { status: 201 });
});
