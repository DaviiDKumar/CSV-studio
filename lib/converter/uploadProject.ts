import { apiFetch } from "@/lib/apiClient";
import { sliceRowsForChunks } from "./chunking";
import type { ProjectSummary } from "./types";

interface UploadOptions {
  name: string;
  fileName: string;
  fileSize: number;
  columns: string[];
  rows: string[][];
  onProgress?: (ratio: number) => void;
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (error) {
      last = error;
      await new Promise((r) => setTimeout(r, 400 * (i + 1)));
    }
  }
  throw last;
}

/**
 * 1) create project → 2) send rows in <700 KB chunks → 3) verify & mark ready.
 * If anything fails, the half-uploaded project is deleted again.
 */
export async function uploadProject({ name, fileName, fileSize, columns, rows, onProgress }: UploadOptions) {
  const slices = sliceRowsForChunks(rows);
  if (!slices.length) {
    throw new Error("No data rows found in file.");
  }

  const { project } = await apiFetch<{ project: ProjectSummary }>("/api/projects", {
    method: "POST",
    body: { name, fileName, fileType: "csv", columns, fileSize },
  });

  try {
    const chunkCount = slices.length;

    for (let i = 0; i < chunkCount; i++) {
      const slice = slices[i];
      await withRetry(() =>
        apiFetch(`/api/projects/${project._id}/chunks`, { method: "POST", body: { index: i, rows: slice } })
      );
      onProgress?.((i + 1) / chunkCount);
    }

    const done = await apiFetch<{ project: ProjectSummary }>(`/api/projects/${project._id}/complete`, {
      method: "POST",
      body: { rowCount: rows.length, chunkCount },
    });
    return done.project;
  } catch (error) {
    await apiFetch(`/api/projects/${project._id}`, { method: "DELETE" }).catch(() => undefined);
    throw error;
  }
}
