"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Copy, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch, downloadFile } from "@/lib/apiClient";
import { saveDraft } from "@/lib/converter/draft";
import type { JobDTO } from "@/lib/converter/types";
import Button from "@/components/Button";
import Card from "@/components/Card";

interface Preview {
  file: number;
  columns: string[];
  rows: string[][];
}

interface RecentJobItem {
  _id: string;
  name: string;
  createdAt: string;
}

const fmt = (n: number) => n.toLocaleString("en-US");

function JobInspector({
  jobId,
  recentJobs,
  onSelectJob,
}: {
  jobId: string;
  recentJobs: RecentJobItem[];
  onSelectJob: (id: string) => void;
}) {
  const router = useRouter();
  const [file, setFile] = useState(0);
  const [state, setState] = useState<{
    jobId: string;
    file: number;
    job: JobDTO | null;
    preview: Preview | null;
    sourceMissing: boolean;
    error: string | null;
  }>({
    jobId,
    file: 0,
    job: null,
    preview: null,
    sourceMissing: false,
    error: null,
  });

  const [downloading, setDownloading] = useState<number | "all" | null>(null);
  const [downloadedIndices, setDownloadedIndices] = useState<Set<number>>(new Set());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    apiFetch<{ job: JobDTO; preview: Preview | null; sourceMissing: boolean }>(
      `/api/jobs/${jobId}?file=${file}&limit=25`
    )
      .then((data) => {
        if (cancelled) return;
        setState({
          jobId,
          file,
          job: data.job,
          preview: data.preview,
          sourceMissing: data.sourceMissing,
          error: null,
        });
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setState((prev) => ({
          ...prev,
          jobId,
          file,
          error: e.message,
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [jobId, file]);

  const loading = state.jobId !== jobId || (state.job === null && state.error === null);
  const previewLoading = state.file !== file || loading;
  const { job, preview, sourceMissing, error } = state;

  const downloadOne = async (index: number, fileName: string) => {
    setDownloading(index);
    try {
      await downloadFile(`/api/jobs/${jobId}/files/${index}`, fileName);
      setDownloadedIndices((prev) => new Set(prev).add(index));
      toast.success(`Downloaded ${fileName}`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDownloading(null);
    }
  };

  const downloadAll = async () => {
    if (!job) return;
    setDownloading("all");
    try {
      for (const out of job.outputs) {
        await downloadFile(`/api/jobs/${jobId}/files/${out.index}`, out.fileName);
        setDownloadedIndices((prev) => new Set(prev).add(out.index));
        await new Promise((r) => setTimeout(r, 350));
      }
      toast.success(`Downloaded all ${job.outputs.length} files`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setDownloading(null);
    }
  };

  const returnToConverter = () => {
    if (job) {
      saveDraft({
        projectIds: job.settings.projectIds,
        headerMatch: job.settings.headerMatch,
        columns: job.settings.columns,
        settings: job.settings,
      });
    }
    router.push("/dashboard/converter");
  };

  const copyCell = (val: string, key: string) => {
    if (!val) return;
    navigator.clipboard?.writeText(val).then(() => {
      setCopiedKey(key);
      toast.success("Cell copied");
      setTimeout(() => setCopiedKey(null), 1100);
    });
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2.5 py-12 text-sm text-[#D1D5DB]">
        <Loader2 size={16} className="animate-spin text-[#B9FF66]" />
        <span>Loading conversion results...</span>
      </div>
    );
  }

  if (error || !job) {
    return (
      <Card variant="dark" className="p-6">
        <p className="text-sm font-medium text-[#FCA5A5]">{error ?? "Conversion result not found."}</p>
        <div className="mt-4">
          <Button variant="primary" onClick={() => router.push("/dashboard/converter")}>
            <ArrowLeft size={14} />
            <span>Return to Converter</span>
          </Button>
        </div>
      </Card>
    );
  }

  const s = job.settings;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border-b border-[#3A3B45] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-block rounded-[6px] bg-[#B9FF66] px-2.5 py-0.5 text-xs font-bold text-[#191A23]">
            Ready to download
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
            Downloads
          </h1>
          <p className="mt-1 text-sm text-[#D1D5DB]">
            {job.name} · {new Date(job.createdAt).toLocaleString()}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {recentJobs.length > 1 && (
            <select
              aria-label="Select conversion run"
              value={jobId}
              onChange={(e) => onSelectJob(e.target.value)}
              className="h-10 max-w-[240px] rounded-[10px] border border-[#3A3B45] bg-[#1F2029] px-3 text-xs font-medium text-white outline-none focus:border-[#B9FF66]"
            >
              {recentJobs.map((j) => (
                <option key={j._id} value={j._id}>
                  {j.name} ({new Date(j.createdAt).toLocaleDateString()})
                </option>
              ))}
            </select>
          )}
          <Button variant="outline" onClick={returnToConverter}>
            <ArrowLeft size={14} />
            <span>Return to Converter</span>
          </Button>
        </div>
      </div>

      {sourceMissing && (
        <div className="rounded-xl border border-[#EF4444]/60 bg-[#3B181C] px-4 py-3 text-sm text-[#FCA5A5]">
          A source dataset was removed and no converted copy was found, so live downloads are unavailable.
        </div>
      )}

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: "Output rows", value: fmt(job.stats.outputRows), sub: `from ${fmt(job.stats.inputRows)} input` },
          { label: "Columns kept", value: fmt(job.stats.columnCount), sub: s.headerMatch === "smart" ? "Smart match" : "Exact match" },
          { label: "Output files", value: fmt(job.outputs.length), sub: s.format === "xlsx" ? "Excel (.xlsx)" : "CSV (.csv)" },
          {
            label: "Rows removed",
            value: fmt(job.stats.duplicatesRemoved + job.stats.emptyRowsRemoved),
            sub: `${fmt(job.stats.duplicatesRemoved)} dupes · ${fmt(job.stats.emptyRowsRemoved)} empty`,
          },
        ].map((item, idx) => (
          <Card key={item.label} variant={idx === 0 ? "light" : "dark"} className="p-4">
            <p className={`text-xs font-semibold ${idx === 0 ? "text-[#374151]" : "text-[#D1D5DB]"}`}>
              {item.label}
            </p>
            <p className={`mt-1.5 font-mono-data text-2xl font-bold ${idx === 0 ? "text-[#191A23]" : "text-[#B9FF66]"}`}>
              {item.value}
            </p>
            <p className={`mt-0.5 font-mono-data text-[11px] ${idx === 0 ? "text-[#374151]" : "text-[#D1D5DB]"}`}>
              {item.sub}
            </p>
          </Card>
        ))}
      </div>

      {/* Output Files */}
      <Card variant="light" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#191A23] bg-[#F3F3F3] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#191A23]">Output files</h2>
            <p className="text-xs text-[#374151]">Rows distributed evenly across generated files.</p>
          </div>
          {job.outputs.length > 1 && (
            <Button
              variant="secondary"
              size="sm"
              loading={downloading === "all"}
              disabled={downloading !== null || sourceMissing}
              onClick={downloadAll}
            >
              {downloading !== "all" && <Download size={13} />}
              <span>Download All ({job.outputs.length})</span>
            </Button>
          )}
        </div>

        <ul className="divide-y divide-[#191A23]/15 bg-white">
          {job.outputs.map((out) => {
            const isDone = downloadedIndices.has(out.index);
            return (
              <li key={out.index} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="rounded bg-[#B9FF66] px-2 py-0.5 font-mono-data text-xs font-bold text-[#191A23]">
                    {String(out.index + 1).padStart(2, "0")}
                  </span>
                  <span className="truncate font-mono-data text-sm font-semibold text-[#191A23]">
                    {out.fileName}
                  </span>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-mono-data text-xs font-medium text-[#374151]">
                    {fmt(out.rowCount)} rows
                  </span>
                  <Button
                    variant={isDone ? "outline-dark" : "lime"}
                    size="sm"
                    loading={downloading === out.index}
                    disabled={downloading !== null || sourceMissing}
                    onClick={() => downloadOne(out.index, out.fileName)}
                  >
                    {downloading !== out.index &&
                      (isDone ? <Check size={13} /> : <Download size={13} />)}
                    <span>{isDone ? "Downloaded" : "Download"}</span>
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      {/* Output Preview */}
      <Card variant="dark" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3A3B45] bg-[#1F2029] px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-white">Output preview</h2>
            <p className="text-xs text-[#D1D5DB]">
              {preview
                ? `First ${preview.rows.length} rows of ${job.outputs[preview.file]?.fileName ?? "output"} · Click any cell to copy`
                : "Preview unavailable"}
            </p>
          </div>
          {job.outputs.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              {job.outputs.map((out) => (
                <button
                  key={out.index}
                  type="button"
                  onClick={() => setFile(out.index)}
                  className={`h-8 min-w-8 rounded-lg border px-2.5 font-mono-data text-xs font-bold ${
                    file === out.index
                      ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                      : "border-[#3A3B45] bg-[#191A23] text-[#D1D5DB] hover:border-white"
                  }`}
                >
                  {out.index + 1}
                </button>
              ))}
            </div>
          )}
        </div>

        {previewLoading ? (
          <div className="flex items-center gap-2.5 p-6 text-sm text-[#D1D5DB]">
            <Loader2 size={15} className="animate-spin text-[#B9FF66]" />
            <span>Loading preview...</span>
          </div>
        ) : preview ? (
          <div className="overflow-x-auto bg-[#191A23]">
            <table className="w-full min-w-max border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#3A3B45] bg-[#1F2029] text-[#B9FF66]">
                  <th className="border-r border-[#3A3B45] px-3 py-2.5 font-mono-data text-[11px] font-semibold">
                    #
                  </th>
                  {preview.columns.map((col, idx) => (
                    <th key={idx} className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-white">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3A3B45]">
                {preview.rows.map((row, r) => (
                  <tr key={r} className="hover:bg-[#1F2029]">
                    <td className="border-r border-[#3A3B45] bg-[#1F2029]/60 px-3 py-2 font-mono-data text-[11px] text-[#D1D5DB]">
                      {r + 1}
                    </td>
                    {row.map((cell, c) => {
                      const key = `${r}:${c}`;
                      const copied = copiedKey === key;
                      return (
                        <td
                          key={c}
                          onClick={() => copyCell(cell, key)}
                          title={cell}
                          className="group max-w-[260px] cursor-pointer truncate whitespace-nowrap px-3.5 py-2 font-mono-data text-[11px] text-[#D1D5DB] hover:bg-[#B9FF66]/10 hover:text-white"
                        >
                          <span className="inline-flex items-center gap-1.5">
                            <span className="truncate">{cell || "—"}</span>
                            {cell && (
                              <span className="opacity-0 group-hover:opacity-100">
                                {copied ? (
                                  <Check size={11} className="text-[#B9FF66]" />
                                ) : (
                                  <Copy size={11} className="text-[#D1D5DB]" />
                                )}
                              </span>
                            )}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-6 text-sm text-[#D1D5DB]">No preview available for this run.</p>
        )}
      </Card>
    </div>
  );
}

function DownloadsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlJobId = searchParams?.get("job") ?? null;

  const [recentJobs, setRecentJobs] = useState<RecentJobItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<{ jobs: RecentJobItem[] }>("/api/jobs")
      .then((d) => {
        if (!cancelled) setRecentJobs(d.jobs ?? []);
      })
      .catch(() => {
        if (!cancelled) setRecentJobs([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeJobId = urlJobId ?? recentJobs?.[0]?._id ?? null;

  if (!urlJobId && recentJobs === null) {
    return (
      <div className="flex items-center gap-2.5 py-12 text-sm text-[#D1D5DB]">
        <Loader2 size={16} className="animate-spin text-[#B9FF66]" />
        <span>Loading downloads...</span>
      </div>
    );
  }

  if (!activeJobId) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#3A3B45] pb-5">
          <span className="inline-block rounded-[6px] bg-[#B9FF66] px-2.5 py-0.5 text-xs font-bold text-[#191A23]">
            Exports
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
            Downloads
          </h1>
          <p className="mt-1 text-sm text-[#D1D5DB]">
            Your converted Excel and CSV workbooks will appear here after running a conversion.
          </p>
        </div>

        <Card variant="light" className="p-10 text-center">
          <p className="text-lg font-bold text-[#191A23]">No exports yet</p>
          <p className="mt-1.5 text-sm text-[#374151]">
            Start a conversion to merge, clean, and download structured spreadsheets.
          </p>
          <div className="mt-6">
            <Button variant="secondary" onClick={() => router.push("/dashboard/converter")}>
              Go to Converter
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <JobInspector
      key={activeJobId}
      jobId={activeJobId}
      recentJobs={recentJobs ?? []}
      onSelectJob={(id) => router.push(`/dashboard/downloads?job=${id}`)}
    />
  );
}

export default function DownloadsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center gap-2.5 py-12 text-sm text-[#D1D5DB]">
          <Loader2 size={16} className="animate-spin text-[#B9FF66]" />
          <span>Loading downloads...</span>
        </div>
      }
    >
      <DownloadsContent />
    </Suspense>
  );
}
