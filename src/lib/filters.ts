import type { CardData } from "./view";

export const SORTS = {
  fit: "Highest thesis fit",
  momentum: "Highest momentum",
  signal: "Most recent signal",
  funded: "Recently funded",
  discovered: "Recently discovered",
} as const;
export type SortKey = keyof typeof SORTS;

export interface Filters {
  q: string;
  sector: string;
  subsector: string;
  stage: string;
  foundedFrom: string;
  location: string;
  funding: string;
  minScore: string;
  minMomentum: string;
  model: string;
  background: string;
  investor: string;
}

export const EMPTY_FILTERS: Filters = {
  q: "", sector: "", subsector: "", stage: "", foundedFrom: "", location: "", funding: "",
  minScore: "", minMomentum: "", model: "", background: "", investor: "",
};

/** Companies with unknown values are excluded once a filter on that value is active. */
export function applyFilters(cards: CardData[], f: Filters): CardData[] {
  const q = f.q.trim().toLowerCase();
  return cards.filter(
    (c) =>
      (!q || `${c.name} ${c.category} ${c.rationale}`.toLowerCase().includes(q)) &&
      (!f.sector || c.sector === f.sector) &&
      (!f.subsector || c.subsectors.includes(f.subsector)) &&
      (!f.stage || c.stage === f.stage) &&
      (!f.foundedFrom || (c.foundedYear != null && c.foundedYear >= Number(f.foundedFrom))) &&
      (!f.location || c.headquarters === f.location) &&
      (!f.funding ||
        (f.funding === "undisclosed" ? c.totalFundingUsd == null : c.totalFundingUsd != null && c.totalFundingUsd >= Number(f.funding))) &&
      (!f.minScore || c.total >= Number(f.minScore)) &&
      (!f.minMomentum || c.momentum >= Number(f.minMomentum)) &&
      (!f.model || c.businessModel.includes(f.model)) &&
      (!f.background || c.founderTags.includes(f.background)) &&
      (!f.investor || c.investors.includes(f.investor)),
  );
}

export function sortCards(cards: CardData[], key: SortKey): CardData[] {
  const date = (v: string | null) => v ?? "";
  const by: Record<SortKey, (a: CardData, b: CardData) => number> = {
    fit: (a, b) => b.total - a.total || b.momentum - a.momentum,
    momentum: (a, b) => b.momentum - a.momentum || b.total - a.total,
    signal: (a, b) => date(b.latestSignalDate).localeCompare(date(a.latestSignalDate)) || b.total - a.total,
    funded: (a, b) => date(b.latestFundingDate).localeCompare(date(a.latestFundingDate)) || b.total - a.total,
    discovered: (a, b) => b.discoveredAt.localeCompare(a.discoveredAt) || b.total - a.total,
  };
  return [...cards].sort(by[key]);
}
