import type { LLMProvider } from "@/lib/ai/provider";
import type { Database } from "@/lib/db/client";
import { saveScores, upsertStartup } from "@/lib/db/repo";
import type { Runtime } from "@/lib/search";
import { scoreStartup } from "@/lib/scoring/score";
import type { SourcingEvent, Thesis } from "@/types";
import { discover } from "./discovery";

/** Full run for a saved thesis: discover, enrich, persist, score. */
export async function* runSourcing(
  db: Database,
  thesis: Thesis,
  deps: { runtime: Runtime; llm: LLMProvider | null; delayMs?: number },
): AsyncGenerator<SourcingEvent> {
  const startups = yield* discover(thesis.criteria, deps);
  yield { type: "stage", stage: "score", message: `Scoring ${startups.length} companies against your thesis` };
  const scored = [];
  for (const s of startups) {
    await upsertStartup(db, s);
    scored.push({ startupId: s.id, score: scoreStartup(s, thesis.criteria) });
  }
  await saveScores(db, thesis.id, scored, deps.runtime.provider.name);
  yield { type: "done", thesisId: thesis.id, count: scored.length };
}
