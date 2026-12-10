import { buildColumnIndex, headerKey, splitSizes } from "./columns";
import type { ColumnRef, JobStats, ProcessingSettings } from "./types";

export interface EngineInput {
  projectId: string;
  name: string;
  /** original headers */
  columns: string[];
  /** rows aligned with `columns` */
  rows: string[][];
}

export interface EngineResult {
  columns: ColumnRef[];
  /** one array of rows per output file; every row is aligned with `columns` */
  files: string[][][];
  stats: JobStats;
}

/** Small deterministic RNG → the same seed always gives the same shuffle. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const META_PREFIX = /^(?:l|ag|as|c|f|p):(?=[+\d])/i;

/**
 * Pipeline: map columns → clean → drop empty → de-duplicate → shuffle → split.
 * Pure function (no database, no I/O) so it is easy to test.
 */
export function runEngine(inputs: EngineInput[], s: ProcessingSettings): EngineResult {
  const all = buildColumnIndex(
    inputs.map((i) => ({ id: i.projectId, columns: i.columns })),
    s.headerMatch
  );

  const byKey = new Map(all.map((c) => [c.key, c]));
  const kept = s.columns.length
    ? s.columns.map((k) => byKey.get(k)).filter((c): c is NonNullable<typeof c> => Boolean(c))
    : all;

  const outKeys = kept.map((c) => c.key);
  const outIndex = new Map(outKeys.map((k, i) => [k, i]));

  const cleanCell = (raw: string | undefined) => {
    let v = raw ?? "";
    if (s.trimWhitespace) v = v.trim();
    if (s.stripMetaPrefixes) v = v.replace(META_PREFIX, "");
    return v;
  };

  let rows: string[][] = [];
  let inputRows = 0;
  let emptyRowsRemoved = 0;
  const perProject: JobStats["perProject"] = [];

  for (const input of inputs) {
    // for each original column → where it goes in the output (or -1 = dropped)
    const target = input.columns.map((h) => outIndex.get(headerKey(h, s.headerMatch)) ?? -1);

    for (const raw of input.rows) {
      const out = new Array<string>(outKeys.length).fill("");
      for (let c = 0; c < target.length; c++) {
        const t = target[c];
        if (t < 0) continue;
        const value = cleanCell(raw[c]);
        if (out[t] === "") out[t] = value; // first non-empty value wins if two headers match
      }
      if (s.dropEmptyRows && out.every((v) => v === "")) {
        emptyRowsRemoved++;
        continue;
      }
      rows.push(out);
    }
    inputRows += input.rows.length;
    perProject.push({ projectId: input.projectId, name: input.name, rows: input.rows.length });
  }

  // De-duplicate
  let duplicatesRemoved = 0;
  if (s.dedupe.enabled) {
    const keyCols = s.dedupe.keys
      .map((k) => outIndex.get(k))
      .filter((i): i is number => typeof i === "number");
    const cols = keyCols.length ? keyCols : outKeys.map((_, i) => i);
    const seen = new Set<string>();

    rows = rows.filter((row) => {
      const parts = cols.map((i) => (s.dedupe.ignoreCase ? row[i].toLowerCase() : row[i]));
      if (parts.every((p) => p === "")) return true; // never merge rows that have nothing to compare
      const id = parts.join("\u0001");
      if (seen.has(id)) {
        duplicatesRemoved++;
        return false;
      }
      seen.add(id);
      return true;
    });
  }

  // Shuffle (Fisher–Yates with a seeded RNG)
  if (s.shuffle) {
    const rand = mulberry32(s.seed);
    for (let i = rows.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [rows[i], rows[j]] = [rows[j], rows[i]];
    }
  }

  // Split into N files
  const sizes = splitSizes(rows.length, s.outputFiles);
  const files: string[][][] = [];
  let cursor = 0;
  for (const size of sizes) {
    files.push(rows.slice(cursor, cursor + size));
    cursor += size;
  }

  return {
    columns: kept.map(({ key, label }) => ({ key, label })),
    files,
    stats: {
      inputRows,
      emptyRowsRemoved,
      duplicatesRemoved,
      outputRows: rows.length,
      columnCount: outKeys.length,
      perFile: files.map((f) => f.length),
      perProject,
    },
  };
}
