import { NextResponse } from "next/server";
import { handle } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { removeFromPipeline } from "@/lib/db/repo";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/pipeline/[startupId]">) {
  return handle("pipeline", 120, async () => {
    const { startupId } = await ctx.params;
    await removeFromPipeline(await getDb(), startupId);
    return NextResponse.json({ ok: true });
  });
}
