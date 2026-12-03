import { NextResponse } from "next/server";
import { getLLM } from "@/lib/ai";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import { ApiError, handle } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { getThesis, latestThesis, listWatchlist } from "@/lib/db/repo";
import { resolveSearch } from "@/lib/search";
import { refreshCompany } from "@/lib/sourcing/refresh";

export const maxDuration = 120;
const running = new Set<string>();

/** Run Research Again for one watched company. */
export async function POST(_req: Request, ctx: RouteContext<"/api/watchlist/[startupId]/refresh">) {
  return handle("watchlist-refresh", 20, async () => {
    const { startupId } = await ctx.params;
    const db = await getDb();
    const entry = (await listWatchlist(db)).find((w) => w.startupId === startupId);
    if (!entry) throw new ApiError(404, "This company is not on your watchlist.");
    if (running.has(startupId)) throw new ApiError(409, "Research is already running for this company.");
    const thesis = (entry.thesisId ? await getThesis(db, entry.thesisId) : null) ?? (await latestThesis(db));
    running.add(startupId);
    try {
      const out = await refreshCompany(db, startupId, thesis?.criteria ?? parseThesisHeuristic(""), { runtime: resolveSearch(), llm: getLLM() });
      return NextResponse.json({ mode: out.mode, note: out.note });
    } catch (e) {
      throw new ApiError(502, (e as Error).message);
    } finally {
      running.delete(startupId);
    }
  });
}
