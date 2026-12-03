import { NOT_AVAILABLE } from "@/config/app";
import { ALIGNMENT_CAPS, EVIDENCE_FACTOR, MARKET_PRIORS, MOMENTUM, SCORE_LABELS, SCORE_WEIGHTS, THRESHOLDS } from "@/config/scoring";
import { STRENGTH_FACTOR } from "@/config/signals";
import { daysSince, formatDate, formatUsd } from "@/lib/format";
import type { Evidence, Highlight, Score, ScoreComponent, ScoreKey, Signal, Startup, ThesisCriteria } from "@/types";
import { enrichSignals } from "@/lib/signals/engine";
import { momentumScore } from "./momentum";
import { checkThesis } from "./thesis-match";

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const uniq = <T>(a: T[]) => [...new Set(a)];

/** Coverage of key profile fields (60%) and breadth of sourcing (40%), 0-100. */
export function confidenceScore(s: Startup): number {
  const fields = [
    s.foundedYear != null,
    !!s.headquarters,
    s.founders.some((f) => f.background),
    s.fundingStage !== "Unknown",
    s.fundingRounds.length > 0,
    !!s.customerSegment,
    !!s.productDescription,
    s.signals.some((x) => x.category === "traction" && x.polarity === "positive"),
  ];
  const coverage = fields.filter(Boolean).length / fields.length;
  const publishers = new Set(s.sources.map((x) => x.publisher)).size;
  const thirdParty = s.sources.some((x) => x.type === "news" || x.type === "investor" || x.type === "registry");
  const breadth = clamp(publishers / 4) * 0.7 + (thirdParty ? 0.3 : 0);
  return Math.round((coverage * 0.6 + breadth * 0.4) * 100);
}

function founderFit(s: Startup, c: ThesisCriteria) {
  const known = s.founders.filter((f) => f.background);
  if (!known.length)
    return { ratio: 0, basis: "unknown" as Evidence, reasoning: `Founder background: ${NOT_AVAILABLE}`, sourceIds: [] as string[] };

  const relevant = known
    .filter((f) => f.relevantDomains.some((d) => s.subsectors.includes(d)))
    .sort((a, b) => (b.yearsRelevant ?? 0) - (a.yearsRelevant ?? 0));
  const lead = relevant[0];
  let points: number;
  const notes: string[] = [];
  if (lead) {
    const y = lead.yearsRelevant;
    points = y == null ? 7 : y >= 5 ? 12 : y >= 3 ? 9 : 6;
    notes.push(`${lead.name}: ${lead.background}${y != null ? ` (${y} years of relevant experience)` : " (duration not publicly available)"}`);
    points *= EVIDENCE_FACTOR[lead.evidence];
  } else {
    points = 3;
    notes.push("No founder experience directly relevant to this sub-sector was found in public sources");
  }
  if (known.some((f) => f !== lead && f.backgroundTags.includes("Technical"))) {
    points += 2;
    notes.push("A co-founder brings technical experience");
  }
  const prefs = c.preferred_founder_background.map((p) => p.toLowerCase());
  const matched = known.flatMap((f) => f.backgroundTags).filter((t) => prefs.includes(t.toLowerCase()));
  const wantsRelevant = prefs.some((p) => p.includes("relevant"));
  if (matched.length || (wantsRelevant && lead)) {
    points += 1;
    notes.push(`Matches the requested founder background (${uniq(matched).join(", ") || "relevant domain experience"})`);
  }
  return {
    ratio: clamp(points / 15),
    basis: (lead ? lead.evidence : "weak") as Evidence,
    reasoning: notes.join(". ") + ".",
    sourceIds: uniq(known.flatMap((f) => f.sourceIds)),
  };
}

function traction(s: Startup) {
  const strengths = new Map(enrichSignals(s).map((g) => [g.id, STRENGTH_FACTOR[g.strength]]));
  const value: Partial<Record<Signal["type"], number>> = { revenue: 7, customer: 7, partnership: 6, government: 6, expansion: 3, regulatory: 3, product_launch: 3 };
  const list = s.signals.filter((x) => x.category === "traction" && x.polarity === "positive");
  if (!list.length)
    return { ratio: 0, basis: "unknown" as Evidence, reasoning: `Traction evidence: ${NOT_AVAILABLE}`, sourceIds: [] as string[] };
  const points = list.reduce((a, x) => a + (value[x.type] ?? 2) * EVIDENCE_FACTOR[x.evidence] * (0.5 + 0.5 * (strengths.get(x.id) ?? 0.35)), 0);
  return {
    ratio: clamp(points / 15),
    basis: (list.some((x) => x.evidence === "verified") ? "verified" : "weak") as Evidence,
    reasoning: `${list.length} traction signal${list.length > 1 ? "s" : ""}: ${list.map((x) => x.title).join("; ")}.`,
    sourceIds: uniq(list.flatMap((x) => x.sourceIds)),
  };
}

function market(s: Startup, c: ThesisCriteria) {
  const preferred = s.subsectors.filter((x) => c.subsectors.includes(x));
  const options = (preferred.length ? preferred : s.subsectors)
    .map((name) => ({ name, prior: MARKET_PRIORS[name] }))
    .filter((x) => x.prior)
    .sort((a, b) => b.prior.score - a.prior.score);
  if (!options.length)
    return { ratio: 0.4, basis: "unknown" as Evidence, reasoning: "Market could not be classified, so a below-average default applies." };
  const best = options[0];
  return {
    ratio: best.prior.score,
    basis: "inference" as Evidence,
    reasoning: `Configurable analyst assumption for ${best.name}: ${best.prior.note}. This is a view about the market, not a fact about the company.`,
  };
}

function differentiation(s: Startup) {
  if (!s.differentiators.length)
    return { ratio: 0, basis: "unknown" as Evidence, reasoning: `Product differentiation: ${NOT_AVAILABLE}`, sourceIds: [] as string[] };
  const points = s.differentiators.reduce((a, d) => a + 5 * EVIDENCE_FACTOR[d.evidence], 0);
  return {
    // Self-described differentiation never earns full marks without diligence.
    ratio: clamp(points / 10, 0, 0.9),
    basis: "inference" as Evidence,
    reasoning: `Stated differentiators (to be validated in diligence): ${s.differentiators.map((d) => d.text).join("; ")}.`,
    sourceIds: uniq(s.differentiators.flatMap((d) => d.sourceIds)),
  };
}

function funding(s: Startup, now: Date) {
  const rounds = s.fundingRounds;
  if (!rounds.length)
    return { ratio: 0, basis: "unknown" as Evidence, reasoning: `Funding history: ${NOT_AVAILABLE}`, sourceIds: [] as string[] };
  const latest = [...rounds].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""))[0];
  const recent = !!latest.date && daysSince(latest.date, now) <= 365;
  const points = 2 * EVIDENCE_FACTOR[latest.evidence] + (recent ? 1.5 : 0) + (s.investors.length ? 1.5 : 0);
  return {
    ratio: clamp(points / 5),
    basis: latest.evidence,
    reasoning: `${latest.round} of ${latest.amountUsd == null ? "undisclosed amount" : formatUsd(latest.amountUsd)} (${formatDate(latest.date)})${s.investors.length ? `; investors include ${s.investors.slice(0, 3).join(", ")}` : "; investors not publicly available"}.`,
    sourceIds: uniq(rounds.flatMap((r) => r.sourceIds)),
  };
}

export function verdictFor(total: number): string {
  if (total >= THRESHOLDS.highFit) return "High thesis alignment";
  if (total >= THRESHOLDS.potentialFit) return "Potential fit";
  if (total >= THRESHOLDS.diligence) return "Requires further diligence";
  return "Low thesis alignment";
}

export function scoreStartup(s: Startup, criteria: ThesisCriteria, now: Date = new Date()): Score {
  const match = checkThesis(s, criteria);
  const mom = momentumScore(s, now);
  const confidence = confidenceScore(s);

  const raw: Record<ScoreKey, { ratio: number; basis: Evidence; reasoning: string; sourceIds?: string[] }> = {
    thesisFit: {
      ratio: match.ratio,
      basis: match.checks.some((k) => k.status === "unknown") ? "inference" : "verified",
      reasoning: match.excluded
        ? `Falls in an excluded category (${match.excluded}).`
        : match.checks.filter((k) => k.status !== "unspecified").map((k) => k.note).join(". ") + ".",
      sourceIds: uniq(Object.values(s.fieldEvidence).flatMap((f) => f?.sourceIds ?? [])),
    },
    market: market(s, criteria),
    founderFit: founderFit(s, criteria),
    traction: traction(s),
    differentiation: differentiation(s),
    momentum: {
      ratio: mom.score / 100,
      basis: mom.count ? "verified" : "unknown",
      reasoning: mom.count ? `${mom.summary} ${mom.recent.map((x) => x.lead.title).join("; ")}.` : mom.summary,
      sourceIds: uniq(mom.recent.flatMap((x) => x.sourceIds)),
    },
    funding: funding(s, now),
    confidence: {
      ratio: confidence / 100,
      basis: "inference",
      reasoning: `Information confidence is ${confidence}/100, based on profile completeness and ${s.sources.length} source${s.sources.length === 1 ? "" : "s"}.`,
      sourceIds: s.sources.map((x) => x.id),
    },
  };

  const components: ScoreComponent[] = (Object.keys(SCORE_WEIGHTS) as ScoreKey[]).map((key) => ({
    key,
    label: SCORE_LABELS[key],
    max: SCORE_WEIGHTS[key],
    points: Math.round(clamp(raw[key].ratio) * SCORE_WEIGHTS[key]),
    reasoning: raw[key].reasoning,
    basis: raw[key].basis,
    sourceIds: raw[key].sourceIds ?? [],
  }));

  const maxTotal = components.reduce((a, c) => a + c.max, 0);
  let total = Math.round((components.reduce((a, c) => a + c.points, 0) / maxTotal) * 100);

  const status = (k: string) => match.checks.find((x) => x.criterion === k)?.status;
  const caps: { value: number; reason: string }[] = [];
  if (match.excluded) caps.push({ value: ALIGNMENT_CAPS.excludedCategory, reason: "excluded category" });
  if (status("geography") === "mismatch") caps.push({ value: ALIGNMENT_CAPS.geographyMismatch, reason: "outside the requested geography" });
  if (status("focus") === "mismatch") caps.push({ value: ALIGNMENT_CAPS.focusMismatch, reason: "outside the requested sector focus" });
  const tightest = caps.sort((a, b) => a.value - b.value)[0];
  const cap = tightest && total > tightest.value ? tightest : null;
  if (cap) total = cap.value;

  const strength = (x: Signal) => MOMENTUM.weights[x.type] * EVIDENCE_FACTOR[x.evidence];
  const positive: Highlight[] = mom.recent
    .map((c) => ({ c, v: strength(c.lead) * STRENGTH_FACTOR[c.strength] }))
    .sort((x, y) => y.v - x.v)
    .map(({ c }) => ({ text: c.lead.title, sourceIds: c.sourceIds, date: c.date }));
  const lead = s.founders.find((f) => f.relevantDomains.some((d) => s.subsectors.includes(d)));
  if (lead) positive.push({ text: `Founder with relevant experience (${lead.name})`, sourceIds: lead.sourceIds });

  const negative: Highlight[] = [];
  for (const k of match.checks)
    if (k.status === "mismatch" || k.status === "partial") negative.push({ text: k.note, sourceIds: [] });
  for (const x of s.signals.filter((x) => x.polarity === "negative"))
    negative.push({ text: x.title, sourceIds: x.sourceIds, date: x.date });
  if (!s.signals.some((x) => x.type === "revenue" && x.polarity === "positive"))
    negative.push({ text: "Revenue not publicly disclosed", sourceIds: [] });
  if (!s.signals.some((x) => (x.type === "customer" || x.type === "partnership") && x.polarity === "positive"))
    negative.push({ text: "No public evidence of customers or partnerships", sourceIds: [] });
  if (!s.founders.some((f) => f.background)) negative.push({ text: "Founder backgrounds not publicly available", sourceIds: [] });
  if (!s.fundingRounds.length) negative.push({ text: "Funding history not publicly available", sourceIds: [] });
  for (const k of match.checks) if (k.status === "unknown") negative.push({ text: k.note, sourceIds: [] });

  const verdict = verdictFor(total);
  const matched = match.checks.filter((k) => k.status === "match").map((k) => k.note.charAt(0).toLowerCase() + k.note.slice(1));
  const gaps = negative.slice(0, 2).map((n) => n.text.charAt(0).toLowerCase() + n.text.slice(1));
  const rationale = [
    `${verdict}${matched.length ? `: ${s.companyName} ${matched.slice(0, 4).join(", ")}` : ""}.`,
    s.productDescription ?? s.description ?? "",
    mom.count ? mom.summary : "",
    gaps.length ? `Open points: ${gaps.join("; ")}.` : "",
  ].filter(Boolean).join(" ");

  return {
    total,
    verdict,
    thesisFit: components.find((c) => c.key === "thesisFit")!.points,
    momentum: mom.score,
    momentumSignalCount: mom.count,
    independentSignals: mom.independent,
    independentTypes: mom.independentTypes,
    acceleration: Math.round(mom.acceleration * 10) / 10,
    confidence,
    cap,
    components,
    positiveSignals: positive,
    negativeSignals: negative,
    rationale,
  };
}
