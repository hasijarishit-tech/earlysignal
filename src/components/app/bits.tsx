import { cn } from "@/lib/utils";
import type { SourceRef } from "@/lib/view";
import type { Evidence } from "@/types";

export function DemoBadge() {
  return (
    <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-px text-[11px] font-medium text-amber-900">
      Demo startup
    </span>
  );
}

const EVIDENCE: Record<Evidence, [string, string]> = {
  verified: ["Verified fact", "border-emerald-200 bg-emerald-50 text-emerald-800"],
  inference: ["Strong inference", "border-sky-200 bg-sky-50 text-sky-800"],
  weak: ["Weak signal", "border-amber-200 bg-amber-50 text-amber-800"],
  unknown: ["Unknown", "border-border bg-secondary text-muted-foreground"],
};

export function EvidenceTag({ level }: { level: Evidence }) {
  const [label, cls] = EVIDENCE[level];
  return <span className={cn("inline-block whitespace-nowrap rounded border px-1.5 py-px text-[11px] font-medium", cls)}>{label}</span>;
}

/** Numbered source links, matching the order of the company's source list. */
export function Cite({ ids, sources }: { ids: string[]; sources: SourceRef[] }) {
  const refs = ids
    .map((id) => ({ n: sources.findIndex((s) => s.id === id) + 1, s: sources.find((s) => s.id === id) }))
    .filter((r) => r.s)
    .slice(0, 4);
  if (!refs.length) return null;
  return (
    <span className="ml-1 inline-flex gap-0.5 align-super text-[10px] font-semibold">
      {refs.map(({ n, s }) => (
        <a key={s!.id} href={s!.url} target="_blank" rel="noopener noreferrer" title={`${s!.title} (${s!.publisher})`} className="text-primary hover:underline">
          [{n}]
        </a>
      ))}
    </span>
  );
}

export function ScoreBadge({ value, label, size = "md" }: { value: number; label: string; size?: "md" | "lg" }) {
  const tone = value >= 75 ? "text-primary" : value >= 60 ? "text-foreground" : "text-muted-foreground";
  return (
    <div className="text-right">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={cn("font-semibold tabular-nums leading-tight", tone, size === "lg" ? "text-4xl" : "text-2xl")}>
        {value}
        <span className="text-sm font-normal text-muted-foreground"> / 100</span>
      </div>
    </div>
  );
}

export function Bar({ value, max }: { value: number; max: number }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
      <div className="h-full rounded-full bg-primary" style={{ width: `${max ? Math.round((value / max) * 100) : 0}%` }} />
    </div>
  );
}

export function Dot({ tone }: { tone: "good" | "bad" }) {
  return <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", tone === "good" ? "bg-emerald-500" : "bg-red-500")} />;
}

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  );
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed bg-card px-6 py-14 text-center">
      <h3 className="font-medium">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}

export const SIGNAL_LABELS: Record<string, string> = {
  funding: "Funding", hiring: "Hiring", senior_hire: "Senior hire", partnership: "Partnership", product_launch: "Product launch",
  expansion: "Expansion", customer: "Customers", revenue: "Revenue", media: "Media", founder_activity: "Founder activity",
  regulatory: "Regulatory", risk: "Risk",
};
