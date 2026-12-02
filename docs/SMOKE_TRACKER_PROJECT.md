# Smoke Tracker

## 1. Product Overview

Smoke Tracker is a cross-platform application that helps a user record cigarettes, track purchased packs and money, monitor coffee mode intervals, and receive warnings when smoking too quickly.

Use Supabase for authentication, database, and Row Level Security (RLS). **The MVP client is Expo React Native**, selected because Coffee Mode and Turbo alerts need scheduled local notifications. Notification delivery still needs device testing and permission handling. See [`SMOKE_TRACKER_PHASE_0_PRODUCT_UX.md`](./SMOKE_TRACKER_PHASE_0_PRODUCT_UX.md) for the confirmed Phase 0 choices and the UX baseline awaiting owner review.

## 2. MVP Goals

- Register and log in with email and password.
- Record a cigarette with one action.
- Choose an owned pack or log that a cigarette came from a friend, optionally noting a shared brand.
- Atomically decrement inventory only when the user logs from a personal pack.
- Display today's cigarette count and time since the last cigarette.
- Buy a pack and save the purchase amount.
- Add money to the self-recorded wallet and see the available balance.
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
- NativeWind or another consistent React Native styling system
- Supabase JavaScript client
- A React Native chart library or an accessible equivalent for charts

Selected MVP client platform:

- **Expo:** Expo React Native, Expo Router, and Expo Notifications for scheduled local notifications.
- A PWA is a deferred alternative, not part of the MVP.

### Backend

- Supabase Auth
- Supabase PostgreSQL
- PostgreSQL Row Level Security
- Supabase RPC functions and database triggers
- Supabase Edge Functions if scheduled or external work is needed

### Infrastructure

- Expo/EAS tooling for native builds and the chosen Android/iOS distribution path
- Supabase for database and authentication
- GitHub for source control
- GitHub Actions for linting and builds

## 4. Architecture

```text
+-------------------------+       HTTPS       +---------------------------+
| Expo React Native app   | <--------------> | Supabase                  |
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
| Native assets           |                  | functions when required   |
+-------------------------+                  +---------------------------+
```

For MVP operations, the frontend calls Supabase directly. PostgreSQL RLS is the primary authorization mechanism. Sensitive operations that require an atomic update or privileged validation use database RPC functions rather than separate frontend API endpoints.

## 5. Frontend Architecture

### 5.1 Recommended Folder Structure

```text
app/
    _layout.tsx
    (auth)/
      login.tsx
      signup.tsx
    (tabs)/
      _layout.tsx
      index.tsx
      packs.tsx
      stats.tsx
      settings.tsx
    coffee.tsx
    turbo.tsx
    admin/
      brands.tsx
    +not-found.tsx
assets/
  images/
src/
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
    expoNotifications.ts
  types/
    database.ts
    domain.ts
  styles/
```

### 5.2 State Design

- **React Query:** server data such as profiles, packs, brands, logs, purchases, and statistics.
- **Zustand:** temporary UI state such as the active mode, source picker state, timer state, and selected pack.
- **Supabase session:** authentication state.
- **Local persistence:** use platform-appropriate storage for preferences and the Supabase session.
- **Offline logging:** deferred; do not imply that smoke logs are saved before Supabase confirms them.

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
   - From a friend, with optional active brand
4. The user confirms the source.
5. Frontend calls `log_cigarette` for a personal pack or `log_friend_cigarette` for a friend log.
6. The RPC:
   - verifies the authenticated user;
   - validates personal-pack ownership, or validates an optional active brand for a friend log;
   - verifies pack ownership and available inventory for a personal-pack source;
   - decrements remaining cigarettes atomically only for a personal-pack source;
   - inserts the smoke log with `source_type = friend` and `pack_id = null` for a friend log;
   - marks a personal pack finished if it reaches zero;
   - evaluates Turbo Mode;
   - returns the updated pack when applicable and the saved log.
7. Frontend invalidates relevant queries.
8. UI updates today's count and time since the last cigarette.
9. If the pack is finished, show a buy-prompt dialog.

If the selected source is an admin brand, log the cigarette with that brand directly. Do not create a hidden pack or change personal pack inventory.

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

The MVP includes a wallet ledger because users need to add money and see what remains to spend. A top-up is a credit entry; buying a pack adds a purchase debit in the same transaction. Store ledger amounts as positive values with an entry type, and calculate the balance as credits minus debits. The owner selected the rule that purchases are rejected if the balance is insufficient; serialize balance checks per user to prevent concurrent purchases from overspending.

Top-ups are self-recorded budget entries in the MVP, not payment processing or verified cash deposits.
Users must add a top-up before their first purchase. Do not allow negative balances.

The app should display server-calculated totals for:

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

For time-rule pause/resume, save the remaining seconds and `paused_at` when pausing. On resume, set `ends_at` to the current time plus the saved remaining duration. Deadlines are absolute timestamps, so changing the profile time zone does not change elapsed time. For count-rule pause/resume, save `counted_before_pause = current_total - baseline_smoke_count` when pausing. On resume, set `baseline_smoke_count = current_total - counted_before_pause` and clear `counted_before_pause`; this preserves progress made before the pause while excluding cigarettes logged during the pause.

Use authenticated timer RPCs for start, pause, resume, reset, and stop. Each RPC validates `auth.uid()`, timer ownership, and allowed state transitions; do not grant clients direct timer table writes.

The Expo client persists timer deadlines in the database and reconciles local notifications after session restoration and when the app returns to the foreground. Notifications are opt-in: request OS permission only after the user enables them. Schedule time-based alerts on supported native platforms; cancel stale schedules on pause, reset, stop, completion, preference disable, or logout. Count-based completion is reported once by the smoke-log RPC and shown in-app. If permission is denied, the timer remains usable and an in-app alert is used while the app is active. Web preview does not provide background timer notifications; device delivery must be tested on supported Android and iOS targets and is not guaranteed by the app.

### 5.8 Turbo Mode

Settings contain:

- cigarette limit;
- observation window in minutes;
- cooldown duration in minutes.

After a smoke log, the backend counts cigarettes in the observation window. When the count reaches or exceeds the limit and no unexpired Turbo event exists:

- create exactly one Turbo event;
- set the cooldown end time;
- mark Turbo Mode active;
- return the current count and `cooldown_ends_at`;
- trigger a notification.

The smoke log stores whether Turbo was active at that time. Users can continue smoking during Turbo, and every cigarette must still be logged honestly. Turbo is active when `cooldown_ends_at > now()`; no background job is required to mark an event completed.

Turbo should stop being active after the cooldown expires. Historical Turbo events remain for statistics.

### 5.9 Notifications

For the selected Expo client:

- request notification permission only after the user enables alerts;
- schedule local notifications for Coffee Mode deadlines and Turbo warnings;
- cancel and reschedule alerts whenever the timer changes;
- test permission changes, app suspension, reboot behavior, and timer rescheduling on target devices;
- show an in-app warning on Turbo trigger and never block smoke logging.

The deferred PWA alternative cannot guarantee browser notifications or background execution, especially on iPhone.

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
| active_pack_id | UUID | nullable reference to an owned active pack, changed through `set_active_pack` |
| created_at | TIMESTAMPTZ | default now |
| updated_at | TIMESTAMPTZ | default now |

#### `brands`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key |
| name | TEXT | unique |
| cigarettes_per_pack | INTEGER | default 20 |
| reference_price | NUMERIC(10,2) | optional |
| is_active | BOOLEAN | default true; false means archived |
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
| source_type | TEXT | my_pack, admin_brand (legacy), or friend |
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
| request_id | UUID | idempotency key, unique per user |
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

The `wallet_balances` view uses invoker security so its aggregate honors the caller's `wallet_entries` RLS policy. A missing row means a zero balance.

#### `coffee_timers`

| Column | Type | Notes |
|---|---|---|
| id | UUID | primary key |
| user_id | UUID | owner |
| name | TEXT | optional preset name |
| rule_type | TEXT | time or count |
| rule_value | INTEGER | minutes or cigarette count |
| baseline_smoke_count | INTEGER | for count rules |
| counted_before_pause | INTEGER | progress saved when a count timer is paused |
| started_at | TIMESTAMPTZ | default now |
| ends_at | TIMESTAMPTZ | nullable |
| remaining_seconds | INTEGER | time-rule remainder saved while paused |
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

revoke all on function public.is_admin() from public, anon;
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
  pack_id uuid references public.packs(id) on delete cascade,
  brand_id uuid references public.brands(id),
  smoked_at timestamptz not null default now(),
  source_type text not null check (source_type in ('my_pack', 'admin_brand', 'friend')),
  is_turbo boolean not null default false,
  request_id uuid not null,
  created_at timestamptz not null default now(),
  constraint smoke_log_source_choice check (
    (source_type = 'my_pack' and pack_id is not null)
    or (source_type = 'admin_brand' and pack_id is null and brand_id is not null)
    or (source_type = 'friend' and pack_id is null)
  )
);
create unique index smoke_logs_user_request_id_key
  on public.smoke_logs(user_id, request_id);

create table public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  brand_id uuid references public.brands(id),
  pack_id uuid references public.packs(id) on delete set null,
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
  purchase_id uuid references public.purchases(id) on delete cascade,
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
  counted_before_pause integer not null default 0 check (counted_before_pause >= 0),
  remaining_seconds integer,
  started_at timestamptz not null default now(),
  ends_at timestamptz,
  status text not null default 'active'
    check (status in ('active', 'paused', 'stopped', 'completed')),
  paused_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index one_open_timer_per_user
  on public.coffee_timers(user_id)
  where status in ('active', 'paused');

create table public.turbo_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  cooldown_ends_at timestamptz not null,
  cigarette_count integer not null check (cigarette_count > 0),
  created_at timestamptz not null default now()
);

create index smoke_logs_user_smoked_at_idx
  on public.smoke_logs(user_id, smoked_at desc);
create index purchases_user_purchased_at_idx
  on public.purchases(user_id, purchased_at desc);
create index turbo_events_user_cooldown_idx
  on public.turbo_events(user_id, cooldown_ends_at desc);
create index packs_active_user_created_idx
  on public.packs(user_id, created_at desc)
  where status = 'active';
create index coffee_timers_user_status_idx
  on public.coffee_timers(user_id, status);

create or replace function public.set_updated_at()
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

alter table public.profiles enable row level security;
alter table public.brands enable row level security;
alter table public.packs enable row level security;
alter table public.smoke_logs enable row level security;
alter table public.purchases enable row level security;
alter table public.wallet_entries enable row level security;
alter table public.coffee_timers enable row level security;
alter table public.turbo_events enable row level security;
```

Account deletion cascades from `auth.users` to user-owned rows. Smoke logs cascade with their pack; deleting a pack nulls the purchase's `pack_id`; deleting a purchase cascades to its wallet debit. Test this full deletion flow using a populated test account in a non-production project before launch.

### 6.3 Profile Creation

Create a profile whenever a user registers:

```sql
create or replace function public.handle_new_user()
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

create or replace function public.validate_profile_timezone()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
begin
  if not exists (
    select 1 from pg_catalog.pg_timezone_names where name = new.timezone
  ) then
    raise exception 'Invalid IANA time zone';
  end if;
  return new;
end;
$$;

create trigger validate_profile_timezone_before_write
before insert or update of timezone on public.profiles
for each row execute function public.validate_profile_timezone();
```

The dedicated timezone-validation trigger validates the IANA time zone on the server; frontend validation alone is insufficient because the column is directly editable.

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

revoke update on public.profiles from public, anon, authenticated;
grant update (
  display_name,
  timezone,
  turbo_limit,
  turbo_window_minutes,
  turbo_cooldown_minutes
) on public.profiles to authenticated;

create policy "Signed-in users read active brands and admins read all"
on public.brands for select to authenticated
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

revoke insert, update, delete, truncate on public.packs, public.smoke_logs,
  public.purchases, public.wallet_entries, public.coffee_timers,
  public.turbo_events from public, anon, authenticated;

grant select on public.profiles, public.packs, public.smoke_logs,
  public.purchases, public.wallet_entries, public.coffee_timers,
  public.turbo_events to authenticated;
grant select on public.brands to authenticated;
grant insert, update on public.brands to authenticated;
```

Implement `public.is_admin()` as a narrowly scoped `SECURITY DEFINER` helper that checks only `profiles.is_admin` for `auth.uid()`, sets a fixed safe `search_path`, and has execution granted only to authenticated users. This avoids recursive RLS when brand policies inspect the profile table. Do not rely on frontend role checks. Revoke direct client writes to packs, smoke logs, purchases, wallet entries, timer records, and Turbo events; perform writes through validated RPCs. Keep profile updates limited to editable columns so clients cannot set `is_admin`.

Brand removal should set `is_active = false` rather than hard-delete a referenced row. Admins can read archived brands; ordinary users see only active brands. The UI's "delete" action archives the brand.

### 6.5 Atomic Smoke Log RPC

`log_cigarette` handles personal-pack logs and preserves legacy direct-brand logs. The Home friend flow calls `log_friend_cigarette(request_id, optional_brand_id)`, which saves `source_type = friend`; migrations are the implementation source of truth for this wrapper.

```sql
create or replace function public.log_cigarette(
  p_request_id uuid,
  p_pack_id uuid default null,
  p_brand_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_pack public.packs%rowtype;
  v_profile public.profiles%rowtype;
  v_count integer;
  v_total_count integer;
  v_completed_timer_id uuid;
  v_turbo_active boolean := false;
  v_turbo_started boolean := false;
  v_cooldown_ends timestamptz;
  v_log public.smoke_logs%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_request_id is null or (p_pack_id is not null and p_brand_id is not null) then
    raise exception 'Provide a request ID and at most one smoke source';
  end if;

  -- Serialize this user's smoke operations and Turbo event creation.
  select * into v_profile
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  select * into v_log
  from public.smoke_logs
  where user_id = v_user_id and request_id = p_request_id;

  if found then
    if v_log.pack_id is distinct from p_pack_id
       or (p_pack_id is null and v_log.brand_id is distinct from p_brand_id) then
      raise exception 'Request ID was already used for a different smoke source';
    end if;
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
  elsif p_brand_id is not null and not exists (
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
    case
      when p_pack_id is not null then 'my_pack'
      when p_brand_id is not null then 'admin_brand'
      else 'friend'
    end,
    p_request_id
  )
  returning * into v_log;

  select count(*) into v_total_count
  from public.smoke_logs
  where user_id = v_user_id;

  update public.coffee_timers
  set status = 'completed'
  where user_id = v_user_id
    and status = 'active'
    and rule_type = 'count'
    and v_total_count - baseline_smoke_count >= rule_value
  returning id into v_completed_timer_id;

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
    'coffee_timer_completed', v_completed_timer_id is not null,
    'duplicate', false
  );
end;
$$;

revoke all on function public.log_cigarette(uuid, uuid, uuid) from public, anon;
grant execute on function public.log_cigarette(uuid, uuid, uuid) to authenticated;
```

The profile row lock serializes a user's smoke operations so only the first qualifying log creates the active Turbo event. The request ID makes retries idempotent and avoids double-decrementing a pack. Friend logs may omit a brand, never reference a pack, and do not affect inventory or wallet balance; the optional brand must be active. A duplicate request returns the saved log; the client should refetch current pack, Turbo, and Coffee timer state. Use a short client-side debounce/disable state for accidental double taps as a UX safeguard; the database idempotency key remains the correctness guarantee. Test the function with the actual Supabase role and migration setup before deployment.

### 6.6 Admin Brand Mutations

Admin brand mutations may use direct table writes protected by the admin RLS policies. Archive brands by setting `is_active = false`; do not hard-delete referenced rows.

### 6.7 Atomic Wallet and Pack Purchase RPCs

The current executable implementation is [20261201000200_pack_purchases.sql](../supabase/migrations/20261201000200_pack_purchases.sql). It adds an owner-safe active-pack reference, the invoker-secure balance view, two-decimal and range validation, idempotent top-ups and purchases, balance serialization through the profile row lock, and the persisted pack-selection RPC. The examples below are design references; use the versioned migration as the source of truth rather than applying these snippets separately.

```sql
create or replace function public.buy_pack(
  p_request_id uuid,
  p_brand_id uuid,
  p_amount numeric
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_brand public.brands%rowtype;
  v_pack public.packs%rowtype;
  v_purchase public.purchases%rowtype;
  v_balance numeric(10,2);
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_request_id is null or p_amount is null or p_amount <= 0 then
    raise exception 'Request ID and positive purchase amount are required';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  select * into v_purchase
  from public.purchases
  where user_id = v_user_id and request_id = p_request_id;
  if found then
    if v_purchase.brand_id is distinct from p_brand_id
       or v_purchase.amount is distinct from p_amount then
      raise exception 'Request ID was already used for a different purchase';
    end if;
    select * into v_pack from public.packs where id = v_purchase.pack_id;
    select coalesce(sum(
      case when entry_type = 'top_up' then amount else -amount end
    ), 0) into v_balance
    from public.wallet_entries where user_id = v_user_id;
    return jsonb_build_object(
      'purchase', to_jsonb(v_purchase),
      'pack', to_jsonb(v_pack),
      'balance', v_balance,
      'duplicate', true
    );
  end if;

  select * into v_brand
  from public.brands
  where id = p_brand_id and is_active;
  if not found then
    raise exception 'Active brand not found';
  end if;

  select coalesce(sum(
    case when entry_type = 'top_up' then amount else -amount end
  ), 0) into v_balance
  from public.wallet_entries where user_id = v_user_id;
  if v_balance < p_amount then
    raise exception 'Insufficient wallet balance';
  end if;

  insert into public.packs (
    user_id, brand_id, cigarettes_initial, cigarettes_remaining,
    price_paid, purchase_date
  ) values (
    v_user_id, v_brand.id, v_brand.cigarettes_per_pack,
    v_brand.cigarettes_per_pack, p_amount,
    (now() at time zone v_profile.timezone)::date
  ) returning * into v_pack;

  insert into public.purchases (
    user_id, brand_id, pack_id, amount, request_id
  ) values (
    v_user_id, v_brand.id, v_pack.id, p_amount, p_request_id
  ) returning * into v_purchase;

  insert into public.wallet_entries (
    user_id, entry_type, amount, purchase_id
  ) values (
    v_user_id, 'purchase', p_amount, v_purchase.id
  );

  return jsonb_build_object(
    'purchase', to_jsonb(v_purchase),
    'pack', to_jsonb(v_pack),
    'balance', v_balance - p_amount,
    'duplicate', false
  );
end;
$$;

revoke all on function public.buy_pack(uuid, uuid, numeric) from public, anon;
grant execute on function public.buy_pack(uuid, uuid, numeric) to authenticated;
```

```sql
create or replace function public.add_wallet_topup(
  p_request_id uuid,
  p_amount numeric
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_entry public.wallet_entries%rowtype;
  v_balance numeric(10,2);
  v_duplicate boolean := false;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_request_id is null or p_amount is null or p_amount <= 0 then
    raise exception 'Request ID and positive top-up amount are required';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  select * into v_entry
  from public.wallet_entries
  where user_id = v_user_id
    and entry_type = 'top_up'
    and request_id = p_request_id;

  if found then
    if v_entry.amount is distinct from p_amount then
      raise exception 'Request ID was already used for a different top-up';
    end if;
    v_duplicate := true;
  else
    insert into public.wallet_entries (
      user_id, entry_type, amount, request_id
    ) values (
      v_user_id, 'top_up', p_amount, p_request_id
    ) returning * into v_entry;
  end if;

  select coalesce(sum(
    case when entry_type = 'top_up' then amount else -amount end
  ), 0) into v_balance
  from public.wallet_entries where user_id = v_user_id;

  return jsonb_build_object(
    'entry', to_jsonb(v_entry),
    'balance', v_balance,
    'duplicate', v_duplicate
  );
end;
$$;

revoke all on function public.add_wallet_topup(uuid, numeric) from public, anon;
grant execute on function public.add_wallet_topup(uuid, numeric) to authenticated;
```

The profile row locks in both functions serialize purchases and top-ups against the same user's balance. Revoke direct client writes to purchases and wallet entries; otherwise users could forge top-ups or bypass the balance check.

### 6.8 Coffee Timer RPC

The timer table is read-only to clients. Use one authenticated RPC for all timer state transitions so each operation validates ownership, serializes changes per user, and preserves timer progress:

```sql
create or replace function public.coffee_timer_action(
  p_action text,
  p_timer_id uuid default null,
  p_name text default null,
  p_rule_type text default null,
  p_rule_value integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_timer public.coffee_timers%rowtype;
  v_smoke_count integer;
  v_remaining integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_action is null
     or p_action not in ('start', 'pause', 'resume', 'reset', 'stop') then
    raise exception 'Unsupported timer action';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  if p_action = 'start' then
    if p_timer_id is not null
       or p_rule_type is null
       or p_rule_type not in ('time', 'count')
       or p_rule_value is null
       or p_rule_value <= 0 then
      raise exception 'Start requires a valid rule and no timer ID';
    end if;

    update public.coffee_timers
    set status = 'completed'
    where user_id = v_user_id
      and status = 'active'
      and rule_type = 'time'
      and ends_at <= now();

    if exists (
      select 1 from public.coffee_timers
      where user_id = v_user_id and status in ('active', 'paused')
    ) then
      raise exception 'An active or paused Coffee timer already exists';
    end if;

    select count(*) into v_smoke_count
    from public.smoke_logs where user_id = v_user_id;

    insert into public.coffee_timers (
      user_id, name, rule_type, rule_value, baseline_smoke_count,
      counted_before_pause, started_at, ends_at, status
    ) values (
      v_user_id, p_name, p_rule_type, p_rule_value, v_smoke_count,
      0, now(),
      case when p_rule_type = 'time'
        then now() + make_interval(mins => p_rule_value)
        else null
      end,
      'active'
    ) returning * into v_timer;

    return jsonb_build_object('timer', to_jsonb(v_timer));
  end if;

  if p_timer_id is null then
    raise exception 'Timer ID is required for this action';
  end if;

  select * into v_timer
  from public.coffee_timers
  where id = p_timer_id and user_id = v_user_id
  for update;
  if not found then
    raise exception 'Timer not found';
  end if;

  if p_action = 'pause' then
    if v_timer.status <> 'active' then
      raise exception 'Only an active timer can be paused';
    end if;

    if v_timer.rule_type = 'time' then
      v_remaining := greatest(
        0,
        ceil(extract(epoch from (v_timer.ends_at - now())))::integer
      );
      if v_remaining = 0 then
        update public.coffee_timers
        set status = 'completed'
        where id = v_timer.id
        returning * into v_timer;
        return jsonb_build_object('timer', to_jsonb(v_timer));
      end if;

      update public.coffee_timers
      set status = 'paused',
          paused_at = now(),
          remaining_seconds = v_remaining,
          ends_at = null
      where id = v_timer.id
      returning * into v_timer;
    else
      select count(*) into v_smoke_count
      from public.smoke_logs where user_id = v_user_id;

      if v_smoke_count - v_timer.baseline_smoke_count >= v_timer.rule_value then
        update public.coffee_timers
        set status = 'completed'
        where id = v_timer.id
        returning * into v_timer;
        return jsonb_build_object('timer', to_jsonb(v_timer));
      end if;

      update public.coffee_timers
      set status = 'paused',
          paused_at = now(),
          counted_before_pause =
            greatest(0, v_smoke_count - baseline_smoke_count)
      where id = v_timer.id
      returning * into v_timer;
    end if;

  elsif p_action = 'resume' then
    if v_timer.status <> 'paused' then
      raise exception 'Only a paused timer can be resumed';
    end if;

    if v_timer.rule_type = 'time' then
      if v_timer.remaining_seconds is null or v_timer.remaining_seconds <= 0 then
        update public.coffee_timers
        set status = 'completed',
            paused_at = null,
            remaining_seconds = null
        where id = v_timer.id
        returning * into v_timer;
        return jsonb_build_object('timer', to_jsonb(v_timer));
      end if;

      update public.coffee_timers
      set status = 'active',
          ends_at = now() + make_interval(secs => v_timer.remaining_seconds::double precision),
          paused_at = null,
          remaining_seconds = null
      where id = v_timer.id
      returning * into v_timer;
    else
      select count(*) into v_smoke_count
      from public.smoke_logs where user_id = v_user_id;

      update public.coffee_timers
      set status = 'active',
          baseline_smoke_count = v_smoke_count - counted_before_pause,
          counted_before_pause = 0,
          paused_at = null
      where id = v_timer.id
      returning * into v_timer;
    end if;

  elsif p_action = 'reset' then
    if exists (
      select 1 from public.coffee_timers
      where user_id = v_user_id
        and status in ('active', 'paused')
        and id <> v_timer.id
    ) then
      raise exception 'Another active or paused Coffee timer already exists';
    end if;

    select count(*) into v_smoke_count
    from public.smoke_logs where user_id = v_user_id;

    update public.coffee_timers
    set status = 'active',
        started_at = now(),
        baseline_smoke_count = v_smoke_count,
        counted_before_pause = 0,
        remaining_seconds = null,
        paused_at = null,
        ends_at = case when rule_type = 'time'
          then now() + make_interval(mins => rule_value)
          else null
        end
    where id = v_timer.id
    returning * into v_timer;

  elsif p_action = 'stop' then
    update public.coffee_timers
    set status = 'stopped',
        ends_at = null,
        remaining_seconds = null,
        paused_at = null,
        counted_before_pause = 0
    where id = v_timer.id
    returning * into v_timer;
  end if;

  return jsonb_build_object('timer', to_jsonb(v_timer));
end;
$$;

revoke all on function public.coffee_timer_action(text, uuid, text, text, integer)
  from public, anon;
grant execute on function public.coffee_timer_action(text, uuid, text, text, integer)
  to authenticated;
```

The partial unique index on `(user_id)` for `status in ('active', 'paused')` enforces one open timer per user. The profile lock serializes start/reset calls so the index violation is not the normal UX path. Count-based timer progress is saved in `counted_before_pause`; resuming adjusts the baseline so cigarettes logged before and after the pause are both counted. `log_cigarette` completes an active count-based timer when its threshold is reached and returns `coffee_timer_completed` so the client can alert.

Time-based timers are considered completed when their deadline passes; the UI derives that state from `ends_at <= now()`, and the next start action persists `completed` before creating a new timer. No scheduler is needed to update timer status.

### 6.9 Statistics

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

The owner selected Monday as the first day of the week. The app should only format and chart server-calculated values.

For the MVP, daily averages divide the selected period's count or spending by every local calendar day from the period start through today, including days with no activity. All-time averages use the number of local calendar days from the first saved smoke log or purchase (calculated independently for each metric) through today; when that history is empty, the average is unavailable. Spending is the sum of saved purchase amounts, never the current brand reference price, and excludes wallet top-ups. The wallet balance is displayed separately as top-ups minus purchase debits. Estimated cost per cigarette uses actual purchase amounts divided by the initial cigarette counts of packs linked to those purchases; purchases with an unknown pack size are excluded, and the UI must label this as an estimate. A missing denominator produces no estimate, not zero.

Chart output is bounded to the last 30 local calendar days, 12 local calendar months, and 24 local hours. The hourly distribution uses smoke logs in the last 30 local calendar days. Include zero-count buckets and provide a textual value for every chart bar.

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

```sql
grant select on public.daily_smoke_stats to authenticated;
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

## 9. PWA Setup (Deferred alternative only)

Minimum PWA requirements:

- manifest with name, short name, icons, colors, and `display: standalone`;
- HTTPS hosting;
- service worker;
- offline shell;
- installable icon assets;
- safe handling of stale cache entries;
- offline feedback if network-dependent actions fail.

No offline smoke log should be marked successful until the server confirms it. If network support is added, store pending events locally and synchronize once the network returns.

## 10. Offline Strategy (Deferred)

For the MVP:

- cache static assets and app shell;
- allow basic app navigation if already loaded;
- block smoke, purchase, and settings mutations that require Supabase;
- show a clear connection error;
- do not guess an app state from stale cache data.

When offline support is prioritized:

1. Save a pending log in durable, platform-appropriate local storage.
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
- admin brand create/edit/archive;
- logout and session recovery;
- install and notification behavior on target Android and iOS devices.

## 12. Environment Variables

```env
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-public-anon-key
```

Only the Supabase URL and public anon key may be exposed in the client bundle; never put service-role credentials in client variables.

Never expose:

- Supabase service role key;
- database passwords;
- private API keys;
- OAuth client secrets.

## 13. Build Plan

### Phase 1: Foundation

- create the selected Expo React Native TypeScript client;
- create Supabase project;
- create the database tables;
- enable RLS;
- create profile trigger;
- implement login and signup;
- implement protected Expo Router navigation;
- implement dark theme shell.

### Phase 2: Core Smoke Tracking

- create smoke button;
- create pack picker;
- implement atomic log RPC;
- implement pack inventory;
- implement finished-pack prompt;
- create main dashboard counters.

### Phase 3: Money and Brands

- implement wallet top-up and balance display;
- implement atomic buy-pack RPC and purchase records;
- implement brand create/edit/archive for admins;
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

- configure native-app install and notification behavior;
- run security review;
- run tests;
- build and distribute the Expo app;
- test on Android and iPhone;
- collect user feedback.

## 14. Delivery Files

The implementation repository should include:

- `README.md`
- `package.json`
- Expo app configuration
- `src/`
- `supabase/migrations/`
- `supabase/functions/` if Edge Functions are needed;
- `.env.example`
- `.gitignore`
- the selected native E2E runner configuration;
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
- install the Expo app on supported devices;
- have no cross-user data access permitted by RLS.
