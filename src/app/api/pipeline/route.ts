import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle, readJson } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { getStartup, getThesis, saveToPipeline } from "@/lib/db/repo";
import { PIPELINE_STAGES } from "@/types";

/** Save a startup to the pipeline, or move it to another stage. */
export async function PUT(req: Request) {
  return handle("pipeline", 120, async () => {
    const body = await readJson(req, z.object({
      startupId: z.string().min(1).max(200),
      stage: z.enum(PIPELINE_STAGES).default("Discovered"),
      thesisId: z.string().uuid().nullish(),
    }));
    const db = await getDb();
    if (!(await getStartup(db, body.startupId))) throw new ApiError(404, "Startup not found.");
    const thesis = body.thesisId ? await getThesis(db, body.thesisId) : null;
    await saveToPipeline(db, body.startupId, body.stage, thesis?.id ?? null);
    return NextResponse.json({ startupId: body.startupId, stage: body.stage });
  });
}
