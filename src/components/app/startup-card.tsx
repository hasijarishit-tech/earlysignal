import Link from "next/link";
import { Button } from "@/components/ui/button";
import { NOT_AVAILABLE } from "@/config/app";
import { formatDate } from "@/lib/format";
import type { CardData } from "@/lib/view";
import { Cite, DemoBadge, Dot, ScoreBadge, SIGNAL_LABELS, StrengthTag, WhyNowBox } from "./bits";
import { SaveButton } from "./save-button";
import { WatchButton } from "./watch-button";

export function startupHref(id: string, thesisId: string | null) {
  return `/startups/${id}${thesisId ? `?thesis=${thesisId}` : ""}`;
}

export function SignalSummary({ c }: { c: CardData }) {
  return (
    <p className="text-xs text-muted-foreground">
      <span className="font-medium text-foreground">{c.momentumCount} signal{c.momentumCount === 1 ? "" : "s"} detected</span>
      {" · "}{c.independentTypes} independent signal type{c.independentTypes === 1 ? "" : "s"}
      {c.evidence && <> · best evidence <StrengthTag level={c.evidence} /></>}
      {c.latestSignalDate && <> · latest {formatDate(c.latestSignalDate)}</>}
    </p>
  );
}

export function StartupCard({ card: c, thesisId, rank, compact = false }: { card: CardData; thesisId: string | null; rank?: number; compact?: boolean }) {
  return (
    <article className="flex flex-col rounded-lg border bg-card p-5">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {rank != null && <span className="text-xs tabular-nums text-muted-foreground">#{rank}</span>}
            <h3 className="text-lg font-semibold tracking-tight">
              <Link href={startupHref(c.id, thesisId)} className="hover:text-primary">{c.name}</Link>
            </h3>
            {c.isDemo && <DemoBadge />}
          </div>
          <p className="mt-0.5 text-sm">{c.category}</p>
          <p className="text-xs text-muted-foreground">
            {c.geography ?? "Location unverified"} · {c.stage === "Unknown" ? "Stage unknown" : c.stage} ·{" "}
            {c.foundedYear ? `Founded ${c.foundedYear}` : "Founding year unknown"}
            {c.businessModel.length ? ` · ${c.businessModel.join(", ")}` : ""}
          </p>
        </div>
        <div className="flex gap-5">
          <ScoreBadge value={c.total} label="Fit" />
          <ScoreBadge value={c.momentum} label="Momentum" />
        </div>
      </header>

      <WhyNowBox text={c.whyNow} basis={c.whyNowBasis} className="mt-3" />

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-b pb-2 text-xs text-muted-foreground">
        <span className="font-medium text-foreground">{c.verdict}</span>
        <span>Thesis match {c.thesisFit}/{c.thesisFitMax}</span>
        <span>Information confidence {c.confidence}</span>
      </div>
      <div className="mt-2"><SignalSummary c={c} /></div>

      {!compact && (
        <div className="mt-4 grid flex-1 gap-4 sm:grid-cols-2">
          <div>
            <h4 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Recent signals</h4>
            <ul className="mt-1.5 space-y-1.5 text-[13px]">
              {c.recentSignals.slice(0, 4).map((p) => (
                <li key={p.id} className="flex gap-2">
                  <Dot tone="good" />
                  <span>
                    {p.title}<Cite ids={p.sourceIds} sources={c.sources} />
                    <span className="block text-[11px] text-muted-foreground">{SIGNAL_LABELS[p.type]} · {formatDate(p.date)} · {p.strength} evidence</span>
                  </span>
                </li>
              ))}
              {!c.recentSignals.length && <li className="text-muted-foreground">No dated signals in the last 90 days.</li>}
            </ul>
          </div>
          <div>
            <h4 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Requires further diligence</h4>
            <ul className="mt-1.5 space-y-1 text-[13px]">
              {c.negatives.slice(0, 3).map((n) => (
                <li key={n.text} className="flex gap-2">
                  <Dot tone="bad" />
                  <span>{n.text}<Cite ids={n.sourceIds} sources={c.sources} /></span>
                </li>
              ))}
              {!c.negatives.length && <li className="text-muted-foreground">None recorded yet.</li>}
            </ul>
          </div>
        </div>
      )}

      <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <p className="min-w-0 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Investors: </span>
          {c.investors.length ? c.investors.join(", ") : NOT_AVAILABLE}
          <span className="ml-2">· {c.sources.length} sources</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm"><Link href={startupHref(c.id, thesisId)}>View Company</Link></Button>
          <WatchButton startupId={c.id} thesisId={thesisId} initial={c.watched} />
          <SaveButton startupId={c.id} thesisId={thesisId} initial={c.pipelineStage} />
        </div>
      </footer>
    </article>
  );
}
