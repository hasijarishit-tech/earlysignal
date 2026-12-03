"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SIGNAL_LABELS } from "@/config/signals";
import { applyFilters, EMPTY_FILTERS, sortCards, SORTS, type Filters, type SortKey } from "@/lib/filters";
import { formatDate, formatUsd } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CardData } from "@/lib/view";
import { STAGES } from "@/types";
import { DemoBadge, EmptyState, StrengthTag } from "./bits";
import { StartupCard, startupHref } from "./startup-card";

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

function CompanyTable({ cards, thesisId }: { cards: CardData[]; thesisId: string | null }) {
  const head = ["#", "Company", "Fit", "Momentum", "Signals", "Latest signal", "Stage", "Funding", "Evidence"];
  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full min-w-[56rem] text-left text-sm">
        <thead className="border-b bg-secondary/50 text-xs text-muted-foreground">
          <tr>{head.map((h) => <th key={h} className="px-3 py-2 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {cards.map((c, i) => (
            <tr key={c.id} className="border-b last:border-0 hover:bg-accent/50">
              <td className="px-3 py-2 tabular-nums text-muted-foreground">{i + 1}</td>
              <td className="px-3 py-2">
                <Link href={startupHref(c.id, thesisId)} className="font-medium hover:text-primary">{c.name}</Link>
                {c.isDemo && <span className="ml-2"><DemoBadge /></span>}
                <div className="text-xs text-muted-foreground">{c.verdict}</div>
              </td>
              <td className="px-3 py-2 font-semibold tabular-nums">{c.total}</td>
              <td className="px-3 py-2 font-semibold tabular-nums text-primary">{c.momentum}</td>
              <td className="px-3 py-2">
                <span className="tabular-nums">{c.momentumCount}</span>
                <span className="text-xs text-muted-foreground"> · {c.independentTypes} types</span>
                <div className="mt-0.5 flex max-w-48 flex-wrap gap-1">
                  {c.signalTypes.slice(0, 4).map((t) => <span key={t} className="rounded bg-secondary px-1 text-[10px] text-muted-foreground">{SIGNAL_LABELS[t]}</span>)}
                </div>
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-xs">{c.latestSignalDate ? `${formatDate(c.latestSignalDate)}${c.signalAge != null ? ` (${c.signalAge}d ago)` : ""}` : "—"}</td>
              <td className="px-3 py-2 text-xs">{c.stage}</td>
              <td className="px-3 py-2 text-xs">{formatUsd(c.totalFundingUsd)}</td>
              <td className="px-3 py-2">{c.evidence ? <StrengthTag level={c.evidence} /> : <span className="text-xs text-muted-foreground">None</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Explorer({ cards, thesisId }: { cards: CardData[]; thesisId: string | null }) {
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<SortKey>("fit");
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<"cards" | "table">("cards");
  const shown = useMemo(() => sortCards(applyFilters(cards, filters), sort), [cards, filters, sort]);
  const active = Object.values(filters).filter(Boolean).length - (filters.recentOnly ? 1 : 0);
  const set = (k: keyof Filters) => (v: string) => setFilters((f) => ({ ...f, [k]: v }));

  const signalTypes = uniq(cards.flatMap((c) => c.signalTypes)).map((t): [string, string] => [t, SIGNAL_LABELS[t as keyof typeof SIGNAL_LABELS]]);
  const options: [string, keyof Filters, Option[]][] = [
    ["Thesis fit (min score)", "minScore", [["75", "75+"], ["60", "60+"], ["45", "45+"]]],
    ["Momentum (min)", "minMomentum", [["75", "75+"], ["60", "60+"], ["30", "30+"]]],
    ["Founded in or after", "foundedFrom", uniq(cards.map((c) => c.foundedYear?.toString() ?? null))],
    ["Funding stage", "stage", STAGES.filter((s) => cards.some((c) => c.stage === s))],
    ["Funding amount", "funding", [["500000", "$500K+"], ["1000000", "$1M+"], ["3000000", "$3M+"], ["undisclosed", "Not disclosed"]]],
    ["Sector", "sector", uniq(cards.map((c) => c.sector))],
    ["Subsector", "subsector", uniq(cards.flatMap((c) => c.subsectors))],
    ["Geography", "geography", uniq(cards.map((c) => c.geography))],
    ["Location (HQ)", "location", uniq(cards.map((c) => c.headquarters))],
    ["Signal type", "signalType", signalTypes],
    ["Signal recency", "signalWithin", [["30", "Last 30 days"], ["60", "Last 60 days"], ["90", "Last 90 days"]]],
    ["Evidence confidence", "evidence", [["high", "High only"], ["medium", "Medium or better"], ["low", "Any signal"]]],
    ["Business model", "model", uniq(cards.flatMap((c) => c.businessModel))],
    ["Founder background", "background", uniq(cards.flatMap((c) => c.founderTags))],
    ["Investor", "investor", uniq(cards.flatMap((c) => c.investors))],
  ];

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label="Search companies" placeholder="Search by name or keyword" value={filters.q} onChange={(e) => set("q")(e.target.value)} className="h-8 w-full bg-card sm:w-64" />
        <label className={cn("flex h-8 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm", filters.recentOnly ? "border-primary bg-accent font-medium" : "bg-card")}>
          <input type="checkbox" checked={filters.recentOnly} onChange={(e) => setFilters((f) => ({ ...f, recentOnly: e.target.checked }))} />
          Signal in the last 30 days
        </label>
        <Button variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          Filters{active ? ` (${active})` : ""}
        </Button>
        {(active > 0 || filters.recentOnly) && <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>Clear</Button>}
        <span className="text-sm text-muted-foreground">{shown.length} of {cards.length} companies</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div role="group" aria-label="View" className="flex overflow-hidden rounded-md border text-sm">
            {(["cards", "table"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn("px-3 py-1 capitalize", view === v ? "bg-secondary font-medium" : "bg-card text-muted-foreground")}>{v}</button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Sort
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="h-8 rounded-md border border-input bg-card px-2 text-sm text-foreground">
              {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
        </div>
      </div>
      {open && (
        <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg border bg-card p-4 md:grid-cols-4 lg:grid-cols-5">
          {options.map(([label, key, opts]) => (
            <FilterSelect key={key} label={label} value={filters[key] as string} options={opts} onChange={set(key)} />
          ))}
        </div>
      )}
      <div className="mt-4">
        {!shown.length ? (
          <EmptyState title="No companies match these filters" body="Loosen or clear the filters to see more results.">
            <Button variant="outline" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</Button>
          </EmptyState>
        ) : view === "table" ? (
          <CompanyTable cards={shown} thesisId={thesisId} />
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {shown.map((c, i) => <StartupCard key={c.id} card={c} thesisId={thesisId} rank={i + 1} />)}
          </div>
        )}
      </div>
    </div>
  );
}
