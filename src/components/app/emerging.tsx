import Link from "next/link";
import { THRESHOLDS } from "@/config/scoring";
import { MOMENTUM } from "@/config/scoring";
import { formatDate } from "@/lib/format";
import type { CardData } from "@/lib/view";
import { Cite, DemoBadge, Dot, SIGNAL_LABELS } from "./bits";
import { startupHref } from "./startup-card";

export function EmergingSignals({ cards, thesisId, limit = 6 }: { cards: CardData[]; thesisId: string | null; limit?: number }) {
  const emerging = cards
    .filter((c) => c.momentum >= THRESHOLDS.emergingMomentum)
    .sort((a, b) => b.momentum - a.momentum || b.total - a.total)
    .slice(0, limit);
  return (
    <section>
      <div className="mb-3">
        <h2 className="text-lg font-semibold tracking-tight">Emerging Signals</h2>
        <p className="text-sm text-muted-foreground">
          Companies with momentum of {THRESHOLDS.emergingMomentum} or more, from dated signals in the last {MOMENTUM.windowDays} days.
        </p>
      </div>
      {!emerging.length ? (
        <p className="rounded-lg border border-dashed bg-card p-6 text-sm text-muted-foreground">
          No company here currently shows unusual momentum.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {emerging.map((c) => (
            <div key={c.id} className="rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Link href={startupHref(c.id, thesisId)} className="font-semibold hover:text-primary">{c.name}</Link>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    {c.isDemo && <DemoBadge />} Fit {c.total}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-semibold tabular-nums leading-none text-primary">{c.momentum}</div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Momentum</div>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                {c.momentumCount} positive signal{c.momentumCount === 1 ? "" : "s"} detected in the last {MOMENTUM.windowDays} days.
              </p>
              <ul className="mt-2 space-y-1.5 border-t pt-2 text-[13px]">
                {c.recentSignals.slice(0, 4).map((s) => (
                  <li key={s.id} className="flex gap-2">
                    <Dot tone="good" />
                    <span>
                      {s.title}<Cite ids={s.sourceIds} sources={c.sources} />
                      <span className="block text-[11px] text-muted-foreground">
                        {SIGNAL_LABELS[s.type]} · {formatDate(s.date)}{s.evidence !== "verified" && ` · ${s.evidence === "weak" ? "weak signal" : "inferred"}`}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
