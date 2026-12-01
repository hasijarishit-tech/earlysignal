import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle, readJson } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { addNote, getStartup } from "@/lib/db/repo";

export async function POST(req: Request, ctx: RouteContext<"/api/startups/[id]/notes">) {
  return handle("notes", 60, async () => {
    const { id } = await ctx.params;
    const { content } = await readJson(req, z.object({ content: z.string().trim().min(1, "Write a note first.").max(4000) }));
    const db = await getDb();
    if (!(await getStartup(db, id))) throw new ApiError(404, "Startup not found.");
    return NextResponse.json({ note: await addNote(db, id, "note", content) });
  });
}
