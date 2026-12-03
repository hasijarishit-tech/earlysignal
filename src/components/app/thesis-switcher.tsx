import Link from "next/link";
import { cn } from "@/lib/utils";
import type { ThesisSummary } from "@/lib/db/repo";

export function thesisLabel(t: { name: string | null; rawText: string }) {
  return t.name ?? (t.rawText.length > 48 ? `${t.rawText.slice(0, 46)}…` : t.rawText);
}

/** Scopes a page (pipeline, watchlist, dashboard) to one saved thesis, or to all of them. */
export function ThesisSwitcher({ theses, active, base, allowAll = true }: { theses: ThesisSummary[]; active: string | null; base: string; allowAll?: boolean }) {
  if (theses.length < 2) return null;
  const chip = (href: string, label: string, on: boolean, title?: string) => (
    <Link key={href} href={href} title={title} aria-current={on ? "true" : undefined} className={cn("max-w-64 truncate rounded-full border px-3 py-1 text-xs", on ? "border-primary bg-accent font-medium text-foreground" : "bg-card text-muted-foreground hover:text-foreground")}>
      {label}
    </Link>
  );
  return (
    <nav aria-label="Thesis" className="mb-5 flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">Thesis</span>
      {allowAll && chip(base, "All theses", active === null)}
      {theses.map((t) => chip(`${base}?thesis=${t.id}`, thesisLabel(t), active === t.id, t.rawText))}
    </nav>
  );
}
