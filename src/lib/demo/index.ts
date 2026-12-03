import { slugify } from "@/lib/format";
import type { Evidence, FundingRound, Signal, SignalCategory, SignalType, SourceDoc, Startup } from "@/types";
import { DEMO_COMPANIES, type DemoCompany } from "./companies";

const CATEGORY: Record<SignalType, SignalCategory> = {
  funding: "funding", hiring: "hiring", senior_hire: "hiring", partnership: "traction", customer: "traction",
  revenue: "traction", product_launch: "product", expansion: "growth", media: "growth", founder_activity: "growth",
  regulatory: "product", government: "traction", investor: "funding", risk: "growth",
};

const SOURCE_KIND: Partial<Record<SignalType, [string, string]>> = {
  hiring: ["careers", "Careers page"], senior_hire: ["news", "Fintech Wire (demo)"], partnership: ["news", "Fintech Wire (demo)"],
  media: ["news", "Startup Roundup (demo)"], founder_activity: ["event", "Lending Summit (demo)"], risk: ["news", "Fintech Wire (demo)"],
};

export function categoryFor(type: SignalType): SignalCategory {
  return CATEGORY[type];
}

function build(c: DemoCompany, now: Date): Startup {
  const id = `demo-${slugify(c.name)}`;
  const dateAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
  const sources: SourceDoc[] = [];
  const source = (type: string, publisher: string, title: string, content: string, publishedAt: string | null) => {
    const sid = `${id}-s${sources.length + 1}`;
    sources.push({
      id: sid, url: `/demo-sources/${sid}`, type, publisher, title, publishedAt, isDemo: true,
      content: `DEMO DOCUMENT. ${c.name} is a fictional company. ${content}`,
    });
    return sid;
  };

  const site = source(
    "website", `${c.name} website (demo)`, `${c.name}: company and product`,
    [
      c.description, c.product, c.customer && `Customers: ${c.customer}.`, c.year && `Founded in ${c.year}.`,
      c.city && `Headquartered in ${c.city}, India.`, `Business model: ${c.models.join(", ")}. India fintech: ${c.subsectors.join(", ")}.`,
      c.differentiators.length && `What is different: ${c.differentiators.join("; ")}.`,
    ].filter(Boolean).join(" "),
    null,
  );

  const withBackground = c.founders.filter((f) => f.background);
  const team = c.founders.length
    ? source(
        "team", `${c.name} website (demo)`, `${c.name}: team`,
        c.founders.map((f) => `${f.name}, ${f.role}.${f.background ? ` ${f.background}${f.years ? ` for ${f.years} years` : ""}.` : ""}`).join(" "),
        null,
      )
    : null;

  const fundingRounds: FundingRound[] = [];
  const signals: Signal[] = [];
  const addSignal = (type: SignalType, title: string, detail: string, date: string | null, evidence: Evidence, sid: string, negative = false) =>
    signals.push({
      id: `${id}-g${signals.length + 1}`, category: CATEGORY[type], type, title, detail, date, evidence,
      polarity: negative ? "negative" : "positive", sourceIds: [sid],
    });

  for (const r of c.rounds) {
    const date = dateAgo(r.ago);
    const amount = r.usd ? `US$${(r.usd / 1_000_000).toFixed(2)} million` : "an undisclosed amount";
    const detail = `${c.name} raised ${amount} in a ${r.round} round from ${r.investors.join(", ")}.`;
    const sid = source("news", "Deal Desk India (demo)", `${c.name} raises ${r.round} round`, detail, date);
    fundingRounds.push({ round: r.round, amountUsd: r.usd, date, investors: r.investors, evidence: "verified", sourceIds: [sid] });
    addSignal("funding", `${r.round} round raised`, detail, date, "verified", sid);
  }

  for (const s of c.signals) {
    const date = s.ago == null ? null : dateAgo(s.ago);
    const [kind, publisher] = SOURCE_KIND[s.type] ?? ["company_post", `${c.name} blog (demo)`];
    const sid = source(kind, publisher, `${c.name}: ${s.title}`, s.detail, date);
    addSignal(s.type, s.title, s.detail, date, s.evidence ?? "verified", sid, s.negative);
  }

  const latest = [...fundingRounds].sort((a, b) => b.date!.localeCompare(a.date!))[0];
  const known = fundingRounds.filter((r) => r.amountUsd != null);
  const site_ = { evidence: "verified" as Evidence, sourceIds: [site] };
  return {
    id,
    companyName: c.name,
    website: `https://${slugify(c.name).replace(/-/g, "")}.example`,
    description: c.description,
    sector: "Fintech",
    subsectors: c.subsectors,
    businessModel: c.models,
    geography: "India",
    foundedYear: c.year,
    headquarters: c.city,
    fundingStage: c.stage,
    totalFundingUsd: known.length ? known.reduce((a, r) => a + r.amountUsd!, 0) : null,
    latestRound: latest?.round ?? null,
    latestRoundDate: latest?.date ?? null,
    customerSegment: c.customer,
    productDescription: c.product,
    marketCategory: c.market,
    differentiators: c.differentiators.map((text) => ({ text, evidence: "inference", sourceIds: [site] })),
    competitiveLandscape: c.competition ?? null,
    openQuestions: c.questions,
    fieldEvidence: {
      description: site_, product: site_, headquarters: c.city ? site_ : undefined, founded: c.year ? site_ : undefined,
      customer: c.customer ? site_ : undefined, businessModel: { evidence: "inference", sourceIds: [site] },
      market: { evidence: "inference", sourceIds: [site] },
      stage: latest ? { evidence: "verified", sourceIds: latest.sourceIds } : undefined,
    },
    founders: c.founders.map((f) => ({
      name: f.name, role: f.role, background: f.background ?? null, yearsRelevant: f.years ?? null,
      relevantDomains: f.domains ?? [], backgroundTags: f.tags ?? [],
      evidence: withBackground.includes(f) ? "verified" : "unknown", sourceIds: team ? [team] : [],
    })),
    fundingRounds,
    investors: [...new Set(fundingRounds.flatMap((r) => r.investors))],
    signals,
    sources,
    isDemo: true,
    discoveredAt: now.toISOString(),
    lastUpdated: now.toISOString(),
  };
}

/** Fictional startups with event dates expressed relative to `now`. */
export function demoStartups(now: Date = new Date()): Startup[] {
  return DEMO_COMPANIES.map((c) => build(c, now));
}
