import type { Signal, SignalType, SourceDoc, Startup } from "@/types";

export const NOW = new Date("2026-06-15T00:00:00Z");
export const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString().slice(0, 10);

export function source(id: string, over: Partial<SourceDoc> = {}): SourceDoc {
  return {
    id, url: `https://www.economictimes.indiatimes.com/${id}`, title: `Article ${id}`, publisher: "economictimes.indiatimes.com",
    type: "news", publishedAt: daysAgo(10), content: "", isDemo: false, ...over,
  };
}

export function signal(id: string, type: SignalType, title: string, date: string | null, sourceIds: string[], over: Partial<Signal> = {}): Signal {
  return {
    id, category: type === "funding" ? "funding" : "traction", type, polarity: "positive", title, detail: title, date, evidence: "verified", sourceIds, ...over,
  };
}

export function startup(over: Partial<Startup> = {}): Startup {
  return {
    id: "live-acme", companyName: "Acme Credit", website: "https://acmecredit.test", description: "MSME lending platform", sector: "Fintech",
    subsectors: ["MSME lending"], businessModel: ["B2B"], geography: "India", foundedYear: 2024, headquarters: "Mumbai", fundingStage: "Seed",
    totalFundingUsd: null, latestRound: null, latestRoundDate: null, customerSegment: null, productDescription: null, marketCategory: null,
    differentiators: [], competitiveLandscape: null, openQuestions: [], fieldEvidence: {}, founders: [], fundingRounds: [], investors: [],
    signals: [], sources: [], isDemo: false, discoveredAt: NOW.toISOString(), lastUpdated: NOW.toISOString(), ...over,
  };
}

/** Four articles repeating one funding announcement. */
export function repeatedFunding(): Startup {
  const sources = [1, 2, 3, 4].map((i) => source(`s${i}`, { url: `https://outlet${i}.test/acme`, publisher: `outlet${i}.test`, publishedAt: daysAgo(10 + i) }));
  return startup({
    sources,
    signals: sources.map((s, i) => signal(`f${i}`, "funding", `Acme Credit raises $3M seed round`, daysAgo(10 + i), [s.id])),
  });
}

/** One funding, partnership, hiring and product signal, each from a high-strength source. */
export function diverseSignals(): Startup {
  const kinds: [SignalType, string, number][] = [
    ["funding", "Acme Credit raises $3M seed round", 12],
    ["partnership", "Acme Credit partners with a large bank for co-lending", 20],
    ["hiring", "Acme Credit hires a head of credit risk", 8],
    ["product_launch", "Acme Credit launches an underwriting API", 5],
  ];
  const sources = kinds.map(([, , ago], i) => source(`d${i}`, { url: `https://economictimes.indiatimes.com/acme-${i}`, publishedAt: daysAgo(ago) }));
  return startup({ sources, signals: kinds.map(([t, title, ago], i) => signal(`d${i}`, t, title, daysAgo(ago), [sources[i].id])) });
}
