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

    const migrationsDirectory = path.resolve(
      process.cwd(),
      'supabase/migrations',
    );
    const migrations = fs
      .readdirSync(migrationsDirectory)
      .filter((file) => file.endsWith('.sql'))
      .sort();
    for (const migrationFile of migrations) {
      await database.exec(
        fs.readFileSync(path.join(migrationsDirectory, migrationFile), 'utf8'),
      );
    }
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
      insert into public.wallet_entries (user_id, entry_type, amount, request_id)
        values ('${userB}', 'top_up', 50, '90000000-0000-4000-8000-000000000010');
      insert into public.coffee_timers (user_id, rule_type, rule_value)
        values ('${userA}', 'time', 20);
      insert into public.turbo_events (user_id, cooldown_ends_at, cigarette_count)
        values ('${userA}', now() + interval '45 minutes', 3);
    `);

    await database.exec('set role authenticated');
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userA],
    );
    const ownerBalance = await database.query(
      'select user_id, balance from public.wallet_balances',
    );
    check(
      ownerBalance.rows.length === 1 &&
        ownerBalance.rows[0].user_id === userA &&
        Number(ownerBalance.rows[0].balance) === 15,
      'wallet balance view exposes only the authenticated users balance',
    );

    const topupRequestId = 'a2000000-0000-4000-8000-000000000001';
    const topup = await database.query(
      'select public.add_wallet_topup($1, $2) as result',
      [topupRequestId, 5.25],
    );
    const repeatedTopup = await database.query(
      'select public.add_wallet_topup($1, $2) as result',
      [topupRequestId, 5.25],
    );
    check(
      topup.rows[0].result.duplicate === false &&
        repeatedTopup.rows[0].result.duplicate === true &&
        repeatedTopup.rows[0].result.balance === 20.25,
      'wallet top-ups are credited once and safely retryable',
    );
    await expectDatabaseError(
      database,
      {
        sql: 'select public.add_wallet_topup($1, $2)',
        params: [topupRequestId, 6],
      },
      /Request ID was already used for a different top-up/,
    );
    check(true, 'top-up request IDs cannot be reused with changed amounts');
    await expectDatabaseError(
      database,
      {
        sql: 'select public.add_wallet_topup($1, $2)',
        params: ['a2000000-0000-4000-8000-000000000002', 1.001],
      },
      /positive amount with at most two decimals/,
    );
    check(true, 'top-ups reject amounts with more than two decimal places');
    await expectDatabaseError(
      database,
      {
        sql: 'select public.add_wallet_topup($1, $2)',
        params: ['a2000000-0000-4000-8000-000000000008', 0],
      },
      /positive amount with at most two decimals/,
    );
    check(true, 'top-ups reject zero amounts');

    const purchaseRequestId = 'a2000000-0000-4000-8000-000000000003';
    const boughtPack = await database.query(
      'select public.buy_pack($1, $2, $3) as result',
      [purchaseRequestId, brandA, 12.5],
    );
    const repeatedPurchase = await database.query(
      'select public.buy_pack($1, $2, $3) as result',
      [purchaseRequestId, brandA, 12.5],
    );
    check(
      boughtPack.rows[0].result.pack.cigarettes_initial === 20 &&
        boughtPack.rows[0].result.pack.cigarettes_remaining === 20 &&
        boughtPack.rows[0].result.balance === 7.75 &&
        boughtPack.rows[0].result.active_pack_id ===
          boughtPack.rows[0].result.pack.id &&
        repeatedPurchase.rows[0].result.duplicate === true,
      'purchase atomically creates a full pack, sets the first active pack, debits once, and retries safely',
    );
    const laterPurchase = await database.query(
      'select public.buy_pack($1, $2, $3) as result',
      ['a2000000-0000-4000-8000-000000000007', brandA, 1],
    );
    check(
      laterPurchase.rows[0].result.active_pack_id ===
        boughtPack.rows[0].result.pack.id &&
        laterPurchase.rows[0].result.pack.id !==
          boughtPack.rows[0].result.pack.id,
      'later purchases do not silently switch the selected active pack',
    );
    const purchaseCounts = await database.query(
      `select
        (select count(*)::integer from public.packs where user_id = $1) as packs,
        (select count(*)::integer from public.purchases where user_id = $1) as purchases,
        (select count(*)::integer from public.wallet_entries
          where user_id = $1 and entry_type = 'purchase') as debits`,
      [userA],
    );
    check(
      purchaseCounts.rows[0].packs === 3 &&
        purchaseCounts.rows[0].purchases === 3 &&
        purchaseCounts.rows[0].debits === 3,
      'purchase retries do not duplicate packs, purchase rows, or wallet debits',
    );
    await expectDatabaseError(
      database,
      {
        sql: 'select public.buy_pack($1, $2, $3)',
        params: [purchaseRequestId, brandA, 11],
      },
      /Request ID was already used for a different purchase/,
    );
    check(true, 'purchase request IDs cannot be reused with changed details');
    await expectDatabaseError(
      database,
      {
        sql: 'select public.buy_pack($1, $2, $3)',
        params: ['a2000000-0000-4000-8000-000000000004', brandA, 1.111],
      },
      /positive amount with at most two decimals/,
    );
    check(true, 'purchases reject prices with more than two decimal places');
    await expectDatabaseError(
      database,
      {
        sql: 'select public.buy_pack($1, $2, $3)',
        params: ['a2000000-0000-4000-8000-000000000009', brandA, 0],
      },
      /positive amount with at most two decimals/,
    );
    check(true, 'purchases reject zero prices');

    await database.query('select public.set_active_pack($1)', [packA]);
    await expectDatabaseError(
      database,
      {
        sql: 'select public.set_active_pack($1)',
        params: [packB],
      },
      /Active pack not found/,
    );
    check(true, 'active pack selection is restricted to owned active packs');
    await database.exec(
      `reset role; update public.packs set status = 'finished' where id = '${packA}'`,
    );
    const clearedSelection = await database.query(
      'select active_pack_id from public.profiles where id = $1',
      [userA],
    );
    check(
      clearedSelection.rows[0].active_pack_id === null,
      'finishing the selected pack clears the active pack selection',
    );

    await database.exec('set role authenticated');
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userB],
    );
    await expectDatabaseError(
      database,
      {
        sql: 'select public.buy_pack($1, $2, $3)',
        params: ['a2000000-0000-4000-8000-000000000005', brandA, 51],
      },
      /Insufficient wallet balance/,
    );
    const noPartialPurchase = await database.query(
      `select
        (select count(*)::integer from public.packs where user_id = $1) as packs,
        (select count(*)::integer from public.purchases where user_id = $1) as purchases,
        (select count(*)::integer from public.wallet_entries
          where user_id = $1 and entry_type = 'purchase') as debits`,
      [userB],
    );
    check(
      noPartialPurchase.rows[0].packs === 1 &&
        noPartialPurchase.rows[0].purchases === 0 &&
        noPartialPurchase.rows[0].debits === 0,
      'insufficient funds leave packs, purchases, and wallet entries unchanged',
    );
    await database.exec('reset role');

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
    await expectDatabaseError(
      database,
      {
        sql: `insert into public.wallet_entries (user_id, entry_type, amount, request_id)
              values ($1, 'top_up', 100, 'a2000000-0000-4000-8000-000000000006')`,
        params: [userA],
      },
      /permission denied/,
    );
    check(true, 'clients cannot directly write wallet entries');
    await expectDatabaseError(
      database,
      {
        sql: `insert into public.brands (name) values ('Non-admin brand')`,
      },
      /row-level security policy/,
    );
    check(true, 'non-admin users cannot create shared brands');
    await database.query(
      `update public.brands set name = 'Non-admin rename' where id = $1`,
      [brandA],
    );
    const unchangedBrand = await database.query(
      'select name from public.brands where id = $1',
      [brandA],
    );
    check(
      unchangedBrand.rows[0].name === 'Active Brand',
      'non-admin users cannot edit shared brands',
    );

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
    const insertedBrand = await database.query(
      `insert into public.brands (name, cigarettes_per_pack, reference_price)
       values ('Admin Created Brand', 20, 12.5)
       returning id`,
    );
    const adminBrandId = insertedBrand.rows[0].id;
    check(true, 'admins can create shared brands');
    await database.query(
      `update public.brands
       set name = 'Admin Edited Brand', cigarettes_per_pack = 25
       where id = $1`,
      [adminBrandId],
    );
    const editedBrand = await database.query(
      `select name, cigarettes_per_pack from public.brands where id = $1`,
      [adminBrandId],
    );
    check(
      editedBrand.rows[0].name === 'Admin Edited Brand' &&
        editedBrand.rows[0].cigarettes_per_pack === 25,
      'admins can edit shared brands',
    );

    const requestId1 = 'a1000000-0000-4000-8000-000000000001';
    const firstLog = await database.query(
      `select public.log_cigarette($1, null, $2) as result`,
      [requestId1, adminBrandId],
    );
    check(
      firstLog.rows[0].result.log.source_type === 'admin_brand' &&
        firstLog.rows[0].result.log.brand_id === adminBrandId &&
        firstLog.rows[0].result.log.pack_id === null,
      'brand smoke logs store their brand without a pack',
    );
    const packAfterBrandLog = await database.query(
      'select cigarettes_remaining from public.packs where id = $1',
      [packB],
    );
    check(
      packAfterBrandLog.rows[0].cigarettes_remaining === 20,
      'brand smoke logging does not decrement pack inventory',
    );
    const duplicateLog = await database.query(
      `select public.log_cigarette($1, null, $2) as result`,
      [requestId1, adminBrandId],
    );
    const duplicateCount = await database.query(
      'select count(*)::integer as count from public.smoke_logs where user_id = $1 and request_id = $2',
      [userB, requestId1],
    );
    check(
      duplicateLog.rows[0].result.duplicate === true &&
        duplicateCount.rows[0].count === 1,
      'smoke log retries are idempotent',
    );
    const requestId2 = 'a1000000-0000-4000-8000-000000000002';
    const thresholdLog = await database.query(
      `select public.log_cigarette($1, null, $2) as result`,
      [requestId2, adminBrandId],
    );
    check(
      thresholdLog.rows[0].result.window_count === 3 &&
        thresholdLog.rows[0].result.turbo_started === true,
      'Turbo starts at the inclusive cigarette threshold',
    );
    const requestId3 = 'a1000000-0000-4000-8000-000000000003';
    const cooldownLog = await database.query(
      `select public.log_cigarette($1, null, $2) as result`,
      [requestId3, adminBrandId],
    );
    const turboEvents = await database.query(
      'select count(*)::integer as count from public.turbo_events where user_id = $1',
      [userB],
    );
    check(
      cooldownLog.rows[0].result.turbo_active === true &&
        cooldownLog.rows[0].result.turbo_started === false &&
        turboEvents.rows[0].count === 1,
      'active Turbo cooldown does not create duplicate events',
    );
    await database.query(
      'update public.brands set is_active = false where id = $1',
      [adminBrandId],
    );
    const archivedBrand = await database.query(
      'select is_active from public.brands where id = $1',
      [adminBrandId],
    );
    const retainedLogs = await database.query(
      'select count(*)::integer as count from public.smoke_logs where user_id = $1 and brand_id = $2',
      [userB, adminBrandId],
    );
    check(
      archivedBrand.rows[0].is_active === false &&
        retainedLogs.rows[0].count === 3,
      'archiving a brand preserves its smoke history',
    );
    await expectDatabaseError(
      database,
      {
        sql: `select public.log_cigarette(
          'a1000000-0000-4000-8000-000000000004',
          null,
          $1
        )`,
        params: [adminBrandId],
      },
      /Brand not found/,
    );
    check(true, 'archived brands cannot be used for new smoke logs');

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
    await expectDatabaseError(
      database,
      {
        sql: `select public.log_cigarette(
          'a1000000-0000-4000-8000-000000000005',
          null,
          $1
        )`,
        params: [brandA],
      },
      /permission denied/,
    );
    check(true, 'anonymous users cannot execute the smoke logging RPC');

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
      Number(deletion.rows[0].other_user_logs) === 4,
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
