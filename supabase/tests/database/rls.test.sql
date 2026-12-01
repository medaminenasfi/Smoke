begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(22);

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
  1,
  'users can read only their own smoke logs'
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
  (select count(*)::integer from public.smoke_logs),
  1,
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
  'select public.is_admin()',
  '42501',
  null,
  'anonymous users cannot execute the admin helper'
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
  1::bigint,
  'account deletion does not affect another user'
);

select * from extensions.finish();
rollback;
