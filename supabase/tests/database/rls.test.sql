begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(69);

insert into auth.users (
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at
)
values
  (
    '10000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'phase2-user-a@example.test',
    '',
    now(),
    now(),
    now()
  ),
  (
    '20000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'phase2-user-b@example.test',
    '',
    now(),
    now(),
    now()
  )
on conflict (id) do nothing;

insert into public.brands (id, name, is_active)
values
  ('30000000-0000-4000-8000-000000000003', 'Phase 2 Active Brand', true),
  ('30000000-0000-4000-8000-000000000013', 'Phase 2 Archived Brand', false);

insert into public.packs (
  id,
  user_id,
  custom_brand_name,
  cigarettes_initial,
  cigarettes_remaining
)
values
  (
    '40000000-0000-4000-8000-000000000004',
    '10000000-0000-4000-8000-000000000001',
    'User A Pack',
    20,
    20
  ),
  (
    '50000000-0000-4000-8000-000000000005',
    '20000000-0000-4000-8000-000000000002',
    'User B Pack',
    20,
    20
  );

insert into public.smoke_logs (id, user_id, pack_id, source_type, request_id)
values
  (
    '60000000-0000-4000-8000-000000000006',
    '10000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000004',
    'my_pack',
    '60000000-0000-4000-8000-000000000016'
  ),
  (
    '70000000-0000-4000-8000-000000000007',
    '20000000-0000-4000-8000-000000000002',
    '50000000-0000-4000-8000-000000000005',
    'my_pack',
    '70000000-0000-4000-8000-000000000017'
  );

insert into public.purchases (id, user_id, pack_id, amount, request_id)
values (
  '80000000-0000-4000-8000-000000000008',
  '10000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000004',
  10,
  '80000000-0000-4000-8000-000000000018'
);

insert into public.wallet_entries (user_id, entry_type, amount, request_id)
values (
  '10000000-0000-4000-8000-000000000001',
  'top_up',
  25,
  '90000000-0000-4000-8000-000000000009'
);

insert into public.wallet_entries (user_id, entry_type, amount, purchase_id)
values (
  '10000000-0000-4000-8000-000000000001',
  'purchase',
  10,
  '80000000-0000-4000-8000-000000000008'
);

insert into public.wallet_entries (user_id, entry_type, amount, request_id)
values (
  '20000000-0000-4000-8000-000000000002',
  'top_up',
  50,
  '90000000-0000-4000-8000-000000000010'
);

insert into public.coffee_timers (user_id, rule_type, rule_value)
values ('10000000-0000-4000-8000-000000000001', 'time', 20);

insert into public.turbo_events (user_id, cooldown_ends_at, cigarette_count)
values ('10000000-0000-4000-8000-000000000001', now() + interval '45 minutes', 3);

select extensions.is(
  (select count(*)::integer from public.profiles),
  2,
  'new auth users receive profiles'
);

select extensions.is(
  (
    select count(*)::integer
    from public.profiles
    where timezone = 'Africa/Tunis'
      and not is_admin
  ),
  2,
  'profiles have the expected timezone and no admin privilege'
);

select extensions.throws_ok(
  $$update public.profiles set timezone = 'Not/A_Timezone'
    where id = '10000000-0000-4000-8000-000000000001'$$,
  'P0001',
  'Invalid IANA time zone',
  'invalid profile timezones are rejected'
);

update public.profiles
set timezone = 'America/Los_Angeles'
where id = '10000000-0000-4000-8000-000000000001';

update public.smoke_logs
set smoked_at = '2025-12-01T12:00:00Z'
where id = '60000000-0000-4000-8000-000000000006';

insert into public.smoke_logs (
  id, user_id, pack_id, source_type, request_id, smoked_at
)
values
  (
    '60000000-0000-4000-8000-000000000026',
    '10000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000004',
    'my_pack',
    '60000000-0000-4000-8000-000000000036',
    '2026-01-02T07:30:00Z'
  ),
  (
    '60000000-0000-4000-8000-000000000027',
    '10000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000004',
    'my_pack',
    '60000000-0000-4000-8000-000000000037',
    '2026-01-02T08:30:00Z'
  );

update public.profiles
set updated_at = '2000-01-01 00:00:00+00'
where id = '10000000-0000-4000-8000-000000000001';

update public.profiles
set display_name = 'User A'
where id = '10000000-0000-4000-8000-000000000001';

select extensions.ok(
  (
    select updated_at > '2000-01-01 00:00:00+00'
    from public.profiles
    where id = '10000000-0000-4000-8000-000000000001'
  ),
  'profile updates refresh updated_at'
);

select extensions.throws_ok(
  $$insert into public.smoke_logs (user_id, pack_id, source_type, request_id)
    values (
      '10000000-0000-4000-8000-000000000001',
      '50000000-0000-4000-8000-000000000005',
      'my_pack',
      '60000000-0000-4000-8000-000000000026'
    )$$,
  '23503',
  null,
  'a smoke log cannot reference another user pack'
);

select extensions.throws_ok(
  $$insert into public.coffee_timers (user_id, rule_type, rule_value)
    values ('10000000-0000-4000-8000-000000000001', 'count', 2)$$,
  '23505',
  null,
  'a user cannot have multiple active or paused timers'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

select extensions.is(
  (select count(*)::integer from public.smoke_logs),
  3,
  'users can read only their own smoke logs'
);

select extensions.ok(
  (
    select count(*) = 2 and bool_and(cigarette_count = 1)
    from public.daily_smoke_stats
    where user_id = '10000000-0000-4000-8000-000000000001'
      and day between '2026-01-01' and '2026-01-02'
  ),
  'daily smoke statistics use the profile timezone for calendar days'
);

select extensions.is(
  (
    select count(*)::integer
    from public.daily_smoke_stats
    where user_id = '20000000-0000-4000-8000-000000000002'
  ),
  0,
  'daily smoke statistics do not expose another users rows'
);

select extensions.is(
  (select balance from public.wallet_balances),
  15::numeric,
  'wallet balances show only the authenticated users balance'
);

select extensions.ok(
  (
    public.get_statistics() -> 'periods' -> 'today' ->> 'cigarettes'
  )::integer = 1
  and (
    public.get_statistics() -> 'periods' -> 'allTime' ->> 'cigarettes'
  )::integer = 4
  and (
    public.get_statistics() -> 'periods' -> 'allTime' ->> 'spending'
  )::numeric = 10
  and (public.get_statistics() ->> 'walletBalance')::numeric = 15
  and (
    public.get_statistics() -> 'periods' -> 'allTime'
      ->> 'estimatedCostPerCigarette'
  )::numeric = 0.5,
  'statistics return owner-scoped totals, purchase spending, and cost estimate'
);

select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', true);

select extensions.ok(
  (
    public.get_statistics() -> 'periods' -> 'allTime' ->> 'cigarettes'
  )::integer = 1
  and (
    public.get_statistics() ->> 'walletBalance'
  )::numeric = 50
  and (
    public.get_statistics() -> 'periods' -> 'allTime' ->> 'spending'
  )::numeric = 0,
  'statistics RPC scopes counts, spending, and balance to the authenticated user'
);

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

select extensions.ok(
  public.add_wallet_topup(
    'a2000000-0000-4000-8000-000000000001',
    2.50
  ) ->> 'duplicate' = 'false'
  and public.add_wallet_topup(
    'a2000000-0000-4000-8000-000000000001',
    2.50
  ) ->> 'duplicate' = 'true'
  and (
    select balance = 17.5
    from public.wallet_balances
    where user_id = '10000000-0000-4000-8000-000000000001'
  ),
  'wallet top-ups credit the balance once and support safe retries'
);

select extensions.throws_ok(
  $$select public.add_wallet_topup(
    'a2000000-0000-4000-8000-000000000001',
    3
  )$$,
  'P0001',
  'Request ID was already used for a different top-up',
  'top-up request IDs cannot be reused with changed amounts'
);

select extensions.throws_ok(
  $$select public.add_wallet_topup(
    'a2000000-0000-4000-8000-000000000002',
    1.001
  )$$,
  'P0001',
  'Request ID and a positive amount with at most two decimals are required',
  'top-ups reject values with more than two decimal places'
);

select extensions.throws_ok(
  $$select public.add_wallet_topup(
    'a2000000-0000-4000-8000-000000000011',
    0
  )$$,
  'P0001',
  'Request ID and a positive amount with at most two decimals are required',
  'top-ups reject zero amounts'
);

select extensions.ok(
  public.buy_pack(
    'a2000000-0000-4000-8000-000000000003',
    '30000000-0000-4000-8000-000000000003',
    12.50
  ) -> 'pack' ->> 'cigarettes_initial' = '20'
  and public.buy_pack(
    'a2000000-0000-4000-8000-000000000003',
    '30000000-0000-4000-8000-000000000003',
    12.50
  ) ->> 'duplicate' = 'true'
  and (
    select count(*) = 1
    from public.purchases
    where user_id = '10000000-0000-4000-8000-000000000001'
      and request_id = 'a2000000-0000-4000-8000-000000000003'
  )
  and (
    select balance = 5
    from public.wallet_balances
    where user_id = '10000000-0000-4000-8000-000000000001'
  ),
  'pack purchases create inventory and debit the wallet exactly once'
);

select extensions.ok(
  public.buy_pack(
    'a2000000-0000-4000-8000-000000000010',
    '30000000-0000-4000-8000-000000000003',
    1
  ) ->> 'active_pack_id' = (
    select pack_id::text
    from public.purchases
    where request_id = 'a2000000-0000-4000-8000-000000000003'
  ),
  'later purchases do not silently switch the selected active pack'
);

select extensions.throws_ok(
  $$select public.buy_pack(
    'a2000000-0000-4000-8000-000000000003',
    '30000000-0000-4000-8000-000000000003',
    11
  )$$,
  'P0001',
  'Request ID was already used for a different purchase',
  'purchase request IDs cannot be reused with changed details'
);

select extensions.throws_ok(
  $$select public.buy_pack(
    'a2000000-0000-4000-8000-000000000004',
    '30000000-0000-4000-8000-000000000003',
    1.001
  )$$,
  'P0001',
  'Request ID, brand, and a positive amount with at most two decimals are required',
  'purchases reject prices with more than two decimal places'
);

select extensions.throws_ok(
  $$select public.buy_pack(
    'a2000000-0000-4000-8000-000000000012',
    '30000000-0000-4000-8000-000000000003',
    0
  )$$,
  'P0001',
  'Request ID, brand, and a positive amount with at most two decimals are required',
  'purchases reject zero prices'
);

select extensions.is(
  public.set_active_pack(
    '40000000-0000-4000-8000-000000000004'
  ) ->> 'active_pack_id',
  '40000000-0000-4000-8000-000000000004',
  'users can select an owned active pack'
);

select extensions.throws_ok(
  $$select public.set_active_pack(
    '50000000-0000-4000-8000-000000000005'
  )$$,
  'P0001',
  'Active pack not found',
  'users cannot select another users pack'
);

reset role;
update public.packs
set status = 'finished',
    cigarettes_remaining = 0,
    finished_at = now()
where id = '40000000-0000-4000-8000-000000000004';
set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

select extensions.is(
  (
    select active_pack_id
    from public.profiles
    where id = '10000000-0000-4000-8000-000000000001'
  ),
  null::uuid,
  'finishing the selected pack clears the active pack'
);

select extensions.throws_ok(
  $$select public.buy_pack(
    'a2000000-0000-4000-8000-000000000005',
    '30000000-0000-4000-8000-000000000003',
    6
  )$$,
  'P0001',
  'Insufficient wallet balance',
  'purchases above the available balance are rejected'
);

select extensions.is(
  jsonb_build_array(
    (select count(*) from public.packs where user_id = '10000000-0000-4000-8000-000000000001'),
    (select count(*) from public.purchases where user_id = '10000000-0000-4000-8000-000000000001'),
    (select count(*) from public.wallet_entries
      where user_id = '10000000-0000-4000-8000-000000000001'
        and entry_type = 'purchase')
  ),
  '[3, 3, 3]'::jsonb,
  'an insufficient purchase creates no pack, purchase, or debit'
);

select extensions.is(
  (select count(*)::integer from public.brands),
  1,
  'regular users can read active brands only'
);

select extensions.throws_ok(
  $$update public.profiles set is_admin = true
    where id = '10000000-0000-4000-8000-000000000001'$$,
  '42501',
  null,
  'users cannot grant themselves admin privileges'
);

select extensions.throws_ok(
  $$insert into public.packs (user_id, custom_brand_name)
    values ('10000000-0000-4000-8000-000000000001', 'Forged Pack')$$,
  '42501',
  null,
  'clients cannot write private inventory directly'
);

select extensions.throws_ok(
  $$insert into public.wallet_entries (user_id, entry_type, amount, request_id)
    values (
      '10000000-0000-4000-8000-000000000001',
      'top_up',
      100,
      'a2000000-0000-4000-8000-000000000006'
    )$$,
  '42501',
  null,
  'clients cannot directly write wallet entries'
);

select extensions.throws_ok(
  $$insert into public.brands (name) values ('Non-admin Brand')$$,
  '42501',
  null,
  'non-admin users cannot insert brands'
);

update public.brands
set name = 'Non-admin Rename'
where id = '30000000-0000-4000-8000-000000000003';

select extensions.is(
  (select name from public.brands where id = '30000000-0000-4000-8000-000000000003'),
  'Phase 2 Active Brand',
  'non-admin users cannot update brands'
);

select extensions.throws_ok(
  $$update public.smoke_logs set is_turbo = true
    where id = '70000000-0000-4000-8000-000000000007'$$,
  '42501',
  null,
  'users cannot update another users smoke logs'
);

select extensions.throws_ok(
  $$delete from public.smoke_logs
    where id = '70000000-0000-4000-8000-000000000007'$$,
  '42501',
  null,
  'users cannot delete another users smoke logs'
);

reset role;
update public.profiles
set is_admin = true
where id = '20000000-0000-4000-8000-000000000002';

set local role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', true);

select extensions.throws_ok(
  $$select public.log_cigarette(
    'a1000000-0000-4000-8000-000000000011',
    '50000000-0000-4000-8000-000000000005',
    '30000000-0000-4000-8000-000000000003'
  )$$,
  'P0001',
  'Provide a request ID and at most one smoke source',
  'smoke logging rejects ambiguous sources'
);

select extensions.throws_ok(
  $$select public.buy_pack(
    'a2000000-0000-4000-8000-000000000007',
    '30000000-0000-4000-8000-000000000003',
    51
  )$$,
  'P0001',
  'Insufficient wallet balance',
  'admin privileges do not bypass the users wallet balance'
);

select extensions.is(
  (select count(*)::integer from public.packs where user_id = '20000000-0000-4000-8000-000000000002'),
  1,
  'failed purchases do not create packs for users without funds'
);

select extensions.is(
  (select count(*)::integer from public.brands),
  2,
  'admins can read archived brands'
);

insert into public.brands (name)
values ('Admin Created Brand');

select extensions.is(
  (select count(*)::integer from public.brands where name = 'Admin Created Brand'),
  1,
  'admins can insert brands'
);

update public.brands
set is_active = true
where id = '30000000-0000-4000-8000-000000000013';

select extensions.is(
  (select count(*)::integer from public.brands
    where id = '30000000-0000-4000-8000-000000000013'
      and is_active),
  1,
  'admins can update brands'
);

select extensions.is(
  public.log_cigarette(
    'a1000000-0000-4000-8000-000000000001',
    null,
    '30000000-0000-4000-8000-000000000003'
  ) -> 'log' ->> 'source_type',
  'admin_brand',
  'direct brand smoke logs use the admin brand source'
);

select extensions.is(
  (
    select cigarettes_remaining
    from public.packs
    where id = '50000000-0000-4000-8000-000000000005'
  ),
  20,
  'direct brand smoke logs do not consume a pack'
);

select extensions.ok(
  public.log_cigarette(
    'a1000000-0000-4000-8000-000000000001',
    null,
    '30000000-0000-4000-8000-000000000003'
  ) ->> 'duplicate' = 'true'
  and (
    select count(*) = 1
    from public.smoke_logs
    where user_id = '20000000-0000-4000-8000-000000000002'
      and request_id = 'a1000000-0000-4000-8000-000000000001'
  ),
  'smoke log retries return the saved record without duplicating it'
);

with threshold_result as materialized (
  select public.log_cigarette(
    'a1000000-0000-4000-8000-000000000002',
    null,
    '30000000-0000-4000-8000-000000000003'
  ) as response
)
select extensions.ok(
  (select response ->> 'window_count' = '3'
     and response ->> 'turbo_started' = 'true'
   from threshold_result),
  'Turbo starts when the inclusive cigarette threshold is reached'
);

with cooldown_result as materialized (
  select public.log_cigarette(
    'a1000000-0000-4000-8000-000000000003',
    null,
    '30000000-0000-4000-8000-000000000003'
  ) as response
)
select extensions.ok(
  (select response ->> 'turbo_active' = 'true'
      and response ->> 'turbo_started' = 'false'
   from cooldown_result)
  and (
    select count(*) = 1
    from public.turbo_events
    where user_id = '20000000-0000-4000-8000-000000000002'
  ),
  'active Turbo cooldown does not create duplicate events'
);

select extensions.is(
  public.log_cigarette(
    'a1000000-0000-4000-8000-000000000010',
    null,
    null
  ) -> 'log' ->> 'source_type',
  'friend',
  'an unbranded friend smoke log is supported'
);

select extensions.is(
  public.log_friend_cigarette(
    'a1000000-0000-4000-8000-000000000012',
    '30000000-0000-4000-8000-000000000003'
  ) -> 'log' ->> 'source_type',
  'friend',
  'a friend smoke log can include an optional brand'
);

select extensions.ok(
  public.log_friend_cigarette(
    'a1000000-0000-4000-8000-000000000012',
    '30000000-0000-4000-8000-000000000003'
  ) ->> 'duplicate' = 'true'
  and (
    select count(*) = 1
    from public.smoke_logs
    where user_id = '20000000-0000-4000-8000-000000000002'
      and request_id = 'a1000000-0000-4000-8000-000000000012'
  ),
  'friend smoke request retries are idempotent'
);

select extensions.throws_ok(
  $$select public.log_friend_cigarette(
    'a1000000-0000-4000-8000-000000000012',
    null
  )$$,
  'P0001',
  'Request ID was already used for a different smoke source',
  'friend request IDs cannot be reused with a different source'
);

select extensions.is(
  (
    select cigarettes_remaining
    from public.packs
    where id = '50000000-0000-4000-8000-000000000005'
  ),
  20,
  'friend smoke logs do not change pack inventory'
);

select public.set_active_pack('50000000-0000-4000-8000-000000000005');
reset role;
update public.packs
set cigarettes_remaining = 1
where id = '50000000-0000-4000-8000-000000000005';
set local role authenticated;
select set_config('request.jwt.claim.sub', '20000000-0000-4000-8000-000000000002', true);

with pack_log as materialized (
  select public.log_cigarette(
    'a1000000-0000-4000-8000-000000000006',
    '50000000-0000-4000-8000-000000000005',
    null
  ) as result
)
select extensions.is(
  jsonb_build_object(
    'source_type',
    pack_log.result -> 'log' ->> 'source_type',
    'is_turbo',
    pack_log.result -> 'log' -> 'is_turbo'
  ),
  '{
    "source_type": "my_pack",
    "is_turbo": true
  }'::jsonb,
  'pack smoke logging returns the correct source and Turbo state'
)
from pack_log;

select extensions.is(
  public.log_cigarette(
    'a1000000-0000-4000-8000-000000000006',
    '50000000-0000-4000-8000-000000000005',
    null
  ) ->> 'duplicate',
  'true',
  'pack smoke retries do not duplicate or decrement twice'
);

select extensions.ok(
  (
    select cigarettes_remaining = 0 and status = 'finished'
    from public.packs
    where id = '50000000-0000-4000-8000-000000000005'
  )
  and (
    select active_pack_id is null
    from public.profiles
    where id = '20000000-0000-4000-8000-000000000002'
  ),
  'pack smoke logging finishes the pack and clears active selection'
);

select extensions.throws_ok(
  $$select public.log_cigarette(
    'a1000000-0000-4000-8000-000000000007',
    '50000000-0000-4000-8000-000000000005',
    null
  )$$,
  'P0001',
  'Pack is finished',
  'finished packs cannot be logged or decremented below zero'
);

select extensions.throws_ok(
  $$select public.log_cigarette(
    'a1000000-0000-4000-8000-000000000008',
    '40000000-0000-4000-8000-000000000004',
    null
  )$$,
  'P0001',
  'Pack not found',
  'smoke logging rejects another users pack'
);

update public.brands
set is_active = false
where id = '30000000-0000-4000-8000-000000000003';

select extensions.ok(
  exists (
    select 1
    from public.brands
    where id = '30000000-0000-4000-8000-000000000003'
      and not is_active
  )
  and (
    select count(*) = 3
    from public.smoke_logs
    where user_id = '20000000-0000-4000-8000-000000000002'
      and brand_id = '30000000-0000-4000-8000-000000000003'
      and source_type = 'admin_brand'
  ),
  'archiving a brand preserves existing smoke history'
);

select extensions.throws_ok(
  $$select public.log_cigarette(
    'a1000000-0000-4000-8000-000000000004',
    null,
    '30000000-0000-4000-8000-000000000003'
  )$$,
  'P0001',
  'Brand not found',
  'archived brands cannot be used for new smoke logs'
);

select extensions.is(
  (select count(*)::integer from public.smoke_logs),
  7,
  'admin privileges do not grant access to other users private data'
);

set local role anon;

select extensions.throws_ok(
  'select * from public.brands',
  '42501',
  null,
  'anonymous users cannot read brands'
);

select extensions.throws_ok(
  'select * from public.wallet_balances',
  '42501',
  null,
  'anonymous users cannot read wallet balances'
);

select extensions.throws_ok(
  'select * from public.daily_smoke_stats',
  '42501',
  null,
  'anonymous users cannot read daily smoke statistics'
);

select extensions.throws_ok(
  'select public.is_admin()',
  '42501',
  null,
  'anonymous users cannot execute the admin helper'
);

select extensions.throws_ok(
  $$select public.log_cigarette(
    'a1000000-0000-4000-8000-000000000005',
    null,
    '30000000-0000-4000-8000-000000000003'
  )$$,
  '42501',
  null,
  'anonymous users cannot execute the smoke logging RPC'
);

select extensions.throws_ok(
  $$select public.log_friend_cigarette(
    'a1000000-0000-4000-8000-000000000013',
    null
  )$$,
  '42501',
  null,
  'anonymous users cannot execute the friend logging RPC'
);

select extensions.throws_ok(
  $$select public.add_wallet_topup(
    'a2000000-0000-4000-8000-000000000008',
    10
  )$$,
  '42501',
  null,
  'anonymous users cannot execute the wallet top-up RPC'
);

select extensions.throws_ok(
  $$select public.buy_pack(
    'a2000000-0000-4000-8000-000000000009',
    '30000000-0000-4000-8000-000000000003',
    1
  )$$,
  '42501',
  null,
  'anonymous users cannot execute the purchase RPC'
);

select extensions.throws_ok(
  $$select public.set_active_pack(
    '50000000-0000-4000-8000-000000000005'
  )$$,
  '42501',
  null,
  'anonymous users cannot execute the pack selection RPC'
);

reset role;
delete from auth.users
where id = '10000000-0000-4000-8000-000000000001';

select extensions.is(
  (
    (select count(*) from public.profiles where id = '10000000-0000-4000-8000-000000000001')
    + (select count(*) from public.packs where user_id = '10000000-0000-4000-8000-000000000001')
    + (select count(*) from public.smoke_logs where user_id = '10000000-0000-4000-8000-000000000001')
    + (select count(*) from public.purchases where user_id = '10000000-0000-4000-8000-000000000001')
    + (select count(*) from public.wallet_entries where user_id = '10000000-0000-4000-8000-000000000001')
    + (select count(*) from public.coffee_timers where user_id = '10000000-0000-4000-8000-000000000001')
    + (select count(*) from public.turbo_events where user_id = '10000000-0000-4000-8000-000000000001')
  ),
  0::bigint,
  'account deletion removes all dependent user data'
);

select extensions.is(
  (select count(*) from public.smoke_logs where user_id = '20000000-0000-4000-8000-000000000002'),
  7::bigint,
  'account deletion does not affect another user'
);

select * from extensions.finish();
rollback;
