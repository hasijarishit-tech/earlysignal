import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Bar, Cite, DemoBadge, Dot, EvidenceTag, ScoreBadge, SIGNAL_LABELS, StrengthTag, VerifiedTag, WhyNowBox } from "@/components/app/bits";
import { WatchButton } from "@/components/app/watch-button";
import { diligenceQuestions } from "@/lib/insights/diligence";
import { whyNow } from "@/lib/insights/why-now";
import { sourceStrength, verifySignal, domainOf } from "@/lib/signals/source-quality";
import { THRESHOLDS } from "@/config/scoring";
import { ResearchPanel } from "@/components/app/research-panel";
import { SaveButton } from "@/components/app/save-button";
import { NOT_AVAILABLE } from "@/config/app";
import { getDb } from "@/lib/db/client";
import { getPipelineMap, getStartup, getThesis, getWatchedIds, latestThesis, listNotes } from "@/lib/db/repo";
import { describeCriteria, formatDate, formatUsd } from "@/lib/format";
import { momentumScore } from "@/lib/scoring/momentum";
import { checkThesis } from "@/lib/scoring/thesis-match";
import { scoreStartup } from "@/lib/scoring/score";
import { toSourceRefs, type SourceRef } from "@/lib/view";
import type { ClaimField, Signal, Startup } from "@/types";

export async function generateMetadata({ params }: PageProps<"/startups/[id]">): Promise<Metadata> {
  const s = await getStartup(await getDb(), (await params).id);
  return { title: s?.companyName ?? "Company" };
}

const SECTIONS = [
  ["overview", "Company overview"], ["founders", "Founders"], ["product", "Product"], ["market", "Market"], ["model", "Business model"],
  ["funding", "Funding history"], ["investors", "Investors"], ["traction", "Traction"], ["hiring", "Hiring signals"],
  ["emerging", "Emerging signals"], ["fit", "Thesis fit"], ["rationale", "Rationale"], ["risks", "Risks"], ["diligence", "Diligence questions"], ["sources", "Sources"],
] as const;
type SectionId = (typeof SECTIONS)[number][0];

function Section({ id, children }: { id: SectionId; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 rounded-lg border bg-card p-5">
      <h2 className="mb-3 font-semibold">{SECTIONS.find(([k]) => k === id)![1]}</h2>
      {children}
    </section>
  );
}

const Missing = () => <p className="text-sm text-muted-foreground">{NOT_AVAILABLE}</p>;

function Fact({ label, value, field, startup, sources }: { label: string; value: React.ReactNode; field?: ClaimField; startup: Startup; sources: SourceRef[] }) {
  const ev = field ? startup.fieldEvidence[field] : undefined;
  return (
    <div className="grid gap-1 border-b py-2.5 text-sm last:border-0 sm:grid-cols-[10rem_1fr]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>
        {value ? (
          <>
            {value}
            {ev && <><Cite ids={ev.sourceIds} sources={sources} /> <span className="ml-1"><EvidenceTag level={ev.evidence} /></span></>}
          </>
        ) : (
          <span className="text-muted-foreground">{NOT_AVAILABLE}</span>
        )}
      </dd>
    </div>
  );
}

function Signals({ list, sources }: { list: Signal[]; sources: SourceRef[] }) {
  if (!list.length) return <Missing />;
  return (
    <ul className="space-y-3">
      {list.map((s) => (
        <li key={s.id} className="flex gap-2.5 text-sm">
          <Dot tone={s.polarity === "positive" ? "good" : "bad"} />
          <div>
            <p className="font-medium">{s.title}<Cite ids={s.sourceIds} sources={sources} /></p>
            <p className="text-muted-foreground">{s.detail}</p>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {SIGNAL_LABELS[s.type]} · {formatDate(s.date)} <EvidenceTag level={s.evidence} />
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function SignalTable({ s, analysis, sources }: { s: Startup; analysis: ReturnType<typeof momentumScore>["analysis"]; sources: SourceRef[] }) {
  const negatives = analysis.all.filter((g) => g.polarity === "negative");
  if (!analysis.clusters.length && !negatives.length) return <Missing />;
  const rows = [
    ...[...analysis.clusters].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).map((c) => ({ g: c.lead, c, key: c.key })),
    ...negatives.map((g) => ({ g, c: null, key: g.id })),
  ];
  return (
    <ul className="divide-y rounded-md border">
      {rows.map(({ g, c, key }) => {
        const v = verifySignal(g, s.sources, s.website, s.companyName);
        const src = s.sources.find((d) => d.id === g.sourceIds[0]);
        return (
          <li key={key} className="p-3 text-sm">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="w-24 shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{SIGNAL_LABELS[g.type]}</span>
              <span className="min-w-0 flex-1 basis-56 font-medium">
                {g.polarity === "negative" && <span className="mr-1 text-red-700">Risk:</span>}{g.title}<Cite ids={c?.sourceIds ?? g.sourceIds} sources={sources} />
              </span>
              <time className="text-xs tabular-nums text-muted-foreground">{formatDate(g.date)}</time>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-0 sm:pl-[6.75rem]">
              <StrengthTag level={g.strength} prefix="Evidence: " />
              <StrengthTag level={g.confidence} prefix="Confidence: " />
              <StrengthTag level={g.impact} prefix="Impact: " />
              <VerifiedTag status={v.status} label={v.label} />
              {src && <span className="text-xs text-muted-foreground">{v.domain}</span>}
              {c && c.members.length > 1 && <span className="text-xs text-muted-foreground">{c.members.length} reports · counted once</span>}
            </div>
            {(g.quote ?? g.detail) && <p className="mt-1.5 text-xs italic text-muted-foreground sm:pl-[6.75rem]">“{g.quote ?? g.detail}”</p>}
          </li>
        );
      })}
    </ul>
  );
}

const STATUS_LABEL = { match: "Match", partial: "Partial", mismatch: "Mismatch", unknown: "Unknown", unspecified: "Not specified" } as const;

export default async function StartupPage({ params, searchParams }: PageProps<"/startups/[id]">) {
  const { id } = await params;
  const { thesis: requested } = await searchParams;
  const db = await getDb();
  const s = await getStartup(db, id);
  if (!s) notFound();
  const thesis = (typeof requested === "string" ? await getThesis(db, requested) : null) ?? (await latestThesis(db));
  const score = thesis ? scoreStartup(s, thesis.criteria) : null;
  const match = thesis ? checkThesis(s, thesis.criteria) : null;
  const sources = toSourceRefs(s.sources);
  const momentum = momentumScore(s);
  const watched = (await getWatchedIds(db)).has(id);
  const strongFit = !!score && !score.cap && score.thesisFit / score.components.find((c) => c.key === "thesisFit")!.max >= 0.8;
  const why = whyNow(s, { strongFit });
  const questions = diligenceQuestions(s, score);
  const notes = await listNotes(db, id);
  const stage = (await getPipelineMap(db)).get(id) ?? null;
  const by = (...c: Signal["category"][]) => s.signals.filter((x) => c.includes(x.category));
  const fp = { startup: s, sources };

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <Link href={thesis ? `/results/${thesis.id}` : "/startups"} className="text-sm text-muted-foreground hover:text-foreground">← Back to results</Link>
      <header className="mt-3 flex flex-wrap items-start justify-between gap-6 border-b pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">{s.companyName}</h1>
            {s.isDemo && <DemoBadge />}
          </div>
          <p className="mt-1">{s.marketCategory ?? "Category not verified"}</p>
          <p className="text-sm text-muted-foreground">
            {[s.headquarters, s.geography].filter(Boolean).join(", ") || "Location unverified"} · {s.fundingStage === "Unknown" ? "Stage unknown" : s.fundingStage} · {s.foundedYear ? `Founded ${s.foundedYear}` : "Founding year unknown"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <SaveButton startupId={s.id} thesisId={thesis?.id ?? null} initial={stage} />
            <WatchButton startupId={s.id} thesisId={thesis?.id ?? null} initial={watched} />
          </div>
        </div>
        {score && (
          <div className="flex flex-wrap gap-8">
            <ScoreBadge value={score.total} label="Fit score" size="lg" />
            <ScoreBadge value={score.momentum} label="Momentum" size="lg" />
            <ScoreBadge value={score.confidence} label="Confidence" size="lg" />
          </div>
        )}
      </header>

      <WhyNowBox text={why.text} basis={why.basis} className="mt-5" />
      {score && (
        <p className="mt-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{score.momentumSignalCount} signals detected</span> · {score.independentTypes} independent signal types · {score.independentSignals} independent events · {score.verdict}
          {score.momentum >= THRESHOLDS.emergingMomentum ? " · Emerging opportunity" : ""}. Not an investment recommendation.
        </p>
      )}

      <nav aria-label="Sections" className="no-scrollbar flex gap-4 overflow-x-auto py-3 text-sm text-muted-foreground">
        {SECTIONS.map(([k, label]) => <a key={k} href={`#${k}`} className="whitespace-nowrap hover:text-foreground">{label}</a>)}
      </nav>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <Section id="overview">
            <dl>
              <Fact label="What it does" value={s.description} field="description" {...fp} />
              <Fact label="Website" value={s.website && (s.isDemo ? `${s.website} (fictional)` : <a href={s.website} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{s.website}</a>)} {...fp} />
              <Fact label="Founded" value={s.foundedYear} field="founded" {...fp} />
              <Fact label="Headquarters" value={s.headquarters} field="headquarters" {...fp} />
              <Fact label="Stage" value={s.fundingStage === "Unknown" ? null : s.fundingStage} field="stage" {...fp} />
              <Fact label="Total disclosed funding" value={s.totalFundingUsd == null ? null : formatUsd(s.totalFundingUsd)} {...fp} />
              <Fact label="Last updated" value={formatDate(s.lastUpdated)} {...fp} />
            </dl>
          </Section>
          <Section id="founders">
            {s.founders.length ? (
              <ul className="grid gap-3 sm:grid-cols-2">
                {s.founders.map((f) => (
                  <li key={f.name} className="rounded-md border p-3 text-sm">
                    <p className="font-medium">{f.name}<Cite ids={f.sourceIds} sources={sources} /></p>
                    <p className="text-xs text-muted-foreground">{f.role ?? "Role not available"}</p>
                    <p className="mt-2">{f.background ?? <span className="text-muted-foreground">Background: {NOT_AVAILABLE}</span>}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {f.yearsRelevant != null && <span>{f.yearsRelevant} years</span>}
                      <EvidenceTag level={f.evidence} />
                    </p>
                  </li>
                ))}
              </ul>
            ) : <Missing />}
          </Section>
          <Section id="product">
            <dl>
              <Fact label="Product" value={s.productDescription} field="product" {...fp} />
              <Fact label="Stated differentiators" value={s.differentiators.length > 0 && <ul>{s.differentiators.map((d) => <li key={d.text}>{d.text}<Cite ids={d.sourceIds} sources={sources} /> <EvidenceTag level={d.evidence} /></li>)}</ul>} {...fp} />
            </dl>
            {by("product").length > 0 && <div className="mt-4"><Signals list={by("product")} sources={sources} /></div>}
          </Section>
          <Section id="market">
            <dl>
              <Fact label="Category" value={s.marketCategory} field="market" {...fp} />
              <Fact label="Sector" value={[s.sector, ...s.subsectors].filter(Boolean).join(" · ")} field="market" {...fp} />
              <Fact label="Competitive landscape" value={s.competitiveLandscape} {...fp} />
            </dl>
          </Section>
          <Section id="model">
            <dl>
              <Fact label="Business model" value={s.businessModel.join(", ")} field="businessModel" {...fp} />
              <Fact label="Target customer" value={s.customerSegment} field="customer" {...fp} />
            </dl>
          </Section>
          <Section id="funding">
            {s.fundingRounds.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs text-muted-foreground">
                    <tr>{["Round", "Amount", "Date", "Investors", "Evidence"].map((h) => <th key={h} className="pb-2 pr-4 font-medium">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {s.fundingRounds.map((r, i) => (
                      <tr key={i} className="border-t">
                        <td className="py-2 pr-4 font-medium">{r.round}<Cite ids={r.sourceIds} sources={sources} /></td>
                        <td className="py-2 pr-4">{r.amountUsd == null ? "Not disclosed" : formatUsd(r.amountUsd)}</td>
                        <td className="whitespace-nowrap py-2 pr-4">{formatDate(r.date)}</td>
                        <td className="py-2 pr-4">{r.investors.join(", ") || "Not disclosed"}</td>
                        <td className="py-2"><EvidenceTag level={r.evidence} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <Missing />}
          </Section>
          <Section id="investors">
            {s.investors.length ? (
              <ul className="flex flex-wrap gap-2">
                {s.investors.map((name) => (
                  <li key={name} className="rounded-md border px-2.5 py-1 text-sm">
                    {name}<Cite ids={s.fundingRounds.filter((r) => r.investors.includes(name)).flatMap((r) => r.sourceIds)} sources={sources} />
                  </li>
                ))}
              </ul>
            ) : <Missing />}
          </Section>
          <Section id="traction"><Signals list={by("traction")} sources={sources} /></Section>
          <Section id="hiring"><Signals list={by("hiring")} sources={sources} /></Section>
          <Section id="emerging">
            <p className="mb-1 text-sm"><span className="font-semibold text-primary">Momentum Score: {momentum.score}</span> <span className="text-muted-foreground">· {momentum.summary}</span></p>
            <p className="mb-4 text-xs text-muted-foreground">Repeated reports of one event count once. Weighted by signal type, recency, evidence strength and diversity; acceleration {momentum.acceleration >= 0 ? "+" : ""}{Math.round(momentum.acceleration * 10) / 10}.</p>
            <SignalTable s={s} analysis={momentum.analysis} sources={sources} />
          </Section>
          <Section id="fit">
            {score && match && thesis ? (
              <>
                <p className="text-sm text-muted-foreground">Scored against: {describeCriteria(thesis.criteria)}</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {match.checks.filter((c) => c.status !== "unspecified").map((c) => (
                    <li key={c.criterion} className="rounded-md border px-2.5 py-1 text-xs">
                      <span className={c.status === "match" ? "font-semibold text-emerald-700" : c.status === "mismatch" ? "font-semibold text-red-700" : "font-semibold text-amber-700"}>{STATUS_LABEL[c.status]}</span> · {c.note}
                    </li>
                  ))}
                </ul>
                <ul className="mt-5 space-y-4">
                  {score.components.map((c) => (
                    <li key={c.key}>
                      <div className="flex items-center justify-between gap-3 text-sm">
                        <span className="font-semibold uppercase tracking-wide">{c.label}</span>
                        <span className="font-semibold tabular-nums">{c.points}/{c.max}</span>
                      </div>
                      <div className="mt-1"><Bar value={c.points} max={c.max} /></div>
                      <p className="mt-1.5 text-sm text-muted-foreground">{c.reasoning}<Cite ids={c.sourceIds} sources={sources} /> <EvidenceTag level={c.basis} /></p>
                    </li>
                  ))}
                </ul>
                {score.cap && <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Total capped at {score.cap.value} because the company is {score.cap.reason}.</p>}
              </>
            ) : <p className="text-sm text-muted-foreground">Run a thesis to score this company.</p>}
          </Section>
          <Section id="rationale">
            {score ? (
              <>
                <p className="text-sm leading-relaxed">{score.rationale}</p>
                <p className="mt-2 text-xs text-muted-foreground">Composed from the evidence on this page. A potential fit is not an investment recommendation.</p>
              </>
            ) : <Missing />}
          </Section>
          <Section id="risks">
            <ul className="space-y-2 text-sm">
              {score?.negativeSignals.map((n) => (
                <li key={n.text} className="flex gap-2.5"><Dot tone="bad" /><span>{n.text}<Cite ids={n.sourceIds} sources={sources} /></span></li>
              ))}
              {s.openQuestions.map((q) => (
                <li key={q} className="flex gap-2.5"><span aria-hidden className="w-2 shrink-0 text-center font-semibold text-muted-foreground">?</span>{q}</li>
              ))}
            </ul>
          </Section>
          <Section id="diligence">
            <p className="mb-3 text-sm text-muted-foreground">Generated from what is missing or risky on this page. EarlySignal does not know these answers; an investor needs to find them out.</p>
            <ol className="space-y-3 text-sm">
              {questions.map((q, i) => (
                <li key={q.question} className="flex gap-3">
                  <span className="w-5 shrink-0 tabular-nums text-muted-foreground">{i + 1}.</span>
                  <span>{q.question}<span className="block text-xs text-muted-foreground">Why: {q.reason}</span></span>
                </li>
              ))}
            </ol>
          </Section>
          <Section id="sources">
            <ol className="space-y-2 text-sm">
              {sources.map((src, i) => (
                <li key={src.id} className="flex gap-3">
                  <span className="w-6 shrink-0 tabular-nums text-muted-foreground">[{i + 1}]</span>
                  <span>
                    <a href={src.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{src.title}</a>
                    <span className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {src.url.startsWith("/") ? src.publisher : domainOf(src.url) || src.publisher} · {src.publishedAt ? formatDate(src.publishedAt) : "Undated"}
                      <StrengthTag level={sourceStrength(s.sources[i], s.website)} prefix="Source: " />
                    </span>
                  </span>
                </li>
              ))}
              {!sources.length && <li><Missing /></li>}
            </ol>
          </Section>
        </div>
        <aside className="order-first lg:sticky lg:top-20 lg:order-none">
          <ResearchPanel startupId={s.id} thesisId={thesis?.id ?? null} initial={notes} />
        </aside>
      </div>
    </main>
  );
}
