import type { Startup, ThesisCriteria } from "@/types";

export type CheckStatus = "match" | "partial" | "mismatch" | "unknown" | "unspecified";

export interface Check {
  criterion: "focus" | "geography" | "stage" | "founded" | "businessModel";
  status: CheckStatus;
  /** Share of this criterion's weight that is earned, 0-1. */
  credit: number;
  note: string;
}

const CHECK_WEIGHTS: Record<Check["criterion"], number> = {
  focus: 10,
  geography: 4,
  stage: 5,
  founded: 4,
  businessModel: 2,
};

const norm = (s: string) => s.toLowerCase().trim();
const overlap = (a: string[], b: string[]) => {
  const set = new Set(b.map(norm));
  return a.filter((x) => set.has(norm(x)));
};

const STAGE_ORDER = ["pre-seed", "seed", "pre-series a", "series a", "series b+"];

export function findExclusion(s: Startup, c: ThesisCriteria): string | null {
  const haystack = [...s.subsectors, s.sector ?? "", s.marketCategory ?? "", ...s.businessModel]
    .map(norm)
    .join(" | ");
  return c.excluded_categories.find((x) => x.trim() && haystack.includes(norm(x))) ?? null;
}

export function checkThesis(s: Startup, c: ThesisCriteria) {
  const checks: Check[] = [];
  const add = (criterion: Check["criterion"], status: CheckStatus, credit: number, note: string) =>
    checks.push({ criterion, status, credit, note });

  // Focus (sub-sector, falling back to sector)
  const sectorOk = !c.sector.length || (!!s.sector && overlap([s.sector], c.sector).length > 0);
  if (c.subsectors.length) {
    const hit = overlap(s.subsectors, c.subsectors);
    if (hit.length) add("focus", "match", 1, `Operates in ${hit.join(" and ")}`);
    else if (!s.subsectors.length) add("focus", "unknown", 0.2, "Sub-sector could not be verified");
    else
      add("focus", "mismatch", sectorOk ? 0.2 : 0, `Focus is ${s.subsectors.join(", ")}, outside the requested sub-sectors`);
  } else if (c.sector.length) {
    if (sectorOk) add("focus", "match", 1, `Operates in ${s.sector}`);
    else add("focus", s.sector ? "mismatch" : "unknown", s.sector ? 0 : 0.2, s.sector ? `Sector is ${s.sector}` : "Sector could not be verified");
  } else add("focus", "unspecified", 1, "No sector focus specified");

  // Geography
  if (!c.geography.length) add("geography", "unspecified", 1, "No geography specified");
  else if (!s.geography) add("geography", "unknown", 0.25, "Geography could not be verified");
  else if (overlap([s.geography], c.geography).length) add("geography", "match", 1, `Based in ${s.geography}`);
  else add("geography", "mismatch", 0, `Based in ${s.geography}`);

  // Stage
  if (!c.stage.length) add("stage", "unspecified", 1, "No stage specified");
  else if (s.fundingStage === "Unknown") add("stage", "unknown", 0.25, "Funding stage not publicly available");
  else if (overlap([s.fundingStage], c.stage).length) add("stage", "match", 1, `${s.fundingStage} stage`);
  else {
    const i = STAGE_ORDER.indexOf(norm(s.fundingStage));
    const near = c.stage.some((x) => Math.abs(STAGE_ORDER.indexOf(norm(x)) - i) === 1 && STAGE_ORDER.includes(norm(x)));
    add("stage", near ? "partial" : "mismatch", near ? 0.4 : 0, `${s.fundingStage} stage is ${near ? "adjacent to" : "outside"} the requested range`);
  }

  // Founding year (exclusive lower bound)
  if (c.founded_after == null) add("founded", "unspecified", 1, "No founding-year limit");
  else if (s.foundedYear == null) add("founded", "unknown", 0.25, "Founding year not publicly available");
  else if (s.foundedYear > c.founded_after) add("founded", "match", 1, `Founded in ${s.foundedYear}`);
  else add("founded", "mismatch", 0, `Founded in ${s.foundedYear}, not after ${c.founded_after}`);

  // Business model (a preference)
  if (!c.business_model.length) add("businessModel", "unspecified", 1, "No business-model preference");
  else if (!s.businessModel.length) add("businessModel", "unknown", 0.25, "Business model could not be verified");
  else {
    const hit = overlap(s.businessModel, c.business_model);
    if (hit.length) add("businessModel", "match", 1, `${hit.join("/")} model`);
    else add("businessModel", "mismatch", 0, `${s.businessModel.join("/")} model`);
  }

  const excluded = findExclusion(s, c);
  const total = Object.values(CHECK_WEIGHTS).reduce((a, b) => a + b, 0);
  const ratio = excluded
    ? 0
    : checks.reduce((sum, k) => sum + k.credit * CHECK_WEIGHTS[k.criterion], 0) / total;
  return { checks, ratio, excluded };
}
