import type { ScoreKey, SignalType, Evidence } from "@/types";

/** Component weights. They are normalised to the values here, so editing them is enough. */
export const SCORE_WEIGHTS: Record<ScoreKey, number> = {
  thesisFit: 25,
  market: 15,
  founderFit: 15,
  traction: 15,
  differentiation: 10,
  momentum: 10,
  funding: 5,
  confidence: 5,
};

export const SCORE_LABELS: Record<ScoreKey, string> = {
  thesisFit: "Thesis fit",
  market: "Market attractiveness",
  founderFit: "Founder-market fit",
  traction: "Traction signals",
  differentiation: "Product differentiation",
  momentum: "Momentum / emerging signals",
  funding: "Funding / investor signals",
  confidence: "Information confidence",
};

export const THRESHOLDS = {
  highFit: 75,
  potentialFit: 60,
  diligence: 45,
  emergingMomentum: 60,
};

/** Ceilings applied to the total when core thesis criteria are not met. */
export const ALIGNMENT_CAPS = {
  excludedCategory: 20,
  geographyMismatch: 40,
  focusMismatch: 55,
};

export const EVIDENCE_FACTOR: Record<Evidence, number> = {
  verified: 1,
  inference: 0.6,
  weak: 0.3,
  unknown: 0,
};

export const MOMENTUM = {
  windowDays: 90,
  /** Larger = harder to approach 100. */
  saturation: 60,
  weights: {
    funding: 28,
    partnership: 20,
    customer: 16,
    hiring: 16,
    senior_hire: 14,
    product_launch: 14,
    expansion: 14,
    revenue: 14,
    regulatory: 12,
    government: 18,
    investor: 14,
    media: 8,
    founder_activity: 5,
    risk: 0,
  } as Record<SignalType, number>,
};

/**
 * Analyst assumptions about sub-sector attractiveness (0-1). These are opinions, not facts,
 * and are shown to the user as such. Edit to match your fund's view.
 */
export const MARKET_PRIORS: Record<string, { score: number; note: string }> = {
  "MSME lending": { score: 0.87, note: "large under-served small-business credit demand" },
  "Credit infrastructure": { score: 0.87, note: "lenders need underwriting, data and servicing rails" },
  "Supply chain finance": { score: 0.8, note: "working-capital gaps across anchor-led supply chains" },
  "Banking infrastructure": { score: 0.73, note: "banks modernising core and API layers" },
  Regtech: { score: 0.73, note: "rising compliance load on regulated entities" },
  "Fraud & risk": { score: 0.73, note: "fraud losses grow with digital volumes" },
  "Agri finance": { score: 0.67, note: "large need with seasonal and collection risk" },
  "Accounting & finance ops": { score: 0.67, note: "SME digitisation, but price-sensitive buyers" },
  Insurtech: { score: 0.67, note: "low penetration with long distribution cycles" },
  "Cross-border payments": { score: 0.67, note: "export growth, offset by licensing requirements" },
  Wealthtech: { score: 0.6, note: "growing investor base in a crowded field" },
  "Consumer lending": { score: 0.53, note: "crowded and exposed to regulatory tightening" },
  Payments: { score: 0.47, note: "crowded, with thin margins" },
};
