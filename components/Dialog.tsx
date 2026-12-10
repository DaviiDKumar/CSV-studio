"use client";

import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Copy, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import type { ProjectSummary } from "@/lib/converter/types";
import Button from "@/components/Button";

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  loading = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white bg-[#1F2029] p-6 text-white neo-shadow outline-none">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-base font-bold tracking-[-0.01em] text-white">
                {title}
              </Dialog.Title>
              <Dialog.Description className="mt-1.5 text-sm leading-6 text-[#D1D5DB]">
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close dialog"
                disabled={loading}
                className="rounded-lg p-1 text-[#D1D5DB] hover:bg-[#191A23] hover:text-white disabled:opacity-40"
              >
                <X size={16} />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-[#3A3B45] pt-4">
            <Dialog.Close asChild>
              <Button variant="outline" size="sm" disabled={loading}>
                {cancelLabel}
              </Button>
            </Dialog.Close>
            <Button
              variant={variant === "danger" ? "danger" : "lime"}
              size="sm"
              loading={loading}
              onClick={onConfirm}
            >
              {confirmLabel}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function DataPreviewModal({
  project,
  onClose,
  onUseInConverter,
}: {
  project: ProjectSummary | null;
  onClose: () => void;
  onUseInConverter?: (p: ProjectSummary) => void;
}) {
  const [rows, setRows] = useState<string[][] | null>(null);
  const [error, setError] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!project) return;
    let cancelled = false;

    apiFetch<{ rows: string[][] }>(`/api/projects/${project._id}?preview=25`)
      .then((d) => {
        if (!cancelled) {
          setRows(d.rows);
          setError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });

    return () => {
      cancelled = true;
    };
  }, [project]);

  if (!project) return null;

  const copyCell = (val: string, key: string) => {
    if (!val) return;
    navigator.clipboard?.writeText(val).then(() => {
      setCopiedKey(key);
      toast.success("Cell copied");
      setTimeout(() => setCopiedKey(null), 1200);
    });
  };

  return (
    <Dialog.Root open onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85vh] w-[calc(100vw-2rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-white bg-[#1F2029] text-white neo-shadow outline-none">
          <div className="flex items-start justify-between gap-4 border-b border-[#3A3B45] px-6 py-4">
            <div className="min-w-0">
              <Dialog.Title className="truncate text-base font-bold text-white">
                {project.name}
              </Dialog.Title>
              <Dialog.Description className="mt-0.5 truncate font-mono-data text-xs text-[#D1D5DB]">
                {project.fileName} · {project.rowCount.toLocaleString("en-US")} rows · {project.columns.length} columns
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-[#D1D5DB] hover:bg-[#191A23] hover:text-white"
              >
                <X size={16} />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-auto p-6">
            {!rows && !error && (
              <div className="flex items-center gap-2.5 py-10 text-sm text-[#D1D5DB]">
                <Loader2 size={16} className="animate-spin text-[#B9FF66]" />
                <span>Loading preview rows...</span>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-[#EF4444]/60 bg-[#3B181C] px-4 py-3 text-sm text-[#FCA5A5]">
                Could not load dataset preview.
              </p>
            )}

            {rows && (
              <div className="overflow-x-auto rounded-xl border border-[#3A3B45] bg-[#191A23]">
                <table className="w-full min-w-max border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#3A3B45] bg-[#1F2029] text-[#B9FF66]">
                      <th className="border-r border-[#3A3B45] px-3 py-2.5 font-mono-data text-[11px] font-medium">
                        #
                      </th>
                      {project.columns.map((col, idx) => (
                        <th key={idx} className="whitespace-nowrap px-3.5 py-2.5 font-semibold text-white">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#3A3B45]">
                    {rows.map((row, r) => (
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
                              className="group max-w-[240px] cursor-pointer truncate whitespace-nowrap px-3.5 py-2 font-mono-data text-[11px] text-[#D1D5DB] hover:bg-[#B9FF66]/10 hover:text-white"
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
            )}
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#3A3B45] bg-[#191A23] px-6 py-3.5">
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
            {onUseInConverter && (
              <Button variant="lime" size="sm" onClick={() => onUseInConverter(project)}>
                Open in Converter
              </Button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
