import type { HeaderMatch, ProcessingSettings } from "./types";

/** What the user chose on page 1 (kept in sessionStorage while moving between the 3 pages). */
export interface ConverterDraft {
  projectIds: string[];
  headerMatch: HeaderMatch;
  /** kept column keys; [] = all */
  columns: string[];
  settings?: Partial<ProcessingSettings>;
}

const KEY = "yourspace:converter-draft";

export function loadDraft(): ConverterDraft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as ConverterDraft) : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: ConverterDraft) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    /* storage unavailable — ignore */
  }
}

export function clearDraft() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
