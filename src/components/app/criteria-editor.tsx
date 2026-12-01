"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { BUSINESS_MODELS, STAGES, SUBSECTORS, type ThesisCriteria } from "@/types";

type ListKey = Exclude<keyof ThesisCriteria, "founded_after">;

const FIELDS: { key: ListKey; label: string; suggestions: readonly string[] }[] = [
  { key: "geography", label: "Geography", suggestions: ["India"] },
  { key: "sector", label: "Sector", suggestions: ["Fintech"] },
  { key: "subsectors", label: "Subsectors", suggestions: SUBSECTORS },
  { key: "stage", label: "Stage", suggestions: STAGES.filter((s) => s !== "Unknown") },
  { key: "business_model", label: "Business model (preferred)", suggestions: BUSINESS_MODELS },
  { key: "preferred_founder_background", label: "Founder background", suggestions: ["Relevant domain experience", "Banking", "Technical", "Operator", "Repeat founder"] },
  { key: "excluded_categories", label: "Excluded categories", suggestions: ["Consumer lending", "Payments", "Crypto", "B2C"] },
];

function ChipField({ label, values, suggestions, editable, onChange }: {
  label: string; values: string[]; suggestions: readonly string[]; editable: boolean; onChange: (v: string[]) => void;
}) {
  const [draft, setDraft] = useState("");
  const add = (raw: string) => {
    const v = raw.trim().slice(0, 80);
    if (v && !values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]);
    setDraft("");
  };
  const listId = `suggest-${label.replace(/\W+/g, "-")}`;
  return (
    <div>
      <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {values.map((v) => (
          <span key={v} className="inline-flex items-center gap-1 rounded-md border bg-accent px-2 py-0.5 text-xs font-medium">
            {v}
            {editable && (
              <button type="button" aria-label={`Remove ${v}`} className="text-muted-foreground hover:text-foreground" onClick={() => onChange(values.filter((x) => x !== v))}>×</button>
            )}
          </span>
        ))}
        {!values.length && <span className="text-xs text-muted-foreground">Any</span>}
      </div>
      {editable && (
        <>
          <Input
            list={listId}
            aria-label={`Add ${label}`}
            placeholder="Add and press Enter"
            value={draft}
            onChange={(e) => {
              const v = e.target.value;
              // Picking a suggestion adds it immediately.
              if (suggestions.includes(v)) add(v);
              else setDraft(v);
            }}
            onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add(draft))}
            onBlur={() => add(draft)}
            className="mt-1.5 h-7 text-xs"
          />
          <datalist id={listId}>{suggestions.map((s) => <option key={s} value={s} />)}</datalist>
        </>
      )}
    </div>
  );
}

export function CriteriaEditor({ criteria, onChange, className }: {
  criteria: ThesisCriteria; onChange?: (c: ThesisCriteria) => void; className?: string;
}) {
  const editable = !!onChange;
  return (
    <div className={cn("grid gap-4", className)}>
      {FIELDS.map((f) => (
        <ChipField key={f.key} label={f.label} suggestions={f.suggestions} editable={editable} values={criteria[f.key]} onChange={(v) => onChange?.({ ...criteria, [f.key]: v })} />
      ))}
      <div>
        <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Founded after</div>
        {editable ? (
          <Input
            type="number" min={1990} max={2100} aria-label="Founded after year" placeholder="Any year"
            value={criteria.founded_after ?? ""}
            onChange={(e) => onChange?.({ ...criteria, founded_after: e.target.value ? Number(e.target.value) : null })}
            className="mt-1.5 h-7 text-xs"
          />
        ) : (
          <div className="mt-1.5 text-xs font-medium">{criteria.founded_after ?? <span className="font-normal text-muted-foreground">Any</span>}</div>
        )}
        {criteria.founded_after != null && <p className="mt-1 text-[11px] text-muted-foreground">Means founded in {criteria.founded_after + 1} or later.</p>}
      </div>
    </div>
  );
}
