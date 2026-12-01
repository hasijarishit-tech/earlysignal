/** The live path with a fake search API and a fake model that tries to hallucinate. */
import { describe, expect, it, vi } from "vitest";
import { findQuote, mentions, supportsAmount } from "@/lib/ai/grounding";
import { enrichStartup } from "@/lib/ai/enrichment";
import { resolveSearch } from "@/lib/search";
import { SerperProvider } from "@/lib/search/serper";
import { TavilyProvider } from "@/lib/search/tavily";
import type { LLMProvider } from "@/lib/ai/provider";

const doc = {
  url: "https://news.test/acme", title: "Acme Credit raises seed", publisher: "news.test", publishedAt: "2026-05-01",
  content: "Acme Credit, founded in 2024, raised $1.5 million in a seed round from Alpha Fund. Asha Das previously led SME lending for 6 years.",
};

describe("grounding", () => {
  it("checks quotes, names and amounts", () => {
    expect(findQuote(doc.content, "raised $1.5 million in a seed round")).toBe(true);
    expect(findQuote(doc.content, "raised $15 million")).toBe(false);
    expect(mentions(doc.content, "Alpha Fund")).toBe(true);
    expect(mentions(doc.content, "Alph")).toBe(false);
    expect(supportsAmount("raised $1.5 million", 1_500_000)).toBe(true);
    expect(supportsAmount("raised $1.5 million", 15_000_000)).toBe(false);
  });
  it("drops every unsupported claim from model output", async () => {
    const llm: LLMProvider = {
      name: "fake", text: async () => "",
      json: async () => ({
        founded_year: { value: "2024", source: "S1", quote: "founded in 2024" },
        headquarters: { value: "Mumbai", source: "S1", quote: "headquartered in Mumbai" },
        customer: { value: "Banks", source: "S9", quote: "founded in 2024" },
        stage: { value: "Seed", source: "S1", quote: "in a seed round" },
        website: "https://invented.test", subsectors: ["MSME lending", "Made up"], business_model: ["B2B"],
        founders: [
          { name: "Asha Das", background: "Led SME lending", years_relevant: 6, relevant_domains: ["MSME lending"], source: "S1", quote: "Asha Das previously led SME lending for 6 years" },
          { name: "Ghost Person", source: "S1", quote: "founded in 2024" },
        ],
        funding_rounds: [
          { round: "Seed", amount_usd: 1500000, investors: ["Alpha Fund", "Invented Capital"], source: "S1", quote: "raised $1.5 million in a seed round from Alpha Fund" },
          { round: "Series A", amount_usd: 20000000, investors: [], source: "S1", quote: "raised a $20 million Series A" },
        ],
        signals: [{ type: "revenue", title: "ARR", detail: "x", source: "S1", quote: "crossed $2 million in revenue" }],
      }),
    };
    const s = (await enrichStartup("Acme Credit", [doc], llm))!;
    expect(s.foundedYear).toBe(2024);
    expect(s.headquarters).toBeNull();
    expect(s.customerSegment).toBeNull();
    expect(s.website).toBeNull();
    expect(s.subsectors).toEqual(["MSME lending"]);
    expect(s.founders.map((f) => f.name)).toEqual(["Asha Das"]);
    expect(s.fundingRounds).toHaveLength(1);
    expect(s.investors).toEqual(["Alpha Fund"]);
    expect(s.totalFundingUsd).toBe(1_500_000);
    expect(s.signals.map((x) => x.type)).toEqual(["funding"]);
    expect(s.signals[0].date).toBe("2026-05-01");
  });
  it("skips companies with no source naming them", async () => {
    expect(await enrichStartup("Other Co", [doc], { name: "x", json: async () => ({}), text: async () => "" })).toBeNull();
  });
});

describe("search providers", () => {
  const env = (e: Record<string, string>) => e as unknown as NodeJS.ProcessEnv;
  it("chooses a provider and falls back to demo mode", () => {
    expect(resolveSearch(env({})).mode).toBe("demo");
    expect(resolveSearch(env({ TAVILY_API_KEY: "t" })).mode).toBe("demo");
    expect(resolveSearch(env({ TAVILY_API_KEY: "t", OPENAI_API_KEY: "o" })).provider.name).toBe("tavily");
    expect(resolveSearch(env({ SERPER_API_KEY: "s", OPENAI_API_KEY: "o" })).provider.name).toBe("serper");
    expect(resolveSearch(env({ SEARCH_PROVIDER: "demo", SERPER_API_KEY: "s", OPENAI_API_KEY: "o" })).mode).toBe("demo");
  });
  it("normalises API responses and drops non-http links", async () => {
    const reply = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body)));
    vi.stubGlobal("fetch", reply({ results: [{ url: "https://www.a.test/x", title: "A", content: "c" }, { url: "javascript:alert(1)" }] }));
    expect(await new TavilyProvider("k").search("q")).toMatchObject([{ publisher: "a.test" }]);
    vi.stubGlobal("fetch", reply({ organic: [{ link: "https://b.test", snippet: "s" }] }));
    expect(await new SerperProvider("k").search("q")).toMatchObject([{ content: "s" }]);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 401 })));
    await expect(new SerperProvider("k").search("q")).rejects.toThrow("401");
    vi.unstubAllGlobals();
  });
});
