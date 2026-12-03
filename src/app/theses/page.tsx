import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/app/bits";
import { ThesisCard } from "@/components/app/thesis-card";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db/client";
import { listThesisSummaries } from "@/lib/db/repo";
import { describeCriteria } from "@/lib/format";

export const metadata: Metadata = { title: "Theses" };

const EXAMPLES = [
  ["Indian fintech, MSME credit", "Indian fintech startups at seed stage focused on MSME credit"],
  ["Indian B2B SaaS, AI infrastructure", "Indian B2B SaaS startups, pre-Series A, building AI infrastructure"],
  ["Climate tech, India", "Climate tech startups in India, seed to Series A"],
] as const;

export default async function ThesesPage() {
  const theses = await listThesisSummaries(await getDb());
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <PageHeader title="Investment theses" description="Each saved thesis keeps its own scores, pipeline view and watchlist. Open one to see only its work.">
        <Button asChild><Link href="/source">New thesis</Link></Button>
      </PageHeader>
      {theses.length ? (
        <div className="space-y-4">
          {theses.map((t) => (
            <ThesisCard key={t.id} t={{ id: t.id, name: t.name, rawText: t.rawText, summary: describeCriteria(t.criteria), provider: t.searchProvider, lastRunAt: t.lastRunAt, companies: t.companies, pipeline: t.pipeline, watchlist: t.watchlist }} />
          ))}
        </div>
      ) : (
        <EmptyState title="No saved theses yet" body="Every search you run is saved here so you can return to it, rename it and track it over time." />
      )}
      <section className="mt-10">
        <h2 className="mb-2 text-sm font-semibold">Start from an example</h2>
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map(([label, text]) => (
            <Link key={label} href={`/source?q=${encodeURIComponent(text)}`} className="rounded-full border bg-card px-3 py-1 text-xs hover:border-primary">{label}</Link>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Demo mode only contains Indian fintech data; other examples need live search keys.</p>
      </section>
    </main>
  );
}
