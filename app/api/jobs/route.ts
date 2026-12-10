import { NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { HttpError, readJson, requireDocId, requireUser, route } from "@/lib/auth";
import { executeSettings, saveConvertedProjects } from "@/lib/converter/server";
import { outputFileName, sanitizeSettings } from "@/lib/converter/settings";
import { serializeJob, toIsoString, toMillis, type FirestoreJobDoc } from "@/lib/firestoreCsv";

export const maxDuration = 60;

/** GET /api/jobs → recent runs */
export const GET = route(async (req) => {
  const { uid } = await requireUser(req);
  const snap = await adminDb().collection("jobs").where("userId", "==", uid).get();

  const jobs = snap.docs
    .sort((a, b) => toMillis(b.data().createdAt) - toMillis(a.data().createdAt))
    .slice(0, 30)
    .map((doc) => {
      const data = doc.data() as FirestoreJobDoc;
      return {
        _id: doc.id,
        name: data.name,
        status: data.status,
        stats: {
          outputRows: data.stats?.outputRows ?? 0,
          columnCount: data.stats?.columnCount ?? 0,
        },
        outputs: Array.isArray(data.outputs) ? data.outputs : [],
        createdAt: toIsoString(data.createdAt),
        settings: {
          format: data.settings?.format ?? "xlsx",
        },
      };
    });

  return NextResponse.json({ jobs });
});

/** POST /api/jobs { settings } → run the conversion once, save settings + stats */
export const POST = route(async (req) => {
  const { uid } = await requireUser(req);
  const body = await readJson<{ settings?: unknown }>(req);
  const settings = sanitizeSettings(body.settings);

  settings.projectIds = settings.projectIds.map((id) => requireDocId(id, "project id"));
  if (!settings.projectIds.length) throw new HttpError(400, "Select at least one project.");

  const result = await executeSettings(uid, settings);
  if (result.stats.outputRows === 0) {
    throw new HttpError(400, "No rows are left after processing. Check your column and duplicate settings.");
  }

  const inputs = result.stats.perProject.map((p) => p.name);
  const name = (inputs.length > 3 ? `${inputs.slice(0, 3).join(" + ")} +${inputs.length - 3}` : inputs.join(" + ")).slice(0, 150);

  const now = Timestamp.now();
  const jobRef = adminDb().collection("jobs").doc();
  const jobDoc: FirestoreJobDoc = {
    userId: uid,
    name,
    status: "completed",
    projectIds: settings.projectIds,
    settings,
    stats: result.stats,
    columns: result.columns,
    outputs: result.files.map((rows, index) => ({
      index,
      fileName: outputFileName(settings.namePrefix, index, result.files.length, settings.format),
      rowCount: rows.length,
    })),
    createdAt: now,
    updatedAt: now,
  };

  await jobRef.set(jobDoc);

  const savedProjects = await saveConvertedProjects({
    userId: uid,
    jobId: jobRef.id,
    jobName: name,
    settings,
    result,
  });

  const jobSnap = await jobRef.get();
  return NextResponse.json({ job: serializeJob(jobSnap), savedProjects }, { status: 201 });
});
