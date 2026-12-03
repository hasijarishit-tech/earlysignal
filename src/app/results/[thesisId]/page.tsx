import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState, PageHeader } from "@/components/app/bits";
import { EmergingSignals } from "@/components/app/emerging";
import { Explorer } from "@/components/app/explorer";
import { StartupCard } from "@/components/app/startup-card";
import { ThesisPanel } from "@/components/app/thesis-panel";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db/client";
import { getResults, getThesis, getWatchedIds } from "@/lib/db/repo";
import { bucketize } from "@/lib/scoring/buckets";
import { toCards } from "@/lib/view";

export const metadata: Metadata = { title: "Results" };

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}

export default async function ResultsPage({ params }: PageProps<"/results/[thesisId]">) {
  const { thesisId } = await params;
  const db = await getDb();
  const thesis = await getThesis(db, thesisId);
  if (!thesis) notFound();
  const cards = toCards(await getResults(db, thesisId), await getWatchedIds(db));
  const { top, emerging, watch, recent } = bucketize(cards);
  const stats: [number, string, string][] = [
    [cards.length, "startups discovered", "across all searches for this thesis"],
    [top.length, "strong thesis matches", "criteria largely met"],
    [emerging.length, "emerging opportunities", "high momentum from independent signals"],
    [recent.length, "with recent momentum", "a dated signal in the last 30 days"],
  ];

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      <div>
        <PageHeader
          title={thesis.name ?? "Sourcing results"}
          description={thesis.lastRunAt ? `Source: ${thesis.searchProvider === "demo" ? "demo corpus (fictional data)" : thesis.searchProvider}. “Strong thesis match” describes fit, not quality or an investment view.` : "This thesis has not been run yet."}
        >
          <Button asChild variant="outline"><Link href="/source">New search</Link></Button>
        </PageHeader>
        <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-4">
          {stats.map(([n, label, hint]) => (
            <div key={label} className="bg-card p-4">
              <dd className="text-3xl font-semibold tabular-nums tracking-tight">{n}</dd>
              <dt className="mt-1 text-sm font-medium">{label}</dt>
              <p className="text-xs text-muted-foreground">{hint}</p>
            </div>
          ))}
        </dl>
        {/* Remount when a run completes so the editor picks up saved criteria. */}
        <ThesisPanel key={thesis.lastRunAt ?? "new"} thesis={thesis} />
      </div>
      {cards.length ? (
        <>
          <Section title="Top Matches" hint="Companies that best fit the thesis, ranked by fit score.">
            {top.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {top.slice(0, 6).map((c, i) => <StartupCard key={c.id} card={c} thesisId={thesisId} rank={i + 1} />)}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed bg-card p-6 text-sm text-muted-foreground">No company meets the thesis closely enough. Loosen the criteria above and re-run.</p>
            )}
          </Section>
          <EmergingSignals cards={cards} thesisId={thesisId} limit={6} />
          <Section title="Worth Watching" hint="Strong thesis fit, but too little public evidence yet to judge momentum. Requires further diligence.">
            {watch.length ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {watch.slice(0, 6).map((c) => <StartupCard key={c.id} card={c} thesisId={thesisId} compact />)}
              </div>
            ) : (
              <p className="rounded-lg border border-dashed bg-card p-6 text-sm text-muted-foreground">Nothing in this category: strong-fit companies here either show momentum or are already listed above.</p>
            )}
          </Section>
          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight">All companies</h2>
            <Explorer cards={cards} thesisId={thesisId} />
          </section>
        </>
      ) : (
        <EmptyState
          title="No companies found"
          body={thesis.searchProvider === "demo" ? "The demo data only covers Indian fintech startups. Edit the geography or sector above, or add search and AI keys for live discovery." : "Nothing matched this thesis. Try broadening the criteria above and re-running."}
        />
      )}
    </main>
  );
}
