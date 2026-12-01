import { describe, expect, it } from "vitest";
import { APP } from "@/config/app";
import { SCORE_WEIGHTS } from "@/config/scoring";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import { demoStartups } from "@/lib/demo";
import { applyFilters, EMPTY_FILTERS, sortCards } from "@/lib/filters";
import { momentumScore } from "@/lib/scoring/momentum";
import { scoreStartup } from "@/lib/scoring/score";
import { toCard } from "@/lib/view";

const now = new Date("2026-06-15T00:00:00Z");
const startups = demoStartups(now);
const criteria = parseThesisHeuristic(APP.exampleThesis);
const byName = (n: string) => startups.find((s) => s.companyName === n)!;
const score = (n: string) => scoreStartup(byName(n), criteria, now);

describe("demo data", () => {
  it("has at least 15 clearly labelled, uniquely identified startups", () => {
    expect(startups.length).toBeGreaterThanOrEqual(15);
    expect(startups.every((s) => s.isDemo && s.website!.endsWith(".example"))).toBe(true);
    expect(new Set(startups.map((s) => s.id)).size).toBe(startups.length);
  });
  it("cites an existing source for every signal and round", () => {
    for (const s of startups) {
      const ids = new Set(s.sources.map((x) => x.id));
      for (const x of [...s.signals, ...s.fundingRounds]) {
        expect(x.sourceIds.length).toBeGreaterThan(0);
        expect(x.sourceIds.every((i) => ids.has(i))).toBe(true);
      }
    }
  });
});

describe("scoring", () => {
  it("weights total 100", () => expect(Object.values(SCORE_WEIGHTS).reduce((a, b) => a + b)).toBe(100));
  it("totals equal the sum of components unless capped, and stay in range", () => {
    for (const s of startups) {
      const r = scoreStartup(s, criteria, now);
      const sum = r.components.reduce((a, c) => a + c.points, 0);
      expect(r.total).toBe(r.cap ? r.cap.value : sum);
      for (const c of r.components) {
        expect(c.points).toBeGreaterThanOrEqual(0);
        expect(c.points).toBeLessThanOrEqual(c.max);
        expect(c.reasoning.length).toBeGreaterThan(0);
      }
    }
  });
  it("ranks an on-thesis company well above off-thesis ones", () => {
    expect(score("CredFlow Labs").total).toBeGreaterThanOrEqual(75);
    expect(score("CredFlow Labs").thesisFit).toBeGreaterThanOrEqual(23);
    expect(score("PaisaPath").total).toBeLessThanOrEqual(55);
    expect(score("SettleGrid").total).toBeLessThanOrEqual(55);
  });
  it("never invents missing information", () => {
    const r = score("LendLens");
    const get = (k: string) => r.components.find((c) => c.key === k)!;
    for (const k of ["founderFit", "traction", "funding", "differentiation"]) {
      expect(get(k).points).toBe(0);
      expect(get(k).reasoning).toContain("Not publicly available.");
    }
  });
  it("penalises excluded categories", () => {
    const r = scoreStartup(byName("PaisaPath"), { ...criteria, excluded_categories: ["Consumer lending"] }, now);
    expect(r.thesisFit).toBe(0);
    expect(r.total).toBeLessThanOrEqual(20);
  });
});

describe("momentum", () => {
  it("counts only dated positive signals in the last 90 days", () => {
    const signals = byName("CredFlow Labs").signals;
    const m = momentumScore(signals, now);
    expect(m.count).toBe(4);
    expect(m.score).toBeGreaterThanOrEqual(70);
    expect(momentumScore(signals, new Date("2027-06-15T00:00:00Z")).score).toBe(0);
    expect(momentumScore(byName("LendLens").signals, now).score).toBe(0);
  });
});

describe("filters and sorting", () => {
  const cards = startups.map((s) => toCard({ startup: s, score: scoreStartup(s, criteria, now), pipelineStage: null }));
  it("filters on combined criteria", () => {
    const out = applyFilters(cards, { ...EMPTY_FILTERS, stage: "Seed", subsector: "MSME lending", funding: "1000000" });
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((c) => c.stage === "Seed" && c.subsectors.includes("MSME lending") && c.totalFundingUsd! >= 1e6)).toBe(true);
  });
  it("sorts by momentum and recent funding", () => {
    const m = sortCards(cards, "momentum").map((c) => c.momentum);
    expect(m).toEqual([...m].sort((a, b) => b - a));
    expect(sortCards(cards, "funded").at(-1)!.latestFundingDate).toBeNull();
  });
});
