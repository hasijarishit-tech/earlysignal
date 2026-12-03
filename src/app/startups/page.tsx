import type { Metadata } from "next";
import { PageHeader } from "@/components/app/bits";
import { Explorer } from "@/components/app/explorer";
import { describeCriteria } from "@/lib/format";
import { loadPortfolio } from "@/lib/portfolio";
import { toCards } from "@/lib/view";

export const metadata: Metadata = { title: "Companies" };

export default async function CompaniesPage() {
  const { thesis, items, watched } = await loadPortfolio();
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <PageHeader title="Companies" description={thesis ? `Everything discovered so far, scored against your latest search: ${describeCriteria(thesis.criteria)}` : "Everything discovered so far."} />
      <Explorer cards={toCards(items, watched)} thesisId={thesis?.id ?? null} />
    </main>
  );
}
