"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Thesis, ThesisCriteria } from "@/types";
import { CriteriaEditor } from "./criteria-editor";
import { ProgressPanel } from "./progress-panel";
import { useSourcing } from "./use-sourcing";

export function ThesisPanel({ thesis }: { thesis: Thesis }) {
  const [criteria, setCriteria] = useState<ThesisCriteria>(thesis.criteria);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const { progress, run } = useSourcing();
  const router = useRouter();

  async function rerun() {
    setBusy(true);
    try {
      const count = await run(thesis.id, criteria);
      toast.success(`Re-ran sourcing: ${count} companies scored`);
      setEditing(false);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-3">
      <div className="rounded-lg border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-3xl">
            <h2 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Your thesis</h2>
            <p className="mt-1 text-sm">“{thesis.rawText}”</p>
          </div>
          <div className="flex gap-2">
            {editing ? (
              <>
                <Button variant="ghost" size="sm" disabled={busy} onClick={() => (setCriteria(thesis.criteria), setEditing(false))}>Cancel</Button>
                <Button size="sm" disabled={busy} onClick={rerun}>{busy ? "Running…" : "Apply and re-run"}</Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Edit criteria</Button>
                <Button variant="outline" size="sm" disabled={busy} onClick={rerun}>{busy ? "Running…" : "Re-run"}</Button>
              </>
            )}
          </div>
        </div>
        <div className="mt-4 border-t pt-4">
          <CriteriaEditor criteria={criteria} onChange={editing && !busy ? setCriteria : undefined} className="sm:grid-cols-2 lg:grid-cols-4" />
        </div>
      </div>
      {busy && <ProgressPanel progress={progress} />}
    </section>
  );
}
