import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/app/bits";
import { EmergingSignals } from "@/components/app/emerging";
import { Explorer } from "@/components/app/explorer";
import { ThesisPanel } from "@/components/app/thesis-panel";
import { Button } from "@/components/ui/button";
import { THRESHOLDS } from "@/config/scoring";
import { getDb } from "@/lib/db/client";
import { getResults, getThesis } from "@/lib/db/repo";
import { toCard } from "@/lib/view";

export const metadata: Metadata = { title: "Results" };

export default async function ResultsPage({ params }: PageProps<"/results/[thesisId]">) {
  const { thesisId } = await params;
  const db = await getDb();
  const thesis = await getThesis(db, thesisId);
  if (!thesis) notFound();
  const cards = (await getResults(db, thesisId)).map(toCard);
  const high = cards.filter((c) => c.total >= THRESHOLDS.highFit).length;

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      <div>
        <PageHeader
          title="Ranked results"
          description={thesis.lastRunAt ? `${cards.length} companies discovered · ${high} with high thesis alignment · source: ${thesis.searchProvider === "demo" ? "demo corpus" : thesis.searchProvider}` : "This thesis has not been run yet."}
        >
          <Button asChild variant="outline"><Link href="/source">New search</Link></Button>
        </PageHeader>
        {/* Remount when a run completes so the editor picks up saved criteria. */}
        <ThesisPanel key={thesis.lastRunAt ?? "new"} thesis={thesis} />
      </div>
      {cards.length ? (
        <>
          <EmergingSignals cards={cards.filter((c) => c.total >= THRESHOLDS.diligence)} thesisId={thesisId} limit={3} />
          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight">All companies</h2>
            <Explorer cards={cards} thesisId={thesisId} />
          </section>
        </>
      ) : (
        <EmptyState
          title="No companies found"
          body={thesis.searchProvider === "demo" ? "The demo data only covers Indian fintech startups. Edit the geography or sector above, or add search and AI keys for live discovery." : "Try broadening the criteria above and re-running."}
        />
      )}
    </main>
  );
}
