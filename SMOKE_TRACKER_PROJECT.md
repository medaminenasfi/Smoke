# Smoke Tracker

## 1. Product Overview

Smoke Tracker is a cross-platform application that helps a user record cigarettes, track purchased packs and money, monitor coffee mode intervals, and receive warnings when smoking too quickly.

Use Supabase for authentication, database, and Row Level Security (RLS). Choose the client platform before implementation: a React PWA is the fastest and cheapest way to validate the product, while Expo React Native is the better choice if Coffee Mode and Turbo alerts must fire reliably while the app is closed. A PWA cannot guarantee that behavior, especially on iPhone.

## 2. MVP Goals

- Register and log in with email and password.
- Record a cigarette with one action.
- Choose a user's own pack or a shared admin-managed brand.
- Decrease the selected pack remaining count atomically.
- Display today's cigarette count and time since the last cigarette.
- Buy a pack and save the purchase amount.
- View basic daily, weekly, monthly, and total statistics.
- Run configurable Coffee Mode timers.
- Run configurable Turbo Mode rules.
- Manage a shared brand catalog through an admin role.

## 3. Technology Stack

### Frontend

Shared choices:

- React and TypeScript
- React Query for server state
- Zustand or equivalent for temporary UI state
- Tailwind CSS or another consistent styling system
- Supabase JavaScript client
- Recharts or an accessible equivalent for charts

Choose one client platform before implementation:

- **PWA:** Vite, React Router, PWA plugin, browser notifications/Web Push where supported.
- **Expo:** Expo React Native, Expo Router, and Expo Notifications for scheduled local notifications.

### Backend

- Supabase Auth
- Supabase PostgreSQL
- PostgreSQL Row Level Security
- Supabase RPC functions and database triggers
- Supabase Edge Functions if scheduled or external work is needed

### Infrastructure

- Vercel or Netlify for the PWA, or Expo/EAS tooling for native builds and APK distribution
- Supabase for database and authentication
- GitHub for source control
- GitHub Actions for linting and builds

## 4. Architecture

```text
+-------------------------+       HTTPS       +---------------------------+
| React PWA or Expo app   | <--------------> | Supabase                  |
|                         |                  |                           |
| Pages and components    |                  | Auth                      |
| Zustand / React Query   |                  | PostgreSQL                |
| Supabase JS client      |                  | Row Level Security        |
| Local notifications     |                  | RPC / database functions  |
+-----------+-------------+                  +-------------+-------------+
            |                                              |
            v                                              v
+-------------------------+                  +---------------------------+
| Device storage / cache  |                  | Scheduled jobs / Edge     |
| PWA or native assets    |                  | functions when required   |
+-------------------------+                  +---------------------------+
```

For MVP operations, the frontend calls Supabase directly. PostgreSQL RLS is the primary authorization mechanism. Sensitive operations that require an atomic update or privileged validation use database RPC functions rather than separate frontend API endpoints.

## 5. Frontend Architecture

### 5.1 Recommended Folder Structure

```text
src/
  app/
    App.tsx
    router.tsx
    providers.tsx
  assets/
  components/
    common/
      AppButton.tsx
      AppModal.tsx
      EmptyState.tsx
      LoadingState.tsx
    layout/
      AppShell.tsx
      BottomNavigation.tsx
    smoke/
      SmokeButton.tsx
      SmokeSourcePicker.tsx
      PackPicker.tsx
    packs/
      PackCard.tsx
      BuyPackForm.tsx
    stats/
      PeriodSummary.tsx
      DailyChart.tsx
      HourlyChart.tsx
    timers/
      CoffeeTimer.tsx
      TurboStatus.tsx
    admin/
      BrandForm.tsx
      BrandTable.tsx
  features/
    auth/
      authStore.ts
      useAuth.ts
      LoginPage.tsx
      SignupPage.tsx
    smoke/
      smokeService.ts
      smokeQueries.ts
      smokeStore.ts
    packs/
      packService.ts
      packQueries.ts
    purchases/
      purchaseService.ts
    stats/
      statsService.ts
      statsQueries.ts
    timers/
      coffeeTimer.ts
      turboService.ts
      timerStore.ts
    brands/
      brandService.ts
    admin/
      adminService.ts
  hooks/
  lib/
    supabase.ts
    formatters.ts
    date.ts
  notifications/
    browserNotifications.ts
  types/
    database.ts
    domain.ts
  styles/
  main.tsx
```

### 5.2 State Design

- **React Query:** server data such as profiles, packs, brands, logs, purchases, and statistics.
- **Zustand:** temporary UI state such as the active mode, source picker state, timer state, and selected pack.
- **Supabase session:** authentication state.
- **Local Storage:** non-sensitive preferences and PWA settings.
- **IndexedDB:** optional local smoke queue for offline support.

Server data should not be duplicated as mutable application state. Queries must invalidate or optimistically update affected records after an action.

### 5.3 Main Pages

#### Public

- `/login`
- `/signup`

#### Protected

- `/`
- `/packs`
- `/packs/buy`
- `/stats`
- `/coffee`
- `/turbo`
- `/settings`
- `/admin/brands`

### 5.4 Core Smoke Flow

1. User opens the main screen.
2. User taps **I smoked**.
3. A source picker opens:
   - My pack
   - Shared admin brand
4. The user confirms the source.
5. Frontend calls `log_cigarette` through Supabase RPC.
6. RPC:
   - verifies the authenticated user;
   - verifies ownership of a personal pack;
   - verifies that the pack is active;
   - decrements remaining cigarettes atomically;
   - inserts the smoke log;
   - marks the pack finished if it reaches zero;
   - evaluates Turbo Mode;
   - returns the updated pack and log.
7. Frontend invalidates relevant queries.
8. UI updates today's count and time since the last cigarette.
9. If the pack is finished, show a buy-prompt dialog.

If the selected source is only an admin brand and no personal pack exists, the app must create or select a tracking pack according to a single clear product rule. Recommended MVP rule: selecting an admin brand creates or opens an active tracking pack with the brand's configured cigarette count, but does not create a purchase.

### 5.5 Pack Flow

A personal pack stores the brand, paid price, initial quantity, remaining count, status, purchase date, and creation date.

Buying a pack:

1. Select brand.
2. Enter paid price.
3. Confirm.
4. RPC creates a purchase and new active pack.
5. Existing active pack is not automatically closed unless the product explicitly allows switching to a new pack.
6. Show the new pack in the pack list.

Logging from **My pack** consumes one cigarette from the selected personal pack. Logging directly from an **Admin brand** records the brand and time but does not create or consume a personal pack; this keeps the two source types explicit and avoids invisible inventory.

### 5.6 Money Tracking

The MVP includes a wallet ledger because users need to add money and see what remains to spend. A top-up is a positive ledger entry; buying a pack adds a purchase and an equal negative ledger entry in the same transaction. The balance is the sum of ledger entries. Reject a purchase if it would make the balance negative, and serialize balance checks per user to prevent concurrent purchases from overspending.

The frontend should calculate:

- spent today;
- spent this week;
- spent this month;
- spent total;
- cost per cigarette;
- average spending per day.

Do not calculate financial totals only in the browser. Supabase views or RPC functions should provide server-consistent totals. Wallet top-ups are not spending; report wallet balance separately from purchase spending.

### 5.7 Coffee Mode

Coffee Mode supports two rule types:

- time interval: alert after a selected number of minutes;
- cigarette count: alert after a selected number of cigarettes.

For time rules:

1. Start mode.
2. Save a timer record.
3. Store the `started_at` timestamp and rule.
4. Calculate remaining time as `ends_at - currentTime`.
5. Send an alert when `ends_at` is reached.

For count rules:

1. Save the cigarette baseline.
2. Display progress toward the selected count.
3. Alert after the configured number of new cigarettes.
4. Reset or stop the timer when requested.

The PWA is not guaranteed to run JavaScript while closed or suspended. Store timer deadlines in the database and reschedule browser notifications after returning to the app. For reliable closed-app notifications, use Expo/local notifications or Web Push with a scheduled backend.

### 5.8 Turbo Mode

Settings contain:

- cigarette limit;
- observation window in minutes;
- cooldown duration in minutes.

After a smoke log, the backend counts cigarettes in the observation window. When the limit is reached:

- create or update a Turbo event;
- set the cooldown end time;
- mark Turbo Mode active;
- return the current count and `cooldown_ends_at`;
- trigger a notification.

Users can continue smoking during Turbo, and every cigarette must still be logged honestly.

Turbo should stop being active after the cooldown expires. Historical Turbo events remain for statistics.

### 5.9 Notifications

PWA MVP:

- use the Notification API for foreground and open-app alerts;
- request permission after an explicit user action;
- show browser notifications for timers and Turbo warnings;
- add Web Push later if users need closed-app notifications.

For a PWA, browser notifications and background execution are not guaranteed, especially on iPhone. If alerts must fire when the app is closed, choose Expo before implementation and schedule local notifications on the device. Test scheduling, permission changes, reboot behavior, and timer rescheduling on target Android and iOS devices.

## 6. Backend Architecture

### 6.1 Data Model

#### `profiles`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key, foreign key to auth.users |
| display_name | TEXT | optional |
| is_admin | BOOLEAN | default false |
| turbo_limit | INTEGER | default 3 |
| turbo_window_minutes | INTEGER | default 60 |
| turbo_cooldown_minutes | INTEGER | default 45 |
| timezone | TEXT | IANA time-zone name, default `Africa/Tunis` |
| created_at | TIMESTAMPTZ | default now |
| updated_at | TIMESTAMPTZ | default now |

#### `brands`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key |
| name | TEXT | unique |
| cigarettes_per_pack | INTEGER | default 20 |
| reference_price | NUMERIC(10,2) | optional |
| created_at | TIMESTAMPTZ | default now |
| updated_at | TIMESTAMPTZ | default now |

#### `packs`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key |
| user_id | UUID | owner |
| brand_id | UUID | nullable brand relation |
| custom_brand_name | TEXT | nullable free-form brand |
| cigarettes_initial | INTEGER | default 20 |
| cigarettes_remaining | INTEGER | cannot be negative |
| price_paid | NUMERIC(10,2) | nullable |
| status | TEXT | active or finished |
| purchase_date | DATE | nullable |
| created_at | TIMESTAMPTZ | default now |
| finished_at | TIMESTAMPTZ | nullable |

#### `smoke_logs`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key |
| user_id | UUID | owner |
| pack_id | UUID | nullable |
| brand_id | UUID | nullable |
| smoked_at | TIMESTAMPTZ | default now |
| source_type | TEXT | my_pack or admin_brand |
| is_turbo | BOOLEAN | snapshot of Turbo state |
| request_id | UUID | client-generated idempotency key, unique per user |
| created_at | TIMESTAMPTZ | default now |

#### `purchases`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key |
| user_id | UUID | owner |
| brand_id | UUID | nullable |
| pack_id | UUID | nullable |
| amount | NUMERIC(10,2) | purchase amount |
| purchased_at | TIMESTAMPTZ | default now |
| created_at | TIMESTAMPTZ | default now |

#### `wallet_entries`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key |
| user_id | UUID | owner |
| entry_type | TEXT | top_up or purchase |
| amount | NUMERIC(10,2) | positive amount; type determines credit/debit |
| purchase_id | UUID | nullable reference for a purchase debit |
| request_id | UUID | idempotency key for top-ups |
| created_at | TIMESTAMPTZ | default now |

The available balance is `sum(top_up amounts) - sum(purchase amounts)`. Ledger entries are append-only and created through validated RPCs; clients cannot directly edit or delete them.

#### `coffee_timers`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key |
| user_id | UUID | owner |
| name | TEXT | optional preset name |
| rule_type | TEXT | time or count |
| rule_value | INTEGER | minutes or cigarette count |
| baseline_smoke_count | INTEGER | for count rules |
| started_at | TIMESTAMPTZ | default now |
| ends_at | TIMESTAMPTZ | nullable |
| status | TEXT | active, paused, stopped, completed |
| paused_at | TIMESTAMPTZ | nullable |
| created_at | TIMESTAMPTZ | default now |

#### `turbo_events`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key |
| user_id | UUID | owner |
| started_at | TIMESTAMPTZ | default now |
| cooldown_ends_at | TIMESTAMPTZ | required |
| cigarette_count | INTEGER | count in the observation window |
| created_at | TIMESTAMPTZ | default now |

### 6.2 Database SQL

```sql
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  is_admin boolean not null default false,
  turbo_limit integer not null default 3 check (turbo_limit > 0),
  turbo_window_minutes integer not null default 60 check (turbo_window_minutes > 0),
  turbo_cooldown_minutes integer not null default 45 check (turbo_cooldown_minutes > 0),
  timezone text not null default 'Africa/Tunis',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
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

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  cigarettes_per_pack integer not null default 20 check (cigarettes_per_pack > 0),
  reference_price numeric(10,2) check (reference_price is null or reference_price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.packs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  brand_id uuid references public.brands(id),
  custom_brand_name text,
  cigarettes_initial integer not null default 20 check (cigarettes_initial > 0),
  cigarettes_remaining integer not null check (cigarettes_remaining >= 0),
  price_paid numeric(10,2) check (price_paid is null or price_paid >= 0),
  status text not null default 'active' check (status in ('active', 'finished')),
  purchase_date date,
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint pack_brand_choice check (
    (brand_id is not null and custom_brand_name is null)
    or (brand_id is null and custom_brand_name is not null)
  )
);

create table public.smoke_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pack_id uuid references public.packs(id),
  brand_id uuid references public.brands(id),
  smoked_at timestamptz not null default now(),
  source_type text not null check (source_type in ('my_pack', 'admin_brand')),
  is_turbo boolean not null default false,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  constraint smoke_log_source_choice check (
    (source_type = 'my_pack' and pack_id is not null)
    or (source_type = 'admin_brand' and pack_id is null and brand_id is not null)
  )
);
create unique index smoke_logs_user_request_id_key
  on public.smoke_logs(user_id, request_id);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  brand_id uuid references public.brands(id),
  pack_id uuid references public.packs(id),
  amount numeric(10,2) not null check (amount > 0),
  request_id uuid not null,
  purchased_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint purchases_user_request_id_key unique (user_id, request_id)
);

create table public.wallet_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_type text not null check (entry_type in ('top_up', 'purchase')),
  amount numeric(10,2) not null check (amount > 0),
  purchase_id uuid references public.purchases(id),
  request_id uuid,
  created_at timestamptz not null default now(),
  constraint wallet_entry_reference check (
    (entry_type = 'top_up' and purchase_id is null and request_id is not null)
    or (entry_type = 'purchase' and purchase_id is not null)
  )
);
create unique index wallet_entries_user_topup_request_key
  on public.wallet_entries(user_id, request_id)
  where entry_type = 'top_up';
create unique index wallet_entries_purchase_key
  on public.wallet_entries(purchase_id)
  where entry_type = 'purchase';

create table public.coffee_timers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text,
  rule_type text not null check (rule_type in ('time', 'count')),
  rule_value integer not null check (rule_value > 0),
  baseline_smoke_count integer not null default 0,
  remaining_seconds integer,
  started_at timestamptz not null default now(),
  ends_at timestamptz,
  status text not null default 'active'
    check (status in ('active', 'paused', 'stopped', 'completed')),
  paused_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.turbo_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  cooldown_ends_at timestamptz not null,
  cigarette_count integer not null check (cigarette_count > 0),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.packs enable row level security;
alter table public.smoke_logs enable row level security;
alter table public.purchases enable row level security;
alter table public.wallet_entries enable row level security;
alter table public.coffee_timers enable row level security;
alter table public.turbo_events enable row level security;
```

### 6.3 Profile Creation

Create a profile whenever a user registers:

```sql
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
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
```

Validate profile `timezone` updates on the server against `pg_timezone_names`; frontend validation alone is insufficient because the column is directly editable.

Promote the first administrator manually from the Supabase SQL editor after creating that account:

```sql
update public.profiles set is_admin = true where id = '<your-user-id>';
```

Never expose an admin-promotion operation to normal user signup or client code.

### 6.4 Row Level Security Policies

```sql
create policy "Users read own profile"
on public.profiles for select
using ((select auth.uid()) = id);

create policy "Users update own profile settings"
on public.profiles for update
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

revoke update on public.profiles from authenticated;
grant update (
  display_name,
  timezone,
  turbo_limit,
  turbo_window_minutes,
  turbo_cooldown_minutes
) on public.profiles to authenticated;

create policy "Everyone reads brands"
on public.brands for select
using (is_active or (select public.is_admin()));

create policy "Admins insert brands"
on public.brands for insert
with check ((select public.is_admin()));

create policy "Admins update brands"
on public.brands for update
using ((select public.is_admin()))
with check ((select public.is_admin()));

create policy "Users read own packs"
on public.packs for select
using ((select auth.uid()) = user_id);

create policy "Users read own smoke logs"
on public.smoke_logs for select
using ((select auth.uid()) = user_id);

create policy "Users read own purchases"
on public.purchases for select
using ((select auth.uid()) = user_id);

create policy "Users read own wallet entries"
on public.wallet_entries for select
using ((select auth.uid()) = user_id);

create policy "Users read own coffee timers"
on public.coffee_timers for select
using ((select auth.uid()) = user_id);

create policy "Users read own Turbo events"
on public.turbo_events for select
using ((select auth.uid()) = user_id);

revoke insert, update, delete on public.packs, public.smoke_logs,
  public.purchases, public.wallet_entries, public.coffee_timers,
  public.turbo_events from anon, authenticated;

grant select on public.profiles, public.packs, public.smoke_logs,
  public.purchases, public.wallet_entries, public.coffee_timers,
  public.turbo_events to authenticated;
grant select on public.brands to anon, authenticated;
grant insert, update on public.brands to authenticated;
```

Implement `public.is_admin()` as a narrowly scoped `SECURITY DEFINER` helper that checks only `profiles.is_admin` for `auth.uid()`, sets a fixed safe `search_path`, and has execution granted only to authenticated users. This avoids recursive RLS when brand policies inspect the profile table. Do not rely on frontend role checks. Revoke direct client writes to packs, smoke logs, purchases, wallet entries, timer records, and Turbo events; perform writes through validated RPCs. Keep profile updates limited to editable columns so clients cannot set `is_admin`.

Brand removal should set `is_active = false` rather than hard-delete a referenced row. Admins can read archived brands; ordinary users see only active brands. The UI's "delete" action archives the brand.

### 6.5 Atomic Smoke Log RPC

```sql
create or replace function public.log_cigarette(
  p_request_id uuid,
  p_pack_id uuid default null,
  p_brand_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_pack public.packs%rowtype;
  v_profile public.profiles%rowtype;
  v_count integer;
  v_turbo_active boolean := false;
  v_turbo_started boolean := false;
  v_cooldown_ends timestamptz;
  v_log public.smoke_logs%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_request_id is null or (p_pack_id is null) = (p_brand_id is null) then
    raise exception 'Provide a request ID and exactly one smoke source';
  end if;

  -- Serialize this user's smoke operations and Turbo event creation.
  select * into v_profile
  from public.profiles
  where id = v_user_id
  for update;

  select * into v_log
  from public.smoke_logs
  where user_id = v_user_id and request_id = p_request_id;

  if found then
    return jsonb_build_object('log', to_jsonb(v_log), 'duplicate', true);
  end if;

  if p_pack_id is not null then
    select * into v_pack
    from public.packs
    where id = p_pack_id and user_id = v_user_id
    for update;

    if not found then
      raise exception 'Pack not found';
    end if;
    if v_pack.status <> 'active' or v_pack.cigarettes_remaining <= 0 then
      raise exception 'Pack is finished';
    end if;
  elsif not exists (
    select 1 from public.brands where id = p_brand_id and is_active
  ) then
    raise exception 'Brand not found';
  end if;

  if p_pack_id is not null then
    update public.packs
    set cigarettes_remaining = cigarettes_remaining - 1,
        status = case when cigarettes_remaining - 1 = 0 then 'finished' else status end,
        finished_at = case when cigarettes_remaining - 1 = 0 then now() else finished_at end
    where id = v_pack.id
    returning * into v_pack;
  end if;

  insert into public.smoke_logs (
    user_id, pack_id, brand_id, source_type, request_id
  )
  values (
    v_user_id,
    p_pack_id,
    case when p_pack_id is not null then v_pack.brand_id else p_brand_id end,
    case when p_pack_id is not null then 'my_pack' else 'admin_brand' end,
    p_request_id
  )
  returning * into v_log;

  select count(*) into v_count
  from public.smoke_logs
  where user_id = v_user_id
    and smoked_at >= now() - make_interval(mins => v_profile.turbo_window_minutes);

  select exists (
    select 1 from public.turbo_events
    where user_id = v_user_id and cooldown_ends_at > now()
  ) into v_turbo_active;

  if v_count >= v_profile.turbo_limit and not v_turbo_active then
    v_turbo_started := true;
    v_turbo_active := true;
    v_cooldown_ends :=
      now() + make_interval(mins => v_profile.turbo_cooldown_minutes);

    insert into public.turbo_events (
      user_id,
      started_at,
      cooldown_ends_at,
      cigarette_count
    ) values (
      v_user_id,
      now(),
      v_cooldown_ends,
      v_count
    );
  end if;

  update public.smoke_logs
  set is_turbo = v_turbo_active
  where id = v_log.id
  returning * into v_log;

  if v_turbo_active and v_cooldown_ends is null then
    select max(cooldown_ends_at) into v_cooldown_ends
    from public.turbo_events
    where user_id = v_user_id and cooldown_ends_at > now();
  end if;

  return jsonb_build_object(
    'log', to_jsonb(v_log),
    'pack', case when p_pack_id is not null then to_jsonb(v_pack) else null end,
    'turbo_started', v_turbo_started,
    'turbo_active', v_turbo_active,
    'cooldown_ends_at', v_cooldown_ends,
    'window_count', v_count,
    'duplicate', false
  );
end;
$$;

revoke all on function public.log_cigarette(uuid, uuid, uuid) from public;
grant execute on function public.log_cigarette(uuid, uuid, uuid) to authenticated;
```

The profile row lock serializes a user's smoke operations so only the first qualifying log creates the active Turbo event. The request ID makes retries idempotent and avoids double-decrementing a pack. A duplicate request returns the saved log; the client should refetch current pack and Turbo state. Use a short client-side debounce/disable state for accidental double taps as a UX safeguard; the database idempotency key remains the correctness guarantee. Test the function with the actual Supabase role and migration setup before deployment.

### 6.6 Admin Brand Mutations

Admin brand mutations may use direct table writes protected by the admin RLS policies. Ensure that brand deletion is archival/soft-delete behavior if existing packs and logs need to preserve their brand relationship.

### 6.7 Atomic Wallet and Pack Purchase RPCs

Provide a top-up RPC and a `buy_pack` RPC. The purchase RPC must:

1. Require an authenticated user and a unique request ID.
2. Lock the user's profile row to serialize balance checks and concurrent purchases.
3. Return the existing purchase for a repeated request ID rather than charging twice.
4. Validate that the selected brand exists and the price is non-negative.
5. Calculate the wallet balance from that user's ledger entries.
6. Reject a purchase whose amount exceeds the available balance.
7. Insert the purchase, create the full pack, and insert a purchase debit into `wallet_entries` in the same database transaction.
8. Return the created purchase, pack, and remaining wallet balance.

The top-up RPC similarly inserts one positive ledger entry idempotently. Revoke direct client writes to purchases and wallet entries; otherwise users could forge top-ups or bypass the balance check.

### 6.8 Statistics

Create database views or RPC functions for period statistics:

- count logs today;
- count logs from the start of the ISO week;
- count logs from the start of the month;
- count all logs;
- sum purchases today/week/month/total;
- calculate current wallet balance;
- compute average per day;
- compute cost per cigarette;
- group logs by hour;
- group logs by calendar day.

The frontend should only format and chart returned values.

Example daily view:

```sql
create view public.daily_smoke_stats
with (security_invoker = true) as
select
  user_id,
  (smoked_at at time zone profiles.timezone)::date as day,
  count(*)::integer as cigarette_count
from public.smoke_logs
join public.profiles on profiles.id = smoke_logs.user_id
group by user_id, (smoked_at at time zone profiles.timezone)::date;
```

The `security_invoker` option makes the view use the querying user's permissions and underlying RLS policies; without it, a normal PostgreSQL view may run with its owner's privileges and expose other users' aggregates. Store timestamps in UTC, but calculate calendar-day groups using each profile's validated IANA `timezone`. Use the same time-zone rule for dashboard periods and charts. On PostgreSQL versions that do not support invoker views, use an authenticated RPC that explicitly filters by `auth.uid()` instead.

## 7. Security

- Never trust `is_admin` in the frontend.
- Never store admin logic in local storage.
- Enable RLS on every table.
- Use `security_invoker = true` for views over private user data, or use explicitly user-scoped RPCs.
- Do not use `service_role` in browser code or PWA environment variables.
- Use `anon` and `authenticated` Supabase keys only.
- Validate IDs and values in RPC functions.
- Revoke direct client writes to financial ledgers and inventory/log tables; use validated, idempotent RPCs.
- Protect database mutations against negative remaining counts.
- Use transactions and row locks for smoke logging.
- Configure password requirements and email confirmation in Supabase Auth.
- Add rate limiting through Supabase and deployment provider settings.
- Avoid exposing stack traces or secrets to users.
- Restrict Supabase CORS and allowed redirect URLs.
- Encrypt secrets and environment variables in hosting configuration.

## 8. Authentication

Supported MVP:

- Email/password signup
- Email/password login
- Password reset
- Logout
- Automatic session refresh
- Redirect to login for protected routes

Google login can be added after MVP. Supabase OAuth redirects must match the PWA URL exactly.

## 9. PWA Setup

Minimum PWA requirements:

- manifest with name, short name, icons, colors, and `display: standalone`;
- HTTPS hosting;
- service worker;
- offline shell;
- installable icon assets;
- safe handling of stale cache entries;
- offline feedback if network-dependent actions fail.

No offline smoke log should be marked successful until the server confirms it. If network support is added, store pending events locally and synchronize once the network returns.

## 10. Offline Strategy

For the MVP:

- cache static assets and app shell;
- allow basic app navigation if already loaded;
- block smoke, purchase, and settings mutations that require Supabase;
- show a clear connection error;
- do not guess an app state from stale cache data.

When offline support is prioritized:

1. Save a pending log in IndexedDB.
2. Add a client-generated request ID.
3. Sync through an idempotent RPC.
4. Prevent duplicate smoke logs during retries.
5. Update UI only after server confirmation.

## 11. Testing

### Unit Tests

- timer calculations;
- date and period boundaries;
- Turbo window logic;
- pack remaining count;
- money and cost calculations;
- statistics formatting.

### Integration Tests

- signup and profile creation;
- login and protected route redirect;
- buy pack and purchase creation;
- smoke log with active pack;
- smoke log with finished pack;
- double-tap smoke action;
- unauthorized pack access;
- admin brand operations;
- non-admin brand rejection;
- Turbo trigger;
- cooldown behavior.

### End-to-End Tests

- complete login/signup flow;
- smoke button flow;
- purchase flow;
- timer start, pause, reset, and stop;
- admin brand CRUD;
- logout and session recovery;
- PWA installability.

## 12. Environment Variables

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
VITE_APP_URL=https://your-app.vercel.app
```

Never expose:

- Supabase service role key;
- database passwords;
- private API keys;
- OAuth client secrets.

## 13. Build Plan

### Phase 1: Foundation

- create Vite React TypeScript project;
- create Supabase project;
- create the database tables;
- enable RLS;
- create profile trigger;
- implement login and signup;
- implement protected routing;
- implement dark theme shell.

### Phase 2: Core Smoke Tracking

- create smoke button;
- create pack picker;
- implement atomic log RPC;
- implement pack inventory;
- implement finished-pack prompt;
- create main dashboard counters.

### Phase 3: Money and Brands

- - implement wallet top-up and balance display;
- implement atomic buy-pack RPC and purchase records;
- implement brand CRUD for admins;
- implement shared brand read access;
- implement money statistics.

### Phase 4: Statistics

- implement today/week/month/all-time counts;
- implement average per day;
- implement daily bar chart;
- implement monthly line chart;
- implement hourly distribution.

### Phase 5: Modes

- implement Coffee Mode presets;
- implement time rule;
- implement count rule;
- implement Turbo settings;
- implement Turbo event detection;
- implement cooldown and notification UI.

### Phase 6: Release

- add PWA manifest and service worker;
- run security review;
- run tests;
- deploy to Vercel or Netlify;
- test on Android and iPhone;
- collect user feedback;
- decide whether to migrate or expand with Expo.

## 14. Delivery Files

The implementation repository should include:

- `README.md`
- `package.json`
- `vite.config.ts`
- `src/`
- `supabase/migrations/`
- `supabase/functions/` if Edge Functions are needed;
- `.env.example`
- `.gitignore`
- `playwright.config.ts` if E2E testing is included;
- `.github/workflows/ci.yml`.

## 15. Recommended First Screen

The MVP should open to:

- a prominent **I smoked** button;
- a daily cigarette count;
- a time elapsed since the last cigarette;
- remaining cigarettes in the active pack;
- current mode: Normal, Coffee, or Turbo;
- a navigation bar for Home, Packs, Stats, and Settings.

## 16. Success Criteria

The MVP is complete when a user can:

- create an account;
- log in and log out;
- buy a pack;
- select a pack and log cigarettes;
- see the remaining pack count decrease;
- see current and historical totals;
- see purchase totals;
- add money and see wallet balance decrease when buying packs;
- start a Coffee timer;
- trigger and cool down from Turbo;
- install the selected client (PWA or native app);
- have no cross-user data access permitted by RLS.
