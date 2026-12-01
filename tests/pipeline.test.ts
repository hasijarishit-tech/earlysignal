/** End to end against a real (in-memory) PostgreSQL: seed, source, pipeline, notes. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { APP } from "@/config/app";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import { migrate, openPglite, type Database } from "@/lib/db/client";
import * as repo from "@/lib/db/repo";
import { seedIfEmpty } from "@/lib/db/seed";
import { resolveSearch } from "@/lib/search";
import { runSourcing } from "@/lib/sourcing/pipeline";
import type { SourcingEvent, Thesis } from "@/types";

let db: Database;
beforeAll(async () => {
  db = await openPglite("memory://");
  await migrate(db);
  await migrate(db); // schema is idempotent
  await seedIfEmpty(db);
});
afterAll(() => db.close());

async function source(thesis: Thesis) {
  const events: SourcingEvent[] = [];
  for await (const e of runSourcing(db, thesis, { runtime: resolveSearch({} as NodeJS.ProcessEnv), llm: null })) events.push(e);
  return events;
}
const make = (text: string) => repo.createThesis(db, text, parseThesisHeuristic(text), "rules");

describe("demo sourcing flow", () => {
  it("runs end to end without API keys and is repeatable", async () => {
    const thesis = await make(APP.exampleThesis);
    const events = await source(thesis);
    expect(events.at(-1)).toMatchObject({ type: "done", count: 22 });
    await source(thesis);
    const results = await repo.getResults(db, thesis.id);
    expect(results).toHaveLength(22);
    expect(results[0].score.total).toBeGreaterThanOrEqual(75);
    const totals = results.map((r) => r.score.total);
    expect(totals).toEqual([...totals].sort((a, b) => b - a));
    expect((await repo.getStartups(db)).length).toBe(22);
  });
  it("round-trips a startup with its children", async () => {
    const s = (await repo.getStartup(db, "demo-creditmesh"))!;
    expect(s.founders).toHaveLength(2);
    expect(s.fundingRounds).toHaveLength(2);
    expect(s.fundingRounds[0].investors).toContain("Kindle Peak Capital");
    expect(s.fundingRounds[1].investors).toEqual(["Banyan Seed Partners"]);
    expect(s.latestRoundDate).toBe(s.fundingRounds[0].date);
    expect(s.sources[0].url).toMatch(/^\/demo-sources\//);
  });
  it("returns nothing, not fabrications, for out-of-corpus theses", async () => {
    for (const text of ["Healthtech startups in India at seed stage", "Fintech startups in the United States, seed stage"]) {
      const thesis = await make(text);
      expect((await source(thesis)).at(-1)).toMatchObject({ type: "done", count: 0 });
      expect((await repo.latestThesis(db))!.id).not.toBe(thesis.id);
    }
  });
});

describe("sourcing pipeline", () => {
  it("saves, moves, preserves across re-runs, and removes", async () => {
    const thesis = await make(APP.exampleThesis);
    await source(thesis);
    await repo.saveToPipeline(db, "demo-msmestack", "Discovered", thesis.id);
    await repo.saveToPipeline(db, "demo-msmestack", "Meeting", null);
    await repo.addNote(db, "demo-msmestack", "note", "Call booked");
    await source(thesis);
    expect(await repo.listPipeline(db)).toMatchObject([{ startupId: "demo-msmestack", stage: "Meeting", thesisId: thesis.id }]);
    expect(await repo.listNotes(db, "demo-msmestack")).toHaveLength(1);
    await repo.removeFromPipeline(db, "demo-msmestack");
    expect(await repo.listPipeline(db)).toEqual([]);
  });
  it("rejects invalid stages and unknown startups at the database", async () => {
    await expect(repo.saveToPipeline(db, "demo-msmestack", "Bogus" as never, null)).rejects.toThrow();
    await expect(repo.saveToPipeline(db, "nope", "Discovered", null)).rejects.toThrow();
  });
});
