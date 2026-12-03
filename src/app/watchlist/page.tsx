import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/app/bits";
import { ThesisSwitcher } from "@/components/app/thesis-switcher";
import { startupHref } from "@/components/app/startup-card";
import { WatchlistTable, type WatchRow } from "@/components/app/watchlist-table";
import { Button } from "@/components/ui/button";
import { getDb } from "@/lib/db/client";
import { getStartups, listThesisSummaries, listWatchlist } from "@/lib/db/repo";
import { diffSnapshots } from "@/lib/watchlist";

export const metadata: Metadata = { title: "Watchlist" };

export default async function WatchlistPage({ searchParams }: PageProps<"/watchlist">) {
  const { thesis: requested } = await searchParams;
  const scope = typeof requested === "string" ? requested : null;
  const db = await getDb();
  const theses = await listThesisSummaries(db);
  const entries = (await listWatchlist(db)).filter((e) => !scope || e.thesisId === scope);
  const startups = new Map((await getStartups(db, entries.map((e) => e.startupId))).map((s) => [s.id, s]));
  const rows: WatchRow[] = entries.flatMap((e) => {
    const s = startups.get(e.startupId);
    if (!s) return [];
    const d = diffSnapshots(e.previous, e.current);
    return [{
      startupId: s.id, name: s.companyName, href: startupHref(s.id, e.thesisId), isDemo: s.isDemo, lastChecked: e.lastCheckedAt,
      total: e.current.total, momentum: e.current.momentum, scoreChange: d.scoreChange, momentumChange: d.momentumChange,
      latest: e.current.latest, newFunding: d.newFunding, newHiring: d.newHiring, newPartnerships: d.newPartnerships, newOther: d.newOther,
    }];
  });
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <ThesisSwitcher theses={theses} active={scope} base="/watchlist" />
      <PageHeader title="Watchlist" description="Companies you want to monitor. Changes are measured between the last two checks. Run Research Again re-checks one company on demand; there are no scheduled jobs yet.">
        <Button asChild variant="outline"><Link href="/startups">Add companies</Link></Button>
      </PageHeader>
      {rows.length ? (
        <WatchlistTable rows={rows} />
      ) : (
        <EmptyState title="Your watchlist is empty" body="Use “Watch” on any company card or profile to monitor its signals over time." />
      )}
    </main>
  );
}
