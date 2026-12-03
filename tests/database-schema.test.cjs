const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { PGlite } = require('@electric-sql/pglite');

const userA = '10000000-0000-4000-8000-000000000001';
const userB = '20000000-0000-4000-8000-000000000002';
const userC = '30000000-0000-4000-8000-000000000003';
const userD = '90000000-0000-4000-8000-000000000002';
const userE = '90000000-0000-4000-8000-000000000003';
const userF = '90000000-0000-4000-8000-000000000004';
const userG = '90000000-0000-4000-8000-000000000005';
const userH = '90000000-0000-4000-8000-000000000006';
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
      `select id, timezone, is_admin, turbo_limit,
       turbo_window_minutes, turbo_cooldown_minutes
       from public.profiles order by id`,
    );
    check(profiles.rows.length === 2, 'auth user trigger creates profiles');
    check(
      profiles.rows.every(
        (row) => row.timezone === 'Africa/Tunis' && !row.is_admin,
      ),
      'profiles get the expected default timezone and no admin privileges',
    );
    check(
      profiles.rows.every(
        (row) =>
          row.turbo_limit === 3 &&
          row.turbo_window_minutes === 60 &&
          row.turbo_cooldown_minutes === 45,
      ),
      'profiles get the default Turbo threshold and rolling window',
    );
    await database.query('insert into auth.users (id) values ($1)', [userC]);
    await database.query('insert into auth.users (id) values ($1), ($2)', [
      userD,
      userE,
    ]);
    await database.query('insert into auth.users (id) values ($1)', [userF]);
    await database.query('insert into auth.users (id) values ($1)', [userH]);
    await database.query(
      `update public.profiles
       set timezone = 'America/Los_Angeles'
       where id in ($1, $2)`,
      [userD, userE],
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

    await database.exec('set role authenticated');
    await database.query(
      "select set_config('request.jwt.claim.sub', $1, false)",
      [userA],
    );
    const savedTurboSettings = await database.query(
      'select public.update_turbo_settings($1, $2, $3) as settings',
      [4, 30, 20],
    );
    check(
      savedTurboSettings.rows[0].settings.turbo_limit === 4 &&
        savedTurboSettings.rows[0].settings.turbo_window_minutes === 30 &&
        savedTurboSettings.rows[0].settings.turbo_cooldown_minutes === 20,
      'users can save their own valid Turbo rules',
    );
    await expectDatabaseError(
      database,
      {
        sql: 'select public.update_turbo_settings($1, $2, $3)',
        params: [0, 30, 20],
      },
      /Invalid Turbo settings/,
    );
    check(true, 'Turbo settings reject invalid server-side values');
    await expectDatabaseError(
      database,
      {
        sql: `update public.profiles set turbo_limit = 1 where id = $1`,
        params: [userA],
      },
      /permission denied/,
    );
    check(true, 'users can change Turbo rules only through the validated RPC');
    await database.exec('reset role');
    await database.query(
      `update public.profiles
       set turbo_limit = 3, turbo_window_minutes = 60, turbo_cooldown_minutes = 45
       where id = $1`,
      [userA],
    );

    await database.exec(`
      insert into public.brands (id, name, is_active) values
        ('${brandA}', 'Active Brand', true),
        ('30000000-0000-4000-8000-000000000013', 'Archived Brand', false);
      insert into public.packs (id, user_id, custom_brand_name, cigarettes_initial, cigarettes_remaining)
        values ('${packA}', '${userA}', 'Personal', 20, 20),
               ('${packB}', '${userB}', 'Other', 20, 20),
               ('40000000-0000-4000-8000-000000000061', '${userF}', 'Purchased pack', 20, 20);
      insert into public.smoke_logs (id, user_id, pack_id, source_type, request_id)
        values ('${smokeA}', '${userA}', '${packA}', 'my_pack', '60000000-0000-4000-8000-000000000016'),
               ('${smokeB}', '${userB}', '${packB}', 'my_pack', '70000000-0000-4000-8000-000000000017');
      insert into public.purchases (id, user_id, pack_id, amount, request_id)
        values
          ('${purchaseA}', '${userA}', '${packA}', 10, '80000000-0000-4000-8000-000000000018'),
          ('80000000-0000-4000-8000-000000000061', '${userF}', '40000000-0000-4000-8000-000000000061', 9, '80000000-0000-4000-8000-000000000071');
      insert into public.wallet_entries (user_id, entry_type, amount, request_id)
        values ('${userA}', 'top_up', 25, '90000000-0000-4000-8000-000000000009');
      insert into public.wallet_entries (user_id, entry_type, amount, request_id)
        values ('${userF}', 'top_up', 10, '90000000-0000-4000-8000-000000000061');
      insert into public.wallet_entries (user_id, entry_type, amount, purchase_id)
        values
          ('${userA}', 'purchase', 10, '${purchaseA}'),
          ('${userF}', 'purchase', 9, '80000000-0000-4000-8000-000000000061');
      insert into public.wallet_entries (user_id, entry_type, amount, request_id)
        values ('${userB}', 'top_up', 50, '90000000-0000-4000-8000-000000000010');
      insert into public.coffee_timers (user_id, rule_type, rule_value)
        values ('${userA}', 'time', 20);
      insert into public.turbo_events (user_id, cooldown_ends_at, cigarette_count)
        values ('${userA}', now() + interval '45 minutes', 3);
      delete from public.packs
        where id = '40000000-0000-4000-8000-000000000061';
      update public.profiles
        set timezone = 'America/Los_Angeles'
        where id = '${userA}';
      update public.smoke_logs
        set smoked_at = '2025-12-01T12:00:00Z'
        where id = '${smokeA}';
      insert into public.smoke_logs (
        id, user_id, pack_id, source_type, request_id, smoked_at
      ) values
        (
          '60000000-0000-4000-8000-000000000026',
          '${userA}',
          '${packA}',
          'my_pack',
          '60000000-0000-4000-8000-000000000036',
          '2026-01-02T07:30:00Z'
        ),
        (
          '60000000-0000-4000-8000-000000000027',
          '${userA}',
          '${packA}',
          'my_pack',
          '60000000-0000-4000-8000-000000000037',
          '2026-01-02T08:30:00Z'
        );
      insert into public.smoke_logs (
        id, user_id, pack_id, source_type, request_id, smoked_at
      ) values (
        '60000000-0000-4000-8000-000000000028',
        '${userA}',
        '${packA}',
        'my_pack',
        '60000000-0000-4000-8000-000000000038',
        now() - interval '30 seconds'
      );
      insert into public.smoke_logs (
      id, user_id, brand_id, source_type, request_id, smoked_at
      ) values
      (
        '60000000-0000-4000-8000-000000000061',
        '${userD}',
        '${brandA}',
        'admin_brand',
        '60000000-0000-4000-8000-000000000071',
        '2025-03-09T09:30:00Z'
      ),
      (
        '60000000-0000-4000-8000-000000000062',
        '${userD}',
        '${brandA}',
        'admin_brand',
        '60000000-0000-4000-8000-000000000072',
        '2025-03-09T10:30:00Z'
      );
      insert into public.smoke_logs (
      id, user_id, brand_id, source_type, request_id, smoked_at
      )
      select
      md5('statistics-boundary-log-' || entry.kind)::uuid,
      '${userE}',
      '${brandA}',
      'admin_brand',
      md5('statistics-boundary-request-' || entry.kind)::uuid,
      entry.smoked_at
      from (
      values
        (
          'today',
          now() - interval '1 minute'
        ),
        (
          'week-start',
          date_trunc('week', now() at time zone 'America/Los_Angeles')
            at time zone 'America/Los_Angeles'
        ),
        (
          'before-week-start',
          (date_trunc('week', now() at time zone 'America/Los_Angeles')
            - interval '1 microsecond')
            at time zone 'America/Los_Angeles'
        ),
        (
          'month-start',
          date_trunc('month', now() at time zone 'America/Los_Angeles')
            at time zone 'America/Los_Angeles'
        )
      ) as entry(kind, smoked_at);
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
    const ownerDailyStats = await database.query(
      `select day::text as day, cigarette_count
       from public.daily_smoke_stats
       where user_id = $1 and day between '2026-01-01' and '2026-01-02'
       order by day`,
      [userA],
    );
    check(
      ownerDailyStats.rows.length === 2 &&
        ownerDailyStats.rows[0].day === '2026-01-01' &&
        ownerDailyStats.rows[1].day === '2026-01-02' &&
        ownerDailyStats.rows.every((row) => row.cigarette_count === 1),
      'daily smoke statistics group logs by the profile time zone',
    );
    const ownerStatistics = await database.query(
      'select public.get_statistics() as result',
    );
    const ownerStats = ownerStatistics.rows[0].result;
    check(
      ownerStats.periods.today.cigarettes === 1 &&
        ownerStats.periods.week.cigarettes === 1 &&
        ownerStats.periods.month.cigarettes === 1 &&
        ownerStats.periods.allTime.cigarettes === 4 &&
        ownerStats.periods.today.spending === 10 &&
        ownerStats.periods.week.spending === 10 &&
        ownerStats.periods.month.spending === 10 &&
        ownerStats.periods.allTime.spending === 10 &&
        ownerStats.walletBalance === 15 &&
        ownerStats.periods.today.estimatedCostPerCigarette === 0.5,
      'statistics return local-period cigarette counts, actual spending, wallet balance, and pack-based cost',
    );
    check(
      ownerStats.dailyTrend.length === 30 &&
        ownerStats.monthlyTrend.length === 12 &&
        ownerStats.busiestHours.length === 24 &&
        ownerStats.dailyTrend.at(-1).date === ownerStats.asOfDate &&
        ownerStats.dailyTrend.at(-1).cigarettes === 1 &&
        ownerStats.busiestHours.reduce(
          (total, item) => total + item.cigarettes,
          0,
        ) === 1,
      'statistics charts return bounded local-day, monthly, and hourly series',
    );
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userD],
    );
    const daylightSavingStats = await database.query(
      `select day::text as day, cigarette_count
       from public.daily_smoke_stats
       where user_id = $1 and day = '2025-03-09'`,
      [userD],
    );
    const daylightSavingHours = await database.query(
      `select array_agg(
         extract(hour from smoked_at at time zone 'America/Los_Angeles')::integer
         order by smoked_at
       ) as hours
       from public.smoke_logs
       where user_id = $1`,
      [userD],
    );
    check(
      daylightSavingStats.rows.length === 1 &&
        daylightSavingStats.rows[0].cigarette_count === 2 &&
        daylightSavingHours.rows[0].hours.join(',') === '1,3',
      'statistics group spring daylight-saving logs by local date and hour',
    );
    await database.exec('reset role');
    await database.exec(`
      insert into public.smoke_logs (
        id, user_id, brand_id, source_type, request_id, smoked_at
      )
      select
        md5('statistics-high-volume-log-' || series)::uuid,
        '${userD}',
        '${brandA}',
        'admin_brand',
        md5('statistics-high-volume-request-' || series)::uuid,
        now() - make_interval(days => series % 180)
          + make_interval(secs => series)
      from generate_series(1, 1000) as series;
    `);
    await database.exec('set role authenticated');
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userD],
    );
    const highVolumeStatistics = await database.query(
      'select public.get_statistics() as result',
    );
    check(
      highVolumeStatistics.rows[0].result.periods.allTime.cigarettes === 1002 &&
        highVolumeStatistics.rows[0].result.dailyTrend.length === 30 &&
        highVolumeStatistics.rows[0].result.monthlyTrend.length === 12 &&
        highVolumeStatistics.rows[0].result.busiestHours.length === 24,
      'statistics handle high-volume history with bounded chart output',
    );
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userE],
    );
    const boundaryStatistics = await database.query(
      `select public.get_statistics() as result,
         case
           when date_trunc(
             'month', now() at time zone 'America/Los_Angeles'
           ) >= date_trunc(
             'week', now() at time zone 'America/Los_Angeles'
           ) then 3
           else 2
         end as expected_week_count,
         case
           when date_trunc(
             'week', now() at time zone 'America/Los_Angeles'
           ) >= date_trunc(
             'month', now() at time zone 'America/Los_Angeles'
           ) then 3
           else 2
         end as expected_month_count`,
    );
    const boundaryStats = boundaryStatistics.rows[0];
    check(
      boundaryStats.result.periods.today.cigarettes === 1 &&
        boundaryStats.result.periods.week.cigarettes ===
          boundaryStats.expected_week_count &&
        boundaryStats.result.periods.month.cigarettes ===
          boundaryStats.expected_month_count &&
        boundaryStats.result.periods.allTime.cigarettes === 4,
      'statistics include exact Monday and month starts and exclude the preceding Sunday',
    );
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userF],
    );
    const purchaseWithoutLogs = await database.query(
      'select public.get_statistics() as result',
    );
    check(
      purchaseWithoutLogs.rows[0].result.periods.allTime.cigarettes === 0 &&
        purchaseWithoutLogs.rows[0].result.periods.allTime.spending === 9 &&
        purchaseWithoutLogs.rows[0].result.periods.allTime
          .averageCigarettesPerDay === null &&
        purchaseWithoutLogs.rows[0].result.periods.allTime
          .estimatedCostPerCigarette === null &&
        purchaseWithoutLogs.rows[0].result.walletBalance === 1,
      'statistics keep purchase spending and wallet balance when no logs or linked pack size remain',
    );
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userB],
    );
    const otherUserDailyStats = await database.query(
      `select count(*)::integer as count
       from public.daily_smoke_stats
       where user_id = $1`,
      [userB],
    );
    check(
      otherUserDailyStats.rows[0].count === 1,
      'daily smoke statistics expose only the authenticated users rows',
    );
    const otherUserStatistics = await database.query(
      'select public.get_statistics() as result',
    );
    check(
      otherUserStatistics.rows[0].result.periods.allTime.cigarettes === 1 &&
        otherUserStatistics.rows[0].result.periods.allTime.spending === 0 &&
        otherUserStatistics.rows[0].result.periods.allTime
          .estimatedCostPerCigarette === null &&
        otherUserStatistics.rows[0].result.walletBalance === 50,
      'statistics RPC scopes counts and wallet balance to the authenticated user',
    );
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userC],
    );
    const emptyStatistics = await database.query(
      'select public.get_statistics() as result',
    );
    check(
      emptyStatistics.rows[0].result.periods.allTime.cigarettes === 0 &&
        emptyStatistics.rows[0].result.periods.allTime.spending === 0 &&
        emptyStatistics.rows[0].result.periods.allTime
          .averageCigarettesPerDay === null &&
        emptyStatistics.rows[0].result.periods.allTime.averageSpendingPerDay ===
          null &&
        emptyStatistics.rows[0].result.periods.allTime
          .estimatedCostPerCigarette === null &&
        emptyStatistics.rows[0].result.walletBalance === 0,
      'statistics return zero totals and null all-time averages when history is empty',
    );
    await database.exec('reset role');
    await database.query(
      `update public.profiles set timezone = 'America/Los_Angeles' where id = $1`,
      [userC],
    );
    await database.exec(`
      insert into public.packs (
        id, user_id, custom_brand_name, cigarettes_initial, cigarettes_remaining
      ) values
        ('40000000-0000-4000-8000-000000000041', '${userC}', 'Stats current', 20, 20),
        ('40000000-0000-4000-8000-000000000042', '${userC}', 'Stats week', 20, 20),
        ('40000000-0000-4000-8000-000000000043', '${userC}', 'Stats month', 20, 20);
      insert into public.purchases (
        id, user_id, pack_id, amount, request_id, purchased_at
      ) values
        (
          '80000000-0000-4000-8000-000000000041',
          '${userC}',
          '40000000-0000-4000-8000-000000000041',
          3,
          '80000000-0000-4000-8000-000000000051',
          now()
        ),
        (
          '80000000-0000-4000-8000-000000000042',
          '${userC}',
          '40000000-0000-4000-8000-000000000042',
          5,
          '80000000-0000-4000-8000-000000000052',
          (((now() at time zone 'America/Los_Angeles')::date - 8)::timestamp
            + time '12:00') at time zone 'America/Los_Angeles'
        ),
        (
          '80000000-0000-4000-8000-000000000043',
          '${userC}',
          '40000000-0000-4000-8000-000000000043',
          7,
          '80000000-0000-4000-8000-000000000053',
          (date_trunc('month', now() at time zone 'America/Los_Angeles')
            - interval '1 month' + interval '10 days')
            at time zone 'America/Los_Angeles'
        );
      insert into public.wallet_entries (user_id, entry_type, amount, request_id)
        values ('${userC}', 'top_up', 20, '90000000-0000-4000-8000-000000000041');
      insert into public.wallet_entries (user_id, entry_type, amount, purchase_id)
        values
          ('${userC}', 'purchase', 3, '80000000-0000-4000-8000-000000000041'),
          ('${userC}', 'purchase', 5, '80000000-0000-4000-8000-000000000042'),
          ('${userC}', 'purchase', 7, '80000000-0000-4000-8000-000000000043');
      insert into public.smoke_logs (
        id, user_id, pack_id, source_type, request_id, smoked_at
      ) values
        (
          '60000000-0000-4000-8000-000000000041',
          '${userC}',
          '40000000-0000-4000-8000-000000000041',
          'my_pack',
          '60000000-0000-4000-8000-000000000051',
          now() - interval '1 minute'
        ),
        (
          '60000000-0000-4000-8000-000000000042',
          '${userC}',
          '40000000-0000-4000-8000-000000000042',
          'my_pack',
          '60000000-0000-4000-8000-000000000052',
          (((now() at time zone 'America/Los_Angeles')::date - 8)::timestamp
            + time '12:00') at time zone 'America/Los_Angeles'
        ),
        (
          '60000000-0000-4000-8000-000000000043',
          '${userC}',
          '40000000-0000-4000-8000-000000000042',
          'my_pack',
          '60000000-0000-4000-8000-000000000053',
          (((now() at time zone 'America/Los_Angeles')::date - 8)::timestamp
            + time '12:05') at time zone 'America/Los_Angeles'
        ),
        (
          '60000000-0000-4000-8000-000000000044',
          '${userC}',
          '40000000-0000-4000-8000-000000000043',
          'my_pack',
          '60000000-0000-4000-8000-000000000054',
          (date_trunc('month', now() at time zone 'America/Los_Angeles')
            - interval '1 month' + interval '10 days')
            at time zone 'America/Los_Angeles'
        ),
        (
          '60000000-0000-4000-8000-000000000045',
          '${userC}',
          '40000000-0000-4000-8000-000000000043',
          'my_pack',
          '60000000-0000-4000-8000-000000000055',
          (date_trunc('month', now() at time zone 'America/Los_Angeles')
            - interval '1 month' + interval '10 days' + interval '5 minutes')
            at time zone 'America/Los_Angeles'
        ),
        (
          '60000000-0000-4000-8000-000000000046',
          '${userC}',
          '40000000-0000-4000-8000-000000000043',
          'my_pack',
          '60000000-0000-4000-8000-000000000056',
          (date_trunc('month', now() at time zone 'America/Los_Angeles')
            - interval '1 month' + interval '10 days' + interval '10 minutes')
            at time zone 'America/Los_Angeles'
        );
    `);
    await database.exec('set role authenticated');
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userC],
    );
    const periodStatistics = await database.query(
      'select public.get_statistics() as result',
    );
    const periodStats = periodStatistics.rows[0].result;
    check(
      periodStats.periods.today.cigarettes === 1 &&
        periodStats.periods.week.cigarettes === 1 &&
        periodStats.periods.month.cigarettes === 1 &&
        periodStats.periods.allTime.cigarettes === 6 &&
        periodStats.periods.today.spending === 3 &&
        periodStats.periods.week.spending === 3 &&
        periodStats.periods.month.spending === 3 &&
        periodStats.periods.allTime.spending === 15 &&
        periodStats.walletBalance === 5 &&
        periodStats.periods.today.estimatedCostPerCigarette === 0.15 &&
        periodStats.periods.allTime.estimatedCostPerCigarette === 0.25,
      'statistics separate local day, ISO week, month, all-time, and pack-based spending',
    );
    check(
      periodStats.dailyTrend.length === 30 &&
        periodStats.monthlyTrend.length === 12 &&
        periodStats.busiestHours.length === 24 &&
        periodStats.dailyTrend.at(-1).date === periodStats.asOfDate &&
        periodStats.dailyTrend.at(-1).cigarettes === 1 &&
        periodStats.busiestHours.reduce(
          (total, item) => total + item.cigarettes,
          0,
        ) >= 3,
      'statistics chart data contains bounded daily, monthly, and local-hour series',
    );
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userA],
    );

    await expectDatabaseError(
      database,
      {
        sql: 'select public.add_wallet_topup($1, $2)',
        params: ['a2000000-0000-4000-8000-000000000001', 5.25],
      },
      /permission denied for function add_wallet_topup/,
    );
    check(true, 'authenticated users cannot add wallet top-ups');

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
        boughtPack.rows[0].result.active_pack_id ===
          boughtPack.rows[0].result.pack.id &&
        repeatedPurchase.rows[0].result.duplicate === true,
      'purchase atomically creates a 20-cigarette pack, sets the first active pack, and retries safely',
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
          where user_id = $1 and entry_type = 'purchase') as legacy_debits,
        (select balance from public.wallet_balances where user_id = $1) as legacy_balance`,
      [userA],
    );
    check(
      purchaseCounts.rows[0].packs === 3 &&
        purchaseCounts.rows[0].purchases === 3 &&
        purchaseCounts.rows[0].legacy_debits === 1 &&
        Number(purchaseCounts.rows[0].legacy_balance) === 15,
      'purchase retries do not duplicate purchases or change historical wallet rows',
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
    const purchaseWithoutFunds = await database.query(
      'select public.buy_pack($1, $2, $3) as result',
      ['a2000000-0000-4000-8000-000000000005', brandA, 51],
    );
    const directPurchaseRecords = await database.query(
      `select
        (select count(*)::integer from public.packs where user_id = $1) as packs,
        (select count(*)::integer from public.purchases where user_id = $1) as purchases,
        (select count(*)::integer from public.wallet_entries
          where user_id = $1 and entry_type = 'purchase') as legacy_debits,
        (select balance from public.wallet_balances where user_id = $1) as legacy_balance`,
      [userB],
    );
    check(
      purchaseWithoutFunds.rows[0].result.pack.cigarettes_initial === 20 &&
        purchaseWithoutFunds.rows[0].result.purchase.amount === 51 &&
        directPurchaseRecords.rows[0].packs === 2 &&
        directPurchaseRecords.rows[0].purchases === 1 &&
        directPurchaseRecords.rows[0].legacy_debits === 0 &&
        Number(directPurchaseRecords.rows[0].legacy_balance) === 50,
      'pack purchases succeed without a wallet and leave historical wallet rows unchanged',
    );
    const directPurchaseStatistics = await database.query(
      'select public.get_statistics() as result',
    );
    check(
      directPurchaseStatistics.rows[0].result.periods.allTime.spending === 51,
      'statistics count the amount paid for a direct pack purchase',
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
      ownerLogs.rows.length === 4 &&
        ownerLogs.rows.some((row) => row.id === smokeA) &&
        ownerLogs.rows.every((row) => row.id !== smokeB),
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
       set name = 'Admin Edited Brand'
       where id = $1`,
      [adminBrandId],
    );
    const editedBrand = await database.query(
      `select name, cigarettes_per_pack from public.brands where id = $1`,
      [adminBrandId],
    );
    check(
      editedBrand.rows[0].name === 'Admin Edited Brand' &&
        editedBrand.rows[0].cigarettes_per_pack === 20,
      'admins can edit shared brands',
    );
    await expectDatabaseError(
      database,
      {
        sql: 'update public.brands set cigarettes_per_pack = 25 where id = $1',
        params: [adminBrandId],
      },
      /brands_cigarettes_per_pack_is_twenty/,
    );
    check(true, 'brand pack sizes are fixed to 20 cigarettes');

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
    const thresholdRetry = await database.query(
      'select public.log_cigarette($1, null, $2) as result',
      [requestId2, adminBrandId],
    );
    const thresholdRetryEvents = await database.query(
      'select count(*)::integer as count from public.turbo_events where user_id = $1',
      [userB],
    );
    check(
      thresholdRetry.rows[0].result.duplicate === true &&
        thresholdRetryEvents.rows[0].count === 1,
      'retrying the threshold smoke log does not create another Turbo event',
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
        cooldownLog.rows[0].result.window_count === 4 &&
        cooldownLog.rows[0].result.log.is_turbo === true &&
        turboEvents.rows[0].count === 1,
      'logging continues above threshold during cooldown without duplicate events',
    );

    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userH],
    );
    await database.query(
      'select public.update_turbo_settings($1, $2, $3)',
      [2, 60, 1],
    );
    await database.exec('reset role');
    await database.query(
      `insert into public.smoke_logs (
        user_id, source_type, smoked_at, request_id
      ) values ($1, 'friend', now() - interval '61 minutes', $2)`,
      [userH, 'a1000000-0000-4000-8000-000000000021'],
    );
    await database.exec('set role authenticated');
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userH],
    );
    const belowTurboThreshold = await database.query(
      'select public.log_friend_cigarette($1) as result',
      ['a1000000-0000-4000-8000-000000000022'],
    );
    check(
      belowTurboThreshold.rows[0].result.window_count === 1 &&
        belowTurboThreshold.rows[0].result.turbo_started === false,
      'Turbo rolling window excludes logs just outside its boundary',
    );
    const atTurboThreshold = await database.query(
      'select public.log_friend_cigarette($1) as result',
      ['a1000000-0000-4000-8000-000000000023'],
    );
    check(
      atTurboThreshold.rows[0].result.window_count === 2 &&
        atTurboThreshold.rows[0].result.turbo_started === true &&
        atTurboThreshold.rows[0].result.log.is_turbo === true,
      'Turbo starts exactly at a user-configured threshold',
    );
    await database.query('select public.log_friend_cigarette($1) as result', [
      'a1000000-0000-4000-8000-000000000024',
    ]);
    await database.exec(
      `reset role;
       update public.turbo_events
       set cooldown_ends_at = now() - interval '1 second'
       where user_id = '${userH}';
       set role authenticated`,
    );
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userH],
    );
    const afterCooldownExpiry = await database.query(
      'select public.log_friend_cigarette($1) as result',
      ['a1000000-0000-4000-8000-000000000025'],
    );
    const userHTurboEvents = await database.query(
      'select count(*)::integer as count from public.turbo_events where user_id = $1',
      [userH],
    );
    check(
      afterCooldownExpiry.rows[0].result.turbo_started === true &&
        userHTurboEvents.rows[0].count === 2,
      'Turbo can start again after its saved cooldown expires',
    );
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userB],
    );
    const friendRequestId = 'a1000000-0000-4000-8000-000000000011';
    const friendLog = await database.query(
      'select public.log_friend_cigarette($1, null) as result',
      [friendRequestId],
    );
    check(
      friendLog.rows[0].result.log.source_type === 'friend' &&
        friendLog.rows[0].result.log.brand_id === null &&
        friendLog.rows[0].result.log.pack_id === null,
      'friend smoke logs support an unknown brand without a pack',
    );
    const friendBrandRequestId = 'a1000000-0000-4000-8000-000000000012';
    const friendBrandLog = await database.query(
      'select public.log_friend_cigarette($1, $2) as result',
      [friendBrandRequestId, brandA],
    );
    const repeatedFriendBrandLog = await database.query(
      'select public.log_friend_cigarette($1, $2) as result',
      [friendBrandRequestId, brandA],
    );
    const friendPackBalance = await database.query(
      'select cigarettes_remaining from public.packs where id = $1',
      [packB],
    );
    check(
      friendBrandLog.rows[0].result.log.source_type === 'friend' &&
        friendBrandLog.rows[0].result.log.brand_id === brandA &&
        friendBrandLog.rows[0].result.log.pack_id === null &&
        repeatedFriendBrandLog.rows[0].result.duplicate === true &&
        friendPackBalance.rows[0].cigarettes_remaining === 20,
      'branded friend logs retry safely without changing personal inventory',
    );
    await expectDatabaseError(
      database,
      {
        sql: 'select public.log_friend_cigarette($1, null)',
        params: [friendBrandRequestId],
      },
      /Request ID was already used for a different smoke source/,
    );
    check(true, 'friend requests cannot be reused with a different brand');
    await database.query('select public.set_active_pack($1)', [packB]);
    await database.exec(
      `reset role; update public.packs
       set cigarettes_remaining = 1
       where id = '${packB}';
       set role authenticated`,
    );
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userB],
    );
    const packLogRequestId = 'a1000000-0000-4000-8000-000000000006';
    const packLog = await database.query(
      'select public.log_cigarette($1, $2, null) as result',
      [packLogRequestId, packB],
    );
    const repeatedPackLog = await database.query(
      'select public.log_cigarette($1, $2, null) as result',
      [packLogRequestId, packB],
    );
    const packAfterSmoke = await database.query(
      `select cigarettes_remaining, status from public.packs where id = $1`,
      [packB],
    );
    const selectedPackAfterSmoke = await database.query(
      'select active_pack_id from public.profiles where id = $1',
      [userB],
    );
    check(
      packLog.rows[0].result.log.source_type === 'my_pack' &&
        packLog.rows[0].result.log.is_turbo === true &&
        packLog.rows[0].result.pack.cigarettes_remaining === 0 &&
        packLog.rows[0].result.pack.status === 'finished' &&
        repeatedPackLog.rows[0].result.duplicate === true &&
        packAfterSmoke.rows[0].cigarettes_remaining === 0 &&
        packAfterSmoke.rows[0].status === 'finished' &&
        selectedPackAfterSmoke.rows[0].active_pack_id === null,
      'pack smoke logging decrements once, finishes at zero, clears selection, and retries safely',
    );
    await expectDatabaseError(
      database,
      {
        sql: `select public.log_cigarette(
          'a1000000-0000-4000-8000-000000000007',
          $1,
          null
        )`,
        params: [packB],
      },
      /Pack is finished/,
    );
    check(true, 'finished packs cannot be logged or decremented below zero');
    await expectDatabaseError(
      database,
      {
        sql: `select public.log_cigarette(
          'a1000000-0000-4000-8000-000000000008',
          $1,
          null
        )`,
        params: [packA],
      },
      /Pack not found/,
    );
    check(true, 'smoke logging rejects packs owned by another user');
    await expectDatabaseError(
      database,
      {
        sql: `select public.log_cigarette(
          'a1000000-0000-4000-8000-000000000010',
          $1,
          $2
        )`,
        params: [packB, brandA],
      },
      /at most one smoke source/,
    );
    check(true, 'smoke logging rejects ambiguous sources');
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
      { sql: 'select * from public.daily_smoke_stats' },
      /permission denied/,
    );
    check(true, 'anonymous users cannot read daily smoke statistics');
    await expectDatabaseError(
      database,
      { sql: 'select public.get_statistics()' },
      /permission denied/,
    );
    check(true, 'anonymous users cannot execute the statistics RPC');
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
    await expectDatabaseError(
      database,
      {
        sql: `select public.log_friend_cigarette(
          'a1000000-0000-4000-8000-000000000013',
          null
        )`,
      },
      /permission denied/,
    );
    check(true, 'anonymous users cannot execute the friend logging RPC');

    await database.exec('reset role');
    await database.query('insert into auth.users (id) values ($1)', [userG]);
    await database.exec('set role authenticated');
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userG],
    );
    await expectDatabaseError(
      database,
      {
        sql: `select public.coffee_timer_action(
          'start', null, null, 'time', 0
        )`,
      },
      /Start requires a valid rule/,
    );
    check(true, 'Coffee timer rejects non-positive rule values');

    const timeStart = await database.query(
      `select public.coffee_timer_action(
        'start', null, 'Break', 'time', 3
      ) as result`,
    );
    const timeTimer = timeStart.rows[0].result.timer;
    check(
      timeTimer.status === 'active' &&
        timeTimer.rule_type === 'time' &&
        Date.parse(timeTimer.ends_at) > Date.now(),
      'Coffee timer start persists an active time deadline',
    );
    await expectDatabaseError(
      database,
      {
        sql: `select public.coffee_timer_action(
          'start', null, null, 'count', 2
        )`,
      },
      /active or paused Coffee timer already exists/,
    );
    check(true, 'Coffee timer prevents a second open timer');

    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userB],
    );
    await expectDatabaseError(
      database,
      {
        sql: `select public.coffee_timer_action('pause', $1)`,
        params: [timeTimer.id],
      },
      /Timer not found/,
    );
    check(true, 'Coffee timer actions reject another user timer ID');
    await database.query(
      `select set_config('request.jwt.claim.sub', $1, false)`,
      [userG],
    );

    await database.exec('reset role');
    await database.query(
      `update public.coffee_timers
       set ends_at = now() + interval '90 seconds'
       where id = $1`,
      [timeTimer.id],
    );
    await database.exec('set role authenticated');
    const timePause = await database.query(
      `select public.coffee_timer_action('pause', $1) as result`,
      [timeTimer.id],
    );
    const pausedTimeTimer = timePause.rows[0].result.timer;
    check(
      pausedTimeTimer.status === 'paused' &&
        pausedTimeTimer.ends_at === null &&
        pausedTimeTimer.remaining_seconds > 0 &&
        pausedTimeTimer.remaining_seconds <= 90 &&
        pausedTimeTimer.paused_at !== null,
      'time pause saves its remaining seconds and clears the stale deadline',
    );
    const timeResume = await database.query(
      `select public.coffee_timer_action('resume', $1) as result`,
      [timeTimer.id],
    );
    const resumedTimeTimer = timeResume.rows[0].result.timer;
    check(
      resumedTimeTimer.status === 'active' &&
        resumedTimeTimer.ends_at !== null &&
        resumedTimeTimer.paused_at === null &&
        resumedTimeTimer.remaining_seconds === null &&
        Date.parse(resumedTimeTimer.ends_at) > Date.now(),
      'time resume recalculates its deadline from the saved duration',
    );
    const timeReset = await database.query(
      `select public.coffee_timer_action('reset', $1) as result`,
      [timeTimer.id],
    );
    check(
      timeReset.rows[0].result.timer.status === 'active' &&
        Date.parse(timeReset.rows[0].result.timer.ends_at) > Date.now(),
      'time reset starts a fresh interval',
    );
    const timeStop = await database.query(
      `select public.coffee_timer_action('stop', $1) as result`,
      [timeTimer.id],
    );
    check(
      timeStop.rows[0].result.timer.status === 'stopped' &&
        timeStop.rows[0].result.timer.ends_at === null,
      'Coffee timer stop closes the active timer',
    );
    await expectDatabaseError(
      database,
      {
        sql: `select public.coffee_timer_action('resume', $1)`,
        params: [timeTimer.id],
      },
      /Only a paused timer can be resumed/,
    );
    check(true, 'Coffee timer rejects an illegal resume transition');

    const countStart = await database.query(
      `select public.coffee_timer_action(
        'start', null, 'Count goal', 'count', 3
      ) as result`,
    );
    const countTimer = countStart.rows[0].result.timer;
    const smokeRequestIds = [
      'b1000000-0000-4000-8000-000000000001',
      'b1000000-0000-4000-8000-000000000002',
      'b1000000-0000-4000-8000-000000000003',
      'b1000000-0000-4000-8000-000000000004',
    ];
    await database.query(`select public.log_cigarette($1, null, $2)`, [
      smokeRequestIds[0],
      brandA,
    ]);
    const countPause = await database.query(
      `select public.coffee_timer_action('pause', $1) as result`,
      [countTimer.id],
    );
    check(
      countPause.rows[0].result.timer.status === 'paused' &&
        countPause.rows[0].result.timer.counted_before_pause === 1,
      'count pause saves progress accumulated before pausing',
    );
    await database.query(`select public.log_cigarette($1, null, $2)`, [
      smokeRequestIds[1],
      brandA,
    ]);
    const countResume = await database.query(
      `select public.coffee_timer_action('resume', $1) as result`,
      [countTimer.id],
    );
    check(
      countResume.rows[0].result.timer.status === 'active' &&
        countResume.rows[0].result.timer.baseline_smoke_count === 1 &&
        countResume.rows[0].result.timer.counted_before_pause === 0,
      'count resume excludes paused logs and preserves earlier progress',
    );
    await database.query(`select public.log_cigarette($1, null, $2)`, [
      smokeRequestIds[2],
      brandA,
    ]);
    const countThresholdLog = await database.query(
      `select public.log_cigarette($1, null, $2) as result`,
      [smokeRequestIds[3], brandA],
    );
    const completedCountTimer = await database.query(
      'select status from public.coffee_timers where id = $1',
      [countTimer.id],
    );
    check(
      countThresholdLog.rows[0].result.coffee_timer_completed === true &&
        completedCountTimer.rows[0].status === 'completed',
      'count threshold completes the timer exactly when the rule is met',
    );
    const duplicateThresholdLog = await database.query(
      `select public.log_cigarette($1, null, $2) as result`,
      [smokeRequestIds[3], brandA],
    );
    check(
      duplicateThresholdLog.rows[0].result.duplicate === true &&
        duplicateThresholdLog.rows[0].result.coffee_timer_completed ===
          undefined,
      'a retried completed count log does not report a second completion',
    );

    const expiringTimer = await database.query(
      `select public.coffee_timer_action(
        'start', null, null, 'time', 1
      ) as result`,
    );
    const expiredTimerId = expiringTimer.rows[0].result.timer.id;
    await database.exec('reset role');
    await database.query(
      `update public.coffee_timers
       set ends_at = now() - interval '1 second'
       where id = $1`,
      [expiredTimerId],
    );
    await database.exec('set role authenticated');
    const replacementTimer = await database.query(
      `select public.coffee_timer_action(
        'start', null, null, 'count', 2
      ) as result`,
    );
    const expiredTimer = await database.query(
      'select status from public.coffee_timers where id = $1',
      [expiredTimerId],
    );
    check(
      expiredTimer.rows[0].status === 'completed' &&
        replacementTimer.rows[0].result.timer.status === 'active',
      'starting a new timer completes an expired time timer first',
    );

    await database.exec('reset role; set role anon');
    await expectDatabaseError(
      database,
      {
        sql: `select public.coffee_timer_action(
          'start', null, null, 'time', 5
        )`,
      },
      /permission denied/,
    );
    check(true, 'anonymous users cannot execute Coffee timer actions');

    await database.exec(
      `reset role; delete from auth.users where id = '${userA}' or id = '${userG}'`,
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
      Number(deletion.rows[0].other_user_logs) === 7,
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
