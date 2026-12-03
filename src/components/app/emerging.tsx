import Link from "next/link";
import { MOMENTUM } from "@/config/scoring";
import { formatDate } from "@/lib/format";
import { isEmerging } from "@/lib/scoring/buckets";
import type { CardData } from "@/lib/view";
import { Cite, DemoBadge, Dot, SIGNAL_LABELS, WhyNowBox } from "./bits";
import { startupHref } from "./startup-card";

/** Emerging opportunities: strong momentum from independent signals, ranked by momentum. */
export function EmergingSignals({ cards, thesisId, limit = 6, title = "Emerging Opportunities" }: { cards: CardData[]; thesisId: string | null; limit?: number; title?: string }) {
  const emerging = cards.filter(isEmerging).sort((a, b) => b.momentum - a.momentum || b.total - a.total).slice(0, limit);
  return (
    <section>
      <div className="mb-3">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        <p className="text-sm text-muted-foreground">
          Ranked by momentum: independent, dated signals from the last {MOMENTUM.windowDays} days, weighted by recency and evidence strength.
        </p>
      </div>
      {!emerging.length ? (
        <p className="rounded-lg border border-dashed bg-card p-6 text-sm text-muted-foreground">No company here currently shows unusual momentum.</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {emerging.map((c) => (
            <div key={c.id} className="flex flex-col rounded-lg border bg-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Link href={startupHref(c.id, thesisId)} className="font-semibold hover:text-primary">{c.name}</Link>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    {c.isDemo && <DemoBadge />} Fit {c.total} · {c.verdict}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-2xl font-semibold tabular-nums leading-none text-primary">{c.momentum}</div>
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Momentum</div>
                </div>
              </div>
              <WhyNowBox text={c.whyNow} basis={c.whyNowBasis} className="mt-3" />
              <p className="mt-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{c.momentumCount} signal{c.momentumCount === 1 ? "" : "s"} detected</span> · {c.independentTypes} independent signal type{c.independentTypes === 1 ? "" : "s"}
              </p>
              <ul className="mt-2 space-y-1.5 border-t pt-2 text-[13px]">
                {c.recentSignals.slice(0, 4).map((s) => (
                  <li key={s.id} className="flex gap-2">
                    <Dot tone="good" />
                    <span>
                      {s.title}<Cite ids={s.sourceIds} sources={c.sources} />
                      <span className="block text-[11px] text-muted-foreground">
                        {SIGNAL_LABELS[s.type]} · {formatDate(s.date)} · {s.strength} evidence{s.publishers > 1 ? ` · ${s.publishers} publishers` : ""}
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
