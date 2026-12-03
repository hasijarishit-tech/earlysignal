import "server-only";
import { getDb } from "@/lib/db/client";
import { getPipelineMap, getStartups, getThesis, getWatchedIds, latestThesis } from "@/lib/db/repo";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import { scoreStartup } from "@/lib/scoring/score";
import type { ScoredStartup, Thesis } from "@/types";

/** Every discovered company, scored against the chosen (default: latest) thesis. */
export async function loadPortfolio(thesisId?: string): Promise<{ thesis: Thesis | null; items: ScoredStartup[]; watched: Set<string> }> {
  const db = await getDb();
  const thesis = (thesisId ? await getThesis(db, thesisId) : null) ?? (await latestThesis(db));
  const criteria = thesis?.criteria ?? parseThesisHeuristic("");
  const startups = await getStartups(db);
  const pipeline = await getPipelineMap(db);
  const items = startups
    .map((startup) => ({ startup, score: scoreStartup(startup, criteria), pipelineStage: pipeline.get(startup.id) ?? null }))
    .sort((a, b) => b.score.total - a.score.total || b.score.momentum - a.score.momentum);
  return { thesis, items, watched: await getWatchedIds(db) };
}
