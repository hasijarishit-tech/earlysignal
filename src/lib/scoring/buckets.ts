import { THRESHOLDS } from "@/config/scoring";

export interface Bucketable {
  total: number;
  thesisFit: number;
  thesisFitMax: number;
  momentum: number;
  confidence: number;
  independentSignals: number;
  capped: boolean;
  signalAge: number | null;
}

/** Thesis criteria are largely met and nothing caps the score. Says nothing about quality. */
export const isStrongMatch = (c: Bucketable) => !c.capped && c.thesisFit / c.thesisFitMax >= 0.8;
export const isEmerging = (c: Bucketable) => c.momentum >= THRESHOLDS.emergingMomentum && !c.capped && c.thesisFit / c.thesisFitMax >= 0.5;
export const hasRecentMomentum = (c: Bucketable) => c.signalAge != null && c.signalAge <= 30;
/** Fits the thesis but too little evidence exists to judge momentum. */
export const isWorthWatching = (c: Bucketable) =>
  isStrongMatch(c) && !isEmerging(c) && (c.independentSignals < 2 || c.confidence < 50);

export function bucketize<T extends Bucketable>(items: T[]) {
  const top = items.filter(isStrongMatch).sort((a, b) => b.total - a.total || b.momentum - a.momentum);
  const emerging = items.filter(isEmerging).sort((a, b) => b.momentum - a.momentum || b.total - a.total);
  const watch = items.filter(isWorthWatching).sort((a, b) => b.total - a.total);
  return { top, emerging, watch, recent: items.filter(hasRecentMomentum) };
}

import type { Score } from "@/types";
/** Thesis criteria met, from a raw score (used while sourcing). */
export const strongFromScore = (s: Score) => {
  const fit = s.components.find((c) => c.key === "thesisFit")!;
  return !s.cap && fit.points / fit.max >= 0.8;
};
