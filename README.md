# EarlySignal

**Find the startups before everyone else does.**

## What EarlySignal does

EarlySignal answers one question: **which startups are becoming interesting right now that fit my investment thesis?**

It is not a keyword matcher. For each company it separates six things: thesis fit, quality signals, recent momentum, emerging signals, *why the company is interesting now*, and *what still needs to be diligenced*. The aim is to surface companies while they are becoming interesting, not only after they are obvious.

The core loop: **Thesis → Discovery → Evidence → Signals → Ranking → Research.**

It is a research aid for local, single-user use. It surfaces *potential* fits and open questions. It never says "invest": its vocabulary is *strong thesis fit*, *emerging opportunity*, *high momentum*, *requires further diligence* and *limited public information*.


## Running locally

Requires Node.js 20.9 or later. No database server or API keys are needed.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000, click **Start Sourcing**, then **Find Startups**. The first page load creates the database and loads demo data. Production build: `npm run build && npm start`.

> The app has **no authentication**, so `dev` and `start` listen only on this computer (127.0.0.1). Add authentication before exposing it to a network.

| Command | Purpose |
| --- | --- |
| `npm run check` | Typecheck, lint, test and build |
| `npm test` | All tests (parsing, queries, entity resolution, signals, momentum, grounding, live flow with scripted APIs, database) |
| `npm run db:reset` | Delete the local database (stop the server first) |

## Demo mode

Without keys the app runs end to end on **22 fictional startups**. Every company, founder, investor, event, figure and source document is invented, labelled "Demo startup", and linked to an in-app demo source page. Websites use the reserved `.example` domain.

Real in demo mode: thesis parsing (rule-based), query planning and streamed progress, scoring, signal analysis, momentum, Why Now, diligence questions, research briefs, filters, pipeline, watchlist and saved theses. Simulated: discovery and enrichment load fixtures instead of reading the web. Event dates are relative to the day the database was seeded (`npm run db:reset` refreshes them). The demo corpus covers Indian fintech only, so other theses correctly return nothing. "Run Research Again" on a demo company searches nothing; only momentum ageing changes.

## Architecture

```
Thesis text -> parser -> criteria (editable)
      |
query planner -> SearchProvider (Tavily | Serper | demo) -> candidate extraction -> entity resolution
      |
per-company searches -> LLM extraction -> grounding checks -> signals with evidence strength
      |
PostgreSQL -> signal engine (dedupe, strength) -> momentum + thesis score -> Why Now, diligence, brief
      |
results (Top Matches / Emerging / Worth Watching), company page, pipeline, watchlist, theses
```

```
src/
  app/              pages and API routes
  components/app/   product UI;  components/ui/  shadcn/ui
  config/           product name, scoring weights, signal labels/impact/source tiers
  lib/search/       providers and the query planner (queries.ts)
  lib/sourcing/     discovery, run pipeline (streams progress), per-company refresh
  lib/entity/       entity resolution and record merging
  lib/signals/      source quality, signal clustering/dedupe, verification
  lib/scoring/      thesis match, momentum, score, result buckets
  lib/insights/     Why Now, diligence questions
  lib/ai/           LLM abstraction, parsers, enrichment, grounding, research brief
  lib/db/           client, schema, repository, seed
  lib/demo/         fictional data
tests/
```

Stack: Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, PostgreSQL (embedded PGlite or `DATABASE_URL`).

Scores are recalculated when pages load, so momentum ages correctly; the `scores` table records which companies each run found. API rate limits are in memory and global per route.

## How sourcing works

1. **Parse** the thesis into editable criteria (geography, sector, subsectors, stage, founded-after, model, founder background, exclusions).
2. **Plan queries** ([`queries.ts`](src/lib/search/queries.ts)): up to 16 searches across *discovery, funding, hiring, product, partnership, founder, government* and *recent news*, worded from the thesis (sub-sector, stage, geography, year). For the MSME example: "Indian MSME lending startups 2023", "Indian fintech startup hiring credit risk", "Indian fintech MSME lending partnership bank NBFC", and so on. Nothing is hard-coded to one sector or country.
3. **Search** with the configured provider, a few queries at a time, streaming progress ("✓ Searching recent funding activity"). Individual failures are reported and skipped; if every search fails the run stops with an error.
4. **Identify candidates**: the model lists company names; a name is kept only if it literally appears in the results.
5. **Resolve entities**: variants like "ABC Technologies" / "ABC Tech Pvt Ltd" are merged only with strong evidence (same website domain; or same normalised name plus a shared founder, city or similar description) and never when something contradicts it (different site, founders or city). Uncertain pairs stay separate and are reported as possible duplicates.
6. **Enrich** each company with three targeted searches, then extract structured facts and signals.
7. **Ground** every fact (below), **score**, **rank**, and stream counts: *N discovered · N enriched · N match the thesis*.

A live run is capped at 12 companies: roughly 15 planning searches, 3 per company, and about 13 model calls.

## How grounding works

Nothing reaches the database unless it passes deterministic checks:

1. **The source exists**: it is one of the fetched documents, referenced as `S1…Sn`.
2. **The quote exists in the source** (whitespace and quote-mark tolerant, verbatim).
3. **The quote supports the claim**: it must contain wording typical of that event type (a funding claim needs raise/round/seed/series…, a partnership needs partner/collaborate/co-lend…), and share distinctive words with the signal headline. Funding amounts must appear in the quote; founder and investor names must appear in the source.
4. **The source date is recorded**; a signal's date comes from its quote or the source's publication date, and future dates are rejected.
5. **The source domain is shown** next to the claim.

Each signal then shows a quality indicator, for example **✓ Verified · High confidence**, **Partially verified** (quote found but not supporting) or **Unverified**. Unsupported claims are dropped, not displayed. Anything missing is shown as "Not publicly available."

## Signals and evidence strength

Every signal has a type (funding, hiring, senior hire, founder, product, customer, partnership, expansion, government, regulatory, media, investor, revenue, risk), title, description (the verbatim quote), date, source, **evidence strength**, **confidence** and **impact**.

- **Evidence strength** comes from the best source ([`source-quality.ts`](src/lib/signals/source-quality.ts), host lists in [`signals.ts`](src/config/signals.ts)): *High* = the company's own announcement pages, regulators and government, reputable news, wire services; *Medium* = LinkedIn, databases such as Crunchbase or Tracxn, industry press; *Low* = anything else. Weak or self-reported claims drop one level.
- **Confidence** adds strength, a known date, verified wording and corroboration by two or more publishers.
- **Impact** is a configurable judgement of commercial importance by type.
- **Deduplication**: reports of one event are clustered. Funding and investor items within 45 days are one event; other types need similar wording. Four articles about one seed round are **one** independent signal.
- A **media-coverage** signal is derived only from coverage not already evidence for another signal.

## How scoring works

| Component | Points | Basis |
| --- | --- | --- |
| Thesis fit | 25 | Focus, geography, stage, founding year, business model |
| Market attractiveness | 15 | Your assumptions per sub-sector (opinion, shown as such) |
| Founder-market fit | 15 | Relevant domain experience, technical co-founder |
| Traction | 15 | Cited customer, revenue, partnership and government signals, scaled by evidence strength |
| Differentiation | 10 | Stated differentiators (never full marks without diligence) |
| Momentum | 10 | Momentum score / 10 |
| Funding / investors | 5 | Rounds, recency, named investors |
| Information confidence | 5 | Profile completeness and source breadth |

Weights, thresholds, caps, momentum weights and market assumptions live in [`src/config/scoring.ts`](src/config/scoring.ts). Totals are capped for companies outside the requested geography (40), sector focus (55) or in an excluded category (20), so momentum cannot outrank a thesis mismatch.

**Criteria conventions:** "founded after 2022" means 2023 or later. "Pre-Series A" means Pre-seed, Seed and Pre-Series A; Series A gets partial stage credit.

## How momentum works

Momentum is 0-100 and is computed from **independent events**, not articles:

- each event contributes *type weight × recency (1.0 / 0.85 / 0.7 for ≤30 / ≤60 / ≤90 days) × evidence strength (High 1, Medium 0.7, Low 0.35)*;
- further events of the same type count for half;
- **diversity** multiplies the sum (up to ×1.36 for 4+ signal types);
- **acceleration** (events in the last 30 days versus the earlier 60) adjusts it by −8% to +24%;
- the total saturates towards 100.

So a company with one funding round, a partnership, a hiring signal and a product launch outranks one with four articles repeating the funding announcement. Cards show "**6 signals detected**" and "**4 independent signal types**".

## Results, Why Now and diligence

- **Results page**: counts (discovered, strong thesis matches, emerging opportunities, recent momentum), then **Top Matches** (ranked by fit), **Emerging Opportunities** (ranked by momentum), **Worth Watching** (strong fit, too little evidence) and a searchable table/card explorer.
- **Why Now?** is built only from verified, recent, independent signals of medium or higher strength, and states what is not disclosed. With none: "Limited recent activity was found. The company fits the thesis, but there is not enough evidence yet to establish momentum."
- **Diligence questions** (3-5 per company) are generated from what is missing or risky (revenue, customers, runway, founders, regulatory structure, differentiation, negative signals), each with the reason it was asked.
- **Research Brief**: company, one-liner, thesis fit, why now, founder / market / product assessment, traction, competitive positioning, risks, open questions and numbered sources. In live mode a model may tighten the wording; the brief falls back to the deterministic version if it invents citations. Not an investment recommendation.
- **Filters**: thesis fit, momentum, founded year, stage, funding amount, sector, subsector, geography, signal type, signal recency, evidence confidence, and "Signal in the last 30 days".
- **Watchlist**: last checked, latest signal, fit and momentum change, new funding / hiring / partnerships, and **Run Research Again** (live: re-searches and re-extracts one company; changes are measured against the previous check). No scheduled jobs yet.
- **Theses**: every run is a saved thesis you can name. Scores are per thesis; the pipeline, watchlist and dashboard can be scoped to one thesis.

## Configuration

Copy `.env.example` to `.env.local` and restart. All values are optional; keys are read only on the server.

| Variable | Default | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | | Thesis parsing, live extraction, live brief wording |
| `OPENAI_MODEL` / `OPENAI_BASE_URL` | `gpt-4.1-mini` / OpenAI | Model and any OpenAI-compatible endpoint |
| `SEARCH_PROVIDER` | `auto` | `auto`, `tavily`, `serper` or `demo` |
| `TAVILY_API_KEY` / `SERPER_API_KEY` | | Search keys; `auto` uses whichever is set |
| `DATABASE_URL` | | PostgreSQL connection string (otherwise embedded PGlite in `.data/pglite`) |
| `SEED_DEMO` | `true` | `false` starts with an empty database |

Live mode needs **a search key and `OPENAI_API_KEY`**. The app calls search APIs only: it does not crawl pages, log in, or bypass robots.txt, paywalls or CAPTCHAs. Providers implement `SearchProvider` ([`types.ts`](src/lib/search/types.ts)); LLMs implement `LLMProvider` ([`provider.ts`](src/lib/ai/provider.ts)). Tavily returns page content; Serper returns Google snippets only, so profiles are thinner.

Database tables: `users`, `theses`, `startups`, `founders`, `startup_signals`, `funding_rounds`, `investors`, `startup_investors`, `sources`, `pipeline_entries`, `research_notes`, `scores`, `watchlist`. The schema is applied on startup with `create table / add column if not exists`; there is no migration tool. On Supabase, enable row-level security or keep these tables out of the public API.

## Example

**Thesis:** "Indian fintech startups founded after 2022, pre-Series A, focused on MSME lending and credit infrastructure."

1. The thesis becomes: India · Fintech · MSME lending, Credit infrastructure · Pre-seed/Seed/Pre-Series A · founded 2023 or later.
2. 15 searches run (discovery ×4, funding ×3, hiring ×2, product, partnership, founder, government, recent ×2) with live progress.
3. Candidates are found, duplicates resolved, each company is researched, and every fact is grounded.
4. In **demo mode** this returns 22 fictional companies: 12 strong thesis matches, 6 emerging opportunities, 11 with a signal in the last 30 days. **CredFlow Labs** (demo) ranks first: fit 82, momentum 79, "4 signals detected · 4 independent signal types", and a Why Now built from its hiring, funding and partnership signals, with "revenue scale is not publicly disclosed".
5. Its diligence questions begin: current ARR and growth; own balance sheet vs NBFC licence vs service provider; revenue concentration; portfolio quality; underwriting advantage over credit bureaus.
6. **Generate Research Brief** produces a cited brief. **Watch** adds it to the watchlist, **Save to Pipeline** to the Kanban board.

## Known limitations

- **Live mode has not been run against real OpenAI, Tavily or Serper.** It is tested with scripted API responses (`tests/live-flow.test.ts`), including failures, duplicates, hallucinated names, unsupported quotes and no results. Real-world result quality, query yield, source classification and cost are unmeasured. Run it with your keys and inspect results before relying on it.
- "Verified" means the quote exists in the cited page and has wording typical of the claim. It does not prove the page is true, and it cannot catch a fluent but subtly wrong quote. Signal headlines and classifications are model-written; each is checked against its quote with word-overlap rules, not a second model.
- Source tiers use fixed host lists. Unlisted reputable sites are rated Low.
- Entity resolution is conservative by design: it will leave some true duplicates separate (and says so) rather than merge wrongly.
- Search snippets are short, and undated events take the source's publication date.
- Signal impact, market attractiveness and momentum weights are judgement calls, not fitted to outcomes.
- A company belongs to one pipeline entry; theses scope the view rather than keeping separate boards per thesis. The watchlist is manual (no scheduler).
- No authentication, single user, in-memory rate limiting; the embedded database allows one server process.

## Future roadmap

- Authentication, multiple users and team pipelines
- Scheduled monitoring and alerts built on the watchlist's snapshots
- Licensed or official sources: company registries, funding databases, job boards, GitHub
- A second model pass to check each quote entails its claim; calibration of weights against real outcomes
- Signal history over time for true acceleration
- Per-thesis pipelines, configurable weights and market assumptions in the UI
- Database migrations and a shared rate limiter for deployment
