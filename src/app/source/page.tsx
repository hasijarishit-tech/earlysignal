import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/app/bits";
import { SourceWorkspace } from "@/components/app/source-workspace";
import { APP } from "@/config/app";
import { getDb } from "@/lib/db/client";
import { listTheses } from "@/lib/db/repo";
import { formatDate } from "@/lib/format";
import { resolveSearch } from "@/lib/search";

export const metadata: Metadata = { title: "Source" };

export default async function SourcePage({ searchParams }: PageProps<"/source">) {
  const { q } = await searchParams;
  const theses = await listTheses(await getDb());
  const runtime = resolveSearch();
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <PageHeader title="Start sourcing" description={runtime.mode === "demo" ? `Demo mode: searches run over fictional Indian fintech data. ${runtime.reason}` : runtime.reason} />
      <SourceWorkspace initialText={typeof q === "string" && q.trim() ? q.slice(0, 1000) : APP.exampleThesis} />
      {theses.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-3 text-sm font-semibold">Recent searches</h2>
          <ul className="divide-y rounded-lg border bg-card">
            {theses.map((t) => (
              <li key={t.id}>
                <Link href={`/results/${t.id}`} className="flex justify-between gap-4 px-4 py-3 text-sm hover:bg-accent">
                  <span className="truncate">{t.rawText}</span>
                  <span className="shrink-0 text-muted-foreground">{formatDate(t.lastRunAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
