import type { HeaderMatch } from "./types";

/** "Do you have a laptop/PC?" → "do_you_have_a_laptop_pc" */
export function smartKey(header: string) {
  return (
    header
      .normalize("NFKC")
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, "_")
      .replace(/^_+|_+$/g, "") || "column"
  );
}

export function headerKey(header: string, mode: HeaderMatch) {
  return mode === "smart" ? smartKey(header) : header.trim();
}

export interface ColumnInfo {
  key: string;
  label: string;
  /** in how many of the selected projects this column exists */
  presentIn: number;
  total: number;
}

/** Union of all headers across projects, matched by key. */
export function buildColumnIndex(
  projects: { id: string; columns: string[] }[],
  mode: HeaderMatch
): ColumnInfo[] {
  const map = new Map<string, ColumnInfo>();

  for (const project of projects) {
    const seen = new Set<string>();
    for (const header of project.columns) {
      const key = headerKey(header, mode);
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { key, label: header.trim() || key, presentIn: 1, total: projects.length });
      } else if (!seen.has(key)) {
        existing.presentIn += 1;
      }
      seen.add(key);
    }
  }
  return [...map.values()];
}

/** When the matching mode changes, translate saved column keys to the new mode. */
export function reconcileKeys(
  keys: string[],
  from: HeaderMatch,
  to: HeaderMatch,
  projects: { id: string; columns: string[] }[]
) {
  if (!keys.length || from === to) return keys;
  const wanted = new Set(
    buildColumnIndex(projects, from)
      .filter((c) => keys.includes(c.key))
      .map((c) => smartKey(c.label))
  );
  return buildColumnIndex(projects, to)
    .filter((c) => wanted.has(smartKey(c.label)))
    .map((c) => c.key);
}

/** 2,500 rows into 5 files → [500, 500, 500, 500, 500]; 10 rows into 3 → [4, 3, 3] */
export function splitSizes(total: number, files: number) {
  const n = Math.min(Math.max(1, Math.floor(files)), Math.max(1, total));
  const base = Math.floor(total / n);
  const extra = total % n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}
