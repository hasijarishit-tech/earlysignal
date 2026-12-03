import { MOMENTUM } from "@/config/scoring";
import { STRENGTH_FACTOR } from "@/config/signals";
import { daysSince } from "@/lib/format";
import { analyzeSignals, type SignalAnalysis, type SignalCluster } from "@/lib/signals/engine";
import type { Evidence, Startup } from "@/types";

type Input = Pick<Startup, "id" | "signals" | "sources" | "website" | "companyName">;
const EVIDENCE_DISCOUNT: Record<Evidence, number> = { verified: 1, inference: 0.8, weak: 0.6, unknown: 0 };

export const recentPositiveSignals = (s: Input, now = new Date()) => analyzeSignals(s, now).recent.map((c) => c.lead);

export interface MomentumResult {
  score: number;
  /** Positive signals in the window, counting repeats of the same event. */
  count: number;
  independent: number;
  independentTypes: number;
  acceleration: number;
  recent: SignalCluster[];
  analysis: SignalAnalysis;
  summary: string;
}

/**
 * 0-100 momentum from independent events (not articles). Each event contributes
 * type weight x recency x evidence strength. Further events of one type count for half,
 * a mix of types earns a diversity bonus, and a pick-up in the last 30 days adds a little more.
 */
export function momentumScore(s: Input, now = new Date()): MomentumResult {
  const analysis = analyzeSignals(s, now);
  const byType = new Map<string, number[]>();
  for (const c of analysis.recent) {
    const age = daysSince(c.date!, now);
    const recency = age <= 30 ? 1 : age <= 60 ? 0.85 : 0.7;
    const value = MOMENTUM.weights[c.type] * recency * STRENGTH_FACTOR[c.strength] * EVIDENCE_DISCOUNT[c.lead.evidence];
    byType.set(c.type, [...(byType.get(c.type) ?? []), value]);
  }
  let sum = 0;
  for (const values of byType.values()) values.sort((a, b) => b - a).forEach((v, k) => (sum += v * 0.5 ** k));

  const diversity = Math.min(1.36, 1 + 0.12 * Math.max(0, analysis.independentTypes - 1));
  const last30 = analysis.recent.filter((c) => daysSince(c.date!, now) <= 30).length;
  const earlier = analysis.independent - last30;
  const acceleration = last30 - earlier / 2;
  const accel = 1 + 0.08 * Math.min(3, Math.max(-1, acceleration));
  const score = Math.round(100 * (1 - Math.exp(-(sum * diversity * accel) / MOMENTUM.saturation)));

  const n = analysis.detected;
  const summary = analysis.independent
    ? `${n} signal${n === 1 ? "" : "s"} detected in the last ${MOMENTUM.windowDays} days, ${analysis.independent} independent event${analysis.independent === 1 ? "" : "s"} across ${analysis.independentTypes} signal type${analysis.independentTypes === 1 ? "" : "s"}.`
    : `No dated positive signals found in the last ${MOMENTUM.windowDays} days.`;
  return { score, count: n, independent: analysis.independent, independentTypes: analysis.independentTypes, acceleration, recent: analysis.recent, analysis, summary };
}
