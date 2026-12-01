import { describe, expect, it } from "vitest";
import { parseThesis } from "@/lib/ai/thesis-parser";
import { parseThesisHeuristic as parse } from "@/lib/ai/thesis-heuristic";
import { APP } from "@/config/app";
import type { LLMProvider } from "@/lib/ai/provider";

describe("rule-based thesis parser", () => {
  it("parses the demo thesis", () => {
    expect(parse(APP.exampleThesis)).toEqual({
      geography: ["India"], sector: ["Fintech"], subsectors: ["MSME lending", "Credit infrastructure"],
      stage: ["Pre-seed", "Seed", "Pre-Series A"], founded_after: 2022, business_model: [],
      preferred_founder_background: [], excluded_categories: [],
    });
  });
  it("reads preferences: B2B and founder-market fit", () => {
    const c = parse("Find Indian fintech startups founded after 2022, pre-Series A, working on MSME lending or credit infrastructure, preferably B2B, with strong founder-market fit.");
    expect(c.business_model).toEqual(["B2B"]);
    expect(c.preferred_founder_background).toEqual(["Relevant domain experience"]);
    expect(c.stage).not.toContain("Series A");
  });
  it("handles MSME credit and 'since'", () => {
    const c = parse("Indian startups focused on MSME credit, started since 2022, seed or series A");
    expect(c.subsectors).toContain("MSME lending");
    expect(c.founded_after).toBe(2021);
    expect(c.stage).toEqual(["Seed", "Series A"]);
    expect(c.sector).toEqual(["Fintech"]);
  });
  it("separates exclusions from inclusions", () => {
    const c = parse("Seed stage Indian regtech or fraud startups selling to lenders, excluding consumer lending.");
    expect(c.excluded_categories).toEqual(["Consumer lending"]);
    expect(c.subsectors).toEqual(["Regtech", "Fraud & risk"]);
  });
  it("does not default to fintech or India", () => {
    const c = parse("Healthtech companies in the United States at Series B");
    expect(c.sector).toEqual(["Healthtech"]);
    expect(c.geography).toEqual(["United States"]);
    expect(c.stage).toEqual(["Series B+"]);
  });
});

describe("LLM thesis parser", () => {
  const llm = (json: () => Promise<unknown>): LLMProvider => ({ name: "fake", json, text: async () => "" });
  it("validates model output", async () => {
    const r = await parseThesis("anything at all", llm(async () => ({ geography: ["India"], founded_after: "soon", stage: "Seed" })));
    expect(r.criteria.geography).toEqual(["India"]);
    expect(r.criteria.founded_after).toBeNull();
    expect(r.criteria.stage).toEqual([]);
  });
  it("falls back to rules when the model fails", async () => {
    const r = await parseThesis(APP.exampleThesis, llm(async () => { throw new Error("down"); }));
    expect(r.parser).toBe("rules");
    expect(r.warning).toBeTruthy();
  });
});
