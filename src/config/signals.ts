import type { SignalType, Strength } from "@/types";

export const SIGNAL_LABELS: Record<SignalType, string> = {
  funding: "Funding", hiring: "Hiring", senior_hire: "Senior hire", partnership: "Partnership", product_launch: "Product",
  expansion: "Expansion", customer: "Customer", revenue: "Revenue", media: "Media", founder_activity: "Founder",
  regulatory: "Regulatory", government: "Government", investor: "Investor", risk: "Risk",
};

/** Commercial importance if the signal is true. A judgement call, shown to users as such. */
export const SIGNAL_IMPACT: Record<SignalType, Strength> = {
  funding: "high", partnership: "high", customer: "high", revenue: "high", government: "high",
  senior_hire: "medium", hiring: "medium", product_launch: "medium", expansion: "medium", investor: "medium",
  regulatory: "medium", founder_activity: "medium", media: "low", risk: "high",
};

export const STRENGTH_FACTOR: Record<Strength, number> = { high: 1, medium: 0.7, low: 0.35 };
export const STRENGTH_LABEL: Record<Strength, string> = { high: "High", medium: "Medium", low: "Low" };

/** Hosts treated as reputable reporting, official regulators or institutional investors. */
export const HIGH_DOMAINS = [
  "economictimes.indiatimes.com", "livemint.com", "business-standard.com", "thehindubusinessline.com", "thehindu.com",
  "financialexpress.com", "moneycontrol.com", "reuters.com", "bloomberg.com", "ft.com", "wsj.com", "techcrunch.com",
  "entrackr.com", "inc42.com", "yourstory.com", "vccircle.com", "the-ken.com", "forbesindia.com", "timesofindia.indiatimes.com",
  "indianexpress.com", "hindustantimes.com", "ndtv.com", "pib.gov.in", "rbi.org.in", "sebi.gov.in", "mca.gov.in",
  "nabard.org", "sidbi.in", "gem.gov.in", "nseindia.com", "bseindia.com", "prnewswire.com", "businesswire.com",
];
export const MEDIUM_DOMAINS = [
  "linkedin.com", "crunchbase.com", "tracxn.com", "pitchbook.com", "dealroom.co", "medianama.com", "fintechfutures.com",
  "finextra.com", "digitalterminal.in", "bwdisrupt.businessworld.in", "businessworld.in", "cnbctv18.com",
  "outlookbusiness.com", "thefintechtimes.com", "sifted.eu", "venturebeat.com", "zaubacorp.com",
];
export const OFFICIAL_PATHS = /\/(blog|news|press|newsroom|media|announcements?|updates?|careers?|jobs)(\/|$)/i;
