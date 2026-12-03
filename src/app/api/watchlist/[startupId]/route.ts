import { NextResponse } from "next/server";
import { handle } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { removeFromWatchlist } from "@/lib/db/repo";

export async function DELETE(_req: Request, ctx: RouteContext<"/api/watchlist/[startupId]">) {
  return handle("watchlist", 120, async () => {
    const { startupId } = await ctx.params;
    await removeFromWatchlist(await getDb(), startupId);
    return NextResponse.json({ ok: true });
  });
}
