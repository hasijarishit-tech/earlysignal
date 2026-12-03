import { LOCAL_USER_ID } from "@/config/app";
import { scoreStartup } from "@/lib/scoring/score";
import type { Founder, FundingRound, PipelineStage, Score, ScoredStartup, Signal, SourceDoc, Startup, Thesis, ThesisCriteria } from "@/types";
import type { Snapshot } from "@/lib/watchlist";
import type { Database, Queryable, Row } from "./client";

const j = (v: unknown) => JSON.stringify(v);
const day = (v: unknown) => (v == null ? null : String(v).slice(0, 10));
const iso = (v: unknown) => (v == null ? null : new Date(v as string).toISOString());

export async function ensureUser(db: Queryable) {
  await db.query("insert into users (id, name) values ($1, $2) on conflict (id) do nothing", [LOCAL_USER_ID, "Local investor"]);
}

/* ---------- theses ---------- */

const toThesis = (r: Row): Thesis => ({
  id: r.id as string,
  name: (r.name as string | null) ?? null,
  rawText: r.raw_text as string,
  criteria: r.criteria as ThesisCriteria,
  parser: r.parser as string,
  searchProvider: r.search_provider as string | null,
  createdAt: iso(r.created_at)!,
  lastRunAt: iso(r.last_run_at),
});

export async function createThesis(db: Queryable, rawText: string, criteria: ThesisCriteria, parser: string) {
  const [r] = await db.query<Row>(
    "insert into theses (user_id, raw_text, criteria, parser) values ($1,$2,$3::jsonb,$4) returning *",
    [LOCAL_USER_ID, rawText, j(criteria), parser],
  );
  return toThesis(r);
}

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export async function getThesis(db: Queryable, id: string) {
  if (!isUuid(id)) return null;
  const [r] = await db.query<Row>("select * from theses where id = $1", [id]);
  return r ? toThesis(r) : null;
}

export async function updateThesisCriteria(db: Queryable, id: string, criteria: ThesisCriteria) {
  const [r] = await db.query<Row>("update theses set criteria = $2::jsonb where id = $1 returning *", [id, j(criteria)]);
  return r ? toThesis(r) : null;
}

/** The most recent run that found companies; empty searches do not take over the dashboard. */
export async function latestThesis(db: Queryable) {
  const [r] = await db.query<Row>("select * from theses t where last_run_at is not null and exists (select 1 from scores s where s.thesis_id = t.id) order by last_run_at desc limit 1");
  return r ? toThesis(r) : null;
}

export async function listTheses(db: Queryable, limit = 6) {
  const rows = await db.query<Row>("select * from theses where last_run_at is not null order by last_run_at desc limit $1", [limit]);
  return rows.map(toThesis);
}

export interface ThesisSummary extends Thesis {
  companies: number;
  pipeline: number;
  watchlist: number;
}

/** Every saved thesis that has been run, with how much work sits under it. */
export async function listThesisSummaries(db: Queryable): Promise<ThesisSummary[]> {
  const rows = await db.query<Row>(
    `select t.*,
       (select count(*) from scores s where s.thesis_id = t.id)::int as companies,
       (select count(*) from pipeline_entries p where p.thesis_id = t.id)::int as pipeline,
       (select count(*) from watchlist w where w.thesis_id = t.id)::int as watchlist
     from theses t where t.last_run_at is not null order by t.last_run_at desc`);
  return rows.map((r) => ({ ...toThesis(r), companies: Number(r.companies), pipeline: Number(r.pipeline), watchlist: Number(r.watchlist) }));
}

export async function renameThesis(db: Queryable, id: string, name: string | null) {
  if (!isUuid(id)) return null;
  const [r] = await db.query<Row>("update theses set name = $2 where id = $1 returning *", [id, name?.trim() || null]);
  return r ? toThesis(r) : null;
}

/* ---------- startups ---------- */

export async function upsertStartup(db: Database, s: Startup) {
  await db.transaction(async (tx) => {
    await tx.query(
      `insert into startups (id, company_name, website, description, sector, subsectors, business_model, geography, founded_year,
        headquarters, funding_stage, total_funding_usd, latest_round, latest_round_date, customer_segment, product_description,
        market_category, differentiators, competitive_landscape, open_questions, field_evidence, is_demo, discovered_at, last_updated)
       values ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18::jsonb,$19,$20::jsonb,$21::jsonb,$22,$23,$24)
       on conflict (id) do update set company_name=excluded.company_name, website=excluded.website, description=excluded.description,
        sector=excluded.sector, subsectors=excluded.subsectors, business_model=excluded.business_model, geography=excluded.geography,
        founded_year=excluded.founded_year, headquarters=excluded.headquarters, funding_stage=excluded.funding_stage,
        total_funding_usd=excluded.total_funding_usd, latest_round=excluded.latest_round, latest_round_date=excluded.latest_round_date,
        customer_segment=excluded.customer_segment, product_description=excluded.product_description,
        market_category=excluded.market_category, differentiators=excluded.differentiators,
        competitive_landscape=excluded.competitive_landscape, open_questions=excluded.open_questions,
        field_evidence=excluded.field_evidence, last_updated=excluded.last_updated`,
      [s.id, s.companyName, s.website, s.description, s.sector, j(s.subsectors), j(s.businessModel), s.geography, s.foundedYear,
       s.headquarters, s.fundingStage, s.totalFundingUsd, s.latestRound, s.latestRoundDate, s.customerSegment, s.productDescription,
       s.marketCategory, j(s.differentiators), s.competitiveLandscape, j(s.openQuestions), j(s.fieldEvidence), s.isDemo,
       s.discoveredAt, s.lastUpdated],
    );
    // Child records are replaced; pipeline entries and notes are untouched.
    for (const table of ["founders", "sources", "startup_signals", "funding_rounds", "startup_investors"])
      await tx.query(`delete from ${table} where startup_id = $1`, [s.id]);
    for (const f of s.founders)
      await tx.query(
        `insert into founders (startup_id,name,role,background,years_relevant,relevant_domains,background_tags,evidence,source_ids)
         values ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9::jsonb)`,
        [s.id, f.name, f.role, f.background, f.yearsRelevant == null ? null : Math.round(f.yearsRelevant), j(f.relevantDomains), j(f.backgroundTags), f.evidence, j(f.sourceIds)],
      );
    for (const d of s.sources)
      await tx.query(
        `insert into sources (id,startup_id,url,title,publisher,type,published_at,content,is_demo) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [d.id, s.id, d.url, d.title, d.publisher, d.type, d.publishedAt, d.content, d.isDemo],
      );
    for (const g of s.signals)
      await tx.query(
        `insert into startup_signals (id,startup_id,category,type,polarity,title,detail,signal_date,evidence,source_ids,quote)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11)`,
        [g.id, s.id, g.category, g.type, g.polarity, g.title, g.detail, g.date, g.evidence, j(g.sourceIds), g.quote ?? null],
      );
    for (const r of s.fundingRounds)
      await tx.query(
        `insert into funding_rounds (startup_id,round,amount_usd,announced_on,evidence,source_ids) values ($1,$2,$3,$4,$5,$6::jsonb)`,
        [s.id, r.round, r.amountUsd, r.date, r.evidence, j(r.sourceIds)],
      );
    for (const name of s.investors) {
      const [inv] = await tx.query<{ id: number }>(
        "insert into investors (name) values ($1) on conflict (name) do update set name = excluded.name returning id", [name]);
      await tx.query("insert into startup_investors (startup_id, investor_id) values ($1,$2) on conflict do nothing", [s.id, inv.id]);
    }
  });
}

/** Loads startups with all child records using one query per table. */
export async function getStartups(db: Queryable, ids?: string[]): Promise<Startup[]> {
  if (ids && !ids.length) return [];
  const run = (select: string, table: string, order: string) => {
    const col = table === "startups" ? "id" : "startup_id";
    const where = ids ? `where ${col} in (${ids.map((_, i) => `$${i + 1}`).join(",")})` : "";
    return db.query<Row>(`select ${select} from ${table} ${where} order by ${order}`, ids ?? []);
  };
  const base = await run("*, latest_round_date::text as latest_round_day", "startups", "company_name");
  const founders = await run("*", "founders", "id");
  const sources = await run("*, published_at::text as published_day", "sources", "length(id), id");
  const signals = await run("*, signal_date::text as day", "startup_signals", "signal_date desc nulls last, id");
  const rounds = await run("*, announced_on::text as day", "funding_rounds", "announced_on desc nulls last, id");
  const links = ids
    ? await db.query<Row>(`select si.startup_id, i.name from startup_investors si join investors i on i.id = si.investor_id where si.startup_id in (${ids.map((_, i) => `$${i + 1}`).join(",")}) order by i.name`, ids)
    : await db.query<Row>("select si.startup_id, i.name from startup_investors si join investors i on i.id = si.investor_id order by i.name");

  const group = (rows: Row[]) => {
    const m = new Map<string, Row[]>();
    for (const r of rows) {
      const k = r.startup_id as string;
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(r);
    }
    return (k: string) => m.get(k) ?? [];
  };
  const [fo, so, si, ro, li] = [founders, sources, signals, rounds, links].map(group);

  return base.map((r) => {
    const id = r.id as string;
    return {
      id,
      companyName: r.company_name,
      website: r.website,
      description: r.description,
      sector: r.sector,
      subsectors: r.subsectors,
      businessModel: r.business_model,
      geography: r.geography,
      foundedYear: r.founded_year,
      headquarters: r.headquarters,
      fundingStage: r.funding_stage,
      totalFundingUsd: r.total_funding_usd == null ? null : Number(r.total_funding_usd),
      latestRound: r.latest_round,
      latestRoundDate: day(r.latest_round_day),
      customerSegment: r.customer_segment,
      productDescription: r.product_description,
      marketCategory: r.market_category,
      differentiators: r.differentiators,
      competitiveLandscape: r.competitive_landscape,
      openQuestions: r.open_questions,
      fieldEvidence: r.field_evidence,
      isDemo: r.is_demo,
      discoveredAt: iso(r.discovered_at)!,
      lastUpdated: iso(r.last_updated)!,
      founders: fo(id).map((f) => ({
        name: f.name, role: f.role, background: f.background, yearsRelevant: f.years_relevant,
        relevantDomains: f.relevant_domains, backgroundTags: f.background_tags, evidence: f.evidence, sourceIds: f.source_ids,
      }) as Founder),
      sources: so(id).map((d) => ({
        id: d.id, url: d.url, title: d.title, publisher: d.publisher, type: d.type,
        publishedAt: day(d.published_day), content: d.content, isDemo: d.is_demo,
      }) as SourceDoc),
      signals: si(id).map((g) => ({
        id: g.id, category: g.category, type: g.type, polarity: g.polarity, title: g.title, detail: g.detail,
        date: day(g.day), evidence: g.evidence, sourceIds: g.source_ids, quote: g.quote ?? null,
      }) as Signal),
      fundingRounds: ro(id).map((x) => ({
        round: x.round, amountUsd: x.amount_usd == null ? null : Number(x.amount_usd), date: day(x.day),
        evidence: x.evidence, sourceIds: x.source_ids,
        // Investors per round are not modelled separately; show those named in the round's sources.
        investors: li(id).map((l) => l.name as string).filter((n) => so(id).some((d) => (x.source_ids as string[]).includes(d.id as string) && String(d.content).includes(n))),
      }) as FundingRound),
      investors: li(id).map((l) => l.name as string),
    } as Startup;
  });
}

export async function getStartup(db: Queryable, id: string) {
  return (await getStartups(db, [id]))[0] ?? null;
}

export async function getSource(db: Queryable, id: string) {
  const [r] = await db.query<Row>(
    "select s.*, s.published_at::text as published_day, st.company_name from sources s join startups st on st.id = s.startup_id where s.id = $1", [id]);
  return r
    ? { title: r.title as string, publisher: r.publisher as string, content: r.content as string, publishedAt: day(r.published_day),
        isDemo: r.is_demo as boolean, startupId: r.startup_id as string, companyName: r.company_name as string }
    : null;
}

/* ---------- scores ---------- */

export async function saveScores(db: Database, thesisId: string, scores: { startupId: string; score: Score }[], provider: string) {
  await db.transaction(async (tx) => {
    await tx.query("delete from scores where thesis_id = $1", [thesisId]);
    for (const { startupId, score } of scores)
      await tx.query(
        `insert into scores (thesis_id,startup_id,total,thesis_fit,momentum,confidence,result) values ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
        [thesisId, startupId, score.total, score.thesisFit, score.momentum, score.confidence, j(score)],
      );
    await tx.query("update theses set last_run_at = now(), search_provider = $2 where id = $1", [thesisId, provider]);
  });
}

export async function getPipelineMap(db: Queryable) {
  const rows = await db.query<Row>("select startup_id, stage from pipeline_entries where user_id = $1", [LOCAL_USER_ID]);
  return new Map(rows.map((r) => [r.startup_id as string, r.stage as PipelineStage]));
}

/**
 * Companies found by a thesis run, ranked. Membership comes from the scores table (a snapshot of
 * each run); scores are recalculated on read so momentum ages correctly and every page agrees.
 */
export async function getResults(db: Queryable, thesisId: string): Promise<ScoredStartup[]> {
  const thesis = await getThesis(db, thesisId);
  if (!thesis) return [];
  const rows = await db.query<Row>("select startup_id from scores where thesis_id = $1", [thesisId]);
  const startups = await getStartups(db, rows.map((r) => r.startup_id as string));
  const pipeline = await getPipelineMap(db);
  return startups
    .map((startup) => ({ startup, score: scoreStartup(startup, thesis.criteria), pipelineStage: pipeline.get(startup.id) ?? null }))
    .sort((a, b) => b.score.total - a.score.total || b.score.momentum - a.score.momentum || a.startup.id.localeCompare(b.startup.id));
}

/* ---------- pipeline & notes ---------- */

export async function saveToPipeline(db: Queryable, startupId: string, stage: PipelineStage, thesisId: string | null) {
  await db.query(
    `insert into pipeline_entries (user_id, startup_id, thesis_id, stage) values ($1,$2,$3,$4)
     on conflict (user_id, startup_id) do update set stage = excluded.stage, updated_at = now(),
       thesis_id = coalesce(excluded.thesis_id, pipeline_entries.thesis_id)`,
    [LOCAL_USER_ID, startupId, thesisId, stage],
  );
}

export async function removeFromPipeline(db: Queryable, startupId: string) {
  await db.query("delete from pipeline_entries where user_id = $1 and startup_id = $2", [LOCAL_USER_ID, startupId]);
}

export interface PipelineEntry {
  startupId: string;
  thesisId: string | null;
  stage: PipelineStage;
  updatedAt: string;
}

export async function listPipeline(db: Queryable): Promise<PipelineEntry[]> {
  const rows = await db.query<Row>("select * from pipeline_entries where user_id = $1 order by updated_at desc", [LOCAL_USER_ID]);
  return rows.map((r) => ({
    startupId: r.startup_id as string, thesisId: r.thesis_id as string | null,
    stage: r.stage as PipelineStage, updatedAt: iso(r.updated_at)!,
  }));
}

export interface Note {
  id: string;
  kind: "note" | "ai_summary";
  content: string;
  generator: string | null;
  createdAt: string;
}

const toNote = (r: Row): Note => ({
  id: r.id as string, kind: r.kind as Note["kind"], content: r.content as string,
  generator: r.generator as string | null, createdAt: iso(r.created_at)!,
});

export async function addNote(db: Queryable, startupId: string, kind: Note["kind"], content: string, generator: string | null = null) {
  const [r] = await db.query<Row>(
    "insert into research_notes (user_id, startup_id, kind, content, generator) values ($1,$2,$3,$4,$5) returning *",
    [LOCAL_USER_ID, startupId, kind, content, generator]);
  return toNote(r);
}

export async function listNotes(db: Queryable, startupId: string) {
  const rows = await db.query<Row>(
    "select * from research_notes where user_id = $1 and startup_id = $2 order by created_at desc", [LOCAL_USER_ID, startupId]);
  return rows.map(toNote);
}

/* ---------- watchlist ---------- */

export interface WatchEntry {
  id: string;
  startupId: string;
  thesisId: string | null;
  addedAt: string;
  lastCheckedAt: string;
  previous: Snapshot;
  current: Snapshot;
}

const toWatch = (r: Row): WatchEntry => ({
  id: r.id as string, startupId: r.startup_id as string, thesisId: r.thesis_id as string | null, addedAt: iso(r.added_at)!,
  lastCheckedAt: iso(r.last_checked_at)!, previous: r.previous as Snapshot, current: r.current as Snapshot,
});

export async function addToWatchlist(db: Queryable, startupId: string, thesisId: string | null, snapshot: Snapshot) {
  await db.query(
    `insert into watchlist (user_id, startup_id, thesis_id, previous, current) values ($1,$2,$3,$4::jsonb,$4::jsonb)
     on conflict (user_id, startup_id) do nothing`,
    [LOCAL_USER_ID, startupId, thesisId, j(snapshot)],
  );
}

export async function removeFromWatchlist(db: Queryable, startupId: string) {
  await db.query("delete from watchlist where user_id = $1 and startup_id = $2", [LOCAL_USER_ID, startupId]);
}

/** Moves the current snapshot to "previous" so the next comparison shows what changed since this check. */
export async function recordCheck(db: Queryable, startupId: string, snapshot: Snapshot) {
  await db.query(
    "update watchlist set previous = current, current = $3::jsonb, last_checked_at = now() where user_id = $1 and startup_id = $2",
    [LOCAL_USER_ID, startupId, j(snapshot)],
  );
}

export async function listWatchlist(db: Queryable): Promise<WatchEntry[]> {
  const rows = await db.query<Row>("select * from watchlist where user_id = $1 order by added_at desc", [LOCAL_USER_ID]);
  return rows.map(toWatch);
}

export async function getWatchedIds(db: Queryable) {
  const rows = await db.query<Row>("select startup_id from watchlist where user_id = $1", [LOCAL_USER_ID]);
  return new Set(rows.map((r) => r.startup_id as string));
}
