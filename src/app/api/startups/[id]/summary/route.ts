import { NextResponse } from "next/server";
import { z } from "zod";
import { getLLM } from "@/lib/ai";
import { researchSummary } from "@/lib/ai/summary";
import { ApiError, handle, readJson } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { addNote, getStartup, getThesis, latestThesis } from "@/lib/db/repo";
import { describeCriteria } from "@/lib/format";
import { scoreStartup } from "@/lib/scoring/score";

export async function POST(req: Request, ctx: RouteContext<"/api/startups/[id]/summary">) {
  return handle("summary", 15, async () => {
    const { id } = await ctx.params;
    const { thesisId } = await readJson(req, z.object({ thesisId: z.string().uuid().nullish() }));
    const db = await getDb();
    const startup = await getStartup(db, id);
    if (!startup) throw new ApiError(404, "Startup not found.");
    const thesis = (thesisId ? await getThesis(db, thesisId) : null) ?? (await latestThesis(db));
    if (!thesis) throw new ApiError(409, "Run a thesis first.");
    // Demo companies are fictional, so their memo is assembled locally rather than sent to a model.
    const { content, generator } = await researchSummary(
      startup, scoreStartup(startup, thesis.criteria), describeCriteria(thesis.criteria), startup.isDemo ? null : getLLM());
    return NextResponse.json({ note: await addNote(db, id, "ai_summary", content, generator) });
  });
}
