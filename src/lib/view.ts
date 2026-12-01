/** Slim, serialisable view of a scored startup for client components (no source bodies). */
import { recentPositiveSignals } from "@/lib/scoring/momentum";
import type { Highlight, PipelineStage, ScoredStartup, Signal, SourceDoc } from "@/types";

export type SourceRef = Pick<SourceDoc, "id" | "url" | "title" | "publisher" | "publishedAt">;

export interface CardData {
  id: string;
  name: string;
  isDemo: boolean;
  category: string;
  sector: string | null;
  subsectors: string[];
  businessModel: string[];
  geography: string | null;
  headquarters: string | null;
  stage: string;
  foundedYear: number | null;
  totalFundingUsd: number | null;
  investors: string[];
  founderTags: string[];
  total: number;
  thesisFit: number;
  thesisFitMax: number;
  verdict: string;
  momentum: number;
  momentumCount: number;
  confidence: number;
  rationale: string;
  positives: Highlight[];
  negatives: Highlight[];
  recentSignals: Signal[];
  latestSignalDate: string | null;
  latestFundingDate: string | null;
  discoveredAt: string;
  sources: SourceRef[];
  pipelineStage: PipelineStage | null;
}

export const toSourceRefs = (sources: SourceDoc[]): SourceRef[] =>
  sources.map(({ id, url, title, publisher, publishedAt }) => ({ id, url, title, publisher, publishedAt }));

export function toCard({ startup: s, score, pipelineStage }: ScoredStartup): CardData {
  const dates = s.signals.map((x) => x.date).filter(Boolean).sort() as string[];
  return {
    id: s.id,
    name: s.companyName,
    isDemo: s.isDemo,
    category: s.marketCategory ?? s.subsectors[0] ?? "Category not verified",
    sector: s.sector,
    subsectors: s.subsectors,
    businessModel: s.businessModel,
    geography: s.geography,
    headquarters: s.headquarters,
    stage: s.fundingStage,
    foundedYear: s.foundedYear,
    totalFundingUsd: s.totalFundingUsd,
    investors: s.investors,
    founderTags: [...new Set(s.founders.flatMap((f) => f.backgroundTags))],
    total: score.total,
    thesisFit: score.thesisFit,
    thesisFitMax: score.components.find((c) => c.key === "thesisFit")!.max,
    verdict: score.verdict,
    momentum: score.momentum,
    momentumCount: score.momentumSignalCount,
    confidence: score.confidence,
    rationale: score.rationale,
    positives: score.positiveSignals,
    negatives: score.negativeSignals,
    recentSignals: recentPositiveSignals(s.signals),
    latestSignalDate: dates.at(-1) ?? null,
    latestFundingDate: s.latestRoundDate,
    discoveredAt: s.discoveredAt,
    sources: toSourceRefs(s.sources),
    pipelineStage,
  };
}
