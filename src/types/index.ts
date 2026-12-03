export const STAGES = ["Pre-seed", "Seed", "Pre-Series A", "Series A", "Series B+", "Unknown"] as const;
export type Stage = (typeof STAGES)[number];

export const SUBSECTORS = [
  "MSME lending",
  "Credit infrastructure",
  "Supply chain finance",
  "Consumer lending",
  "Payments",
  "Cross-border payments",
  "Insurtech",
  "Wealthtech",
  "Regtech",
  "Fraud & risk",
  "Accounting & finance ops",
  "Banking infrastructure",
  "Agri finance",
] as const;

export const BUSINESS_MODELS = ["B2B", "B2C", "B2B2C", "SaaS", "API", "Marketplace"] as const;

export const PIPELINE_STAGES = [
  "Discovered",
  "Researching",
  "Contacted",
  "Meeting",
  "Watching",
  "Passed",
] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export type Evidence = "verified" | "inference" | "weak" | "unknown";

export type SignalType =
  | "funding"
  | "hiring"
  | "senior_hire"
  | "partnership"
  | "product_launch"
  | "expansion"
  | "customer"
  | "revenue"
  | "media"
  | "founder_activity"
  | "regulatory"
  | "government"
  | "investor"
  | "risk";

/** How much weight a source deserves: official/regulatory/reputable = high, directories and weak hits = low. */
export type Strength = "high" | "medium" | "low";

export type SignalCategory = "traction" | "hiring" | "funding" | "product" | "growth";

export interface ThesisCriteria {
  geography: string[];
  sector: string[];
  subsectors: string[];
  stage: string[];
  /** Exclusive: 2022 means founded in 2023 or later. */
  founded_after: number | null;
  business_model: string[];
  preferred_founder_background: string[];
  excluded_categories: string[];
}

export interface Thesis {
  id: string;
  name: string | null;
  rawText: string;
  criteria: ThesisCriteria;
  parser: string;
  searchProvider: string | null;
  createdAt: string;
  lastRunAt: string | null;
}

export interface SourceDoc {
  id: string;
  url: string;
  title: string;
  publisher: string;
  type: string;
  publishedAt: string | null;
  content: string;
  isDemo: boolean;
}

export interface Founder {
  name: string;
  role: string | null;
  background: string | null;
  yearsRelevant: number | null;
  relevantDomains: string[];
  backgroundTags: string[];
  evidence: Evidence;
  sourceIds: string[];
}

export interface Signal {
  id: string;
  category: SignalCategory;
  type: SignalType;
  polarity: "positive" | "negative";
  title: string;
  detail: string;
  date: string | null;
  evidence: Evidence;
  sourceIds: string[];
  /** Verbatim excerpt from the cited source that supports the signal (live data). */
  quote?: string | null;
}

export interface FundingRound {
  round: string;
  amountUsd: number | null;
  date: string | null;
  investors: string[];
  evidence: Evidence;
  sourceIds: string[];
  /** Transient: the verbatim excerpt the round was extracted from. */
  quote?: string | null;
}

export interface Claim {
  text: string;
  evidence: Evidence;
  sourceIds: string[];
}

export type ClaimField =
  | "description"
  | "product"
  | "customer"
  | "businessModel"
  | "market"
  | "stage"
  | "founded"
  | "headquarters";

export interface Startup {
  id: string;
  companyName: string;
  website: string | null;
  description: string | null;
  sector: string | null;
  subsectors: string[];
  businessModel: string[];
  geography: string | null;
  foundedYear: number | null;
  headquarters: string | null;
  fundingStage: Stage;
  totalFundingUsd: number | null;
  latestRound: string | null;
  latestRoundDate: string | null;
  customerSegment: string | null;
  productDescription: string | null;
  marketCategory: string | null;
  differentiators: Claim[];
  competitiveLandscape: string | null;
  openQuestions: string[];
  /** Evidence level and sources behind individual profile fields. */
  fieldEvidence: Partial<Record<ClaimField, { evidence: Evidence; sourceIds: string[] }>>;
  founders: Founder[];
  fundingRounds: FundingRound[];
  investors: string[];
  signals: Signal[];
  sources: SourceDoc[];
  isDemo: boolean;
  discoveredAt: string;
  lastUpdated: string;
}

export type ScoreKey =
  | "thesisFit"
  | "market"
  | "founderFit"
  | "traction"
  | "differentiation"
  | "momentum"
  | "funding"
  | "confidence";

export interface ScoreComponent {
  key: ScoreKey;
  label: string;
  points: number;
  max: number;
  reasoning: string;
  basis: Evidence;
  sourceIds: string[];
}

export interface Highlight {
  text: string;
  sourceIds: string[];
  date?: string | null;
}

export interface Score {
  total: number;
  verdict: string;
  thesisFit: number;
  momentum: number;
  /** Positive signals in the window, including repeats of the same event. */
  momentumSignalCount: number;
  /** Distinct events after de-duplication, and the number of different signal types among them. */
  independentSignals: number;
  independentTypes: number;
  acceleration: number;
  confidence: number;
  cap: { value: number; reason: string } | null;
  components: ScoreComponent[];
  positiveSignals: Highlight[];
  negativeSignals: Highlight[];
  rationale: string;
}

export interface ScoredStartup {
  startup: Startup;
  score: Score;
  pipelineStage: PipelineStage | null;
}

export type SourcingEvent =
  | { type: "stage"; stage: "search" | "identify" | "enrich" | "score"; message: string }
  | { type: "query"; query: string; category: string; label: string; results: number }
  | { type: "counts"; discovered: number; enriched: number; matched: number }
  | { type: "candidates"; names: string[] }
  | { type: "enriched"; name: string; index: number; total: number; sources: number }
  | { type: "warning"; message: string }
  | { type: "done"; thesisId: string; count: number }
  | { type: "error"; message: string };
