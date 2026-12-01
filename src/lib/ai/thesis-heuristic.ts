import type { ThesisCriteria } from "@/types";

/** Rule-based thesis parser used when no LLM is configured (and as a fallback). */
const SUBSECTOR_RULES: [string, RegExp][] = [
  ["MSME lending", /\b(m?sme|small[- ]business(es)?|merchant)s?\b[^,.;]{0,30}\b(lend|loan|credit|financ)|\b(lend|loan|credit)\w*\b[^,.;]{0,20}\b(to|for)\s+(m?smes?|small[- ]business)/i],
  ["Credit infrastructure", /credit (infra|rails)|underwriting|credit (scoring|decision|bureau)|lending (infra|stack|tech)|loan (origination|management)/i],
  ["Supply chain finance", /supply[- ]chain|invoice (financ|discount)|factoring|working capital marketplace/i],
  ["Consumer lending", /consumer (lend|credit|loan)|personal loan|\bbnpl\b|buy now/i],
  ["Cross-border payments", /cross[- ]border|remittance|export payment|forex/i],
  ["Payments", /(?<!cross[- ]border )\bpayments?\b|\bupi\b|checkout|payment gateway/i],
  ["Insurtech", /insur/i],
  ["Wealthtech", /wealth|invest(ing|ment) platform|mutual fund|brokerage/i],
  ["Regtech", /reg ?tech|compliance|\bkyc\b|\baml\b/i],
  ["Fraud & risk", /fraud|risk (intelligence|monitoring)/i],
  ["Accounting & finance ops", /accounting|bookkeeping|finance (ops|operations|automation)|\bgst\b|reconciliation/i],
  ["Banking infrastructure", /banking (infra|as a service|api)|core banking|\bbaas\b|account aggregator/i],
  ["Agri finance", /agri|farm|rural (credit|lending|finance)/i],
];

const GEOGRAPHIES: [string, RegExp][] = [
  ["India", /\bindia(n)?\b|\bbharat\b/i],
  ["Southeast Asia", /south ?east asia|\bsea\b region|indonesia|vietnam|singapore/i],
  ["United States", /\b([Uu]nited [Ss]tates|U\.?S\.?A|US(?!\$)|U\.S\.|[Aa]merican)\b/],
  ["Europe", /\beurope(an)?\b|\bu\.?k\.?\b|germany|france/i],
  ["Middle East", /middle east|\bmena\b|\buae\b|saudi/i],
  ["Africa", /\bafrica(n)?\b|nigeria|kenya/i],
  ["Latin America", /latin america|latam|brazil|mexico/i],
];

const OTHER_SECTORS: [string, RegExp][] = [
  ["Healthtech", /health ?tech|healthcare|medtech|biotech/i],
  ["Edtech", /ed ?tech|education/i],
  ["Climate", /climate|cleantech|\bev\b|energy/i],
  ["Agritech", /agri ?tech/i],
  ["Logistics", /logistics|mobility/i],
  ["SaaS", /\b(devtools?|developer tools|cybersecurity)\b/i],
  ["Consumer", /\bd2c\b|e-?commerce|gaming/i],
];

const EXCLUSIONS: [string, RegExp][] = [
  ["Consumer lending", /consumer (lending|credit|loans?)|\bbnpl\b/i],
  ["Payments", /payments?/i],
  ["Insurtech", /insur/i],
  ["Wealthtech", /wealth/i],
  ["Crypto", /crypto|web3|blockchain/i],
  ["B2C", /\bb2c\b/i],
  ["Marketplace", /marketplaces?/i],
  ["Agri finance", /agri/i],
];

const NEGATION = /\b(?:excluding|exclude|except|not interested in|avoid(?:ing)?|no|not)\b\s+([^.;]+?)(?=$|[.;]|,\s*(?:pre|seed|series|founded|preferably|with|focus|b2b))/gi;

export function parseThesisHeuristic(input: string): ThesisCriteria {
  const excluded: string[] = [];
  // Pull negated clauses out first so they are not read as positive criteria.
  const text = input.replace(NEGATION, (_m, clause: string) => {
    for (const [name, re] of EXCLUSIONS) if (re.test(clause)) excluded.push(name);
    return " ";
  });

  const subsectors = SUBSECTOR_RULES.filter(([, re]) => re.test(text)).map(([n]) => n);
  if (/\bm?sme\b[^.;]*\b(lending|credit)\b|\blending\b[^.;]*\bm?sme\b/i.test(text) && !subsectors.includes("MSME lending"))
    subsectors.unshift("MSME lending");

  const fintech = /fin ?tech|financial services/i.test(text);
  const sector: string[] = [];
  const others = OTHER_SECTORS.filter(([, re]) => re.test(text)).map(([n]) => n);
  if (fintech || subsectors.length) sector.push("Fintech");
  else sector.push(...others);

  const stage = new Set<string>();
  let rest = text;
  const preA = /pre[- ]?series[- ]?a\b/i;
  const upTo = /\b(?:up to|until|till)\s+series[- ]?a\b/i;
  if (/\b(?:before|earlier than)\s+series[- ]?a\b/i.test(rest) || (preA.test(rest) && !/pre[- ]?series[- ]?a\s+(stage\s+)?(round|companies only)/i.test(rest))) {
    ["Pre-seed", "Seed", "Pre-Series A"].forEach((s) => stage.add(s));
    rest = rest.replace(new RegExp(preA, "gi"), " ").replace(/\b(?:before|earlier than)\s+series[- ]?a\b/gi, " ");
  }
  if (upTo.test(rest)) {
    ["Pre-seed", "Seed", "Pre-Series A", "Series A"].forEach((s) => stage.add(s));
    rest = rest.replace(upTo, " ");
  }
  if (/pre[- ]?seed/i.test(rest)) stage.add("Pre-seed");
  rest = rest.replace(/pre[- ]?seed/gi, " ");
  if (/\bseed\b/i.test(rest)) stage.add("Seed");
  if (/series[- ]?a\b/i.test(rest)) stage.add("Series A");
  if (/series[- ]?[b-e]\b|growth stage|late stage/i.test(rest)) stage.add("Series B+");
  if (!stage.size && /early[- ]stage/i.test(text)) ["Pre-seed", "Seed", "Pre-Series A"].forEach((s) => stage.add(s));

  let founded: number | null = null;
  const after = text.match(/(?:founded|started|incorporated|launched)?\s*\b(after|post)[- ]?\s*(20\d{2})/i);
  const since = text.match(/\b(since|from|in or after)\s+(20\d{2})|\b(20\d{2})\s*(?:or later|onwards|\+)/i);
  const recent = text.match(/(?:last|past)\s+(\d{1,2})\s+years/i);
  if (after) founded = Number(after[2]);
  else if (since) founded = Number(since[2] ?? since[3]) - 1;
  else if (recent) founded = new Date().getUTCFullYear() - Number(recent[1]) - 1;

  const models: string[] = [];
  if (/\bb2b2c\b/i.test(text)) models.push("B2B2C");
  if (/\bb2b\b(?!2)/i.test(text)) models.push("B2B");
  if (/\bb2c\b/i.test(text)) models.push("B2C");
  if (/\bsaas\b/i.test(text)) models.push("SaaS");
  if (/\bapi[- ](first|based|led)\b/i.test(text)) models.push("API");
  if (/marketplace/i.test(text) && !subsectors.includes("Supply chain finance")) models.push("Marketplace");

  const background: string[] = [];
  if (/founder[- ]market fit|domain (expert|experience)|relevant experience/i.test(text)) background.push("Relevant domain experience");
  if (/(ex|former)[- ]bankers?|banking background/i.test(text)) background.push("Banking");
  if (/technical founders?|engineering background/i.test(text)) background.push("Technical");
  if (/(repeat|second[- ]time|serial) founders?/i.test(text)) background.push("Repeat founder");

  return {
    geography: GEOGRAPHIES.filter(([, re]) => re.test(text)).map(([n]) => n),
    sector,
    subsectors,
    stage: [...stage],
    founded_after: founded,
    business_model: models,
    preferred_founder_background: background,
    excluded_categories: [...new Set(excluded)],
  };
}
