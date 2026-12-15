-- Nearo initial schema. Run in Supabase SQL editor.
create extension if not exists pgcrypto;

create table public.realtors (
  id uuid primary key default gen_random_uuid(),
  external_id text,
  name text not null,
  phone text not null,
  address text,
  latitude double precision,
  longitude double precision,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint realtors_phone_key unique (phone),
  constraint realtors_latitude_range check (latitude is null or (latitude between -90 and 90)),
  constraint realtors_longitude_range check (longitude is null or (longitude between -180 and 180))
);

create unique index realtors_external_id_key
  on public.realtors (external_id)
  where external_id is not null and external_id <> '';

create table public.shoots (
  id uuid primary key default gen_random_uuid(),
  client_name text,
  client_location_url text,
  client_address text,
  latitude double precision not null,
  longitude double precision not null,
  search_radius_km integer not null default 10,
  created_at timestamptz not null default now(),
  constraint shoots_latitude_range check (latitude between -90 and 90),
  constraint shoots_longitude_range check (longitude between -180 and 180),
  constraint shoots_radius_positive check (search_radius_km > 0)
);

create table public.shoot_realtor_status (
  id uuid primary key default gen_random_uuid(),
  shoot_id uuid not null references public.shoots(id) on delete cascade,
  realtor_id uuid not null references public.realtors(id) on delete cascade,
  status text not null default 'Not Contacted',
  notes text,
  updated_at timestamptz not null default now(),
  constraint shoot_realtor_status_unique unique (shoot_id, realtor_id),
  constraint shoot_realtor_status_valid check (
    status in ('Not Contacted', 'Available', 'Busy', 'Unavailable', 'No Response')
  )
);

create table public.geocode_cache (
  query text primary key,
  latitude double precision not null,
  longitude double precision not null,
  display_name text not null default '',
  created_at timestamptz not null default now()
);

create index realtors_name_idx on public.realtors (name);
create index shoots_created_at_idx on public.shoots (created_at desc);
create index shoot_realtor_status_shoot_idx on public.shoot_realtor_status (shoot_id);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger realtors_set_updated_at
  before update on public.realtors
  for each row execute function public.set_updated_at();

create trigger statuses_set_updated_at
  before update on public.shoot_realtor_status
  for each row execute function public.set_updated_at();

alter table public.realtors enable row level security;
alter table public.shoots enable row level security;
alter table public.shoot_realtor_status enable row level security;
alter table public.geocode_cache enable row level security;

create policy "authenticated manage realtors" on public.realtors
  for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated manage shoots" on public.shoots
  for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated manage status" on public.shoot_realtor_status
  for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
create policy "authenticated manage geocode cache" on public.geocode_cache
  for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null);
