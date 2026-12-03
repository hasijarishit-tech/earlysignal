import { HIGH_DOMAINS, MEDIUM_DOMAINS, OFFICIAL_PATHS } from "@/config/signals";
import { findQuote, mentions, supportsClaim } from "@/lib/ai/grounding";
import type { Signal, SourceDoc, Strength } from "@/types";

export function domainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}
const pathOf = (url: string) => {
  try {
    return new URL(url).pathname;
  } catch {
    return "";
  }
};
const onHost = (host: string, list: string[]) => list.some((d) => host === d || host.endsWith(`.${d}`));
const rank: Record<Strength, number> = { low: 0, medium: 1, high: 2 };
const byRank = (r: number): Strength => (r >= 2 ? "high" : r === 1 ? "medium" : "low");

/**
 * Classifies a fetched live document. Own-domain announcements, regulators and reputable news
 * are high; LinkedIn and databases are medium; anything else is low until shown otherwise.
 */
export function classifySource(url: string, publisher: string, companyWebsite?: string | null): { type: string; strength: Strength } {
  const host = domainOf(url) || publisher.toLowerCase();
  const own = companyWebsite ? domainOf(companyWebsite) : "";
  if (own && (host === own || host.endsWith(`.${own}`)))
    return { type: "company_post", strength: OFFICIAL_PATHS.test(pathOf(url)) ? "high" : "medium" };
  if (/\.gov\.in$|(^|\.)(rbi\.org\.in|nabard\.org|sidbi\.in)$/.test(host)) return { type: "registry", strength: "high" };
  if (onHost(host, HIGH_DOMAINS)) return { type: "news", strength: "high" };
  if (onHost(host, ["linkedin.com"])) return { type: "social", strength: "medium" };
  if (onHost(host, MEDIUM_DOMAINS)) return { type: "directory", strength: "medium" };
  return { type: "web", strength: "low" };
}

/** Strength of a stored document: demo documents by their declared type, live ones by host. */
export function sourceStrength(doc: Pick<SourceDoc, "url" | "type" | "publisher">, companyWebsite?: string | null): Strength {
  if (doc.url.startsWith("/")) {
    // Demo documents have no real host, so the declared type stands in for it.
    if (["news", "registry", "investor", "company_post"].includes(doc.type)) return "high";
    if (["careers", "event", "team", "website", "social", "directory"].includes(doc.type)) return "medium";
    return "low";
  }
  return classifySource(doc.url, doc.publisher, companyWebsite).strength;
}

/** A signal is only as strong as its best source, downgraded when the claim is self-reported or inferred. */
export function signalStrength(signal: Pick<Signal, "sourceIds" | "evidence">, sources: SourceDoc[], website?: string | null): Strength {
  const docs = sources.filter((s) => signal.sourceIds.includes(s.id));
  if (!docs.length || signal.evidence === "unknown") return "low";
  let r = Math.max(...docs.map((d) => rank[sourceStrength(d, website)]));
  if (signal.evidence === "weak") r -= 1;
  return byRank(Math.max(0, r));
}

export interface Verification {
  sourceExists: boolean;
  quoteFound: boolean;
  supportsClaim: boolean;
  dated: boolean;
  domain: string;
  strength: Strength;
  /** "verified" only when the source exists, the quote is in it, and the quote supports the claim. */
  status: "verified" | "partial" | "unverified";
  label: string;
}

const CAP = { high: "High", medium: "Medium", low: "Low" } as const;

export function verifySignal(signal: Signal, sources: SourceDoc[], website?: string | null, companyName?: string): Verification {
  const docs = sources.filter((s) => signal.sourceIds.includes(s.id));
  const quote = signal.quote ?? signal.detail;
  const quoteDoc = docs.find((d) => findQuote(`${d.title}\n${d.content}`, quote));
  const doc = quoteDoc ?? docs[0];
  const supported =
    !!quoteDoc && supportsClaim(signal.type, quote) && (!companyName || mentions(`${quoteDoc.title}\n${quoteDoc.content}`, companyName));
  const strength = signalStrength(signal, sources, website);
  const status = !docs.length ? "unverified" : supported ? "verified" : quoteDoc ? "partial" : "unverified";
  const label =
    status === "verified" ? `Verified · ${CAP[strength]} confidence` : status === "partial" ? "Partially verified" : "Unverified";
  return {
    sourceExists: docs.length > 0,
    quoteFound: !!quoteDoc,
    supportsClaim: supported,
    dated: !!(signal.date ?? doc?.publishedAt),
    domain: doc ? (doc.url.startsWith("/") ? doc.publisher : domainOf(doc.url) || doc.publisher) : "",
    strength,
    status,
    label,
  };
}
