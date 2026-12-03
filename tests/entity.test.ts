import { describe, expect, it } from "vitest";
import { dedupeStartups } from "@/lib/entity/merge";
import { matchEntities, normalizeName, registeredDomain, resolveEntities, MERGE_THRESHOLD } from "@/lib/entity/resolve";
import { resolveCandidates } from "@/lib/sourcing/discovery";
import { signal, source, startup } from "./helpers";

describe("entity resolution", () => {
  it("normalises company name variants", () => {
    for (const n of ["ABC Technologies", "ABC Tech", "ABC Technologies Pvt Ltd", "abc technologies private limited"]) expect(normalizeName(n)).toBe("abc");
    expect(normalizeName("ABC Labs")).toBe("abc");
    expect(normalizeName("Zeta Pay")).not.toBe(normalizeName("Zeta Lending"));
  });
  it("extracts registered domains", () => {
    expect(registeredDomain("https://www.abc.in/about")).toBe("abc.in");
    expect(registeredDomain("https://app.abc.co.in")).toBe("abc.co.in");
    expect(registeredDomain("abc.com")).toBe("abc.com");
    expect(registeredDomain(null)).toBe("");
  });
  it("merges on the same website domain", () => {
    const m = matchEntities({ id: "1", name: "ABC Technologies", website: "https://abc.in" }, { id: "2", name: "ABC Tech Pvt Ltd", website: "https://www.abc.in/team" });
    expect(m.confidence).toBeGreaterThanOrEqual(MERGE_THRESHOLD);
    expect(m.reasons.join()).toContain("same website domain");
  });
  it("merges on same name plus shared founder", () => {
    const a = { id: "1", name: "ABC Technologies", founders: ["Asha Das"] };
    const b = { id: "2", name: "ABC Tech", founders: ["Asha K. Das"] };
    expect(matchEntities(a, b).confidence).toBeGreaterThanOrEqual(MERGE_THRESHOLD);
  });
  it("does not merge on the name alone", () => {
    const m = matchEntities({ id: "1", name: "ABC Technologies" }, { id: "2", name: "ABC Tech" });
    expect(m.confidence).toBeLessThan(MERGE_THRESHOLD);
    const { groups, possibleDuplicates } = resolveEntities([{ id: "1", name: "ABC Technologies" }, { id: "2", name: "ABC Tech" }]);
    expect(groups).toHaveLength(2);
    expect(possibleDuplicates).toHaveLength(1);
  });
  it("keeps same-named companies apart when the evidence conflicts", () => {
    const a = { id: "1", name: "Nova Pay", website: "https://nova.in", founders: ["Asha Das"], location: "Mumbai" };
    const b = { id: "2", name: "Nova Payments", website: "https://novapayments.io", founders: ["Ravi Rao"], location: "Pune" };
    expect(matchEntities(a, b).confidence).toBeLessThan(MERGE_THRESHOLD);
    expect(resolveEntities([a, b]).groups).toHaveLength(2);
  });
  it("never links different names", () => {
    expect(matchEntities({ id: "1", name: "CredFlow" }, { id: "2", name: "CreditMesh" }).confidence).toBe(0);
  });
  it("resolves candidates found in search results", () => {
    const results = [
      { url: "https://abc.in/about", title: "ABC Technologies", content: "ABC Technologies builds MSME credit rails.", publisher: "abc.in", publishedAt: null },
      { url: "https://abc.in/blog/seed", title: "ABC Tech raises seed", content: "ABC Tech raised a seed round.", publisher: "abc.in", publishedAt: null },
      { url: "https://news.test/other", title: "Other Co", content: "Other Co launches a product.", publisher: "news.test", publishedAt: null },
    ];
    const out = resolveCandidates(["ABC Technologies", "ABC Tech", "Other Co"], results);
    expect(out).toHaveLength(2);
    const abc = out.find((c) => c.aliases.length)!;
    expect(abc.name).toBe("ABC Technologies");
    expect(abc.aliases).toEqual(["ABC Tech"]);
  });
});

describe("merging duplicate startup records", () => {
  it("combines sources, signals and founders and remaps citations", () => {
    const a = startup({ id: "live-abc", companyName: "ABC Technologies", website: "https://abc.in", sources: [source("a1", { url: "https://x.test/1" }), source("a2", { url: "https://x.test/2" })], signals: [signal("g1", "funding", "Seed raised", "2026-05-01", ["a1"])] });
    const b = startup({ id: "live-abc-tech", companyName: "ABC Tech", website: "https://www.abc.in", sources: [source("b1", { url: "https://y.test/1" })], signals: [signal("g2", "hiring", "Hires a CRO", "2026-05-20", ["b1"])], founders: [{ name: "Asha Das", role: null, background: null, yearsRelevant: null, relevantDomains: [], backgroundTags: [], evidence: "unknown", sourceIds: ["b1"] }] });
    const { startups, merged } = dedupeStartups([a, b]);
    expect(startups).toHaveLength(1);
    expect(merged).toEqual([["ABC Tech", "ABC Technologies"]]);
    const m = startups[0];
    expect(m.sources).toHaveLength(3);
    expect(m.signals.map((s) => s.type).sort()).toEqual(["funding", "hiring"]);
    const hire = m.signals.find((s) => s.type === "hiring")!;
    expect(m.sources.find((s) => s.id === hire.sourceIds[0])!.url).toBe("https://y.test/1");
    expect(m.founders[0].sourceIds[0]).toBe(hire.sourceIds[0]);
  });
  it("leaves unrelated companies alone", () => {
    const { startups } = dedupeStartups([startup({ id: "1", companyName: "Alpha", website: "https://alpha.in" }), startup({ id: "2", companyName: "Beta", website: "https://beta.in" })]);
    expect(startups).toHaveLength(2);
  });
});
