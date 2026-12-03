import type { LLMProvider } from "@/lib/ai/provider";
import type { Database } from "@/lib/db/client";
import { saveScores, upsertStartup } from "@/lib/db/repo";
import type { Runtime } from "@/lib/search";
import { strongFromScore } from "@/lib/scoring/buckets";
import { scoreStartup } from "@/lib/scoring/score";
import type { SourcingEvent, Thesis } from "@/types";
import { discover } from "./discovery";

/** Full run for a saved thesis: discover, enrich, persist, score. */
export async function* runSourcing(
  db: Database,
  thesis: Thesis,
  deps: { runtime: Runtime; llm: LLMProvider | null; delayMs?: number },
): AsyncGenerator<SourcingEvent> {
  const gen = discover(thesis.criteria, deps);
  let discovered = 0;
  let step = await gen.next();
  while (!step.done) {
    if (step.value.type === "candidates") discovered = step.value.names.length;
    yield step.value;
    step = await gen.next();
  }
  const startups = step.value;
  yield { type: "stage", stage: "score", message: `Scoring ${startups.length} companies against your thesis` };
  const scored = [];
  for (const s of startups) {
    await upsertStartup(db, s);
    scored.push({ startupId: s.id, score: scoreStartup(s, thesis.criteria) });
  }
  await saveScores(db, thesis.id, scored, deps.runtime.provider.name);
  yield { type: "counts", discovered, enriched: startups.length, matched: scored.filter((x) => strongFromScore(x.score)).length };
  yield { type: "done", thesisId: thesis.id, count: scored.length };
}
