import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/bits";
import { PipelineBoard, type BoardItem } from "@/components/app/pipeline-board";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db/client";
import { listPipeline } from "@/lib/db/repo";
import { loadPortfolio } from "@/lib/portfolio";

export const metadata: Metadata = { title: "Pipeline" };

export default async function PipelinePage() {
  const entries = await listPipeline(await getDb());
  const { items } = await loadPortfolio();
  const byId = new Map(items.map((i) => [i.startup.id, i]));
  const board: BoardItem[] = entries.flatMap((e) => {
    const item = byId.get(e.startupId);
    if (!item) return [];
    const { startup: s, score } = item;
    return [{ ...e, name: s.companyName, isDemo: s.isDemo, category: s.marketCategory ?? "Unclassified", fundingStage: s.fundingStage, total: score.total, momentum: score.momentum }];
  });
  return (
    <main className="mx-auto max-w-[110rem] px-4 py-8 sm:px-6">
      <PageHeader title="Sourcing pipeline" description="Drag companies between stages, or use the stage menu on each card. Changes are saved automatically.">
        <Button asChild variant="outline"><Link href="/startups">Add companies</Link></Button>
      </PageHeader>
      {!board.length && (
        <p className="mb-4 rounded-lg border border-dashed bg-card p-4 text-sm text-muted-foreground">
          Your pipeline is empty. Use “Save to Pipeline” on any company to track it here.
        </p>
      )}
      <PipelineBoard initial={board} />
    </main>
  );
}
