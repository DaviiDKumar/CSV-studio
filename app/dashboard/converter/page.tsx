"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  ChevronDown,
  Columns3,
  Dices,
  FileSpreadsheet,
  Loader2,
  Play,
  Search,
  SlidersHorizontal,
  UploadCloud,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import { buildColumnIndex, reconcileKeys, splitSizes } from "@/lib/converter/columns";
import { saveDraft } from "@/lib/converter/draft";
import { parseDelimitedFile } from "@/lib/converter/parseFile";
import { MAX_OUTPUT_FILES, defaultSettings, newSeed } from "@/lib/converter/settings";
import type { HeaderMatch, OutputFormat, ProcessingSettings, ProjectSummary } from "@/lib/converter/types";
import { uploadProject } from "@/lib/converter/uploadProject";
import Button from "@/components/Button";
import Card from "@/components/Card";

const MAX_FILE_BYTES = 40 * 1024 * 1024;
const ACCEPTED = /\.(csv|tsv|txt)$/i;
const fmt = (n: number) => n.toLocaleString("en-US");
const stripExt = (n: string) => n.replace(/\.[^.]+$/, "") || "Untitled";
const uid = () => Math.random().toString(36).slice(2, 10);

type ActivePanel = "columns" | "cleaning" | "output" | null;

interface LocalUploadItem {
  localId: string;
  file: File;
  name: string;
  status: "parsing" | "ready" | "uploading" | "saved" | "error";
  columns: string[];
  rows: string[][];
  rowCount: number;
  progress: number;
  error?: string;
  savedProject?: ProjectSummary;
}

const darkInputCls =
  "h-10 w-full rounded-[10px] border border-[#3A3B45] bg-[#191A23] px-3 text-sm text-white outline-none placeholder:text-[#9CA3AF] focus:border-[#B9FF66]";

function ConverterWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const mountedRef = useRef(true);
  const runningRef = useRef(false);

  const [activeProjects, setActiveProjects] = useState<ProjectSummary[]>([]);
  const [queue, setQueue] = useState<LocalUploadItem[]>([]);
  const [dragging, setDragging] = useState(false);

  const [openPanel, setOpenPanel] = useState<ActivePanel>(null);
  const [settings, setSettings] = useState<ProcessingSettings>(() => defaultSettings([], []));
  const [removedCols, setRemovedCols] = useState<Set<string>>(new Set());
  const [colQuery, setColQuery] = useState("");

  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    runningRef.current = false;
    setRunning(false);

    const handlePageShow = () => {
      runningRef.current = false;
      if (mountedRef.current) setRunning(false);
    };
    window.addEventListener("pageshow", handlePageShow);

    // Only load old projects if explicitly passed from /dashboard/projects?projects=id1,id2
    const paramIds = (searchParams.get("projects") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    let cancelled = false;
    if (paramIds.length > 0) {
      apiFetch<{ projects: ProjectSummary[] }>("/api/projects")
        .then(({ projects: list }) => {
          if (cancelled) return;
          const byId = new Map(list.filter((p) => p.status === "ready").map((p) => [p._id, p]));
          const selected = paramIds
            .map((id) => byId.get(id))
            .filter((p): p is ProjectSummary => Boolean(p));
          const ids = selected.map((p) => p._id);

          setActiveProjects(selected);
          setSettings(defaultSettings(ids, []));
        })
        .catch(() => {});
    }

    return () => {
      cancelled = true;
      mountedRef.current = false;
      runningRef.current = false;
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [searchParams]);

  const updateSettings = useCallback((patch: Partial<ProcessingSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const addFiles = useCallback((files: FileList | File[]) => {
    setError(null);
    Array.from(files).forEach((file) => {
      const localId = uid();
      const base: LocalUploadItem = {
        localId,
        file,
        name: stripExt(file.name),
        status: "parsing",
        columns: [],
        rows: [],
        rowCount: 0,
        progress: 0,
      };

      if (!ACCEPTED.test(file.name)) {
        setQueue((q) => [
          ...q,
          { ...base, status: "error", error: "Only .csv, .tsv, or .txt files are supported." },
        ]);
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setQueue((q) => [...q, { ...base, status: "error", error: "File exceeds 40 MB limit." }]);
        return;
      }

      setQueue((q) => [...q, base]);

      parseDelimitedFile(file)
        .then(async (parsed) => {
          if (!mountedRef.current) return;
          setQueue((q) =>
            q.map((it) =>
              it.localId === localId
                ? {
                    ...it,
                    status: "uploading",
                    columns: parsed.columns,
                    rows: parsed.rows,
                    rowCount: parsed.rows.length,
                    progress: 0.05,
                  }
                : it
            )
          );

          try {
            const saved = await uploadProject({
              name: stripExt(file.name),
              fileName: file.name,
              fileSize: file.size,
              columns: parsed.columns,
              rows: parsed.rows,
              onProgress: (ratio) => {
                if (!mountedRef.current) return;
                setQueue((q) =>
                  q.map((it) => (it.localId === localId ? { ...it, progress: ratio } : it))
                );
              },
            });

            if (!mountedRef.current) return;
            setQueue((q) =>
              q.map((it) =>
                it.localId === localId
                  ? { ...it, status: "saved", progress: 1, savedProject: saved }
                  : it
              )
            );

            setActiveProjects((prev) =>
              prev.some((p) => p._id === saved._id) ? prev : [...prev, saved]
            );
            setSettings((prev) => {
              const nextIds = prev.projectIds.includes(saved._id)
                ? prev.projectIds
                : [...prev.projectIds, saved._id];
              return { ...prev, projectIds: nextIds };
            });
          } catch (uploadErr) {
            if (!mountedRef.current) return;
            setQueue((q) =>
              q.map((it) =>
                it.localId === localId
                  ? { ...it, status: "error", error: (uploadErr as Error).message }
                  : it
              )
            );
          }
        })
        .catch((parseErr: Error) => {
          if (!mountedRef.current) return;
          setQueue((q) =>
            q.map((it) =>
              it.localId === localId ? { ...it, status: "error", error: parseErr.message } : it
            )
          );
        });
    });
  }, []);

  const removeCurrentFile = (localId: string, projectId?: string) => {
    setQueue((q) => q.filter((item) => item.localId !== localId));
    if (projectId) {
      const nextProjects = activeProjects.filter((p) => p._id !== projectId);
      setActiveProjects(nextProjects);
      updateSettings({ projectIds: nextProjects.map((p) => p._id) });
      if (nextProjects.length === 0) setOpenPanel(null);
    }
  };

  const pcols = useMemo(
    () => activeProjects.map((p) => ({ id: p._id, columns: p.columns })),
    [activeProjects]
  );

  const allColumns = useMemo(
    () => buildColumnIndex(pcols, settings.headerMatch),
    [pcols, settings.headerMatch]
  );

  const visibleColumns = useMemo(() => {
    const q = colQuery.trim().toLowerCase();
    return q
      ? allColumns.filter((c) => c.label.toLowerCase().includes(q) || c.key.includes(q))
      : allColumns;
  }, [allColumns, colQuery]);

  const keptColumns = useMemo(
    () => allColumns.filter((c) => !removedCols.has(c.key)),
    [allColumns, removedCols]
  );

  const keptKeys = useMemo(
    () => (keptColumns.length === allColumns.length ? [] : keptColumns.map((c) => c.key)),
    [keptColumns, allColumns.length]
  );

  const changeHeaderMatch = (mode: HeaderMatch) => {
    if (mode === settings.headerMatch) return;
    const prevRemovedKeys = [...removedCols];
    const nextRemovedKeys = reconcileKeys(prevRemovedKeys, settings.headerMatch, mode, pcols);
    setRemovedCols(new Set(nextRemovedKeys));
    updateSettings({
      headerMatch: mode,
      dedupe: {
        ...settings.dedupe,
        keys: reconcileKeys(settings.dedupe.keys, settings.headerMatch, mode, pcols),
      },
    });
  };

  const toggleColumn = (key: string) => {
    setRemovedCols((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const bulkColumns = (mode: "keep" | "remove" | "invert") => {
    setRemovedCols((prev) => {
      const next = new Set(prev);
      visibleColumns.forEach((c) => {
        if (mode === "keep") next.delete(c.key);
        else if (mode === "remove") next.add(c.key);
        else if (next.has(c.key)) next.delete(c.key);
        else next.add(c.key);
      });
      return next;
    });
  };

  const toggleDedupe = (enabled: boolean) => {
    let keys = settings.dedupe.keys;
    if (enabled && !keys.length) {
      keys = keptColumns.filter((c) => /e_?mail|phone|mobile/.test(c.key)).map((c) => c.key);
    }
    updateSettings({ dedupe: { ...settings.dedupe, enabled, keys } });
  };

  const toggleDedupeKey = (key: string) => {
    const exists = settings.dedupe.keys.includes(key);
    updateSettings({
      dedupe: {
        ...settings.dedupe,
        keys: exists
          ? settings.dedupe.keys.filter((k) => k !== key)
          : [...settings.dedupe.keys, key],
      },
    });
  };

  const totalInputRows = activeProjects.reduce((sum, p) => sum + p.rowCount, 0);
  const splitCounts = splitSizes(totalInputRows, settings.outputFiles);
  const isMerge = activeProjects.length > 1;
  const uploadingAny = queue.some((it) => it.status === "parsing" || it.status === "uploading");

  const togglePanel = (panel: ActivePanel) => {
    setOpenPanel((prev) => (prev === panel ? null : panel));
  };

  const handleConvert = async () => {
    if (runningRef.current || uploadingAny) return;
    if (!activeProjects.length) {
      setError("Upload a file or select datasets from Old Projects first.");
      return;
    }
    if (!keptColumns.length) {
      setError("Keep at least one column before running conversion.");
      return;
    }

    const payloadSettings: ProcessingSettings = {
      ...settings,
      projectIds: activeProjects.map((p) => p._id),
      columns: keptKeys,
    };

    runningRef.current = true;
    setRunning(true);
    setError(null);

    try {
      saveDraft({
        projectIds: payloadSettings.projectIds,
        headerMatch: payloadSettings.headerMatch,
        columns: payloadSettings.columns,
        settings: payloadSettings,
      });

      const { job } = await apiFetch<{ job: { _id: string } }>("/api/jobs", {
        method: "POST",
        body: { settings: payloadSettings },
      });

      toast.success("Conversion complete");
      router.push(`/dashboard/downloads?job=${job._id}`);
    } catch (err) {
      if (mountedRef.current) {
        setError((err as Error).message);
      }
    } finally {
      runningRef.current = false;
      if (mountedRef.current) {
        setRunning(false);
      }
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 border-b border-[#3A3B45] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-block rounded-md bg-[#B9FF66] px-2.5 py-0.5 text-xs font-bold text-[#191A23]">
            Workspace
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
            Converter
          </h1>
        </div>
        <Link
          href="/dashboard/projects"
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#3A3B45] bg-[#1F2029] px-3.5 py-2 text-xs font-semibold text-[#B9FF66] no-underline hover:border-[#B9FF66]"
        >
          Old Projects →
        </Link>
      </div>

      {/* Upload Box */}
      <Card variant="light" className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#191A23]">Upload files</h2>
            <p className="text-xs text-[#374151]">
              CSV, TSV, or TXT up to 40 MB each. Past files are stored in{" "}
              <Link href="/dashboard/projects" className="font-semibold text-[#191A23] underline">
                Old Projects
              </Link>
              .
            </p>
          </div>
          {activeProjects.length > 0 && (
            <span className="rounded-md bg-[#191A23] px-2.5 py-1 font-mono-data text-xs font-semibold text-[#B9FF66]">
              {activeProjects.length} active · {fmt(totalInputRows)} rows
            </span>
          )}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            addFiles(e.dataTransfer.files);
          }}
          className={`mt-4 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            dragging
              ? "border-[#191A23] bg-[#B9FF66]/35"
              : "border-[#191A23]/40 bg-white hover:border-[#191A23]"
          }`}
        >
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mx-auto flex flex-col items-center gap-1.5 text-center"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#191A23] text-[#B9FF66]">
              <UploadCloud size={18} />
            </span>
            <span className="text-sm font-semibold text-[#191A23]">
              Drop files here or <span className="underline">browse</span>
            </span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) addFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {/* ONLY files uploaded in THIS session */}
        {queue.length > 0 && (
          <ul className="mt-3 divide-y divide-[#191A23]/15 rounded-xl border border-[#191A23] bg-white">
            {queue.map((item) => (
              <li key={item.localId} className="px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#191A23]">{item.file.name}</p>
                    {item.status === "saved" && (
                      <p className="font-mono-data text-[11px] text-[#374151]">
                        {fmt(item.rowCount)} rows · {item.columns.length} cols
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {item.status === "parsing" && (
                      <span className="flex items-center gap-1 text-xs text-[#374151]">
                        <Loader2 size={12} className="animate-spin" />
                        Parsing...
                      </span>
                    )}
                    {item.status === "uploading" && (
                      <span className="flex items-center gap-1 rounded bg-[#B9FF66] px-2 py-0.5 font-mono-data text-xs font-semibold text-[#191A23]">
                        <Loader2 size={12} className="animate-spin" />
                        {Math.round(item.progress * 100)}%
                      </span>
                    )}
                    {item.status === "saved" && (
                      <span className="rounded bg-[#B9FF66] px-2 py-0.5 text-[11px] font-bold text-[#191A23]">
                        Ready
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => removeCurrentFile(item.localId, item.savedProject?._id)}
                      aria-label={`Remove ${item.file.name}`}
                      className="rounded p-1 text-[#374151] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>
                {item.status === "error" && item.error && (
                  <p className="mt-1 text-xs font-medium text-[#DC2626]">{item.error}</p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* 3 Compact Filter Buttons + Collapsible Drawer */}
      {activeProjects.length > 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => togglePanel("columns")}
              aria-expanded={openPanel === "columns"}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                openPanel === "columns"
                  ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                  : "border-[#3A3B45] bg-[#1F2029] text-white hover:border-[#B9FF66]"
              }`}
            >
              <span className="flex items-center gap-2">
                <Columns3 size={15} />
                <span>
                  Columns ({keptColumns.length}/{allColumns.length})
                </span>
              </span>
              <ChevronDown
                size={15}
                className={`transition-transform ${openPanel === "columns" ? "rotate-180" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={() => togglePanel("cleaning")}
              aria-expanded={openPanel === "cleaning"}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                openPanel === "cleaning"
                  ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                  : "border-[#3A3B45] bg-[#1F2029] text-white hover:border-[#B9FF66]"
              }`}
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal size={15} />
                <span>Clean &amp; Order</span>
              </span>
              <ChevronDown
                size={15}
                className={`transition-transform ${openPanel === "cleaning" ? "rotate-180" : ""}`}
              />
            </button>

            <button
              type="button"
              onClick={() => togglePanel("output")}
              aria-expanded={openPanel === "output"}
              className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-semibold transition-colors ${
                openPanel === "output"
                  ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                  : "border-[#3A3B45] bg-[#1F2029] text-white hover:border-[#B9FF66]"
              }`}
            >
              <span className="flex items-center gap-2">
                <FileSpreadsheet size={15} />
                <span>
                  Output ({settings.outputFiles} .{settings.format})
                </span>
              </span>
              <ChevronDown
                size={15}
                className={`transition-transform ${openPanel === "output" ? "rotate-180" : ""}`}
              />
            </button>
          </div>

          {openPanel === "columns" && (
            <Card variant="dark" className="p-5">
              <div className="flex items-center justify-between border-b border-[#3A3B45] pb-3">
                <h3 className="text-sm font-bold text-white">Columns &amp; matching</h3>
                <button
                  type="button"
                  onClick={() => setOpenPanel(null)}
                  aria-label="Close panel"
                  className="rounded-lg p-1 text-[#9CA3AF] hover:bg-[#191A23] hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              {isMerge && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {(
                    [
                      { value: "smart", label: "Smart match", hint: "Aligns Phone Number & phone_number" },
                      { value: "exact", label: "Exact match", hint: "Character-for-character headers" },
                    ] as const
                  ).map((opt) => {
                    const active = settings.headerMatch === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => changeHeaderMatch(opt.value)}
                        className={`rounded-xl border p-2.5 text-left text-xs ${
                          active
                            ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                            : "border-[#3A3B45] bg-[#191A23] text-[#D1D5DB]"
                        }`}
                      >
                        <span className="block font-bold">{opt.label}</span>
                        <span className="block opacity-80">{opt.hint}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="relative min-w-45 flex-1">
                  <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]" />
                  <input
                    value={colQuery}
                    onChange={(e) => setColQuery(e.target.value)}
                    placeholder="Filter columns..."
                    className={`${darkInputCls} pl-8`}
                  />
                </div>
                <Button variant="outline" size="sm" onClick={() => bulkColumns("keep")}>
                  Keep all
                </Button>
                <Button variant="outline" size="sm" onClick={() => bulkColumns("remove")}>
                  Remove all
                </Button>
                <Button variant="outline" size="sm" onClick={() => bulkColumns("invert")}>
                  Invert
                </Button>
              </div>

              <div className="mt-3 grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {visibleColumns.map((col) => {
                  const kept = !removedCols.has(col.key);
                  return (
                    <button
                      key={col.key}
                      type="button"
                      onClick={() => toggleColumn(col.key)}
                      className={`flex items-center justify-between gap-2 rounded-[10px] border px-3 py-2 text-left text-xs ${
                        kept
                          ? "border-[#3A3B45] bg-[#191A23] text-white"
                          : "border-[#3A3B45]/50 bg-[#191A23]/40 text-[#9CA3AF]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            kept
                              ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                              : "border-[#3A3B45] bg-[#191A23]"
                          }`}
                        >
                          {kept && <Check size={11} strokeWidth={3} />}
                        </span>
                        <span className={`truncate ${!kept ? "line-through" : ""}`}>{col.label}</span>
                      </span>
                      {col.total > 1 && (
                        <span className="font-mono-data text-[10px] text-[#B9FF66]">
                          {col.presentIn}/{col.total}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </Card>
          )}

          {openPanel === "cleaning" && (
            <Card variant="dark" className="p-5">
              <div className="flex items-center justify-between border-b border-[#3A3B45] pb-3">
                <h3 className="text-sm font-bold text-white">Cleaning, duplicates &amp; order</h3>
                <button
                  type="button"
                  onClick={() => setOpenPanel(null)}
                  aria-label="Close panel"
                  className="rounded-lg p-1 text-[#9CA3AF] hover:bg-[#191A23] hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="mt-2 divide-y divide-[#3A3B45]">
                {(
                  [
                    {
                      label: "Trim extra whitespace",
                      checked: settings.trimWhitespace,
                      onChange: (v: boolean) => updateSettings({ trimWhitespace: v }),
                    },
                    {
                      label: "Remove empty rows",
                      checked: settings.dropEmptyRows,
                      onChange: (v: boolean) => updateSettings({ dropEmptyRows: v }),
                    },
                    {
                      label: "Strip Meta lead prefixes (p:, l:, ag:, as:, c:, f:)",
                      checked: settings.stripMetaPrefixes,
                      onChange: (v: boolean) => updateSettings({ stripMetaPrefixes: v }),
                    },
                    {
                      label: "Remove duplicate rows",
                      checked: settings.dedupe.enabled,
                      onChange: toggleDedupe,
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.label}
                    className="flex cursor-pointer items-center justify-between gap-4 py-2.5 text-xs font-semibold text-white"
                  >
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.onChange(e.target.checked)}
                      className="h-4 w-4 accent-[#B9FF66]"
                    />
                  </label>
                ))}
              </div>

              {settings.dedupe.enabled && (
                <div className="mt-2 rounded-xl border border-[#3A3B45] bg-[#191A23] p-3">
                  <p className="text-xs font-semibold text-white">Match duplicates on:</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {keptColumns.map((col) => {
                      const selected = settings.dedupe.keys.includes(col.key);
                      return (
                        <button
                          key={col.key}
                          type="button"
                          onClick={() => toggleDedupeKey(col.key)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                            selected
                              ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                              : "border-[#3A3B45] text-[#D1D5DB]"
                          }`}
                        >
                          {col.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

                           <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#3A3B45] pt-3">
                <button
                  type="button"
                  onClick={() => updateSettings({ shuffle: false })}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    !settings.shuffle
                      ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                      : "border-[#3A3B45] text-white"
                  }`}
                >
                  Original order
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({
                      shuffle: true,
                      seed: settings.seed || newSeed(),
                    })
                  }
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                    settings.shuffle
                      ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                      : "border-[#3A3B45] text-white"
                  }`}
                >
                  Seeded shuffle
                </button>
                {settings.shuffle && (
                  <button
                    type="button"
                    onClick={() => updateSettings({ seed: newSeed() })}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#3A3B45] px-2.5 py-1.5 text-xs text-[#B9FF66]"
                  >
                    <Dices size={13} /> Seed: {settings.seed}
                  </button>
                )}
              </div>

            </Card>
          )}

          {openPanel === "output" && (
            <Card variant="dark" className="p-5">
              <div className="flex items-center justify-between border-b border-[#3A3B45] pb-3">
                <h3 className="text-sm font-bold text-white">Output format &amp; split</h3>
                <button
                  type="button"
                  onClick={() => setOpenPanel(null)}
                  aria-label="Close panel"
                  className="rounded-lg p-1 text-[#9CA3AF] hover:bg-[#191A23] hover:text-white"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#D1D5DB]">Format</label>
                  <div className="grid grid-cols-2 gap-2">
                    {(["xlsx", "csv"] as OutputFormat[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => updateSettings({ format: f })}
                        className={`rounded-lg border py-2 text-xs font-bold uppercase ${
                          settings.format === f
                            ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                            : "border-[#3A3B45] bg-[#191A23] text-white"
                        }`}
                      >
                        .{f}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#D1D5DB]">
                    Split into files (1–{MAX_OUTPUT_FILES})
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={MAX_OUTPUT_FILES}
                    value={settings.outputFiles}
                    onChange={(e) =>
                      updateSettings({
                        outputFiles: Math.min(MAX_OUTPUT_FILES, Math.max(1, Number(e.target.value) || 1)),
                      })
                    }
                    className={darkInputCls}
                  />
                  {settings.outputFiles > 1 && totalInputRows > 0 && (
                    <p className="mt-1 font-mono-data text-[11px] text-[#B9FF66]">
                      ~{fmt(splitCounts[0])} rows/file
                    </p>
                  )}
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Error + Convert to Excel Button */}
      {error && (
        <p className="rounded-xl border border-[#DC2626] bg-[#FEE2E2] px-4 py-2.5 text-xs font-semibold text-[#991B1B]">
          {error}
        </p>
      )}

      <Button
        variant="lime"
        size="lg"
        className="w-full"
        disabled={running || uploadingAny || activeProjects.length === 0}
        onClick={handleConvert}
      >
        {running ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Converting to Excel...
          </>
        ) : (
          <>
            <Play size={16} />
            Convert to Excel
          </>
        )}
      </Button>
    </div>
  );
}

export default function ConverterPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto flex max-w-3xl items-center gap-2 py-12 text-xs text-[#D1D5DB]">
          <Loader2 size={14} className="animate-spin text-[#B9FF66]" />
          <span>Loading converter...</span>
        </div>
      }
    >
      <ConverterWorkspace />
    </Suspense>
  );
}
