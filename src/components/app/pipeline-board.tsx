"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PIPELINE_STAGES, type PipelineStage } from "@/types";
import { api } from "./api-client";
import { DemoBadge } from "./bits";
import { startupHref } from "./startup-card";

export interface BoardItem {
  startupId: string;
  thesisId: string | null;
  stage: PipelineStage;
  updatedAt: string;
  name: string;
  isDemo: boolean;
  category: string;
  fundingStage: string;
  total: number | null;
  momentum: number;
}

export function PipelineBoard({ initial }: { initial: BoardItem[] }) {
  const [items, setItems] = useState(initial);
  const [over, setOver] = useState<PipelineStage | null>(null);

  async function move(id: string, stage: PipelineStage) {
    const before = items.find((i) => i.startupId === id);
    if (!before || before.stage === stage) return;
    setItems((all) => all.map((i) => (i.startupId === id ? { ...i, stage, updatedAt: new Date().toISOString() } : i)));
    try {
      await api("/api/pipeline", "PUT", { startupId: id, stage });
    } catch (e) {
      setItems((all) => all.map((i) => (i.startupId === id ? before : i)));
      toast.error(`Move not saved: ${(e as Error).message}`);
    }
  }

  async function remove(item: BoardItem) {
    setItems((all) => all.filter((i) => i.startupId !== item.startupId));
    try {
      await api(`/api/pipeline/${encodeURIComponent(item.startupId)}`, "DELETE");
      toast.success(`${item.name} removed from pipeline`);
    } catch (e) {
      setItems((all) => [...all, item]);
      toast.error((e as Error).message);
    }
  }

  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {PIPELINE_STAGES.map((stage) => {
        const column = items.filter((i) => i.stage === stage);
        return (
          <section
            key={stage}
            aria-label={stage}
            onDragOver={(e) => (e.preventDefault(), setOver(stage))}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
            onDrop={(e) => (e.preventDefault(), setOver(null), move(e.dataTransfer.getData("text/plain"), stage))}
            className={cn("flex min-w-44 flex-1 basis-0 flex-col rounded-lg border bg-secondary/60 p-2", over === stage && "border-primary bg-accent")}
          >
            <h2 className="flex justify-between px-1 py-1 text-sm font-semibold">
              {stage}<span className="tabular-nums text-muted-foreground">{column.length}</span>
            </h2>
            <ul className="mt-1 min-h-40 flex-1 space-y-2">
              {column.map((i) => (
                <li key={i.startupId} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", i.startupId)} className="cursor-grab rounded-md border bg-card p-3 active:cursor-grabbing">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={startupHref(i.startupId, i.thesisId)} className="text-sm font-semibold hover:text-primary">{i.name}</Link>
                    {i.total != null && <span title="Fit score" className="text-sm font-semibold tabular-nums text-primary">{i.total}</span>}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">{i.category} · {i.fundingStage}</p>
                  <p className="text-xs text-muted-foreground">Momentum {i.momentum} · moved {formatDate(i.updatedAt)}</p>
                  {i.isDemo && <div className="mt-1"><DemoBadge /></div>}
                  <div className="mt-2 flex items-center gap-2">
                    <select aria-label={`Stage for ${i.name}`} value={i.stage} onChange={(e) => move(i.startupId, e.target.value as PipelineStage)} className="h-7 flex-1 rounded border border-input bg-card px-1 text-xs">
                      {PIPELINE_STAGES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                    <button aria-label={`Remove ${i.name} from pipeline`} onClick={() => remove(i)} className="text-xs text-muted-foreground hover:text-red-700">Remove</button>
                  </div>
                </li>
              ))}
              {!column.length && <li className="rounded-md border border-dashed p-3 text-center text-xs text-muted-foreground">Drop here</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
