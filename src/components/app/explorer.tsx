"use client";

import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { applyFilters, EMPTY_FILTERS, sortCards, SORTS, type Filters, type SortKey } from "@/lib/filters";
import type { CardData } from "@/lib/view";
import { STAGES } from "@/types";
import { EmptyState } from "./bits";
import { StartupCard } from "./startup-card";

const uniq = (a: (string | null)[]) => [...new Set(a.filter(Boolean) as string[])].sort();
type Option = string | [string, string];

function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: Option[]; onChange: (v: string) => void }) {
  return (
    <label className="block text-xs font-medium text-muted-foreground">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-8 w-full rounded-md border border-input bg-card px-2 text-sm font-normal text-foreground"
      >
        <option value="">Any</option>
        {options.map((o) => {
          const [v, l] = typeof o === "string" ? [o, o] : o;
          return <option key={v} value={v}>{l}</option>;
        })}
      </select>
    </label>
  );
}

export function Explorer({ cards, thesisId }: { cards: CardData[]; thesisId: string | null }) {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>("fit");
  const [open, setOpen] = useState(false);
  const shown = useMemo(() => sortCards(applyFilters(cards, filters), sort), [cards, filters, sort]);
  const active = Object.values(filters).filter(Boolean).length;
  const set = (k: keyof Filters) => (v: string) => setFilters((f) => ({ ...f, [k]: v }));

  const options: [string, keyof Filters, Option[]][] = [
    ["Sector", "sector", uniq(cards.map((c) => c.sector))],
    ["Subsector", "subsector", uniq(cards.flatMap((c) => c.subsectors))],
    ["Stage", "stage", STAGES.filter((s) => cards.some((c) => c.stage === s))],
    ["Founded in or after", "foundedFrom", uniq(cards.map((c) => c.foundedYear?.toString() ?? null))],
    ["Location", "location", uniq(cards.map((c) => c.headquarters))],
    ["Total funding", "funding", [["500000", "$500K+"], ["1000000", "$1M+"], ["3000000", "$3M+"], ["undisclosed", "Not disclosed"]]],
    ["Fit score", "minScore", [["75", "75+"], ["60", "60+"], ["45", "45+"]]],
    ["Momentum score", "minMomentum", [["75", "75+"], ["60", "60+"], ["30", "30+"]]],
    ["Business model", "model", uniq(cards.flatMap((c) => c.businessModel))],
    ["Founder background", "background", uniq(cards.flatMap((c) => c.founderTags))],
    ["Investor", "investor", uniq(cards.flatMap((c) => c.investors))],
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Search companies" placeholder="Search by name or keyword" value={filters.q} onChange={(e) => set("q")(e.target.value)} className="h-8 w-full bg-card sm:w-64" />
        <Button variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          Filters{active ? ` (${active})` : ""}
        </Button>
        {active > 0 && <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>Clear</Button>}
        <span className="text-sm text-muted-foreground">{shown.length} of {cards.length} companies</span>
        <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-8 rounded-md border border-input bg-card px-2 text-sm text-foreground">
            {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      {open && (
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg border bg-card p-4 md:grid-cols-4 lg:grid-cols-6">
          {options.map(([label, key, opts]) => (
            <FilterSelect key={key} label={label} value={filters[key]} options={opts} onChange={set(key)} />
          ))}
        </div>
      )}
      <div className="mt-4">
        {shown.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {shown.map((c, i) => <StartupCard key={c.id} card={c} thesisId={thesisId} rank={i + 1} />)}
          </div>
        ) : (
          <EmptyState title="No companies match these filters" body="Loosen or clear the filters to see more results.">
            <Button variant="outline" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</Button>
          </EmptyState>
        )}
      </div>
    </div>
  );
}
