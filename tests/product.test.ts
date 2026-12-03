/** Research brief, result buckets, new filters, thesis profiles and the watchlist against the demo data. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { APP } from "@/config/app";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import { researchSummary, templateBrief } from "@/lib/ai/summary";
import { migrate, openPglite, type Database } from "@/lib/db/client";
import * as repo from "@/lib/db/repo";
import { seedIfEmpty } from "@/lib/db/seed";
import { applyFilters, EMPTY_FILTERS } from "@/lib/filters";
import { bucketize } from "@/lib/scoring/buckets";
import { scoreStartup } from "@/lib/scoring/score";
import { resolveSearch } from "@/lib/search";
import { runSourcing } from "@/lib/sourcing/pipeline";
import { toCards } from "@/lib/view";
import { diffSnapshots, snapshotOf } from "@/lib/watchlist";
import { startup } from "./helpers";

let db: Database;
beforeAll(async () => {
  db = await openPglite("memory://");
  await migrate(db);
  await seedIfEmpty(db);
});
afterAll(() => db.close());

const criteria = parseThesisHeuristic(APP.exampleThesis);

describe("research brief", () => {
  it("contains every required section, cites sources and is not a recommendation", async () => {
    const s = (await repo.getStartup(db, "demo-credflow-labs"))!;
    const brief = templateBrief(s, scoreStartup(s, criteria), "test criteria");
    for (const h of ["Company", "One-line description", "Why it fits the thesis", "Why now", "Founder assessment", "Market assessment", "Product assessment", "Traction signals", "Competitive positioning", "Risks", "Open questions", "Sources"])
      expect(brief).toContain(`## ${h}`);
    expect(brief).toMatch(/\[1\]/);
    expect(brief).toContain("not an investment recommendation");
    expect(brief).not.toMatch(/\b(should invest|invest in this company|buy)\b/i);
    const sources = brief.split("## Sources")[1];
    const used = new Set([...brief.split("## Sources")[0].matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
    for (const n of used) expect(sources).toContain(`[${n}]`);
  });
  it("shows 'Not publicly available.' for missing data instead of inventing it", () => {
    const s = startup();
    const brief = templateBrief(s, scoreStartup(s, criteria), "x");
    expect(brief).toContain("Not publicly available.");
    expect(brief).toContain("Limited recent activity was found");
  });
  it("falls back to the deterministic brief if the model invents citations", async () => {
    const s = (await repo.getStartup(db, "demo-credflow-labs"))!;
    const sc = scoreStartup(s, criteria);
    const bad = await researchSummary(s, sc, "x", { name: "m", json: async () => ({}), text: async () => "Claim [99]" });
    expect(bad.generator).toBe("template");
    const ok = await researchSummary(s, sc, "x", { name: "m", json: async () => ({}), text: async () => "## Brief\nA claim [1]" });
    expect(ok.generator).toBe("m");
    expect(ok.content).toContain("## Sources");
  });
});

describe("results buckets and filters", () => {
  async function cards() {
    const t = await repo.createThesis(db, APP.exampleThesis, criteria, "rules");
    for await (const _ of runSourcing(db, t, { runtime: resolveSearch({} as NodeJS.ProcessEnv), llm: null })) void _;
    return { t, cards: toCards(await repo.getResults(db, t.id)) };
  }
  it("separates strong matches, emerging opportunities and worth-watching companies", async () => {
    const { cards: all } = await cards();
    const { top, emerging, watch, recent } = bucketize(all);
    expect(top.length).toBeGreaterThan(3);
    expect(emerging.length).toBeGreaterThan(0);
    expect(emerging.map((c) => c.momentum)).toEqual([...emerging.map((c) => c.momentum)].sort((a, b) => b - a));
    expect(top.map((c) => c.total)).toEqual([...top.map((c) => c.total)].sort((a, b) => b - a));
    expect(top.every((c) => !c.capped)).toBe(true);
    expect(watch.every((c) => !emerging.includes(c) && top.includes(c))).toBe(true);
    expect(recent.every((c) => c.signalAge! <= 30)).toBe(true);
    expect(all.every((c) => c.whyNow.length > 0 && c.momentumCount >= c.independentSignals)).toBe(true);
  });
  it("filters by signal type, recency and evidence confidence", async () => {
    const { cards: all } = await cards();
    const recentOnly = applyFilters(all, { ...EMPTY_FILTERS, recentOnly: true });
    expect(recentOnly.length).toBeGreaterThan(0);
    expect(recentOnly.length).toBeLessThan(all.length);
    expect(recentOnly.every((c) => c.signalAge! <= 30)).toBe(true);
    const funding = applyFilters(all, { ...EMPTY_FILTERS, signalType: "funding" });
    expect(funding.every((c) => c.signalTypes.includes("funding"))).toBe(true);
    const high = applyFilters(all, { ...EMPTY_FILTERS, evidence: "high" });
    expect(high.every((c) => c.evidence === "high")).toBe(true);
    expect(applyFilters(all, { ...EMPTY_FILTERS, geography: "India", signalWithin: "30", minMomentum: "60" }).every((c) => c.momentum >= 60)).toBe(true);
  });
});

describe("saved theses and watchlist", () => {
  it("keeps separate theses with their own counts and names", async () => {
    const a = await repo.createThesis(db, "Indian fintech seed MSME credit", criteria, "rules");
    const b = await repo.createThesis(db, "Climate tech India seed", parseThesisHeuristic("Climate tech in India, seed"), "rules");
    for (const t of [a, b]) for await (const _ of runSourcing(db, t, { runtime: resolveSearch({} as NodeJS.ProcessEnv), llm: null })) void _;
    await repo.renameThesis(db, a.id, "  MSME credit  ");
    await repo.saveToPipeline(db, "demo-credflow-labs", "Researching", a.id);
    const list = await repo.listThesisSummaries(db);
    const sa = list.find((t) => t.id === a.id)!;
    expect(sa.name).toBe("MSME credit");
    expect(sa.companies).toBe(22);
    expect(sa.pipeline).toBe(1);
    expect(list.find((t) => t.id === b.id)!.pipeline).toBe(0);
    expect(await repo.renameThesis(db, "not-a-uuid", "x")).toBeNull();
  });
  it("adds, snapshots, diffs and removes watchlist entries", async () => {
    const t = (await repo.listTheses(db))[0];
    const s = (await repo.getStartup(db, "demo-creditmesh"))!;
    const snap = snapshotOf(s, scoreStartup(s, t.criteria));
    await repo.addToWatchlist(db, s.id, t.id, snap);
    await repo.addToWatchlist(db, s.id, t.id, snap); // idempotent
    expect(await repo.listWatchlist(db)).toHaveLength(1);
    expect(await repo.getWatchedIds(db)).toEqual(new Set([s.id]));
    // A later check with a new hiring signal reports exactly that change.
    const later = { ...snap, momentum: snap.momentum + 5, events: { ...snap.events, hiring: [{ key: "hiring|2026-12|new", title: "Hires CRO" }] } };
    expect(diffSnapshots(snap, later)).toMatchObject({ momentumChange: 5, newHiring: ["Hires CRO"], newFunding: [] });
    await repo.recordCheck(db, s.id, later);
    const w = (await repo.listWatchlist(db))[0];
    expect(w.previous.momentum).toBe(snap.momentum);
    expect(w.current.momentum).toBe(snap.momentum + 5);
    await repo.removeFromWatchlist(db, s.id);
    expect(await repo.listWatchlist(db)).toHaveLength(0);
  });
});
