import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { HttpError } from "@/lib/auth";
import {
  deleteProjectWithChunks,
  parseChunkRows,
  serializeProject,
  type FirestoreProjectDoc,
} from "@/lib/firestoreCsv";
import { sliceRowsForChunks } from "./chunking";
import { runEngine, type EngineInput, type EngineResult } from "./engine";
import { outputFileName } from "./settings";
import type { ProcessingSettings } from "./types";

const FIRESTORE_BATCH_LIMIT = 400;

/** Loads the full original rows of the requested projects (only the owner's, only "ready" ones). */
export async function loadInputs(userId: string, projectIds: string[]): Promise<EngineInput[]> {
  const db = adminDb();
  const uniqueIds = Array.from(new Set(projectIds));
  const refs = uniqueIds.map((id) => db.collection("projects").doc(id));
  const snaps = refs.length ? await db.getAll(...refs) : [];

  const byId = new Map<string, FirestoreProjectDoc>();
  for (const snap of snaps) {
    if (!snap.exists) continue;
    const data = snap.data() as FirestoreProjectDoc;
    if (data.userId === userId && data.status === "ready") {
      byId.set(snap.id, data);
    }
  }

  const inputs: EngineInput[] = [];
  for (const id of projectIds) {
    const project = byId.get(id);
    if (!project) {
      throw new HttpError(404, "One of the source projects was deleted or is not ready.");
    }

    const chunksSnap = await db
      .collection("projects")
      .doc(id)
      .collection("chunks")
      .orderBy("index", "asc")
      .get();

    inputs.push({
      projectId: id,
      name: project.name,
      columns: Array.isArray(project.columns) ? project.columns : [],
      rows: chunksSnap.docs.flatMap((doc) => parseChunkRows(doc.data())),
    });
  }
  return inputs;
}

export async function executeSettings(userId: string, settings: ProcessingSettings): Promise<EngineResult> {
  if (!settings.projectIds.length) throw new HttpError(400, "Select at least one project.");
  const inputs = await loadInputs(userId, settings.projectIds);
  return runEngine(inputs, settings);
}

/**
 * Loads rows for a specific job output file from its materialized converted chunk documents
 * when available, avoiding redundant full-pipeline recomputation across source datasets.
 */
export async function loadSavedOutputRows(
  userId: string,
  jobId: string,
  fileName: string,
  limit?: number
): Promise<{ columns: string[]; rows: string[][] } | null> {
  const db = adminDb();
  const candidatesSnap = await db
    .collection("projects")
    .where("sourceJobId", "==", jobId)
    .get();

  const match = candidatesSnap.docs.find((doc) => {
    const d = doc.data() as FirestoreProjectDoc;
    return (
      d.userId === userId &&
      d.isConverted === true &&
      d.fileName === fileName &&
      d.status === "ready"
    );
  });

  if (!match) return null;
  const project = match.data() as FirestoreProjectDoc;
  const columns = Array.isArray(project.columns) ? project.columns : [];
  const chunksCol = match.ref.collection("chunks");

  if (typeof limit === "number" && limit > 0) {
    const firstSnap = await chunksCol.orderBy("index", "asc").limit(1).get();
    if (firstSnap.empty) return null;
    const rows = parseChunkRows(firstSnap.docs[0].data()).slice(0, limit);
    return { columns, rows };
  }

  const chunksSnap = await chunksCol.orderBy("index", "asc").get();
  if (chunksSnap.empty) return null;
  return { columns, rows: chunksSnap.docs.flatMap((doc) => parseChunkRows(doc.data())) };
}

function estimateRowsSize(labels: string[], rows: string[][]): number {
  let bytes = labels.join(",").length + 2;
  for (const row of rows) {
    bytes += row.join(",").length + 2;
  }
  return bytes;
}

/** Saves each non-empty converted output file as a ready Project + subcollection chunks so it can be reused or mixed. */
export async function saveConvertedProjects({
  userId,
  jobId,
  jobName,
  settings,
  result,
}: {
  userId: string;
  jobId: string;
  jobName: string;
  settings: ProcessingSettings;
  result: EngineResult;
}) {
  const db = adminDb();
  const labels = result.columns.map((c) => c.label);
  const customPrefix = settings.namePrefix.trim();
  const useCustomName = Boolean(customPrefix && customPrefix !== "output");
  const saved = [];

  for (let index = 0; index < result.files.length; index++) {
    const rows = result.files[index];
    if (!rows.length) continue;

    const fileName = outputFileName(settings.namePrefix, index, result.files.length, settings.format);
    const projectName = (
      useCustomName
        ? fileName.replace(/\.[^.]+$/, "")
        : `${jobName}${result.files.length > 1 ? ` · Part ${index + 1}` : ""} (Converted)`
    ).slice(0, 150);

    const slices = sliceRowsForChunks(rows);
    const now = Timestamp.now();
    const projectRef = db.collection("projects").doc();

    const projectDoc: FirestoreProjectDoc = {
      userId,
      name: projectName,
      fileName,
      fileType: settings.format,
      fileSize: estimateRowsSize(labels, rows),
      columns: labels,
      rowCount: rows.length,
      chunkCount: slices.length,
      status: "ready",
      isConverted: true,
      sourceJobId: jobId,
      createdAt: now,
      updatedAt: now,
    };

    await projectRef.set(projectDoc);

    try {
      for (let offset = 0; offset < slices.length; offset += FIRESTORE_BATCH_LIMIT) {
        const batch = db.batch();
        const group = slices.slice(offset, offset + FIRESTORE_BATCH_LIMIT);
        for (let i = 0; i < group.length; i++) {
          const chunkIndex = offset + i;
          const chunkRows = group[i];
          const chunkRef = projectRef.collection("chunks").doc(String(chunkIndex));
          batch.set(chunkRef, {
            userId,
            index: chunkIndex,
            rowCount: chunkRows.length,
            rowsJson: JSON.stringify(chunkRows),
            createdAt: now,
            updatedAt: now,
          });
        }
        await batch.commit();
      }

      const snap = await projectRef.get();
      saved.push(serializeProject(snap));
    } catch (error) {
      await deleteProjectWithChunks(projectRef).catch(() => undefined);
      throw error;
    }
  }

  return saved;
}
