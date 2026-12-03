"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { api } from "./api-client";

export interface ThesisRow {
  id: string;
  name: string | null;
  rawText: string;
  summary: string;
  provider: string | null;
  lastRunAt: string | null;
  companies: number;
  pipeline: number;
  watchlist: number;
}

export function ThesisCard({ t }: { t: ThesisRow }) {
  const [name, setName] = useState(t.name ?? "");
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  async function save() {
    try {
      await api(`/api/theses/${t.id}`, "PATCH", { name });
      setEditing(false);
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    }
  }
  return (
    <article className="rounded-lg border bg-card p-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          {editing ? (
            <div className="flex gap-2">
              <Input aria-label="Thesis name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="h-8 w-64" placeholder="Name this thesis" />
              <Button size="sm" onClick={save}>Save</Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
            </div>
          ) : (
            <h3 className="text-base font-semibold tracking-tight">
              {t.name ?? "Untitled thesis"}
              <button type="button" onClick={() => setEditing(true)} className="ml-2 text-xs font-normal text-primary hover:underline">Rename</button>
            </h3>
          )}
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{t.rawText}</p>
          <p className="mt-1 text-xs text-muted-foreground">{t.summary}</p>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          Last run {formatDate(t.lastRunAt)}<br />{t.provider === "demo" ? "demo corpus" : t.provider}
        </div>
      </header>
      <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{t.companies}</span> scored · <span className="font-medium text-foreground">{t.pipeline}</span> in pipeline · <span className="font-medium text-foreground">{t.watchlist}</span> watched
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm"><Link href={`/results/${t.id}`}>Results</Link></Button>
          <Button asChild size="sm" variant="outline"><Link href={`/dashboard?thesis=${t.id}`}>Dashboard</Link></Button>
          <Button asChild size="sm" variant="outline"><Link href={`/pipeline?thesis=${t.id}`}>Pipeline</Link></Button>
          <Button asChild size="sm" variant="outline"><Link href={`/watchlist?thesis=${t.id}`}>Watchlist</Link></Button>
        </div>
      </footer>
    </article>
  );
}
