import { NOT_AVAILABLE } from "@/config/app";
import type { ThesisCriteria } from "@/types";

export function formatUsd(v: number | null | undefined): string {
  if (v == null) return NOT_AVAILABLE;
  if (v >= 1_000_000) return `$${(v / 1_000_000).toFixed(v % 1_000_000 === 0 ? 0 : 1)}M`;
  if (v >= 1_000) return `$${Math.round(v / 1_000)}K`;
  return `$${v}`;
}

export function formatDate(d: string | null | undefined): string {
  if (!d) return "Date not available";
  return new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function daysSince(d: string, now: Date = new Date()): number {
  const then = Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((today - then) / 86_400_000);
}

/** One-line description of the criteria actually used for scoring (which may have been edited). */
export function describeCriteria(c: ThesisCriteria): string {
  const parts = [
    c.geography.join(", "), c.sector.join(", "), c.subsectors.join(", "), c.stage.join(", "),
    c.founded_after ? `founded after ${c.founded_after}` : "",
    c.business_model.length ? `prefers ${c.business_model.join(", ")}` : "",
    c.excluded_categories.length ? `excludes ${c.excluded_categories.join(", ")}` : "",
  ].filter(Boolean);
  return parts.join(" · ") || "No criteria set";
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "company";
}
