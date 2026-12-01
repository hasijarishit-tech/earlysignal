# EarlySignal

**Find the startups before everyone else does.**

AI-powered startup sourcing and investment intelligence for early-stage investors, focused first on Indian fintech. Describe a thesis in plain English; EarlySignal turns it into criteria, discovers companies, builds cited profiles, scores them transparently, surfaces momentum, and tracks them in a pipeline.

This is an MVP for local, single-user use. It surfaces *potential* fits for diligence and does not give investment advice.

## Running locally

Requires Node.js 20.9 or later. No database server or API keys are needed.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000, click **Start Sourcing**, then **Find Startups**. The first page load creates the database and loads demo data.

Production build:

```bash
npm run build && npm start
```

> The app has **no authentication**, so `dev` and `start` listen only on this computer (127.0.0.1). Add authentication before exposing it to a network.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run check` | Typecheck, lint, test and build |
| `npm test` | Parser, scoring, grounding, provider and database tests |
| `npm run db:reset` | Delete the local database (stop the server first) |

## Demo mode

Without keys the app runs end to end on **22 fictional startups**. Every company, founder, investor, event, figure and source document is invented, labelled "Demo startup", and linked to an in-app demo source page. Websites use the reserved `.example` domain.

What is real in demo mode: thesis parsing (rule-based), the search interface, scoring, momentum, filtering, persistence and the pipeline. What is simulated: discovery and enrichment load structured fixtures instead of reading the web, with a short pause so progress is visible. Event dates are generated relative to the day the database is seeded; run `npm run db:reset` to refresh them. The demo corpus covers Indian fintech only, so other theses correctly return nothing.

## Environment variables

Copy `.env.example` to `.env.local` and restart. All are optional.

| Variable | Default | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | | LLM thesis parsing, live extraction, live research summaries |
| `OPENAI_MODEL` | `gpt-4.1-mini` | Model name |
| `OPENAI_BASE_URL` | OpenAI | Any OpenAI-compatible endpoint |
| `SEARCH_PROVIDER` | `auto` | `auto`, `tavily`, `serper` or `demo` |
| `TAVILY_API_KEY` / `SERPER_API_KEY` | | Search API keys |
| `DATABASE_URL` | | PostgreSQL connection string |
| `PGLITE_DIR` | `.data/pglite` | Embedded database location |
| `SEED_DEMO` | `true` | `false` starts with an empty database |

Keys are read only on the server.

## Database setup

PostgreSQL either way, with the schema applied automatically on first use ([`src/lib/db/schema.ts`](src/lib/db/schema.ts)).

- **Default:** embedded PostgreSQL ([PGlite](https://pglite.dev)) in `.data/pglite`. One server process at a time; a lock file enforces this.
- **Hosted or local Postgres / Supabase:** set `DATABASE_URL` (use `?sslmode=require` where your host needs it). On Supabase, enable row-level security or keep these tables out of the public API, because the schema does not configure it.

Tables: `users`, `theses`, `startups`, `founders`, `startup_signals`, `funding_rounds`, `investors`, `startup_investors`, `sources`, `pipeline_entries`, `research_notes`, `scores`. The schema is `create table if not exists`; there is no migration tool yet.

## AI configuration

`LLMProvider` ([`src/lib/ai/provider.ts`](src/lib/ai/provider.ts)) has two methods, `json` and `text`. Implement it and return it from `getLLM()` to change vendors.

| Task | Without a key | With a key |
| --- | --- | --- |
| Thesis parsing | Rules | LLM, validated, with rules as fallback |
| Discovery and enrichment | Demo fixtures | LLM extraction with grounding checks (needs a search key too) |
| Scoring and rationale | Deterministic | Deterministic (unchanged) |
| Research summary | Template from stored facts | LLM rewrite of those facts (demo companies always use the template) |

### Accuracy safeguards (live mode)

- Every extracted fact needs a source number and a verbatim quote; facts whose quote is not in that source are dropped.
- Founder and investor names must appear in the cited source; funding amounts must appear in the quote.
- Totals are shown only when every known round has a verified amount.
- Missing information is shown as "Not publicly available." and earns no points.
- Claims are tagged *Verified fact*, *Strong inference*, *Weak signal* or *Unknown*.

**Limits:** "Verified" means the quoted text exists in the cited page. It does not prove the page is correct or that the quote fully supports the wording. Signal titles, descriptions and classifications are model-written, two companies with the same name can be confused, and an undated event takes its source's publication date. Check sources before acting.

## Search provider configuration

`SearchProvider` ([`src/lib/search/types.ts`](src/lib/search/types.ts)) has one method, `search`. Included: `TavilyProvider` (page content), `SerperProvider` (Google snippets only, so profiles are thinner) and `MockSearchProvider`. Add a file and register it in [`src/lib/search/index.ts`](src/lib/search/index.ts).

Live mode needs **both** a search key and `OPENAI_API_KEY`. The app calls search APIs only: it does not crawl pages, log in anywhere, or bypass robots.txt, paywalls or CAPTCHAs. A live run is capped at 8 companies and uses roughly 15 search calls and 10 model calls.

> The live path is tested with simulated API responses. It has not yet been run against the real Tavily, Serper or OpenAI services.

## Scoring

| Component | Points | Basis |
| --- | --- | --- |
| Thesis fit | 25 | Focus, geography, stage, founding year, business model |
| Market attractiveness | 15 | Your assumptions per sub-sector |
| Founder-market fit | 15 | Relevant domain experience, technical co-founder |
| Traction | 15 | Cited customer, revenue and partnership signals |
| Differentiation | 10 | Stated differentiators |
| Momentum | 10 | Momentum score / 10 |
| Funding / investors | 5 | Rounds, recency, named investors |
| Information confidence | 5 | Profile completeness and source breadth |

Weights, thresholds, caps, momentum weights and market assumptions are all in [`src/config/scoring.ts`](src/config/scoring.ts). Totals are capped for companies outside the requested geography (40), sector focus (55) or in an excluded category (20), so strong momentum cannot outrank a thesis mismatch.

**Momentum (0-100)** uses dated positive signals from the last 90 days, weighted by type, recency and evidence strength. Repeats of one type count for half.

**Criteria conventions:** "founded after 2022" means 2023 or later. "Pre-Series A" means Pre-seed, Seed and Pre-Series A; Series A companies get partial stage credit. Both are editable on the results page.

## Architecture

```
Thesis text -> parser -> criteria (editable)
                           |
          discovery (SearchProvider) -> enrichment (LLMProvider + grounding, or fixtures)
                           |
                 PostgreSQL -> scoring and momentum -> results, detail, dashboard, pipeline
```

```
src/
  app/              pages and API routes (thesis/parse, sourcing, pipeline, summary, notes)
  components/app/   product UI;  components/ui/  shadcn/ui
  config/           product name, scoring configuration
  lib/ai/           LLM abstraction, parsers, enrichment, grounding, summaries
  lib/search/       search providers
  lib/sourcing/     discovery and the run pipeline (streams progress)
  lib/scoring/      thesis match, momentum, score
  lib/db/           client, schema, repository, seed
  lib/demo/         fictional data
tests/
```

Stack: Next.js (App Router), TypeScript, Tailwind CSS, shadcn/ui, PostgreSQL.

Scores are recalculated when pages load, so momentum ages correctly; the `scores` table records which companies each run found and a snapshot of their scores. API rate limits are in memory and global per route.

## Future improvements

- Authentication, multiple users and team pipelines
- Background jobs, scheduled re-runs and alerts on new signals
- More sources (company registries, funding databases, job boards, GitHub) through licensed or official APIs
- Entity resolution and deduplication across sources
- A second model pass that checks each quote supports its claim
- Configurable weights in the UI, and per-fund market assumptions
- Signal history over time to measure acceleration
- Database migrations and a shared rate limiter for deployment
