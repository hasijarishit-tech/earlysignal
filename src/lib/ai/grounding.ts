/** Deterministic checks that stop unsupported model output from reaching the database. */
const normalise = (s: string) =>
  s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").trim();

export function findQuote(content: string, quote: string): boolean {
  const q = normalise(quote);
  return q.length >= 8 && normalise(content).includes(q);
}

export function mentions(content: string, name: string): boolean {
  const n = normalise(name);
  if (!n) return false;
  const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`).test(normalise(content));
}

/** True when the quote states this USD amount, e.g. "$2.5 million" or "USD 2,500,000". */
export function supportsAmount(quote: string, usd: number): boolean {
  const re = /(?:us\$|\$|usd)\s?([\d,]+(?:\.\d+)?)\s*(k|thousand|m|mn|million|b|bn|billion)?\b/gi;
  for (const m of quote.matchAll(re)) {
    const unit = (m[2] ?? "").toLowerCase();
    const mult = unit.startsWith("b") ? 1e9 : unit.startsWith("m") ? 1e6 : unit.startsWith("k") || unit.startsWith("t") ? 1e3 : 1;
    const value = Number(m[1].replace(/,/g, "")) * mult;
    if (Math.abs(value - usd) <= usd * 0.01) return true;
  }
  return false;
}

/** Words a quote must contain for each signal type before it can support that kind of claim. */
const CLAIM_WORDS: Record<string, RegExp> = {
  funding: /rais|round|seed|series|pre-seed|funding|invest|backed|led by|secur|closed|capital/i,
  investor: /invest|backed|led by|participat|fund|capital|ventures|partners/i,
  hiring: /hir|recruit|join|appoint|opening|vacanc|career|team of|headcount|expand(?:ing)? (?:the )?team/i,
  senior_hire: /join|appoint|hire|named|head of|chief|vp|director|cto|cfo|coo|ceo|former|ex-/i,
  partnership: /partner|collaborat|tie-?up|alliance|integrat|co-?lend|agreement|mou|teamed/i,
  product_launch: /launch|introduc|unveil|releas|rolled out|roll out|rolls out|debut|new product|go live|went live|live on/i,
  expansion: /expan|enter|new (?:market|city|state|geograph|vertical)|open(?:ed|s|ing)? (?:an? )?(?:office|branch)|extend/i,
  customer: /customer|client|onboard|deploy|adopt|using|used by|signed|lender|bank|nbfc|enterprise|merchant/i,
  revenue: /revenue|arr|mrr|gmv|disburs|aum|profit|run-?rate|crore|lakh|\$|₹|inr|usd/i,
  government: /government|ministry|tender|procure|gem\b|contract|public sector|rbi|nabard|sidbi|sebi|empanel|sanction|scheme|psu/i,
  regulatory: /licen[cs]e|rbi|sebi|nbfc|approval|authori[sz]|registered|regulat|complian|certif/i,
  media: /./,
  founder_activity: /founder|co-founder|ceo|speak|keynote|panel|award|featured/i,
  risk: /./,
};

export function supportsClaim(type: string, quote: string): boolean {
  return (CLAIM_WORDS[type] ?? /./).test(quote);
}

const STOPWORDS = new Set("the a an and or of to in on at for with by from as is are was were has have had its it that this their his her into new announced announces".split(" "));
export const contentTokens = (s: string): string[] =>
  normalise(s).split(/[^a-z0-9]+/).filter((t) => t.length > 2 && !STOPWORDS.has(t));

/** True when the quote shares enough distinctive words with the claim text to plausibly support it. */
export function quoteSupportsText(quote: string, claim: string, min = 0.3): boolean {
  const c = new Set(contentTokens(claim));
  if (!c.size) return true;
  const q = new Set(contentTokens(quote));
  let hit = 0;
  for (const t of c) if (q.has(t) || [...q].some((x) => x.length > 4 && t.length > 4 && (x.startsWith(t.slice(0, 5)) || t.startsWith(x.slice(0, 5))))) hit++;
  return hit / c.size >= min;
}
