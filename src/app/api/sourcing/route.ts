import { z } from "zod";
import { getLLM } from "@/lib/ai";
import { criteriaSchema } from "@/lib/ai/schema";
import { ApiError, handle, readJson } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { getThesis, updateThesisCriteria } from "@/lib/db/repo";
import { resolveSearch } from "@/lib/search";
import { runSourcing } from "@/lib/sourcing/pipeline";
import type { SourcingEvent } from "@/types";

export const maxDuration = 300;
const running = new Set<string>();

/** Streams newline-delimited JSON progress events while sourcing runs. */
export async function POST(req: Request) {
  return handle("sourcing", 10, async () => {
    const body = await readJson(req, z.object({ thesisId: z.string().uuid(), criteria: criteriaSchema.optional() }));
    const db = await getDb();
    let thesis = await getThesis(db, body.thesisId);
    if (!thesis) throw new ApiError(404, "Thesis not found.");
    if (running.has(thesis.id)) throw new ApiError(409, "This thesis is already being sourced.");
    if (body.criteria) thesis = (await updateThesisCriteria(db, thesis.id, body.criteria))!;

    const runtime = resolveSearch();
    const llm = getLLM();
    const current = thesis;
    running.add(current.id);
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const send = (e: SourcingEvent) => {
          try {
            controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
          } catch {
            // The client disconnected; finish the run so results are still saved.
          }
        };
        try {
          for await (const event of runSourcing(db, current, { runtime, llm, delayMs: runtime.mode === "demo" ? 220 : 0 }))
            send(event);
        } catch (e) {
          console.error("[sourcing]", e);
          send({ type: "error", message: runtime.mode === "live" ? (e as Error).message : "Sourcing failed. Check the server logs." });
        } finally {
          running.delete(current.id);
          try {
            controller.close();
          } catch {}
        }
      },
    });
    return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" } });
  });
}
