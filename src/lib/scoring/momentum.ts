import { EVIDENCE_FACTOR, MOMENTUM } from "@/config/scoring";
import { daysSince } from "@/lib/format";
import type { Signal } from "@/types";

export function recentPositiveSignals(signals: Signal[], now = new Date()): Signal[] {
  return signals
    .filter((s) => {
      if (s.polarity !== "positive" || !s.date || s.evidence === "unknown") return false;
      const age = daysSince(s.date, now);
      return age >= 0 && age <= MOMENTUM.windowDays;
    })
    .sort((a, b) => b.date!.localeCompare(a.date!));
}

/**
 * 0-100 momentum from dated, positive signals in the window. Each signal contributes
 * type weight x recency x evidence strength; the sum saturates towards 100.
 * Repeats of the same signal type count for half, so volume of one kind cannot dominate.
 */
export function momentumScore(signals: Signal[], now = new Date()) {
  const recent = recentPositiveSignals(signals, now);
  const seen = new Map<string, number>();
  let sum = 0;
  for (const s of recent) {
    const age = daysSince(s.date!, now);
    const recency = age <= 30 ? 1 : age <= 60 ? 0.85 : 0.7;
    const repeat = seen.get(s.type) ?? 0;
    seen.set(s.type, repeat + 1);
    sum += MOMENTUM.weights[s.type] * recency * EVIDENCE_FACTOR[s.evidence] * 0.5 ** repeat;
  }
  const score = Math.round(100 * (1 - Math.exp(-sum / MOMENTUM.saturation)));
  const n = recent.length;
  const summary = n
    ? `${n} positive signal${n === 1 ? "" : "s"} detected in the last ${MOMENTUM.windowDays} days.`
    : `No dated positive signals found in the last ${MOMENTUM.windowDays} days.`;
  return { score, count: n, recent, summary };
}
