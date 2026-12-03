import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle, readJson } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { addToWatchlist, getStartup, getThesis, latestThesis } from "@/lib/db/repo";
import { parseThesisHeuristic } from "@/lib/ai/thesis-heuristic";
import { scoreStartup } from "@/lib/scoring/score";
import { snapshotOf } from "@/lib/watchlist";

/** Start monitoring a company. The first snapshot is the baseline later checks are compared with. */
export async function PUT(req: Request) {
  return handle("watchlist", 120, async () => {
    const body = await readJson(req, z.object({ startupId: z.string().min(1).max(200), thesisId: z.string().uuid().nullish() }));
    const db = await getDb();
    const startup = await getStartup(db, body.startupId);
    if (!startup) throw new ApiError(404, "Startup not found.");
    const thesis = (body.thesisId ? await getThesis(db, body.thesisId) : null) ?? (await latestThesis(db));
    const criteria = thesis?.criteria ?? parseThesisHeuristic("");
    await addToWatchlist(db, startup.id, thesis?.id ?? null, snapshotOf(startup, scoreStartup(startup, criteria)));
    return NextResponse.json({ startupId: startup.id });
  });
}
