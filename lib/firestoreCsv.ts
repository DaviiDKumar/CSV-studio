import { Timestamp, type DocumentData, type DocumentReference, type DocumentSnapshot } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebaseAdmin";
import { HttpError } from "@/lib/auth";
import type { ColumnRef, JobOutputMeta, JobStats, ProcessingSettings } from "@/lib/converter/types";

export interface FirestoreProjectDoc {
  userId: string;
  name: string;
  fileName: string;
  fileType: "csv" | "xlsx" | "xls";
  fileSize: number;
  columns: string[];
  rowCount: number;
  chunkCount: number;
  status: "ready" | "processing" | "error";
  errorMessage?: string;
  isConverted: boolean;
  sourceJobId?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export interface FirestoreJobDoc {
  userId: string;
  name: string;
  status: "completed" | "failed";
  projectIds: string[];
  settings: ProcessingSettings;
  stats: JobStats;
  columns: ColumnRef[];
  outputs: JobOutputMeta[];
  errorMessage?: string;
  createdAt: Timestamp | string;
  updatedAt: Timestamp | string;
}

export function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "toDate" in value && typeof (value as { toDate: () => Date }).toDate === "function") {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return new Date(0).toISOString();
}

export function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") return Date.parse(value) || 0;
  if (value && typeof value === "object" && "toMillis" in value && typeof (value as { toMillis: () => number }).toMillis === "function") {
    return (value as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export function serializeProject(
  snap: DocumentSnapshot<DocumentData>,
  options: { includeErrorMessage?: boolean } = {}
) {
  const data = snap.data() as FirestoreProjectDoc;
  return {
    _id: snap.id,
    userId: data.userId,
    name: data.name,
    fileName: data.fileName,
    fileType: data.fileType ?? "csv",
    fileSize: data.fileSize ?? 0,
    columns: Array.isArray(data.columns) ? data.columns : [],
    rowCount: data.rowCount ?? 0,
    chunkCount: data.chunkCount ?? 0,
    status: data.status ?? "processing",
    ...(options.includeErrorMessage && data.errorMessage ? { errorMessage: data.errorMessage } : {}),
    isConverted: Boolean(data.isConverted),
    ...(data.sourceJobId ? { sourceJobId: data.sourceJobId } : {}),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

export function serializeJob(snap: DocumentSnapshot<DocumentData>) {
  const data = snap.data() as FirestoreJobDoc;
  return {
    _id: snap.id,
    userId: data.userId,
    name: data.name,
    status: data.status ?? "completed",
    projectIds: Array.isArray(data.projectIds) ? data.projectIds : [],
    settings: data.settings,
    stats: data.stats,
    columns: Array.isArray(data.columns) ? data.columns : [],
    outputs: Array.isArray(data.outputs) ? data.outputs : [],
    ...(data.errorMessage ? { errorMessage: data.errorMessage } : {}),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt ?? data.createdAt),
  };
}

export async function getOwnedProject(
  uid: string,
  id: string,
  notFoundMessage = "Project not found."
) {
  const ref = adminDb().collection("projects").doc(id);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.userId !== uid) {
    throw new HttpError(404, notFoundMessage);
  }
  return { ref, snap, data: snap.data() as FirestoreProjectDoc };
}

export async function getOwnedJob(
  uid: string,
  id: string,
  notFoundMessage = "Result not found."
) {
  const ref = adminDb().collection("jobs").doc(id);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.userId !== uid) {
    throw new HttpError(404, notFoundMessage);
  }
  return { ref, snap, data: snap.data() as FirestoreJobDoc };
}

export function parseChunkRows(data: DocumentData | undefined): string[][] {
  if (!data) return [];
  if (typeof data.rowsJson === "string") {
    const parsed = JSON.parse(data.rowsJson) as unknown;
    return Array.isArray(parsed) ? (parsed as string[][]) : [];
  }
  if (Array.isArray(data.rows)) {
    return data.rows as string[][];
  }
  return [];
}

export async function deleteProjectWithChunks(projectRef: DocumentReference<DocumentData>) {
  await adminDb().recursiveDelete(projectRef);
}
