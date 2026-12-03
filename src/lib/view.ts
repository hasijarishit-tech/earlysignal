/** Slim, serialisable view of a scored startup for client components (no source bodies). */
import { STRENGTH_FACTOR } from "@/config/signals";
import { whyNow } from "@/lib/insights/why-now";
import { daysSince } from "@/lib/format";
import { analyzeSignals } from "@/lib/signals/engine";
import type { Highlight, PipelineStage, ScoredStartup, SignalType, SourceDoc, Strength } from "@/types";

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
  independentSignals: number;
  independentTypes: number;
  capped: boolean;
  confidence: number;
  whyNow: string;
  whyNowBasis: "signals" | "insufficient";
  signalTypes: SignalType[];
  /** Strength of the best recent independent signal, or null when there is none. */
  evidence: Strength | null;
  /** Days since the newest dated signal. */
  signalAge: number | null;
  watched: boolean;
  rationale: string;
  positives: Highlight[];
  negatives: Highlight[];
  recentSignals: SignalRow[];
  latestSignalDate: string | null;
  latestFundingDate: string | null;
  discoveredAt: string;
  sources: SourceRef[];
  pipelineStage: PipelineStage | null;
}

export interface SignalRow {
  id: string;
  type: SignalType;
  title: string;
  date: string | null;
  strength: Strength;
  confidence: Strength;
  impact: Strength;
  evidence: string;
  sourceIds: string[];
  /** How many independent publishers reported it. */
  publishers: number;
}

export const toSourceRefs = (sources: SourceDoc[]): SourceRef[] =>
  sources.map(({ id, url, title, publisher, publishedAt }) => ({ id, url, title, publisher, publishedAt }));

export function toCard({ startup: s, score, pipelineStage }: ScoredStartup, watched = false): CardData {
  const analysis = analyzeSignals(s);
  const why = whyNow(s, { strongFit: !score.cap && score.thesisFit / score.components.find((c) => c.key === "thesisFit")!.max >= 0.8 });
  const best = analysis.recent.reduce<Strength | null>((acc, c) => (!acc || STRENGTH_FACTOR[c.strength] > STRENGTH_FACTOR[acc] ? c.strength : acc), null);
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
    independentSignals: score.independentSignals,
    independentTypes: score.independentTypes,
    capped: !!score.cap,
    whyNow: why.text,
    whyNowBasis: why.basis,
    signalTypes: analysis.types,
    evidence: best,
    signalAge: analysis.latest?.date ? daysSince(analysis.latest.date) : null,
    watched,
    confidence: score.confidence,
    rationale: score.rationale,
    positives: score.positiveSignals,
    negatives: score.negativeSignals,
    recentSignals: analysis.recent.map((c) => ({
      id: c.lead.id, type: c.type, title: c.lead.title, date: c.date, strength: c.strength, confidence: c.lead.confidence,
      impact: c.lead.impact, evidence: c.lead.evidence, sourceIds: c.sourceIds, publishers: c.publishers,
    })),
    latestSignalDate: analysis.latest?.date ?? null,
    latestFundingDate: s.latestRoundDate,
    discoveredAt: s.discoveredAt,
    sources: toSourceRefs(s.sources),
    pipelineStage,
  };
}

export const toCards = (items: ScoredStartup[], watched: Set<string> = new Set()): CardData[] =>
  items.map((i) => toCard(i, watched.has(i.startup.id)));
