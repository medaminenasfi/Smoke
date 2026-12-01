create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (
    display_name is null or char_length(btrim(display_name)) between 1 and 80
  ),
  is_admin boolean not null default false,
  turbo_limit integer not null default 3 check (turbo_limit > 0),
  turbo_window_minutes integer not null default 60 check (turbo_window_minutes > 0),
  turbo_cooldown_minutes integer not null default 45 check (turbo_cooldown_minutes > 0),
  timezone text not null default 'Africa/Tunis',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (char_length(btrim(name)) between 1 and 80),
  cigarettes_per_pack integer not null default 20 check (cigarettes_per_pack > 0),
  reference_price numeric(10, 2) check (
    reference_price is null or reference_price >= 0
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  brand_id uuid references public.brands (id),
  custom_brand_name text check (
    custom_brand_name is null
    or char_length(btrim(custom_brand_name)) between 1 and 80
  ),
  cigarettes_initial integer not null default 20 check (cigarettes_initial > 0),
  cigarettes_remaining integer not null check (
    cigarettes_remaining >= 0
    and cigarettes_remaining <= cigarettes_initial
  ),
  price_paid numeric(10, 2) check (price_paid is null or price_paid >= 0),
  status text not null default 'active' check (status in ('active', 'finished')),
  purchase_date date,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint packs_brand_choice check (
    (brand_id is not null and custom_brand_name is null)
    or (brand_id is null and custom_brand_name is not null)
  ),
  constraint packs_user_id_id_key unique (user_id, id)
);

create table public.smoke_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  pack_id uuid,
  brand_id uuid references public.brands (id),
  smoked_at timestamptz not null default now(),
  source_type text not null check (source_type in ('my_pack', 'admin_brand')),
  is_turbo boolean not null default false,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  constraint smoke_logs_source_choice check (
    (source_type = 'my_pack' and pack_id is not null)
    or (source_type = 'admin_brand' and pack_id is null and brand_id is not null)
  ),
  constraint smoke_logs_user_pack_fk
    foreign key (user_id, pack_id)
    references public.packs (user_id, id)
    on delete cascade
);

create unique index smoke_logs_user_request_id_key
  on public.smoke_logs (user_id, request_id);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  brand_id uuid references public.brands (id),
  pack_id uuid,
  amount numeric(10, 2) not null check (amount > 0),
  request_id uuid not null,
  purchased_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint purchases_user_request_id_key unique (user_id, request_id),
  constraint purchases_user_id_id_key unique (user_id, id),
  constraint purchases_user_pack_fk
    foreign key (user_id, pack_id)
    references public.packs (user_id, id)
    on delete set null (pack_id)
);

create table public.wallet_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_type text not null check (entry_type in ('top_up', 'purchase')),
  amount numeric(10, 2) not null check (amount > 0),
  purchase_id uuid,
  request_id uuid,
  created_at timestamptz not null default now(),
  constraint wallet_entries_reference check (
    (entry_type = 'top_up' and purchase_id is null and request_id is not null)
    or (entry_type = 'purchase' and purchase_id is not null and request_id is null)
  ),
  constraint wallet_entries_user_purchase_fk
    foreign key (user_id, purchase_id)
    references public.purchases (user_id, id)
    on delete cascade
);

create unique index wallet_entries_user_topup_request_key
  on public.wallet_entries (user_id, request_id)
  where entry_type = 'top_up';

create unique index wallet_entries_purchase_key
  on public.wallet_entries (purchase_id)
  where entry_type = 'purchase';

create index wallet_entries_user_created_at_idx
  on public.wallet_entries (user_id, created_at desc);

create table public.coffee_timers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text check (name is null or char_length(btrim(name)) between 1 and 80),
  rule_type text not null check (rule_type in ('time', 'count')),
  rule_value integer not null check (rule_value > 0),
  baseline_smoke_count integer not null default 0 check (baseline_smoke_count >= 0),
  counted_before_pause integer not null default 0 check (counted_before_pause >= 0),
  remaining_seconds integer check (remaining_seconds is null or remaining_seconds >= 0),
  started_at timestamptz not null default now(),
  ends_at timestamptz,
  status text not null default 'active'
    check (status in ('active', 'paused', 'stopped', 'completed')),
  paused_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index one_open_timer_per_user
  on public.coffee_timers (user_id)
  where status in ('active', 'paused');

create index coffee_timers_user_status_idx
  on public.coffee_timers (user_id, status);

create table public.turbo_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  started_at timestamptz not null default now(),
  cooldown_ends_at timestamptz not null,
  cigarette_count integer not null check (cigarette_count > 0),
  created_at timestamptz not null default now()
);

create index smoke_logs_user_smoked_at_idx
  on public.smoke_logs (user_id, smoked_at desc);

create index purchases_user_purchased_at_idx
  on public.purchases (user_id, purchased_at desc);

create index turbo_events_user_cooldown_idx
  on public.turbo_events (user_id, cooldown_ends_at desc);

create index packs_active_user_created_idx
  on public.packs (user_id, created_at desc)
  where status = 'active';

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger brands_set_updated_at
before update on public.brands
for each row execute function public.set_updated_at();

create function public.validate_profile_timezone()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_timezone_names
    where name = new.timezone
  ) then
    raise exception 'Invalid IANA time zone';
  end if;
  return new;
end;
$$;

create trigger profiles_validate_timezone
before insert or update of timezone on public.profiles
for each row execute function public.validate_profile_timezone();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  insert into public.profiles (id)
  values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and is_admin
  );
$$;

alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.packs enable row level security;
alter table public.smoke_logs enable row level security;
alter table public.purchases enable row level security;
alter table public.wallet_entries enable row level security;
alter table public.coffee_timers enable row level security;
alter table public.turbo_events enable row level security;

create policy "Users read own profile"
on public.profiles for select to authenticated
using ((select auth.uid()) = id);

create policy "Users update own profile settings"
on public.profiles for update to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Authenticated users read active brands and admins read all"
on public.brands for select to authenticated
using (is_active or (select public.is_admin()));

create policy "Admins insert brands"
on public.brands for insert to authenticated
with check ((select public.is_admin()));

create policy "Admins update brands"
on public.brands for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Users read own packs"
on public.packs for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users read own smoke logs"
on public.smoke_logs for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users read own purchases"
on public.purchases for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users read own wallet entries"
on public.wallet_entries for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users read own coffee timers"
on public.coffee_timers for select to authenticated
using ((select auth.uid()) = user_id);

create policy "Users read own Turbo events"
on public.turbo_events for select to authenticated
using ((select auth.uid()) = user_id);

revoke all on table
  public.profiles,
  public.brands,
  public.packs,
  public.smoke_logs,
  public.purchases,
  public.wallet_entries,
  public.coffee_timers,
  public.turbo_events
from public, anon, authenticated;

grant usage on schema public to authenticated;

grant select on
  public.profiles,
  public.packs,
  public.smoke_logs,
  public.purchases,
  public.wallet_entries,
  public.coffee_timers,
  public.turbo_events
to authenticated;

grant select, insert, update on public.brands to authenticated;

revoke update on public.profiles from public, anon, authenticated;
grant update (
  display_name,
  timezone,
  turbo_limit,
  turbo_window_minutes,
  turbo_cooldown_minutes
) on public.profiles to authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.validate_profile_timezone() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;
