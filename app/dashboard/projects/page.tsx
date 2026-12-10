"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Eye, Loader2, Pencil, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import type { ProjectSummary } from "@/lib/converter/types";
import { openInConverter, useProjects } from "@/lib/useProjects";
import Button from "@/components/Button";
import Card from "@/components/Card";
import { ConfirmDialog, DataPreviewModal } from "@/components/Dialog";

const fmt = (n: number) => n.toLocaleString("en-US");

const formatBytes = (n: number) =>
  n < 1024
    ? `${n} B`
    : n < 1024 * 1024
      ? `${(n / 1024).toFixed(0)} KB`
      : `${(n / 1024 / 1024).toFixed(1)} MB`;

export default function OldProjectsPage() {
  const router = useRouter();
  const { projects, error, refresh, rename, removeDirect } = useProjects();

  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [previewing, setPreviewing] = useState<ProjectSummary | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const [deleteTargets, setDeleteTargets] = useState<ProjectSummary[]>([]);
  const [deleting, setDeleting] = useState(false);

  const visible = useMemo(() => {
    const list = projects ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.fileName.toLowerCase().includes(q) ||
        p.columns.some((c) => c.toLowerCase().includes(q))
    );
  }, [projects, query]);

  const selectableVisible = useMemo(
    () => visible.filter((p) => p.status === "ready"),
    [visible]
  );

  const allVisibleSelected =
    selectableVisible.length > 0 &&
    selectableVisible.every((p) => selected.includes(p._id));

  const selectedProjects = useMemo(
    () => (projects ?? []).filter((p) => selected.includes(p._id)),
    [projects, selected]
  );

  const readySelectedIds = useMemo(
    () => selectedProjects.filter((p) => p.status === "ready").map((p) => p._id),
    [selectedProjects]
  );

  const toggleOne = (id: string) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      const visibleIds = new Set(visible.map((p) => p._id));
      setSelected((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const next = new Set(selected);
      selectableVisible.forEach((p) => next.add(p._id));
      setSelected([...next]);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargets.length) return;
    setDeleting(true);

    try {
      if (deleteTargets.length === 1) {
        const ok = await removeDirect(deleteTargets[0]);
        if (ok) {
          setSelected((prev) => prev.filter((id) => id !== deleteTargets[0]._id));
        }
      } else {
        let deletedCount = 0;
        const deletedIds = new Set<string>();
        for (const proj of deleteTargets) {
          try {
            await apiFetch(`/api/projects/${proj._id}`, { method: "DELETE" });
            deletedIds.add(proj._id);
            deletedCount++;
          } catch {
            // continue deleting remaining selected items
          }
        }
        await refresh();
        setSelected((prev) => prev.filter((id) => !deletedIds.has(id)));
        toast.success(`Deleted ${deletedCount} ${deletedCount === 1 ? "project" : "projects"}`);
      }
    } finally {
      setDeleting(false);
      setDeleteTargets([]);
    }
  };

  const commitRename = (p: ProjectSummary) => {
    setEditingId(null);
    const trimmed = editingName.trim();
    if (trimmed && trimmed !== p.name) {
      rename(p._id, trimmed);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-[#3A3B45] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-block rounded-[6px] bg-[#B9FF66] px-2.5 py-0.5 text-xs font-bold text-[#191A23]">
            Archive
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-[-0.02em] text-white sm:text-3xl">
            Old Projects
          </h1>
          <p className="mt-1 text-sm text-[#D1D5DB]">
            Search, preview, rename, delete, or select saved datasets to send to the converter.
          </p>
        </div>
        <Button variant="primary" onClick={() => router.push("/dashboard/converter")}>
          <span>New Conversion</span>
          <ArrowRight size={14} />
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/60 bg-[#3B181C] px-4 py-3 text-sm text-[#FCA5A5]">
          {error}
        </div>
      )}

      {/* Search & Bulk Actions Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#9CA3AF]"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by project name, filename, or column..."
            className="h-10 w-full rounded-[10px] border border-[#3A3B45] bg-[#1F2029] pl-9 pr-3 text-sm text-white outline-none placeholder:text-[#9CA3AF] focus:border-[#B9FF66]"
          />
        </div>

        {selectedProjects.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-[6px] bg-[#1F2029] px-2.5 py-1 text-xs font-semibold text-[#B9FF66]">
              {selectedProjects.length} selected
            </span>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteTargets(selectedProjects)}
            >
              <Trash2 size={13} />
              <span>Delete Selected</span>
            </Button>
            {readySelectedIds.length > 0 && (
              <Button
                variant="lime"
                size="sm"
                onClick={() => openInConverter(router.push, readySelectedIds)}
              >
                <span>Send to Converter ({readySelectedIds.length})</span>
                <ArrowRight size={13} />
              </Button>
            )}
          </div>
        )}
      </div>

      {projects === null && !error ? (
        <div className="flex items-center gap-2.5 py-12 text-sm text-[#D1D5DB]">
          <Loader2 size={16} className="animate-spin text-[#B9FF66]" />
          <span>Loading saved projects...</span>
        </div>
      ) : visible.length === 0 ? (
        <Card variant="light" className="p-10 text-center">
          <p className="text-lg font-bold text-[#191A23]">
            {projects?.length ? "No matching projects" : "No saved projects yet"}
          </p>
          <p className="mt-1.5 text-sm text-[#374151]">
            {projects?.length
              ? "Try adjusting your search query."
              : "Upload files in the Converter to create your first saved project."}
          </p>
          {!projects?.length && (
            <div className="mt-6">
              <Button variant="secondary" onClick={() => router.push("/dashboard/converter")}>
                Open Converter
              </Button>
            </div>
          )}
        </Card>
      ) : (
        <Card variant="dark" className="overflow-hidden border-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#3A3B45] bg-[#191A23] text-xs font-semibold text-[#B9FF66]">
                  <th className="w-12 px-4 py-3.5">
                    <button
                      type="button"
                      onClick={toggleSelectAll}
                      aria-label={allVisibleSelected ? "Deselect all projects" : "Select all projects"}
                      aria-pressed={allVisibleSelected}
                      className={`flex h-4 w-4 items-center justify-center rounded border transition-colors ${
                        allVisibleSelected
                          ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                          : "border-[#3A3B45] bg-[#1F2029] hover:border-[#B9FF66]"
                      }`}
                    >
                      {allVisibleSelected && <Check size={11} strokeWidth={3} />}
                    </button>
                  </th>
                  <th className="px-3 py-3.5">Project</th>
                  <th className="px-3 py-3.5">Type</th>
                  <th className="px-3 py-3.5 text-right">Rows</th>
                  <th className="px-3 py-3.5 text-right">Cols</th>
                  <th className="px-3 py-3.5 text-right">Size</th>
                  <th className="px-3 py-3.5">Created</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#3A3B45]">
                {visible.map((p) => {
                  const ready = p.status === "ready";
                  const isSelected = selected.includes(p._id);

                  return (
                    <tr
                      key={p._id}
                      className={isSelected ? "bg-[#B9FF66]/10" : "hover:bg-[#191A23]/60"}
                    >
                      <td className="px-4 py-3.5">
                        <button
                          type="button"
                          disabled={!ready}
                          onClick={() => toggleOne(p._id)}
                          aria-label={`Select ${p.name}`}
                          aria-pressed={isSelected}
                          className={`flex h-4 w-4 items-center justify-center rounded border transition-colors disabled:opacity-35 ${
                            isSelected
                              ? "border-[#B9FF66] bg-[#B9FF66] text-[#191A23]"
                              : "border-[#3A3B45] bg-[#191A23] hover:border-[#B9FF66]"
                          }`}
                        >
                          {isSelected && <Check size={11} strokeWidth={3} />}
                        </button>
                      </td>

                      <td className="max-w-[280px] px-3 py-3.5">
                        {editingId === p._id ? (
                          <input
                            autoFocus
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            onBlur={() => commitRename(p)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commitRename(p);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            maxLength={150}
                            className="h-8 w-full rounded-lg border border-[#B9FF66] bg-[#191A23] px-2.5 text-sm text-white outline-none"
                          />
                        ) : (
                          <>
                            <p className="truncate font-semibold text-white">{p.name}</p>
                            <p className="truncate font-mono-data text-[11px] text-[#D1D5DB]">
                              {p.fileName}
                            </p>
                          </>
                        )}
                      </td>

                      <td className="px-3 py-3.5 font-mono-data text-xs">
                        <span
                          className={`rounded-[6px] px-2 py-0.5 text-[11px] font-bold ${
                            p.isConverted
                              ? "bg-[#B9FF66] text-[#191A23]"
                              : "border border-[#3A3B45] bg-[#191A23] text-white"
                          }`}
                        >
                          {p.isConverted ? "Converted" : p.fileType.toUpperCase()}
                        </span>
                      </td>

                      <td className="px-3 py-3.5 text-right font-mono-data text-xs text-white">
                        {ready ? fmt(p.rowCount) : "—"}
                      </td>

                      <td className="px-3 py-3.5 text-right font-mono-data text-xs text-[#D1D5DB]">
                        {p.columns.length}
                      </td>

                      <td className="px-3 py-3.5 text-right font-mono-data text-xs text-[#D1D5DB]">
                        {formatBytes(p.fileSize)}
                      </td>

                      <td className="px-3 py-3.5 font-mono-data text-xs text-[#D1D5DB]">
                        {new Date(p.createdAt).toLocaleDateString()}
                      </td>

                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          {ready && (
                            <button
                              type="button"
                              aria-label={`Preview ${p.name}`}
                              onClick={() => setPreviewing(p)}
                              className="rounded-lg p-1.5 text-[#D1D5DB] hover:bg-[#191A23] hover:text-[#B9FF66]"
                            >
                              <Eye size={14} />
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Rename ${p.name}`}
                            onClick={() => {
                              setEditingId(p._id);
                              setEditingName(p.name);
                            }}
                            className="rounded-lg p-1.5 text-[#D1D5DB] hover:bg-[#191A23] hover:text-[#B9FF66]"
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${p.name}`}
                            onClick={() => setDeleteTargets([p])}
                            className="rounded-lg p-1.5 text-[#D1D5DB] hover:bg-[#3B181C] hover:text-[#FCA5A5]"
                          >
                            <Trash2 size={14} />
                          </button>
                          {ready && (
                            <Button
                              variant="lime"
                              size="sm"
                              onClick={() => openInConverter(router.push, [p._id])}
                              className="ml-1"
                            >
                              Use
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <DataPreviewModal
        project={previewing}
        onClose={() => setPreviewing(null)}
        onUseInConverter={(p) => openInConverter(router.push, [p._id])}
      />

      <ConfirmDialog
        open={deleteTargets.length > 0}
        onOpenChange={(open) => !open && setDeleteTargets([])}
        title={
          deleteTargets.length === 1
            ? `Delete "${deleteTargets[0].name}"?`
            : `Delete ${deleteTargets.length} selected projects?`
        }
        description="All stored rows and chunks for the selected dataset(s) will be permanently removed."
        confirmLabel={deleteTargets.length === 1 ? "Delete project" : "Delete selected"}
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
