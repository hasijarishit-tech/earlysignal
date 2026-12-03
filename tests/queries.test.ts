import { describe, expect, it } from "vitest";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import { companyQueries, generateQueries, MAX_QUERIES } from "@/lib/search/queries";

const now = new Date("2026-06-15T00:00:00Z");
const msme = parseThesisHeuristic("Indian fintech startups founded after 2022, pre-Series A, focused on MSME lending and credit infrastructure");

describe("search query generation", () => {
  it("covers every query category for the MSME thesis", () => {
    const plan = generateQueries(msme, now);
    const categories = new Set(plan.map((q) => q.category));
    for (const c of ["discovery", "funding", "hiring", "product", "partnership", "founder", "recent", "government"]) expect(categories).toContain(c);
    expect(plan.length).toBeLessThanOrEqual(MAX_QUERIES);
    expect(new Set(plan.map((q) => q.query.toLowerCase())).size).toBe(plan.length);
  });
  it("adapts wording to the thesis", () => {
    const q = generateQueries(msme, now).map((x) => x.query);
    expect(q).toContain("Indian MSME lending startups 2023");
    expect(q.some((x) => /funding 2026/.test(x))).toBe(true);
    expect(q.some((x) => /hiring credit risk/.test(x))).toBe(true);
    expect(q.some((x) => /partnership .*bank/.test(x))).toBe(true);
    expect(q.some((x) => /pre-series A/.test(x))).toBe(true);
    expect(q.every((x) => !/undefined|null/.test(x))).toBe(true);
  });
  it("does not assume India or fintech", () => {
    const climate = { ...msme, geography: ["United States"], sector: ["Climate tech"], subsectors: [], stage: ["Seed"], founded_after: null };
    const q = generateQueries(climate, now).map((x) => x.query);
    expect(q.length).toBeGreaterThan(5);
    expect(q.some((x) => /United States climate tech/i.test(x))).toBe(true);
    expect(q.some((x) => /Indian|fintech/i.test(x))).toBe(false);
    expect(q.some((x) => /government/i.test(x))).toBe(false);
  });
  it("works with an empty thesis", () => {
    const empty = parseThesisHeuristic("");
    expect(generateQueries(empty, now).length).toBeGreaterThan(0);
  });
  it("builds targeted per-company searches", () => {
    expect(companyQueries("Acme Credit")[0]).toContain('"Acme Credit"');
  });
});
