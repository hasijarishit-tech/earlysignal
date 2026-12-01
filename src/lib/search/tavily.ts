import { isoDate, publisherFromUrl, type SearchProvider, type SearchResult } from "./types";

export class TavilyProvider implements SearchProvider {
  readonly name = "tavily";
  readonly isDemo = false;
  constructor(private apiKey: string) {}

  async search(query: string, { limit = 8 } = {}): Promise<SearchResult[]> {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ query, max_results: limit, include_raw_content: true }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Tavily search failed with status ${res.status}`);
    const body = (await res.json()) as {
      results?: { url: string; title?: string; content?: string; raw_content?: string; published_date?: string }[];
    };
    return (body.results ?? [])
      .filter((r) => /^https?:\/\//i.test(r.url))
      .map((r) => ({
        url: r.url,
        title: r.title ?? r.url,
        content: [r.content, r.raw_content].filter(Boolean).join("\n").slice(0, 6000),
        publisher: publisherFromUrl(r.url),
        publishedAt: isoDate(r.published_date),
      }));
  }
}
