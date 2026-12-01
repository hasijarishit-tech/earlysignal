import { demoStartups } from "@/lib/demo";
import type { Startup } from "@/types";
import type { SearchProvider, SearchResult } from "./types";

const STOP = new Set(["startup", "startups", "company", "the", "and", "for", "with", "founded", "funding", "round", "after", "india", "indian", "fintech"]);
const tokens = (s: string) => s.toLowerCase().split(/[^a-z0-9&]+/).filter((t) => t.length > 2 && !STOP.has(t));

/**
 * Offline provider over the fictional demo corpus. It only answers India / fintech queries,
 * ranks documents by keyword overlap, and never invents results for other topics.
 */
export class MockSearchProvider implements SearchProvider {
  readonly name = "demo";
  readonly isDemo = true;
  constructor(private corpus: Startup[] = demoStartups()) {}

  async search(query: string, { limit = 200 } = {}): Promise<SearchResult[]> {
    if (!/fin ?tech|lending|credit|payment|insur|wealth|regtech|banking|finance|fraud|accounting/i.test(query)) return [];
    if (!/india/i.test(query) && /united states|europe|africa|latin america|middle east|southeast asia/i.test(query)) return [];
    const q = tokens(query);
    return this.corpus
      .flatMap((s) =>
        s.sources.map((d) => {
          const hay = `${d.title} ${d.content} ${s.subsectors.join(" ")}`.toLowerCase();
          return {
            score: q.filter((t) => hay.includes(t)).length,
            result: { url: d.url, title: d.title, content: d.content, publisher: d.publisher, publishedAt: d.publishedAt },
          };
        }),
      )
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((x) => x.result);
  }
}
