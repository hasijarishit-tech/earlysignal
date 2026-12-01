import { NextResponse } from "next/server";
import { z } from "zod";
import { rateLimit } from "./rate-limit";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const fail = (status: number, message: string, headers?: HeadersInit) =>
  NextResponse.json({ error: message }, { status, headers });

export async function readJson<T extends z.ZodTypeAny>(req: Request, schema: T): Promise<z.infer<T>> {
  // Requiring JSON blocks cross-site form posts, which cannot set this header without a preflight.
  if (!req.headers.get("content-type")?.includes("application/json")) throw new ApiError(415, "Send JSON.");
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new ApiError(400, "The request body is not valid JSON.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError(400, parsed.error.issues[0]?.message ?? "Invalid request.");
  return parsed.data;
}

/** Applies a per-route rate limit and converts errors into safe JSON responses. */
export async function handle(name: string, perMinute: number, fn: () => Promise<Response>) {
  // The app has no authentication, so limits are global per route. Client-supplied IPs are not trusted.
  const limit = rateLimit(name, perMinute, 60_000);
  if (!limit.ok) return fail(429, `Too many requests. Try again in ${limit.retryAfter}s.`, { "Retry-After": String(limit.retryAfter) });
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ApiError) return fail(e.status, e.message);
    console.error(`[api:${name}]`, e);
    return fail(500, "Something went wrong. Check the server logs and try again.");
  }
}
