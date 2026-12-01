import { cn } from "@/lib/utils";
import { STEPS, type Progress } from "./use-sourcing";

export function ProgressPanel({ progress: p }: { progress: Progress }) {
  const current = STEPS.findIndex(([k]) => k === p.step);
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
        <ul className="max-h-48 space-y-1 overflow-y-auto text-xs text-muted-foreground">
          {p.queries.map((q) => (
            <li key={q.query} className="flex justify-between gap-3">
              <span className="truncate font-mono">{q.query}</span>
              <span className="shrink-0 tabular-nums">{q.results} results</span>
            </li>
          ))}
        </ul>
        <div>
          {p.candidates.length > 0 && <p className="text-xs font-medium">{p.candidates.length} companies discovered · {p.enriched.length} enriched</p>}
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
