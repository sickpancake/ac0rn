-- ac0rn schema. RLS is on everywhere. Only factors and benchmarks are readable by the browser (anon).
-- Python connects as the database owner and is not limited by RLS.

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,                -- Clerk user id ("demo-user" in demo mode)
  name text not null,
  business_type text not null,
  mode text not null check (mode in ('small_business', 'large_property')),
  building_id text,
  floor_area_m2 numeric not null check (floor_area_m2 > 0),
  lng double precision,
  lat double precision,
  created_at timestamptz not null default now()
);
create index on public.businesses (owner_id);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  period_start date not null,
  period_end date not null check (period_end >= period_start),
  category text not null,
  subcategory text,
  quantity numeric not null check (quantity >= 0),
  unit text not null,
  scope smallint not null check (scope in (1, 2, 3)),
  kg_co2e numeric not null,
  source text not null check (source in ('form', 'csv')),
  notes text,
  created_at timestamptz not null default now()
);
create index on public.activities (business_id, period_start);

create table public.emission_factors (
  id bigint generated always as identity primary key,
  category text not null,
  subcategory text,
  unit text not null,
  kg_co2e_per_unit numeric not null,
  scope smallint check (scope in (1, 2, 3)),
  source text not null,
  source_url text,
  year int
);

create table public.benchmarks (
  property_type text primary key,
  n int not null,
  p10 numeric, p25 numeric, median numeric not null, p75 numeric, p90 numeric,
  unit text not null default 'kg_m2',
  source text not null,
  year int
);

alter table public.businesses enable row level security;
alter table public.activities enable row level security;
alter table public.emission_factors enable row level security;
alter table public.benchmarks enable row level security;

-- Private tables: no browser access at all, even if the project auto-grants new tables.
revoke all on public.businesses, public.activities from anon, authenticated;

-- Public reference data only.
grant select on public.emission_factors, public.benchmarks to anon, authenticated;
create policy "public read factors" on public.emission_factors for select to anon, authenticated using (true);
create policy "public read benchmarks" on public.benchmarks for select to anon, authenticated using (true);
