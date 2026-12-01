const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { PGlite } = require('@electric-sql/pglite');

const userA = '10000000-0000-4000-8000-000000000001';
const userB = '20000000-0000-4000-8000-000000000002';
const brandA = '30000000-0000-4000-8000-000000000003';
const packA = '40000000-0000-4000-8000-000000000004';
const packB = '50000000-0000-4000-8000-000000000005';
const smokeA = '60000000-0000-4000-8000-000000000006';
const smokeB = '70000000-0000-4000-8000-000000000007';
const purchaseA = '80000000-0000-4000-8000-000000000008';

async function expectDatabaseError(database, query, message) {
  await assert.rejects(database.query(query.sql, query.params), message);
}

async function run() {
  const database = new PGlite();
  let checks = 0;

  function check(condition, message) {
    assert.ok(condition, message);
    checks += 1;
    console.log(`PASS: ${message}`);
  }

  try {
    await database.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
    `);

    const migration = fs.readFileSync(
      path.resolve(
        process.cwd(),
        'supabase/migrations/20261201000000_initial_schema.sql',
      ),
      'utf8',
    );
    await database.exec(migration);
    await database.query('insert into auth.users (id) values ($1), ($2)', [
      userA,
      userB,
    ]);

    const profiles = await database.query(
      'select id, timezone, is_admin from public.profiles order by id',
    );
    check(profiles.rows.length === 2, 'auth user trigger creates profiles');
    check(
      profiles.rows.every(
        (row) => row.timezone === 'Africa/Tunis' && !row.is_admin,
      ),
      'profiles get the expected default timezone and no admin privileges',
    );

    await expectDatabaseError(
      database,
      {
        sql: `update public.profiles set timezone = 'Not/A_Timezone' where id = $1`,
        params: [userA],
      },
      /Invalid IANA time zone/,
    );
    check(true, 'profile timezone validation rejects invalid zones');

    await database.exec(`
      insert into public.brands (id, name, is_active) values
        ('${brandA}', 'Active Brand', true),
        ('30000000-0000-4000-8000-000000000013', 'Archived Brand', false);
      insert into public.packs (id, user_id, custom_brand_name, cigarettes_initial, cigarettes_remaining)
        values ('${packA}', '${userA}', 'Personal', 20, 20),
               ('${packB}', '${userB}', 'Other', 20, 20);
      insert into public.smoke_logs (id, user_id, pack_id, source_type, request_id)
        values ('${smokeA}', '${userA}', '${packA}', 'my_pack', '60000000-0000-4000-8000-000000000016'),
               ('${smokeB}', '${userB}', '${packB}', 'my_pack', '70000000-0000-4000-8000-000000000017');
      insert into public.purchases (id, user_id, pack_id, amount, request_id)
        values ('${purchaseA}', '${userA}', '${packA}', 10, '80000000-0000-4000-8000-000000000018');
      insert into public.wallet_entries (user_id, entry_type, amount, request_id)
        values ('${userA}', 'top_up', 25, '90000000-0000-4000-8000-000000000009');
      insert into public.wallet_entries (user_id, entry_type, amount, purchase_id)
        values ('${userA}', 'purchase', 10, '${purchaseA}');
      insert into public.coffee_timers (user_id, rule_type, rule_value)
        values ('${userA}', 'time', 20);
      insert into public.turbo_events (user_id, cooldown_ends_at, cigarette_count)
        values ('${userA}', now() + interval '45 minutes', 3);
    `);

    await expectDatabaseError(
      database,
      {
        sql: `insert into public.smoke_logs (user_id, pack_id, source_type, request_id)
              values ($1, $2, 'my_pack', '60000000-0000-4000-8000-000000000026')`,
        params: [userA, packB],
      },
      /smoke_logs_user_pack_fk/,
    );
    check(true, 'composite foreign key prevents referencing another user pack');

    await expectDatabaseError(
      database,
      {
        sql: `insert into public.coffee_timers (user_id, rule_type, rule_value)
              values ($1, 'count', 2)`,
        params: [userA],
      },
      /one_open_timer_per_user/,
    );
    check(true, 'partial unique index allows only one open timer per user');

    await database.exec('set role authenticated');
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userA],
    );
    const ownerLogs = await database.query('select id from public.smoke_logs');
    check(
      ownerLogs.rows.length === 1 && ownerLogs.rows[0].id === smokeA,
      'RLS limits private reads to the authenticated owner',
    );
    const userBrands = await database.query(
      'select name from public.brands order by name',
    );
    check(
      userBrands.rows.length === 1 &&
        userBrands.rows[0].name === 'Active Brand',
      'regular users see only active brands',
    );
    await expectDatabaseError(
      database,
      {
        sql: 'update public.profiles set is_admin = true where id = $1',
        params: [userA],
      },
      /permission denied/,
    );
    check(true, 'users cannot grant themselves admin privileges');
    await expectDatabaseError(
      database,
      {
        sql: `insert into public.packs (user_id, custom_brand_name) values ($1, 'Forged')`,
        params: [userA],
      },
      /permission denied/,
    );
    check(true, 'clients cannot write private inventory directly');

    await database.exec(
      `reset role; update public.profiles set is_admin = true where id = '${userB}'`,
    );
    await database.exec('set role authenticated');
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userB],
    );
    const adminBrands = await database.query('select name from public.brands');
    const adminLogs = await database.query('select id from public.smoke_logs');
    check(adminBrands.rows.length === 2, 'admins can read archived brands');
    check(
      adminLogs.rows.length === 1 && adminLogs.rows[0].id === smokeB,
      'admin role does not grant cross-user access to private data',
    );

    await database.exec('reset role; set role anon');
    await expectDatabaseError(
      database,
      { sql: 'select * from public.brands' },
      /permission denied/,
    );
    check(true, 'anonymous users cannot read the brand catalog');
    await expectDatabaseError(
      database,
      { sql: 'select public.is_admin()' },
      /permission denied/,
    );
    check(true, 'anonymous users cannot execute the admin helper');

    await database.exec(
      `reset role; delete from auth.users where id = '${userA}'`,
    );
    const deletion = await database.query(
      `select
        (select count(*)::integer from public.profiles where id = $1) as profiles,
        (select count(*)::integer from public.packs where user_id = $1) as packs,
        (select count(*)::integer from public.smoke_logs where user_id = $1) as logs,
        (select count(*)::integer from public.purchases where user_id = $1) as purchases,
        (select count(*)::integer from public.wallet_entries where user_id = $1) as wallet,
        (select count(*)::integer from public.coffee_timers where user_id = $1) as timers,
        (select count(*)::integer from public.turbo_events where user_id = $1) as turbo_events,
        (select count(*)::integer from public.smoke_logs where user_id = $2) as other_user_logs`,
      [userA, userB],
    );
    check(
      Object.entries(deletion.rows[0])
        .filter(([key]) => key !== 'other_user_logs')
        .every(([, value]) => Number(value) === 0),
      'account deletion cascades user-owned data',
    );
    check(
      Number(deletion.rows[0].other_user_logs) === 1,
      'account deletion preserves other users data',
    );

    console.log(`Database migration checks passed: ${checks}`);
  } finally {
    await database.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
