"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/apiClient";
import { saveDraft } from "@/lib/converter/draft";
import type { ProjectSummary } from "@/lib/converter/types";

/** Loads the signed-in user's projects and gives rename / delete helpers. */
export function useProjects() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const { projects: list } = await apiFetch<{ projects: ProjectSummary[] }>("/api/projects");
      setProjects(list);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<{ projects: ProjectSummary[] }>("/api/projects")
      .then(({ projects: list }) => {
        if (!active) return;
        setProjects(list);
        setError(null);
      })
      .catch((e: Error) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const rename = useCallback(
    async (id: string, name: string) => {
      const clean = name.trim();
      if (!clean) return;
      try {
        await apiFetch(`/api/projects/${id}`, { method: "PATCH", body: { name: clean } });
        await refresh();
        toast.success("Project renamed");
      } catch (e) {
        const msg = (e as Error).message;
        setError(msg);
        toast.error(msg);
      }
    },
    [refresh]
  );

  const removeDirect = useCallback(async (p: ProjectSummary) => {
    try {
      await apiFetch(`/api/projects/${p._id}`, { method: "DELETE" });
      setProjects((list) => (list ? list.filter((x) => x._id !== p._id) : list));
      toast.success(`Deleted "${p.name}"`);
      return true;
    } catch (e) {
      const msg = (e as Error).message;
      setError(msg);
      toast.error(msg);
      return false;
    }
  }, []);

  return { projects, error, setError, refresh, rename, removeDirect };
}

/** Sends the chosen projects to the converter. */
export function openInConverter(push: (href: string) => void, ids: string[]) {
  saveDraft({ projectIds: ids, headerMatch: "smart", columns: [] });
  push("/dashboard/converter");
}
