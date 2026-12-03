import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, handle, readJson } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { renameThesis } from "@/lib/db/repo";

/** Give a saved thesis a name (clear it by sending an empty string). */
export async function PATCH(req: Request, ctx: RouteContext<"/api/theses/[id]">) {
  return handle("theses", 60, async () => {
    const { id } = await ctx.params;
    const { name } = await readJson(req, z.object({ name: z.string().trim().max(80) }));
    const thesis = await renameThesis(await getDb(), id, name);
    if (!thesis) throw new ApiError(404, "Thesis not found.");
    return NextResponse.json({ thesis });
  });
}
