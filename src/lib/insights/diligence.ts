import { THRESHOLDS } from "@/config/scoring";
import type { Score, Startup } from "@/types";

export interface DiligenceQuestion {
  question: string;
  /** What is missing or risky that prompts the question. */
  reason: string;
}

const has = (s: Startup, ...types: string[]) => s.signals.some((x) => types.includes(x.type) && x.polarity === "positive");
const lending = (s: Startup) => s.subsectors.some((x) => /lending|credit|supply chain|agri/i.test(x));
const infra = (s: Startup) => s.businessModel.some((m) => /API|SaaS/i.test(m)) || s.subsectors.includes("Credit infrastructure");

/** Questions generated from what is missing or risky. Returns the 3-5 most important. */
export function diligenceQuestions(s: Startup, score: Score | null, max = 5): DiligenceQuestion[] {
  const q: (DiligenceQuestion & { p: number })[] = [];
  const add = (p: number, question: string, reason: string) => q.push({ p, question, reason });

  if (!has(s, "revenue"))
    add(
      9,
      infra(s)
        ? "What is current ARR and revenue growth, and how much of it is recurring?"
        : lending(s)
          ? "What is monthly disbursement volume and revenue, and how fast is each growing?"
          : "What is current revenue and its growth rate?",
      "Revenue is not publicly disclosed.",
    );
  if (!has(s, "customer", "partnership"))
    add(
      8,
      lending(s) ? "Which lending institutions or partners are live on the platform, and how many are paying?" : "Who are the paying customers, and how many are live versus in pilot?",
      "No public evidence of customers or partnerships.",
    );
  else if (infra(s) || lending(s))
    add(6, "What percentage of revenue comes from the largest customer or partner?", "Concentration cannot be judged from public information.");
  if (!s.fundingRounds.length || s.fundingRounds.every((r) => r.amountUsd == null))
    add(7, "What was the size of the last round, who invested, and what is the current runway?", s.fundingRounds.length ? "Round amount not disclosed." : "Funding history is not publicly available.");
  else add(5, "What is the current runway, and what milestones does the next round depend on?", "Runway is not public.");
  if (!s.founders.some((f) => f.background))
    add(8, "What relevant operating experience do the founders have, and how long have they worked together?", "Founder backgrounds are not publicly available.");
  else if (!s.founders.some((f) => f.backgroundTags.includes("Technical")))
    add(5, "Who leads engineering and product, and is that capability in-house?", "No technical founder identified from public sources.");
  if (lending(s)) {
    add(7, "Does the company lend on its own balance sheet, operate under an NBFC licence, or act as a service provider to regulated lenders?", "Regulatory structure drives risk and margins.");
    add(6, "What is portfolio quality (delinquency and loss rates), and how was it measured?", "Credit performance is rarely public at this stage.");
  }
  if (!s.differentiators.length || s.differentiators.every((d) => d.evidence !== "verified"))
    add(
      6,
      lending(s) || infra(s) ? "What is the underwriting or data advantage compared with incumbent credit bureaus and banks?" : "What is defensible about the product compared with the closest alternatives?",
      "Differentiation is self-described and unverified.",
    );
  if (score && score.independentSignals < 2)
    add(5, "What has changed in the business over the last 90 days that is not yet public?", "Few independent recent signals were found.");
  for (const n of s.signals.filter((x) => x.polarity === "negative").slice(0, 2))
    add(9, `What is the current status of: ${n.title}?`, "A negative signal was reported.");
  if (score?.cap) add(6, `How does the company fit the thesis given it is ${score.cap.reason}?`, "Thesis alignment is capped.");
  if (s.fundingStage === "Unknown") add(4, "Which funding stage is the company at, and what has it raised to date?", "Stage could not be verified.");
  if (s.signals.some((x) => x.evidence === "weak")) add(4, "Can the self-reported customer or revenue claims be confirmed with reference calls?", "Some signals come from company-published sources.");
  if (score && score.total >= THRESHOLDS.potentialFit && !q.length)
    add(3, "What would need to be true for this company to remain attractive at the next round?", "No gaps were identified from public data.");

  const seen = new Set<string>();
  return q
    .sort((a, b) => b.p - a.p)
    .filter((x) => (seen.has(x.question) ? false : (seen.add(x.question), true)))
    .slice(0, Math.min(5, Math.max(3, max)))
    .map(({ question, reason }) => ({ question, reason }));
}
