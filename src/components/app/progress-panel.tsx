import { cn } from "@/lib/utils";
import { STEPS, type Progress } from "./use-sourcing";

export function ProgressPanel({ progress: p }: { progress: Progress }) {
  const current = STEPS.findIndex(([k]) => k === p.step);
  // One line per search category, ticked once its queries return.
  const groups = [...new Set(p.queries.map((q) => q.label))].map((label) => {
    const qs = p.queries.filter((q) => q.label === label);
    return { label, queries: qs, total: qs.reduce((a, q) => a + q.results, 0) };
  });
  return (
    <div className="rounded-lg border bg-card p-5" aria-live="polite">
      <ol className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
        {STEPS.map(([key, label], i) => (
          <li key={key} className={cn("flex items-center gap-2", i > current && "text-muted-foreground", i === current && "font-medium")}>
            <span className={cn("grid size-5 place-items-center rounded-full border text-[11px]", i < current && "border-primary bg-primary text-primary-foreground", i === current && "animate-pulse border-primary text-primary")}>
              {i < current ? "✓" : i + 1}
            </span>
            {label}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-sm font-medium">{p.message}…</p>
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <ul className="max-h-52 space-y-1.5 overflow-y-auto text-sm">
          {groups.map((g) => (
            <li key={g.label} title={g.queries.map((q) => q.query).join("\n")} className="flex justify-between gap-3">
              <span><span className="text-primary">✓</span> {g.label}</span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{g.queries.length} search{g.queries.length === 1 ? "" : "es"} · {g.total} results</span>
            </li>
          ))}
          {!groups.length && <li className="text-xs text-muted-foreground">Planning searches…</li>}
        </ul>
        <div>
          {p.candidates.length > 0 && (
            <p className="text-xs font-medium">
              {p.candidates.length} companies discovered · {p.enriched.length} enriched
              {p.counts && ` · ${p.counts.matched} match the thesis`}
            </p>
          )}
          <div className="mt-2 flex max-h-44 flex-wrap content-start gap-1.5 overflow-y-auto">
            {p.candidates.map((name) => {
              const done = p.enriched.find((e) => e.name === name);
              return (
                <span key={name} className={cn("rounded border px-2 py-0.5 text-xs", done ? "border-primary/30 bg-accent" : "text-muted-foreground")}>
                  {name}{done && <span className="text-muted-foreground"> · {done.sources} sources</span>}
                </span>
              );
            })}
          </div>
        </div>
      </div>
      {p.warnings.map((w) => <p key={w} className="mt-2 text-xs text-amber-800">{w}</p>)}
    </div>
  );
}
