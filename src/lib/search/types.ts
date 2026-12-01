export interface SearchResult {
  url: string;
  title: string;
  content: string;
  publisher: string;
  publishedAt: string | null;
}

/** Implement this to add a search vendor. Providers only call official search APIs. */
export interface SearchProvider {
  readonly name: string;
  readonly isDemo: boolean;
  search(query: string, opts?: { limit?: number }): Promise<SearchResult[]>;
}

export function publisherFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

export function isoDate(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t).toISOString().slice(0, 10);
}
