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
