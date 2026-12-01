"use client";

import { useCallback, useState } from "react";
import type { SourcingEvent, ThesisCriteria } from "@/types";

export const STEPS = [
  ["parse", "Parse thesis"],
  ["search", "Search sources"],
  ["identify", "Identify companies"],
  ["enrich", "Enrich profiles"],
  ["score", "Score and rank"],
] as const;
export type StepKey = (typeof STEPS)[number][0];

export interface Progress {
  step: StepKey;
  message: string;
  queries: { query: string; results: number }[];
  candidates: string[];
  enriched: { name: string; sources: number }[];
  warnings: string[];
}

export const initialProgress: Progress = { step: "parse", message: "Reading your thesis", queries: [], candidates: [], enriched: [], warnings: [] };

/** Runs sourcing and consumes the NDJSON progress stream. Resolves with the company count. */
export function useSourcing() {
  const [progress, setProgress] = useState<Progress>(initialProgress);

  const run = useCallback(async (thesisId: string, criteria?: ThesisCriteria): Promise<number> => {
    setProgress({ ...initialProgress, step: "search", message: "Starting search" });
    const res = await fetch("/api/sourcing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ thesisId, criteria }),
    });
    if (!res.ok || !res.body) throw new Error((await res.json().catch(() => null))?.error ?? "Sourcing could not start.");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines.filter(Boolean)) {
        const e = JSON.parse(line) as SourcingEvent;
        if (e.type === "error") throw new Error(e.message);
        if (e.type === "done") return e.count;
        setProgress((p) => {
          switch (e.type) {
            case "stage": return { ...p, step: e.stage, message: e.message };
            case "query": return { ...p, queries: [...p.queries, { query: e.query, results: e.results }] };
            case "candidates": return { ...p, candidates: e.names };
            case "enriched": return { ...p, enriched: [...p.enriched, { name: e.name, sources: e.sources }] };
            case "warning": return { ...p, warnings: [...p.warnings, e.message] };
            default: return p;
          }
        });
      }
      if (done) throw new Error("The connection closed before sourcing finished. Please try again.");
    }
  }, []);

  return { progress, run, reset: () => setProgress(initialProgress) };
}
