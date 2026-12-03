import { SIGNAL_LABELS } from "@/config/signals";
import { formatDate } from "@/lib/format";
import { analyzeSignals, type SignalCluster } from "@/lib/signals/engine";
import type { SignalType, Startup } from "@/types";

export interface WhyNow {
  text: string;
  /** "signals" when built from verified recent events; "insufficient" when there is too little to say. */
  basis: "signals" | "insufficient";
  clusters: SignalCluster[];
}

const MEANING: Partial<Record<SignalType, string>> = {
  funding: "fresh capital", investor: "new institutional interest", partnership: "commercial partnerships", customer: "customer adoption",
  revenue: "revenue activity", hiring: "team build-out", senior_hire: "senior talent joining", product_launch: "product progress",
  expansion: "expansion into new areas", government: "public-sector interest", regulatory: "regulatory progress", media: "rising media attention",
  founder_activity: "founder visibility",
};
const PHRASE: Partial<Record<SignalType, string>> = {
  funding: "raised funding", investor: "added a new investor", partnership: "announced a partnership", customer: "announced a customer",
  revenue: "disclosed revenue activity", hiring: "started hiring", senior_hire: "added senior talent", product_launch: "launched a product",
  expansion: "expanded", government: "appeared in a government opportunity", regulatory: "made regulatory progress", media: "attracted increased coverage",
  founder_activity: "shown founder activity",
};
const join = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** Built only from verified, recent, independent signals. No outside knowledge is added. */
export function whyNow(s: Startup, opts: { strongFit?: boolean; now?: Date } = {}): WhyNow {
  const analysis = analyzeSignals(s, opts.now);
  const usable = analysis.recent.filter((c) => c.lead.evidence === "verified" && c.lead.verification.status !== "unverified" && c.strength !== "low");
  if (!usable.length)
    return {
      basis: "insufficient",
      clusters: [],
      text: opts.strongFit
        ? "Limited recent activity was found. The company fits the thesis, but there is not enough evidence yet to establish momentum."
        : "Limited recent activity was found, and there is not enough evidence yet to establish momentum.",
    };
  const types = [...new Set(usable.map((c) => c.type))];
  const phrases = types.map((t) => PHRASE[t] ?? SIGNAL_LABELS[t].toLowerCase());
  const meaning = [...new Set(types.map((t) => MEANING[t]).filter(Boolean) as string[])];
  const gaps: string[] = [];
  if (!s.signals.some((x) => x.type === "revenue" && x.polarity === "positive")) gaps.push("revenue scale is not publicly disclosed");
  if (!s.signals.some((x) => (x.type === "customer" || x.type === "partnership") && x.polarity === "positive")) gaps.push("customer traction is not publicly confirmed");
  const latest = usable.map((c) => c.date!).sort().at(-1)!;
  const text =
    `${s.companyName} appears particularly interesting right now because it has recently ${join(phrases)} (most recent: ${formatDate(latest)}). ` +
    (usable.length === 1
      ? "Only one independent recent signal was found, so this is an early indicator rather than established momentum"
      : `These ${usable.length} independent signals suggest increasing ${join(meaning.slice(0, 3))}`) +
    (gaps.length ? `, although ${join(gaps.slice(0, 2))}.` : ".");
  return { basis: "signals", text, clusters: usable };
}
