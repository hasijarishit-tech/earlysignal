/**
 * Lightweight entity resolution. Two records are merged only when the evidence is strong:
 * the same website domain, or the same normalised name plus independent corroboration
 * (shared founder, same city, or similar descriptions) and nothing that contradicts it.
 * When unsure the records stay separate and are reported as possible duplicates.
 */
import { contentTokens } from "@/lib/ai/grounding";

export interface EntityRecord {
  id: string;
  name: string;
  /** Any URL for the company's own site; only the registered domain is used. */
  website?: string | null;
  founders?: string[];
  description?: string | null;
  location?: string | null;
}

export const MERGE_THRESHOLD = 0.85;

const LEGAL = /\b(pvt\.?|private|ltd\.?|limited|llp|inc\.?|incorporated|corp\.?|corporation|co\.?|llc|technologies|technology|tech|labs?|solutions|services|india|fintech|financial|finserv|systems|software|capital|pay|payments)\b/g;

export function normalizeName(name: string): string {
  return name.toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9 ]+/g, " ").replace(LEGAL, " ").replace(/\s+/g, "").trim();
}

export function registeredDomain(url?: string | null): string {
  if (!url) return "";
  try {
    const host = new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "").toLowerCase();
    const parts = host.split(".");
    const tail = parts.slice(-2).join(".");
    return /^(co|com|org|net|gov|ac)\.[a-z]{2}$/.test(tail) ? parts.slice(-3).join(".") : tail;
  } catch {
    return "";
  }
}

const first = (n: string) => contentTokens(n).join(" ");
const personKey = (n: string) => {
  const t = n.toLowerCase().replace(/[^a-z ]/g, "").split(/\s+/).filter(Boolean);
  return t.length ? `${t[0][0]}.${t.at(-1)}` : "";
};
const jaccard = (a: string[], b: string[]) => {
  const A = new Set(a), B = new Set(b);
  if (!A.size || !B.size) return 0;
  let n = 0;
  for (const x of A) if (B.has(x)) n++;
  return n / (A.size + B.size - n);
};
const city = (l?: string | null) => (l ?? "").toLowerCase().split(",")[0].replace(/[^a-z ]/g, "").trim();

export interface Match {
  confidence: number;
  reasons: string[];
  conflicts: string[];
}

export function matchEntities(a: EntityRecord, b: EntityRecord): Match {
  const reasons: string[] = [];
  const conflicts: string[] = [];
  const da = registeredDomain(a.website), db = registeredDomain(b.website);
  const na = normalizeName(a.name), nb = normalizeName(b.name);
  const sameName = !!na && na === nb;
  const sameDomain = !!da && da === db;
  if (da && db && da !== db) conflicts.push(`different websites (${da} vs ${db})`);

  const fa = (a.founders ?? []).map(personKey).filter(Boolean);
  const fb = (b.founders ?? []).map(personKey).filter(Boolean);
  const sharedFounder = fa.some((f) => fb.includes(f));
  if (fa.length && fb.length && !sharedFounder) conflicts.push("different founders");

  const ca = city(a.location), cb = city(b.location);
  const sameCity = !!ca && ca === cb;
  if (ca && cb && ca !== cb) conflicts.push(`different locations (${ca} vs ${cb})`);
  const sim = jaccard(contentTokens(a.description ?? ""), contentTokens(b.description ?? ""));

  let confidence = 0;
  if (sameDomain) {
    confidence = 0.95;
    reasons.push(`same website domain (${da})`);
  }
  if (sameName) {
    reasons.push("same normalised name");
    if (!sameDomain) confidence = 0.55;
    if (sharedFounder) { confidence += 0.3; reasons.push("shared founder"); }
    if (sameCity) { confidence += 0.15; reasons.push("same city"); }
    if (sim >= 0.3) { confidence += 0.2; reasons.push("similar descriptions"); }
  } else if (!sameDomain) {
    // Different names: only a shared domain plus a shared founder could link them.
    return { confidence: sharedFounder && sim >= 0.5 && first(a.name) === first(b.name) ? 0.5 : 0, reasons, conflicts };
  }
  if (conflicts.length && !sameDomain) confidence = Math.min(confidence, 0.4);
  else if (conflicts.length) confidence = Math.min(confidence, 0.7);
  return { confidence: Math.round(Math.min(confidence, 0.99) * 100) / 100, reasons, conflicts };
}

export interface ResolvedGroup {
  ids: string[];
  confidence: number;
  reasons: string[];
}

/** Groups records that are confidently the same company; lists uncertain pairs separately. */
export function resolveEntities(records: EntityRecord[]): { groups: ResolvedGroup[]; possibleDuplicates: { a: string; b: string; confidence: number; reasons: string[] }[] } {
  const parent = new Map(records.map((r) => [r.id, r.id]));
  const find = (x: string): string => (parent.get(x) === x ? x : (parent.set(x, find(parent.get(x)!)), parent.get(x)!));
  const link = new Map<string, { confidence: number; reasons: string[] }>();
  const possible: { a: string; b: string; confidence: number; reasons: string[] }[] = [];
  for (let i = 0; i < records.length; i++)
    for (let j = i + 1; j < records.length; j++) {
      const m = matchEntities(records[i], records[j]);
      if (m.confidence >= MERGE_THRESHOLD) {
        parent.set(find(records[j].id), find(records[i].id));
        link.set(records[j].id, { confidence: m.confidence, reasons: m.reasons });
      } else if (m.confidence >= 0.5) possible.push({ a: records[i].id, b: records[j].id, confidence: m.confidence, reasons: [...m.reasons, ...m.conflicts] });
    }
  const groups = new Map<string, string[]>();
  for (const r of records) groups.set(find(r.id), [...(groups.get(find(r.id)) ?? []), r.id]);
  return {
    groups: [...groups.values()].map((ids) => {
      const links = ids.map((id) => link.get(id)).filter(Boolean) as { confidence: number; reasons: string[] }[];
      return { ids, confidence: links.length ? Math.min(...links.map((l) => l.confidence)) : 1, reasons: [...new Set(links.flatMap((l) => l.reasons))] };
    }),
    possibleDuplicates: possible.filter((p) => find(p.a) !== find(p.b)),
  };
}
