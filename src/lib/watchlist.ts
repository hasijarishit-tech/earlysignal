import { analyzeSignals } from "@/lib/signals/engine";
import type { Score, SignalType, Startup } from "@/types";

/** What was true about a company at the moment it was last checked. */
export interface Snapshot {
  checkedAt: string;
  total: number;
  thesisFit: number;
  momentum: number;
  signalCount: number;
  /** Event keys (de-duplicated clusters) grouped by signal type. */
  events: Record<string, { key: string; title: string }[]>;
  latest: { title: string; date: string | null; type: SignalType } | null;
}

export function snapshotOf(s: Startup, score: Score, now = new Date()): Snapshot {
  const a = analyzeSignals(s, now);
  const events: Snapshot["events"] = {};
  for (const c of a.clusters) (events[c.type] ??= []).push({ key: c.key, title: c.lead.title });
  return {
    checkedAt: now.toISOString(), total: score.total, thesisFit: score.thesisFit, momentum: score.momentum, signalCount: a.clusters.length,
    events, latest: a.latest ? { title: a.latest.lead.title, date: a.latest.date, type: a.latest.type } : null,
  };
}

export interface WatchChange {
  scoreChange: number;
  fitChange: number;
  momentumChange: number;
  newFunding: string[];
  newHiring: string[];
  newPartnerships: string[];
  newOther: string[];
}

const fresh = (prev: Snapshot, curr: Snapshot, types: string[]) =>
  types.flatMap((t) => (curr.events[t] ?? []).filter((e) => !(prev.events[t] ?? []).some((p) => p.key === e.key)).map((e) => e.title));

export function diffSnapshots(prev: Snapshot, curr: Snapshot): WatchChange {
  const covered = ["funding", "investor", "hiring", "senior_hire", "partnership", "customer"];
  return {
    scoreChange: curr.total - prev.total,
    fitChange: curr.thesisFit - prev.thesisFit,
    momentumChange: curr.momentum - prev.momentum,
    newFunding: fresh(prev, curr, ["funding", "investor"]),
    newHiring: fresh(prev, curr, ["hiring", "senior_hire"]),
    newPartnerships: fresh(prev, curr, ["partnership", "customer"]),
    newOther: fresh(prev, curr, Object.keys(curr.events).filter((t) => !covered.includes(t))),
  };
}
