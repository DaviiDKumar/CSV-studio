import type { OutputFormat, ProcessingSettings } from "./types";

export const MAX_OUTPUT_FILES = 200;

export const newSeed = () => Math.floor(Math.random() * 2147483646) + 1;

export function defaultSettings(projectIds: string[], columns: string[]): ProcessingSettings {
  return {
    projectIds,
    headerMatch: "smart",
    columns,
    shuffle: false,
    seed: newSeed(),
    outputFiles: 1,
    format: "xlsx",
    namePrefix: "output",
    trimWhitespace: true,
    dropEmptyRows: true,
    stripMetaPrefixes: false,
    dedupe: { enabled: false, keys: [], ignoreCase: true },
  };
}

/** Never trust the browser: clamp and coerce everything. */
export function sanitizeSettings(input: unknown): ProcessingSettings {
  const o = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const d = (o.dedupe && typeof o.dedupe === "object" ? o.dedupe : {}) as Record<string, unknown>;

  const strings = (v: unknown, maxItems: number, maxLen: number) =>
    Array.isArray(v)
      ? v.filter((x): x is string => typeof x === "string").slice(0, maxItems).map((x) => x.slice(0, maxLen))
      : [];

  const format: OutputFormat = o.format === "csv" ? "csv" : "xlsx";
  const seedNum = Number(o.seed);
  const prefix =
    (typeof o.namePrefix === "string" ? o.namePrefix : "")
      .slice(0, 60)
      .trim()
      .replace(/[^\w-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "output";

  return {
    projectIds: strings(o.projectIds, 20, 40),
    headerMatch: o.headerMatch === "exact" ? "exact" : "smart",
    columns: strings(o.columns, 1000, 300),
    shuffle: Boolean(o.shuffle),
    seed: Number.isFinite(seedNum) && seedNum > 0 ? Math.floor(seedNum) % 2147483647 : newSeed(),
    outputFiles: Math.min(MAX_OUTPUT_FILES, Math.max(1, Math.floor(Number(o.outputFiles)) || 1)),
    format,
    namePrefix: prefix,
    trimWhitespace: o.trimWhitespace !== false,
    dropEmptyRows: o.dropEmptyRows !== false,
    stripMetaPrefixes: Boolean(o.stripMetaPrefixes),
    dedupe: {
      enabled: Boolean(d.enabled),
      keys: strings(d.keys, 100, 300),
      ignoreCase: d.ignoreCase !== false,
    },
  };
}

export function outputFileName(prefix: string, index: number, total: number, format: OutputFormat) {
  const pad = String(total).length;
  return `${prefix}_${String(index + 1).padStart(pad, "0")}.${format}`;
}
