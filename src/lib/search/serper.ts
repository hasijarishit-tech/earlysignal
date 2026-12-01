import { isoDate, publisherFromUrl, type SearchProvider, type SearchResult } from "./types";

/** Google results via serper.dev. Returns snippets only; pages are not fetched. */
export class SerperProvider implements SearchProvider {
  readonly name = "serper";
  readonly isDemo = false;
  constructor(private apiKey: string) {}

  async search(query: string, { limit = 8 } = {}): Promise<SearchResult[]> {
    const res = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": this.apiKey },
      body: JSON.stringify({ q: query, num: limit, gl: "in" }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`Serper search failed with status ${res.status}`);
    const body = (await res.json()) as { organic?: { link: string; title?: string; snippet?: string; date?: string }[] };
    return (body.organic ?? [])
      .filter((r) => /^https?:\/\//i.test(r.link))
      .map((r) => ({
        url: r.link,
        title: r.title ?? r.link,
        content: r.snippet ?? "",
        publisher: publisherFromUrl(r.link),
        publishedAt: isoDate(r.date),
      }));
  }
}
