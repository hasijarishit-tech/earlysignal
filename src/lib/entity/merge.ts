import type { Startup } from "@/types";
import { resolveEntities } from "./resolve";

/** Combines two records of one company. The record with more sources is kept as the base. */
export function mergeStartups(a: Startup, b: Startup): Startup {
  const [base, other] = a.sources.length >= b.sources.length ? [a, b] : [b, a];
  const urls = new Set(base.sources.map((s) => s.url));
  const extra = other.sources.filter((s) => !urls.has(s.url));
  // Re-key the added documents and remap every reference to them.
  const remap = new Map<string, string>();
  const added = extra.map((s, i) => {
    const id = `${base.id}-m${i + 1}`;
    remap.set(s.id, id);
    return { ...s, id };
  });
  const ids = (list: string[]) => list.map((x) => remap.get(x) ?? (other.sources.some((s) => s.id === x && urls.has(s.url)) ? base.sources.find((b) => b.url === other.sources.find((s) => s.id === x)!.url)!.id : x));
  const known = new Set(base.signals.map((s) => `${s.type}|${s.title.toLowerCase()}|${s.date}`));
  const signals = [
    ...base.signals,
    ...other.signals.filter((s) => !known.has(`${s.type}|${s.title.toLowerCase()}|${s.date}`)).map((s, i) => ({ ...s, id: `${base.id}-m-g${i + 1}`, sourceIds: ids(s.sourceIds) })),
  ];
  const roundKey = (r: { round: string }) => r.round.toLowerCase();
  const rounds = [...base.fundingRounds];
  for (const r of other.fundingRounds)
    if (!rounds.some((x) => roundKey(x) === roundKey(r))) rounds.push({ ...r, sourceIds: ids(r.sourceIds) });
  const founders = [...base.founders];
  for (const f of other.founders)
    if (!founders.some((x) => x.name.toLowerCase() === f.name.toLowerCase())) founders.push({ ...f, sourceIds: ids(f.sourceIds) });
  return {
    ...base,
    website: base.website ?? other.website,
    description: base.description ?? other.description,
    headquarters: base.headquarters ?? other.headquarters,
    foundedYear: base.foundedYear ?? other.foundedYear,
    sources: [...base.sources, ...added], signals, fundingRounds: rounds, founders,
    investors: [...new Set([...base.investors, ...other.investors])],
  };
}

/** Merges confidently-identical startups; returns the survivors and what was merged. */
export function dedupeStartups(startups: Startup[]): { startups: Startup[]; merged: [string, string][]; possibleDuplicates: { a: string; b: string; confidence: number }[] } {
  const { groups, possibleDuplicates } = resolveEntities(
    startups.map((s) => ({ id: s.id, name: s.companyName, website: s.website, founders: s.founders.map((f) => f.name), description: s.description, location: s.headquarters })),
  );
  const byId = new Map(startups.map((s) => [s.id, s]));
  const merged: [string, string][] = [];
  const out = groups.map((g) => {
    const [head, ...rest] = g.ids.map((id) => byId.get(id)!);
    return rest.reduce((acc, r) => (merged.push([r.companyName, acc.companyName]), mergeStartups(acc, r)), head);
  });
  return { startups: out, merged, possibleDuplicates };
}
