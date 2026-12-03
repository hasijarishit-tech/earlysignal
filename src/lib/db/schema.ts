export const SCHEMA = `
create table if not exists users (
  id text primary key,
  name text not null,
  email text unique,
  created_at timestamptz not null default now()
);

create table if not exists theses (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references users(id) on delete cascade,
  raw_text text not null,
  criteria jsonb not null,
  parser text not null,
  search_provider text,
  created_at timestamptz not null default now(),
  last_run_at timestamptz
);

create table if not exists startups (
  id text primary key,
  company_name text not null,
  website text,
  description text,
  sector text,
  subsectors jsonb not null default '[]',
  business_model jsonb not null default '[]',
  geography text,
  founded_year integer,
  headquarters text,
  funding_stage text not null default 'Unknown',
  total_funding_usd double precision,
  latest_round text,
  latest_round_date date,
  customer_segment text,
  product_description text,
  market_category text,
  differentiators jsonb not null default '[]',
  competitive_landscape text,
  open_questions jsonb not null default '[]',
  field_evidence jsonb not null default '{}',
  is_demo boolean not null default false,
  discovered_at timestamptz not null default now(),
  last_updated timestamptz not null default now()
);

create table if not exists founders (
  id serial primary key,
  startup_id text not null references startups(id) on delete cascade,
  name text not null,
  role text,
  background text,
  years_relevant integer,
  relevant_domains jsonb not null default '[]',
  background_tags jsonb not null default '[]',
  evidence text not null,
  source_ids jsonb not null default '[]'
);

create table if not exists sources (
  id text primary key,
  startup_id text not null references startups(id) on delete cascade,
  url text not null,
  title text not null,
  publisher text not null,
  type text not null,
  published_at date,
  content text not null default '',
  is_demo boolean not null default false
);

create table if not exists startup_signals (
  id text primary key,
  startup_id text not null references startups(id) on delete cascade,
  category text not null,
  type text not null,
  polarity text not null check (polarity in ('positive','negative')),
  title text not null,
  detail text not null,
  signal_date date,
  evidence text not null check (evidence in ('verified','inference','weak','unknown')),
  source_ids jsonb not null default '[]'
);

create table if not exists funding_rounds (
  id serial primary key,
  startup_id text not null references startups(id) on delete cascade,
  round text not null,
  amount_usd double precision,
  announced_on date,
  evidence text not null,
  source_ids jsonb not null default '[]'
);

create table if not exists investors (
  id serial primary key,
  name text not null unique
);

create table if not exists startup_investors (
  startup_id text not null references startups(id) on delete cascade,
  investor_id integer not null references investors(id) on delete cascade,
  primary key (startup_id, investor_id)
);

create table if not exists pipeline_entries (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references users(id) on delete cascade,
  startup_id text not null references startups(id) on delete cascade,
  thesis_id uuid references theses(id) on delete set null,
  stage text not null check (stage in ('Discovered','Researching','Contacted','Meeting','Watching','Passed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, startup_id)
);

create table if not exists research_notes (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references users(id) on delete cascade,
  startup_id text not null references startups(id) on delete cascade,
  kind text not null check (kind in ('note','ai_summary')),
  content text not null,
  generator text,
  created_at timestamptz not null default now()
);

create table if not exists scores (
  id serial primary key,
  thesis_id uuid not null references theses(id) on delete cascade,
  startup_id text not null references startups(id) on delete cascade,
  total integer not null,
  thesis_fit integer not null,
  momentum integer not null,
  confidence integer not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  unique (thesis_id, startup_id)
);

create table if not exists watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references users(id) on delete cascade,
  startup_id text not null references startups(id) on delete cascade,
  thesis_id uuid references theses(id) on delete set null,
  added_at timestamptz not null default now(),
  last_checked_at timestamptz not null default now(),
  previous jsonb not null,
  current jsonb not null,
  unique (user_id, startup_id)
);

alter table theses add column if not exists name text;
alter table startup_signals add column if not exists quote text;

create index if not exists idx_founders_startup on founders(startup_id);
create index if not exists idx_sources_startup on sources(startup_id);
create index if not exists idx_signals_startup on startup_signals(startup_id);
create index if not exists idx_rounds_startup on funding_rounds(startup_id);
create index if not exists idx_scores_thesis on scores(thesis_id, total desc);
`;
