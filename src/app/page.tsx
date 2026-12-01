import Link from "next/link";
import { Button } from "@/components/ui/button";
import { APP } from "@/config/app";
import { SCORE_LABELS, SCORE_WEIGHTS } from "@/config/scoring";
import type { ScoreKey } from "@/types";

const STEPS = [
  ["Describe your thesis", "Plain English becomes structured, editable criteria."],
  ["Discover and enrich", "Search public sources and build a profile for each company, with citations."],
  ["Rank and track", "Transparent scores, emerging signals and a pipeline to work them."],
];

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6">
      <section className="py-20 sm:py-28">
        <p className="text-sm font-semibold text-primary">{APP.name}</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-6xl">{APP.tagline}</h1>
        <p className="mt-5 max-w-xl text-lg text-muted-foreground">{APP.subtext}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button asChild size="lg"><Link href="/source">Start Sourcing</Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="/dashboard">View dashboard</Link></Button>
        </div>
      </section>
      <section className="grid gap-px overflow-hidden rounded-lg border bg-border sm:grid-cols-3">
        {STEPS.map(([title, body], i) => (
          <div key={title} className="bg-card p-6">
            <span className="text-xs font-semibold tabular-nums text-primary">0{i + 1}</span>
            <h2 className="mt-2 font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{body}</p>
          </div>
        ))}
      </section>
      <section className="py-16">
        <h2 className="text-lg font-semibold tracking-tight">A score you can inspect</h2>
        <p className="mt-1 text-sm text-muted-foreground">Every point comes with its reasoning and evidence level. Missing information is shown as missing, never filled in.</p>
        <dl className="mt-5 grid gap-x-10 sm:grid-cols-2">
          {(Object.keys(SCORE_WEIGHTS) as ScoreKey[]).map((k) => (
            <div key={k} className="flex justify-between border-b py-2.5 text-sm">
              <dt>{SCORE_LABELS[k]}</dt>
              <dd className="font-semibold tabular-nums">{SCORE_WEIGHTS[k]}</dd>
            </div>
          ))}
        </dl>
      </section>
    </main>
  );
}
