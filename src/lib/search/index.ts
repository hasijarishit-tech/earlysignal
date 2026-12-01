import "server-only";
import { MockSearchProvider } from "./mock";
import { SerperProvider } from "./serper";
import { TavilyProvider } from "./tavily";
import type { SearchProvider } from "./types";

export interface Runtime {
  provider: SearchProvider;
  mode: "live" | "demo";
  reason: string;
}

/**
 * Live discovery needs both a search key and an LLM key: without an LLM we cannot extract
 * facts reliably, so the app stays on clearly-labelled demo data.
 */
export function resolveSearch(env: NodeJS.ProcessEnv = process.env): Runtime {
  const pref = (env.SEARCH_PROVIDER || "auto").toLowerCase();
  const tavily = env.TAVILY_API_KEY?.trim();
  const serper = env.SERPER_API_KEY?.trim();
  const demo = (reason: string): Runtime => ({ provider: new MockSearchProvider(), mode: "demo", reason });

  if (pref === "demo" || pref === "mock") return demo("SEARCH_PROVIDER is set to demo.");
  const provider =
    (pref === "tavily" || pref === "auto") && tavily
      ? new TavilyProvider(tavily)
      : (pref === "serper" || pref === "auto") && serper
        ? new SerperProvider(serper)
        : null;
  if (!provider) return demo("No search API key is configured.");
  if (!env.OPENAI_API_KEY?.trim()) return demo("A search key is set, but live extraction also needs OPENAI_API_KEY.");
  return { provider, mode: "live", reason: `Live search via ${provider.name}.` };
}
