/**
 * Signal engine: turns a company's raw signals into independent events.
 * Several articles about one funding round are one event, not several.
 */
import { MOMENTUM } from "@/config/scoring";
import { SIGNAL_IMPACT } from "@/config/signals";
import { contentTokens } from "@/lib/ai/grounding";
import { daysSince } from "@/lib/format";
import type { Signal, SignalType, SourceDoc, Startup, Strength } from "@/types";
import { signalStrength, verifySignal, type Verification } from "./source-quality";

export interface EnrichedSignal extends Signal {
  strength: Strength;
  confidence: Strength;
  impact: Strength;
  verification: Verification;
  ageDays: number | null;
}

export interface SignalCluster {
  key: string;
  type: SignalType;
  /** The strongest, most recent member. */
  lead: EnrichedSignal;
  members: EnrichedSignal[];
  sourceIds: string[];
  /** Distinct publishers reporting the same event. */
  publishers: number;
  strength: Strength;
  date: string | null;
}

const rank: Record<Strength, number> = { low: 0, medium: 1, high: 2 };
const FUNDING_GROUP: SignalType[] = ["funding", "investor"];
const groupOf = (t: SignalType) => (FUNDING_GROUP.includes(t) ? "funding" : t);

const jaccard = (a: string[], b: string[]) => {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const x of A) if (B.has(x)) n++;
  return n / (A.size + B.size - n);
};
const gapDays = (a: string | null, b: string | null) =>
  a && b ? Math.abs(Date.parse(a.slice(0, 10)) - Date.parse(b.slice(0, 10))) / 86_400_000 : null;

/** Same event? Funding repeats within 45 days; other types need similar wording. */
export function sameEvent(a: Signal, b: Signal): boolean {
  if (groupOf(a.type) !== groupOf(b.type)) return false;
  const sim = jaccard(contentTokens(`${a.title} ${a.detail}`.slice(0, 220)), contentTokens(`${b.title} ${b.detail}`.slice(0, 220)));
  const gap = gapDays(a.date, b.date);
  if (groupOf(a.type) === "funding") return (gap != null && gap <= 45) || sim >= 0.5 || (gap == null && sim >= 0.3);
  return sim >= 0.5 || (gap != null && gap <= 7 && sim >= 0.25);
}

export function enrichSignals(s: Pick<Startup, "signals" | "sources" | "website" | "companyName">, now = new Date()): EnrichedSignal[] {
  const publishersByDoc = new Map(s.sources.map((d) => [d.id, d.publisher]));
  return s.signals.map((g) => {
    const verification = verifySignal(g, s.sources, s.website, s.companyName);
    const strength = signalStrength(g, s.sources, s.website);
    const publishers = new Set(g.sourceIds.map((id) => publishersByDoc.get(id)).filter(Boolean)).size;
    const points =
      (strength === "high" ? 2 : strength === "medium" ? 1 : 0) + (g.date ? 1 : 0) + (g.evidence === "verified" ? 1 : 0) + (publishers >= 2 ? 1 : 0);
    const confidence: Strength = verification.status === "unverified" ? "low" : points >= 4 ? "high" : points >= 2 ? "medium" : "low";
    return { ...g, strength, confidence, impact: SIGNAL_IMPACT[g.type], verification, ageDays: g.date ? daysSince(g.date, now) : null };
  });
}

/** Groups signals that describe the same event (union-find over pairwise matches). */
export function clusterSignals(signals: EnrichedSignal[], sources: SourceDoc[]): SignalCluster[] {
  const parent = signals.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < signals.length; i++)
    for (let j = i + 1; j < signals.length; j++) if (sameEvent(signals[i], signals[j])) parent[find(j)] = find(i);
  const groups = new Map<number, EnrichedSignal[]>();
  signals.forEach((g, i) => groups.set(find(i), [...(groups.get(find(i)) ?? []), g]));
  const publisher = new Map(sources.map((d) => [d.id, d.publisher]));
  return [...groups.values()].map((members) => {
    const sorted = [...members].sort((a, b) => rank[b.strength] - rank[a.strength] || (b.date ?? "").localeCompare(a.date ?? ""));
    const lead = sorted[0];
    const sourceIds = [...new Set(members.flatMap((m) => m.sourceIds))];
    const dates = members.map((m) => m.date).filter(Boolean).sort() as string[];
    const words = contentTokens(lead.title).slice(0, 3).sort().join("-");
    return {
      key: `${groupOf(lead.type)}|${(dates.at(-1) ?? "undated").slice(0, 7)}|${words}`,
      type: lead.type, lead, members, sourceIds,
      publishers: new Set(sourceIds.map((id) => publisher.get(id)).filter(Boolean)).size,
      strength: lead.strength, date: dates.at(-1) ?? null,
    };
  });
}

/**
 * Several outlets covering a company in a short span is itself a signal, but only coverage that is
 * not already evidence for another signal: reprints of one funding round must not become a second event.
 */
export function derivedSignals(s: Pick<Startup, "id" | "sources" | "companyName" | "signals">, now = new Date()): Signal[] {
  const used = new Set(s.signals.flatMap((g) => g.sourceIds));
  const recent = s.sources.filter((d) => !used.has(d.id) && d.type === "news" && d.publishedAt && daysSince(d.publishedAt, now) >= 0 && daysSince(d.publishedAt, now) <= 30);
  const outlets = new Set(recent.map((d) => d.publisher));
  if (outlets.size < 3) return [];
  const newest = recent.map((d) => d.publishedAt!).sort().at(-1)!;
  return [{
    id: `${s.id}-derived-media`, category: "growth", type: "media", polarity: "positive",
    title: `Coverage from ${outlets.size} outlets in the last 30 days`,
    detail: `${recent.length} articles from ${outlets.size} publishers: ${[...outlets].slice(0, 4).join(", ")}.`,
    date: newest, evidence: "inference", sourceIds: recent.map((d) => d.id),
  }];
}

export interface SignalAnalysis {
  all: EnrichedSignal[];
  clusters: SignalCluster[];
  /** Positive, dated clusters inside the momentum window, newest first. */
  recent: SignalCluster[];
  detected: number;
  independent: number;
  independentTypes: number;
  types: SignalType[];
  latest: SignalCluster | null;
}

export function analyzeSignals(s: Pick<Startup, "id" | "signals" | "sources" | "website" | "companyName">, now = new Date()): SignalAnalysis {
  const all = enrichSignals({ ...s, signals: [...s.signals, ...derivedSignals(s, now)] }, now);
  const positive = all.filter((g) => g.polarity === "positive");
  const clusters = clusterSignals(positive, s.sources);
  const recent = clusters
    .filter((c) => c.date && c.lead.evidence !== "unknown" && daysSince(c.date, now) >= 0 && daysSince(c.date, now) <= MOMENTUM.windowDays)
    .sort((a, b) => b.date!.localeCompare(a.date!));
  const detected = positive.filter((g) => g.date && g.evidence !== "unknown" && daysSince(g.date, now) >= 0 && daysSince(g.date, now) <= MOMENTUM.windowDays).length;
  const types = [...new Set(recent.map((c) => c.type))];
  const dated = clusters.filter((c) => c.date).sort((a, b) => b.date!.localeCompare(a.date!));
  return { all, clusters, recent, detected, independent: recent.length, independentTypes: types.length, types, latest: dated[0] ?? null };
}
