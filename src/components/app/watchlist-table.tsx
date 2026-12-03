"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { SIGNAL_LABELS } from "@/config/signals";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SignalType } from "@/types";
import { api } from "./api-client";
import { DemoBadge } from "./bits";

export interface WatchRow {
  startupId: string;
  name: string;
  href: string;
  isDemo: boolean;
  lastChecked: string;
  total: number;
  momentum: number;
  scoreChange: number;
  momentumChange: number;
  latest: { title: string; date: string | null; type: SignalType } | null;
  newFunding: string[];
  newHiring: string[];
  newPartnerships: string[];
  newOther: string[];
}

const Delta = ({ v }: { v: number }) => (
  <span className={cn("tabular-nums", v > 0 && "text-emerald-700", v < 0 && "text-red-700", v === 0 && "text-muted-foreground")}>
    {v > 0 ? `+${v}` : v === 0 ? "0" : v}
  </span>
);
const New = ({ items }: { items: string[] }) =>
  items.length ? <span title={items.join("\n")} className="font-medium text-emerald-700">{items.length} new</span> : <span className="text-muted-foreground">None</span>;

export function WatchlistTable({ rows }: { rows: WatchRow[] }) {
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();

  async function rerun(id: string) {
    setBusy(id);
    try {
      const out = await api<{ note: string }>(`/api/watchlist/${encodeURIComponent(id)}/refresh`, "POST");
      toast.success("Research re-run", { description: out.note });
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  async function remove(id: string) {
    setBusy(id);
    try {
      await api(`/api/watchlist/${encodeURIComponent(id)}`, "DELETE");
      router.refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="overflow-x-auto rounded-lg border bg-card">
      <table className="w-full min-w-[64rem] text-left text-sm">
        <thead className="border-b bg-secondary/50 text-xs text-muted-foreground">
          <tr>
            {["Company", "Last checked", "Latest signal", "Fit (change)", "Momentum (change)", "New funding", "New hiring", "New partnerships", ""].map((h) => (
              <th key={h} className="px-3 py-2 font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.startupId} className="border-b align-top last:border-0">
              <td className="px-3 py-3">
                <Link href={r.href} className="font-medium hover:text-primary">{r.name}</Link>
                {r.isDemo && <span className="ml-2"><DemoBadge /></span>}
              </td>
              <td className="whitespace-nowrap px-3 py-3 text-xs">{formatDate(r.lastChecked)}</td>
              <td className="max-w-56 px-3 py-3 text-xs">
                {r.latest ? <>{r.latest.title}<span className="block text-muted-foreground">{SIGNAL_LABELS[r.latest.type]} · {formatDate(r.latest.date)}</span></> : <span className="text-muted-foreground">None found</span>}
              </td>
              <td className="px-3 py-3 tabular-nums">{r.total} <span className="text-xs">(<Delta v={r.scoreChange} />)</span></td>
              <td className="px-3 py-3 tabular-nums">{r.momentum} <span className="text-xs">(<Delta v={r.momentumChange} />)</span></td>
              <td className="px-3 py-3 text-xs"><New items={r.newFunding} /></td>
              <td className="px-3 py-3 text-xs"><New items={r.newHiring} /></td>
              <td className="px-3 py-3 text-xs"><New items={[...r.newPartnerships, ...r.newOther]} /></td>
              <td className="px-3 py-3">
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={busy === r.startupId} onClick={() => rerun(r.startupId)}>
                    {busy === r.startupId ? "Researching…" : "Run Research Again"}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy === r.startupId} onClick={() => remove(r.startupId)}>Remove</Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
