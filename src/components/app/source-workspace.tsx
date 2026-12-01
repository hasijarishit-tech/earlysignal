"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { APP } from "@/config/app";
import type { Thesis } from "@/types";
import { api } from "./api-client";
import { CriteriaEditor } from "./criteria-editor";
import { ProgressPanel } from "./progress-panel";
import { useSourcing } from "./use-sourcing";

const EXAMPLES = [
  APP.exampleThesis,
  "Indian fintech startups, pre-Series A, focused on MSME credit, founded after 2022, preferably B2B, with strong founder-market fit.",
  "Seed stage Indian regtech or fraud startups selling to lenders, excluding consumer lending.",
];

export function SourceWorkspace({ initialText }: { initialText: string }) {
  const [text, setText] = useState(initialText);
  const [thesis, setThesis] = useState<Thesis | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const { progress, run, reset } = useSourcing();
  const router = useRouter();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setWarning(null);
    setThesis(null);
    reset();
    try {
      const parsed = await api<{ thesis: Thesis; warning: string | null }>("/api/thesis/parse", "POST", { text });
      setThesis(parsed.thesis);
      setWarning(parsed.warning);
      await run(parsed.thesis.id);
      router.push(`/results/${parsed.thesis.id}`);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="rounded-lg border bg-card p-5">
        <label htmlFor="thesis" className="text-lg font-semibold tracking-tight">What are you looking for?</label>
        <Textarea
          id="thesis" rows={3} value={text} maxLength={1000} disabled={busy}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && e.currentTarget.form?.requestSubmit()}
          placeholder="Indian fintech startups, pre-Series A, focused on MSME credit, founded after 2022."
          className="mt-3 text-base"
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex, i) => (
              <button key={ex} type="button" disabled={busy} onClick={() => setText(ex)} title={ex} className="rounded-full border px-3 py-1 text-xs text-muted-foreground hover:border-primary hover:text-foreground">
                Example {i + 1}
              </button>
            ))}
          </div>
          <Button type="submit" size="lg" disabled={busy || text.trim().length < 10}>{busy ? "Sourcing…" : "Find Startups"}</Button>
        </div>
      </form>

      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}
      {warning && <p className="text-sm text-amber-800">{warning}</p>}

      {thesis && (
        <div className="rounded-lg border bg-card p-5">
          <h2 className="mb-4 text-sm font-semibold">Parsed thesis <span className="font-normal text-muted-foreground">· {thesis.parser === "rules" ? "rule-based parser" : thesis.parser} · editable on the results page</span></h2>
          <CriteriaEditor criteria={thesis.criteria} className="sm:grid-cols-2 lg:grid-cols-4" />
        </div>
      )}
      {busy && <ProgressPanel progress={progress} />}
    </div>
  );
}
