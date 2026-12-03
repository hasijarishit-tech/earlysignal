/** The full live pipeline with a scripted search API and a scripted model: no network, real database. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import type { LLMProvider } from "@/lib/ai/provider";
import { migrate, openPglite, type Database } from "@/lib/db/client";
import * as repo from "@/lib/db/repo";
import { discover } from "@/lib/sourcing/discovery";
import { runSourcing } from "@/lib/sourcing/pipeline";
import { refreshCompany } from "@/lib/sourcing/refresh";
import type { Runtime } from "@/lib/search";
import type { SearchProvider, SearchResult } from "@/lib/search/types";
import type { SourcingEvent, Startup } from "@/types";
import { snapshotOf, diffSnapshots } from "@/lib/watchlist";
import { scoreStartup } from "@/lib/scoring/score";

const ago = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
const thesis = "Indian fintech startups focused on MSME credit, founded after 2022, pre-Series A";

const DOCS: SearchResult[] = [
  { url: "https://economictimes.indiatimes.com/acme-seed", title: "Acme Credit raises seed", publisher: "economictimes.indiatimes.com", publishedAt: ago(20),
    content: "Acme Credit, an MSME lending startup, raised $2 million in a seed round from Alpha Fund. Founded in 2024." },
  { url: "https://www.inc42.com/acme-bank", title: "Acme Credit partners with a bank", publisher: "inc42.com", publishedAt: ago(9),
    content: "Acme Credit has signed a partnership with Metro Bank for co-lending to small businesses." },
  { url: "https://acme.test/about", title: "Acme Credit Pvt Ltd", publisher: "acme.test", publishedAt: null,
    content: "Acme Credit Pvt Ltd builds MSME credit rails. Visit acme.test." },
  { url: "https://best-startups.test/list", title: "Top startups", publisher: "best-startups.test", publishedAt: ago(3),
    content: "Ghost Co is a hot startup. Beta Lend is hiring a head of credit risk." },
];

const provider = (failOn: RegExp | null = null, docs = DOCS): SearchProvider => ({
  name: "fake", isDemo: false,
  search: async (q) => {
    if (failOn?.test(q)) throw new Error("API 500");
    return docs.filter((d) => /acme/i.test(q) ? /acme/i.test(d.title + d.content) : true);
  },
});
const runtime = (p: SearchProvider): Runtime => ({ provider: p, mode: "live", reason: "test" });

const llm = (names = ["Acme Credit", "Acme Credit Pvt Ltd", "Ghost Co Invented"]): LLMProvider => ({
  name: "fake", text: async () => "",
  json: async ({ system, user }) => {
    if (system.startsWith("List early-stage")) return { companies: names.map((name) => ({ name })) };
    if (!user.includes("Company: Acme Credit")) return {};
    return {
      description: { value: "MSME lending platform", source: "S1", quote: "an MSME lending startup" },
      founded_year: { value: "2024", source: "S1", quote: "Founded in 2024" },
      website: "https://acme.test", subsectors: ["MSME lending"],
      funding_rounds: [{ round: "Seed", amount_usd: 2_000_000, investors: ["Alpha Fund"], source: "S1", quote: "raised $2 million in a seed round from Alpha Fund" }],
      signals: [
        { type: "partnership", title: "Signed a partnership with Metro Bank", source: "S2", quote: "signed a partnership with Metro Bank for co-lending", detail: "" },
        { type: "customer", title: "Won 500 enterprise customers", source: "S2", quote: "signed a partnership with Metro Bank", detail: "" },
        { type: "hiring", title: "Hires head of risk", source: "S2", quote: "a quote that is not in the source at all", detail: "" },
      ],
    };
  },
});

async function collect(gen: AsyncGenerator<SourcingEvent, unknown>) {
  const events: SourcingEvent[] = [];
  for (;;) {
    const r = await gen.next();
    if (r.done) return { events, value: r.value };
    events.push(r.value);
  }
}

let db: Database;
beforeAll(async () => {
  db = await openPglite("memory://");
  await migrate(db);
  await repo.ensureUser(db);
});
afterAll(() => db.close());
const criteria = parseThesisHeuristic(thesis);

describe("live discovery", () => {
  it("plans categorised searches, dedupes, grounds facts and drops hallucinations", async () => {
    const { events, value } = await collect(discover(criteria, { runtime: runtime(provider()), llm: llm() }));
    const queries = events.filter((e) => e.type === "query");
    expect(new Set(queries.map((q) => q.type === "query" && q.category))).toContain("funding");
    expect(queries.length).toBeGreaterThanOrEqual(8);
    const names = (events.find((e) => e.type === "candidates") as { names: string[] }).names;
    expect(names).toEqual(["Acme Credit"]); // merged by website domain; the invented company is not in any source
    const startups = value as Startup[];
    expect(startups).toHaveLength(1);
    const s = startups[0];
    expect(s.fundingRounds).toHaveLength(1);
    expect(s.signals.map((x) => x.type).sort()).toEqual(["funding", "partnership"]);
    const partnership = s.signals.find((x) => x.type === "partnership")!;
    expect(partnership.quote).toBe("signed a partnership with Metro Bank for co-lending");
    expect(partnership.date).toBe(ago(9));
    expect(s.sources.find((d) => d.url.includes("acme.test"))!.type).toBe("company_post");
  });

  it("tolerates individual search failures and reports them", async () => {
    const { events } = await collect(discover(criteria, { runtime: runtime(provider(/hiring|launch/)), llm: llm() }));
    expect(events.filter((e) => e.type === "warning").length).toBeGreaterThan(0);
    expect(events.some((e) => e.type === "enriched")).toBe(true);
  });

  it("fails clearly when every search fails", async () => {
    await expect(collect(discover(criteria, { runtime: runtime(provider(/./)), llm: llm() }))).rejects.toThrow("Every search request failed");
  });

  it("handles no results without calling the model", async () => {
    let called = false;
    const quiet: LLMProvider = { name: "q", text: async () => "", json: async () => ((called = true), {}) };
    const { events, value } = await collect(discover(criteria, { runtime: runtime(provider(null, [])), llm: quiet }));
    expect(value).toEqual([]);
    expect(called).toBe(false);
    expect(events.find((e) => e.type === "candidates")).toMatchObject({ names: [] });
  });

  it("surfaces a model failure instead of inventing companies", async () => {
    const broken: LLMProvider = { name: "b", text: async () => "", json: async () => { throw new Error("OpenAI 401"); } };
    await expect(collect(discover(criteria, { runtime: runtime(provider()), llm: broken }))).rejects.toThrow("OpenAI 401");
  });

  it("skips a company when its enrichment fails", async () => {
    const flaky: LLMProvider = {
      name: "f", text: async () => "",
      json: async ({ system }) => { if (system.startsWith("List early-stage")) return { companies: [{ name: "Acme Credit" }] }; throw new Error("rate limited"); },
    };
    const { events, value } = await collect(discover(criteria, { runtime: runtime(provider()), llm: flaky }));
    expect(value).toEqual([]);
    expect(events.some((e) => e.type === "warning" && /could not be enriched/.test(e.message))).toBe(true);
  });
});

describe("live sourcing end to end", () => {
  it("saves, scores, reports counts and persists quotes", async () => {
    const t = await repo.createThesis(db, thesis, criteria, "rules");
    const { events } = await collect(runSourcing(db, t, { runtime: runtime(provider()), llm: llm() }));
    expect(events.at(-1)).toMatchObject({ type: "done", count: 1 });
    expect(events.find((e) => e.type === "counts")).toMatchObject({ discovered: 1, enriched: 1 });
    const [r] = await repo.getResults(db, t.id);
    expect(r.startup.signals.find((x) => x.type === "partnership")!.quote).toContain("Metro Bank");
    expect(r.score.independentTypes).toBe(2);
    expect(r.score.momentumSignalCount).toBe(2);
  });

  it("reports an empty result as zero companies", async () => {
    const t = await repo.createThesis(db, "Fintech in India", criteria, "rules");
    const { events } = await collect(runSourcing(db, t, { runtime: runtime(provider(null, [])), llm: llm() }));
    expect(events.at(-1)).toMatchObject({ type: "done", count: 0 });
  });
});

describe("watchlist and refresh", () => {
  it("compares snapshots and detects new signals after a re-run", async () => {
    const t = (await repo.listTheses(db))[0];
    const id = "live-acme-credit";
    const s = (await repo.getStartup(db, id))!;
    const before = snapshotOf(s, scoreStartup(s, t.criteria));
    await repo.addToWatchlist(db, id, t.id, before);
    expect((await repo.listWatchlist(db))[0].current.signalCount).toBe(before.signalCount);

    // New coverage appears: a hiring story and a product launch.
    const more: SearchResult[] = [
      ...DOCS,
      { url: "https://economictimes.indiatimes.com/acme-hires", title: "Acme Credit hires chief risk officer", publisher: "economictimes.indiatimes.com", publishedAt: ago(2),
        content: "Acme Credit has hired a chief risk officer to lead underwriting." },
    ];
    const model: LLMProvider = {
      name: "fake", text: async () => "",
      json: async (a) => {
        const base = (await llm().json(a)) as Record<string, unknown>;
        if (!a.user.includes("chief risk officer")) return base;
        const srcIndex = a.user.split("\n\n").findIndex((b) => b.includes("chief risk officer")) ;
        return { ...base, signals: [...(base.signals as object[]), { type: "senior_hire", title: "Hired a chief risk officer", source: `S${srcIndex}`, quote: "has hired a chief risk officer to lead underwriting", detail: "" }] };
      },
    };
    const out = await refreshCompany(db, id, t.criteria, { runtime: runtime(provider(null, more)), llm: model });
    expect(out.mode).toBe("live");
    const w = (await repo.listWatchlist(db))[0];
    const diff = diffSnapshots(w.previous, w.current);
    expect(diff.newHiring).toEqual(["Hired a chief risk officer"]);
    expect(diff.newFunding).toEqual([]);
    expect(diff.momentumChange).toBeGreaterThan(0);
    expect(w.current.latest?.type).toBe("senior_hire");
  });

  it("re-checks demo companies without changing their data", async () => {
    const { demoStartups } = await import("@/lib/demo");
    const t = (await repo.listTheses(db))[0];
    const snap = (await import("@/lib/watchlist")).snapshotOf;
    await repo.upsertStartup(db, demoStartups().find((d) => d.id === "demo-credflow-labs")!);
    const s = (await repo.getStartup(db, "demo-credflow-labs"))!;
    await repo.addToWatchlist(db, s.id, t.id, snap(s, scoreStartup(s, t.criteria)));
    const out = await refreshCompany(db, s.id, t.criteria, { runtime: { provider: provider(), mode: "demo", reason: "" }, llm: null });
    expect(out.mode).toBe("demo");
    expect(out.note).toMatch(/fixed/);
  });
});
