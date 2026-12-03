import type { ThesisCriteria } from "@/types";

export type QueryCategory = "discovery" | "funding" | "hiring" | "product" | "partnership" | "founder" | "government" | "recent";
export interface PlannedQuery {
  category: QueryCategory;
  /** Progress label, e.g. "Searching recent funding activity". */
  label: string;
  query: string;
}

export const CATEGORY_LABEL: Record<QueryCategory, string> = {
  discovery: "Searching for companies",
  funding: "Searching recent funding activity",
  hiring: "Searching hiring signals",
  product: "Searching product launches",
  partnership: "Searching partnerships",
  founder: "Searching founder information",
  government: "Searching government opportunities",
  recent: "Searching recent company activity",
};

export const MAX_QUERIES = 16;

const HIRING_ROLE: Record<string, string> = {
  "MSME lending": "credit risk", "Credit infrastructure": "credit risk", "Consumer lending": "credit risk", "Supply chain finance": "credit risk",
  "Agri finance": "credit risk", Payments: "payments engineering", "Cross-border payments": "payments engineering", Regtech: "compliance",
  "Fraud & risk": "fraud analytics", Insurtech: "underwriting", Wealthtech: "product", "Banking infrastructure": "engineering",
  "Accounting & finance ops": "engineering",
};
const PARTNER_WITH: Record<string, string> = {
  "MSME lending": "bank NBFC", "Credit infrastructure": "lender bank", "Supply chain finance": "bank anchor", "Banking infrastructure": "bank",
  Insurtech: "insurer", Regtech: "bank regulator", "Fraud & risk": "bank", Payments: "bank", "Cross-border payments": "bank exporter",
};
const GOV_RELEVANT = new Set(["MSME lending", "Credit infrastructure", "Agri finance", "Banking infrastructure", "Regtech", "Supply chain finance"]);

const adjective = (geo: string[]) => {
  const g = geo[0] ?? "India";
  return /^india$/i.test(g) ? "Indian" : g;
};
const stageWord = (stages: string[]) => {
  const known = stages.filter((x) => x !== "Unknown");
  const pick = known.find((x) => x === "Pre-Series A") ?? known.find((x) => x === "Seed") ?? known[0];
  return !pick ? "early stage" : pick === "Pre-Series A" ? "pre-series A" : pick.toLowerCase();
};

/**
 * Builds searches from the thesis, grouped by what each one is meant to surface.
 * Subsectors, stage, geography and founding year all shape the wording; nothing is hard-coded to one sector.
 */
export function generateQueries(c: ThesisCriteria, now = new Date()): PlannedQuery[] {
  const G = adjective(c.geography);
  const S = (c.sector[0] ?? "startup").toLowerCase();
  const topics = (c.subsectors.length ? c.subsectors : [c.sector[0] ?? ""]).filter((t) => t !== undefined).slice(0, 3);
  const T = (t: string) => t.replace(/&/g, "and");
  const year = now.getFullYear();
  const startYear = c.founded_after ? c.founded_after + 1 : year - 1;
  const stage = stageWord(c.stage);
  const primary = topics[0] ?? "";
  const q: PlannedQuery[] = [];
  const add = (category: QueryCategory, query: string) => q.push({ category, label: CATEGORY_LABEL[category], query: query.replace(/\s+/g, " ").trim() });

  for (const t of topics) add("discovery", `${G} ${T(t)} startups ${startYear}`);
  add("discovery", `${G} ${S} startup ${stage} ${T(primary)}`);
  if (topics.length > 1) add("discovery", `${G} ${T(topics[1])} startup ${stage}`);

  add("funding", `${G} ${T(primary)} startup funding ${year}`);
  add("funding", `${G} ${S} startup ${stage} round ${T(primary)}`);
  if (c.stage.includes("Seed") && stage !== "seed") add("funding", `${G} ${S} startup seed round ${T(primary)}`);

  const role = HIRING_ROLE[primary] ?? "leadership";
  add("hiring", `${G} ${S} startup hiring ${role}`);
  add("hiring", `${G} ${T(primary)} startup hiring`);

  add("product", `${G} ${S} ${T(primary)} platform launch`);
  add("partnership", `${G} ${S} ${T(primary)} partnership ${PARTNER_WITH[primary] ?? "enterprise"}`);
  add("founder", `${G} ${S} ${T(primary)} founder`);
  if (topics.some((t) => GOV_RELEVANT.has(t))) add("government", `${G} ${T(primary)} startup government tender OR empanelment`);
  add("recent", `${G} ${S} startup recent news`);
  add("recent", `${G} ${S} startup partnership ${year}`);

  const seen = new Set<string>();
  return q.filter((x) => (seen.has(x.query.toLowerCase()) ? false : (seen.add(x.query.toLowerCase()), true))).slice(0, MAX_QUERIES);
}

/** Targeted searches for one company, used when enriching it. */
export function companyQueries(name: string, geography = "India"): string[] {
  return [`"${name}" startup founders funding ${geography}`, `"${name}" partnership OR hiring OR launch OR customers`, `"${name}" news`];
}
