export type OutputFormat = "xlsx" | "csv";
export type HeaderMatch = "smart" | "exact";

export interface DedupeSettings {
  enabled: boolean;
  /** column keys; empty = compare the whole row */
  keys: string[];
  ignoreCase: boolean;
}

/** Everything needed to reproduce an output. This is what gets saved with each job. */
export interface ProcessingSettings {
  /** processing order = merge order */
  projectIds: string[];
  /** smart: "Phone Number" = "phone_number" · exact: only identical header text */
  headerMatch: HeaderMatch;
  /** column keys to keep, in output order. [] = keep every column */
  columns: string[];
  shuffle: boolean;
  /** makes the shuffle repeatable */
  seed: number;
  outputFiles: number;
  format: OutputFormat;
  namePrefix: string;
  trimWhitespace: boolean;
  dropEmptyRows: boolean;
  /** turns "p:+9198…" into "+9198…" (also l: ag: as: c: f:) */
  stripMetaPrefixes: boolean;
  dedupe: DedupeSettings;
}

export interface ProjectSummary {
  _id: string;
  name: string;
  fileName: string;
  fileType: "csv" | "xlsx" | "xls";
  fileSize: number;
  columns: string[];
  rowCount: number;
  status: "ready" | "processing" | "error";
  isConverted?: boolean;
  sourceJobId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ColumnRef {
  key: string;
  label: string;
}

export interface JobStats {
  inputRows: number;
  emptyRowsRemoved: number;
  duplicatesRemoved: number;
  outputRows: number;
  columnCount: number;
  perFile: number[];
  perProject: { projectId: string; name: string; rows: number }[];
}

export interface JobOutputMeta {
  index: number;
  fileName: string;
  rowCount: number;
}

export interface JobDTO {
  _id: string;
  name: string;
  status: "completed" | "failed";
  settings: ProcessingSettings;
  stats: JobStats;
  columns: ColumnRef[];
  outputs: JobOutputMeta[];
  createdAt: string;
}
