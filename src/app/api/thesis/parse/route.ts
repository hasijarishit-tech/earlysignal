import { NextResponse } from "next/server";
import { z } from "zod";
import { getLLM } from "@/lib/ai";
import { thesisTextSchema } from "@/lib/ai/schema";
import { parseThesis } from "@/lib/ai/thesis-parser";
import { handle, readJson } from "@/lib/api";
import { getDb } from "@/lib/db/client";
import { createThesis } from "@/lib/db/repo";

export async function POST(req: Request) {
  return handle("parse", 20, async () => {
    const { text } = await readJson(req, z.object({ text: thesisTextSchema }));
    const parsed = await parseThesis(text, getLLM());
    const thesis = await createThesis(await getDb(), text, parsed.criteria, parsed.parser);
    return NextResponse.json({ thesis, warning: parsed.warning ?? null });
  });
}
