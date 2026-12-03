import type { Metadata } from "next";
import Link from "next/link";
import { Cite, EmptyState, PageHeader, SIGNAL_LABELS } from "@/components/app/bits";
import { EmergingSignals } from "@/components/app/emerging";
import { StartupCard, startupHref } from "@/components/app/startup-card";
import { Button } from "@/components/ui/button";
import { MOMENTUM, THRESHOLDS } from "@/config/scoring";
import { daysSince, describeCriteria, formatDate } from "@/lib/format";
import { loadPortfolio } from "@/lib/portfolio";
import { toCards } from "@/lib/view";
import { ThesisSwitcher } from "@/components/app/thesis-switcher";
import { getDb } from "@/lib/db/client";
import { listThesisSummaries } from "@/lib/db/repo";
import { bucketize } from "@/lib/scoring/buckets";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const { thesis: requested } = await searchParams;
  const { thesis, items, watched } = await loadPortfolio(typeof requested === "string" ? requested : undefined);
  const theses = await listThesisSummaries(await getDb());
  const cards = toCards(items, watched);
  const buckets = bucketize(cards);
  const recent = items
    .flatMap(({ startup }) => startup.signals.map((signal) => ({ signal, startup })))
    .filter(({ signal }) => signal.date && daysSince(signal.date) >= 0 && daysSince(signal.date) <= MOMENTUM.windowDays)
    .sort((a, b) => b.signal.date!.localeCompare(a.signal.date!));
  const fundedIds = new Set(recent.filter((r) => r.signal.type === "funding").map((r) => r.startup.id));
  const stats: [string, number, string, string?][] = [
    ["Startups discovered", cards.length, "across all searches", "/startups"],
    ["Strong thesis matches", buckets.top.length, `criteria largely met`],
    ["Emerging opportunities", buckets.emerging.length, `momentum ${THRESHOLDS.emergingMomentum}+`],
    ["Recently funded", fundedIds.size, `last ${MOMENTUM.windowDays} days`],
    ["Recent signals", recent.length, `last ${MOMENTUM.windowDays} days`],
    ["On watchlist", cards.filter((c) => c.watched).length, "monitored companies", "/watchlist"],
  ];

  return (
    <main className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
      <div>
        <ThesisSwitcher theses={theses} active={thesis?.id ?? null} base="/dashboard" allowAll={false} />
        <PageHeader title="Dashboard" description={thesis ? `Fit scores reflect your latest search: ${describeCriteria(thesis.criteria)}` : "Run a thesis to start ranking companies."}>
          <Button asChild><Link href="/source">New search</Link></Button>
        </PageHeader>
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border md:grid-cols-3 lg:grid-cols-6">
          {stats.map(([label, value, hint, href]) => {
            const body = (
              <>
                <dd className="text-3xl font-semibold tabular-nums tracking-tight">{value}</dd>
                <dt className="mt-1 text-sm font-medium">{label}</dt>
                <p className="text-xs text-muted-foreground">{hint}</p>
              </>
            );
            return href ? (
              <Link key={label} href={href} className="bg-card p-4 hover:bg-accent">{body}</Link>
            ) : (
              <div key={label} className="bg-card p-4">{body}</div>
            );
          })}
        </dl>
      </div>

      {!cards.length ? (
        <EmptyState title="Nothing discovered yet" body="Run your first search to populate the dashboard.">
          <Button asChild><Link href="/source">Start Sourcing</Link></Button>
        </EmptyState>
      ) : (
        <>
          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight">Top Opportunities</h2>
            <div className="grid gap-4 lg:grid-cols-2">
              {cards.slice(0, 4).map((c, i) => <StartupCard key={c.id} card={c} thesisId={thesis?.id ?? null} rank={i + 1} />)}
            </div>
          </section>
          <EmergingSignals cards={cards} thesisId={thesis?.id ?? null} />
          <section>
            <h2 className="mb-3 text-lg font-semibold tracking-tight">Recent Activity</h2>
            {recent.length ? (
              <ul className="divide-y rounded-lg border bg-card">
                {recent.slice(0, 15).map(({ signal, startup }) => (
                  <li key={signal.id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 px-4 py-2.5 text-sm">
                    <time className="w-24 shrink-0 text-xs tabular-nums text-muted-foreground">{formatDate(signal.date)}</time>
                    <span className="w-28 shrink-0 text-xs font-medium text-muted-foreground">{SIGNAL_LABELS[signal.type]}</span>
                    <Link href={startupHref(startup.id, thesis?.id ?? null)} className="w-32 shrink-0 font-medium hover:text-primary">{startup.companyName}</Link>
                    <span className="min-w-0 flex-1 basis-60">
                      {signal.polarity === "negative" && <span className="mr-1 text-red-700">Risk:</span>}
                      {signal.title}<Cite ids={signal.sourceIds} sources={startup.sources} />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No recent activity" body={`No dated events in the last ${MOMENTUM.windowDays} days.`} />
            )}
          </section>
        </>
      )}
    </main>
  );
}
