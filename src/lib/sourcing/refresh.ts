import { enrichStartup } from "@/lib/ai/enrichment";
import type { LLMProvider } from "@/lib/ai/provider";
import type { Database } from "@/lib/db/client";
import { getStartup, recordCheck, upsertStartup } from "@/lib/db/repo";
import { scoreStartup } from "@/lib/scoring/score";
import type { Runtime } from "@/lib/search";
import { companyQueries } from "@/lib/search/queries";
import type { SearchResult } from "@/lib/search/types";
import { snapshotOf, type Snapshot } from "@/lib/watchlist";
import type { Startup, ThesisCriteria } from "@/types";

export interface RefreshOutcome {
  snapshot: Snapshot;
  mode: "live" | "demo";
  note: string;
}

/**
 * "Run Research Again" for one company. Live: search for fresh coverage, re-extract with the stored
 * sources as context, save, and take a new snapshot. Demo: the fictional data is fixed, so only
 * time-dependent values (such as momentum ageing) change.
 */
export async function refreshCompany(
  db: Database, startupId: string, criteria: ThesisCriteria,
  deps: { runtime: Runtime; llm: LLMProvider | null; now?: Date },
): Promise<RefreshOutcome> {
  const now = deps.now ?? new Date();
  const current = await getStartup(db, startupId);
  if (!current) throw new Error("Startup not found.");
  let startup: Startup = current;
  let note = "Demo data is fixed, so nothing new was searched. Momentum is recalculated for today's date.";
  const live = deps.runtime.mode === "live" && !current.isDemo && !!deps.llm;

  if (live) {
    const fresh: SearchResult[] = [];
    let failed = 0;
    const queries = companyQueries(current.companyName, criteria.geography[0] ?? "India");
    for (const q of queries) {
      try {
        fresh.push(...(await deps.runtime.provider.search(q, { limit: 8 })));
      } catch {
        failed++;
      }
    }
    if (failed === queries.length) throw new Error("Every search failed, so nothing was updated. Check the search API key and try again.");
    const known: SearchResult[] = current.sources.map((s) => ({ url: s.url, title: s.title, content: s.content, publisher: s.publisher, publishedAt: s.publishedAt }));
    const updated = await enrichStartup(current.companyName, [...fresh, ...known], deps.llm!, now);
    if (updated) {
      startup = { ...updated, id: current.id, discoveredAt: current.discoveredAt };
      await upsertStartup(db, startup);
      note = `Searched ${queries.length - failed} of ${queries.length} queries and re-verified the profile (${startup.sources.length} sources).`;
    } else note = "Searches returned nothing that could be verified, so the profile is unchanged.";
  }
  const snapshot = snapshotOf(startup, scoreStartup(startup, criteria, now), now);
  await recordCheck(db, startupId, snapshot);
  return { snapshot, mode: live ? "live" : "demo", note };
}
