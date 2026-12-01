import { APP } from "@/config/app";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import { MockSearchProvider } from "@/lib/search/mock";
import { runSourcing } from "@/lib/sourcing/pipeline";
import type { Database } from "./client";
import { createThesis, ensureUser } from "./repo";

/** On an empty database, runs the example thesis over demo data so every screen has content. */
export async function seedIfEmpty(db: Database) {
  await ensureUser(db);
  const [{ n }] = await db.query<{ n: number }>("select count(*)::int as n from theses where last_run_at is not null");
  if (n > 0 || process.env.SEED_DEMO === "false") return;
  const thesis = await createThesis(db, APP.exampleThesis, parseThesisHeuristic(APP.exampleThesis), "rules");
  const runtime = { provider: new MockSearchProvider(), mode: "demo" as const, reason: "seed" };
  for await (const _ of runSourcing(db, thesis, { runtime, llm: null })) void _;
}
