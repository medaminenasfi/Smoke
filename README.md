# Smoke Tracker

Smoke Tracker is an Expo React Native app for tracking cigarettes, packs, spending, Coffee Mode, and Turbo status. The main tabs have icons and text labels. Phases 0–8 are implemented to varying degrees; some automated database checks fail, and signed-in UI/device acceptance is still outstanding. See the [development roadmap](docs/SMOKE_TRACKER_DEVELOPMENT_ROADMAP.md) for exact status.

## Requirements

- Node.js 22 or later
- npm
- Expo Go for device testing, or an Android development environment for local Android builds
- iOS device builds require macOS or an Expo build service

## Setup

```powershell
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

### Preview the signed-out app without Supabase

The example values in `.env.example` are enough to render the authentication screens, but sign-up, login, and password reset need a working Supabase project. Without one, the app cannot enter the protected tabs.

### Connect a Supabase project

For hosted authentication and data features, create a Supabase account and separate development/test and production projects. You do not need a Supabase account to run the local database setup below. In the Supabase dashboard, copy a hosted project's **Project URL** and **publishable key** (older projects may label this the `anon` key) into `.env`:

- `EXPO_PUBLIC_SUPABASE_URL`: the Project URL.
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: the publishable/anon key.

These are public client settings, not secrets. Never put a Supabase service-role/secret key or database password in the app. If either setting is missing or the URL is malformed, the app displays a configuration error.

## What each page does

- **Home (house icon):** Tap **I smoked**, choose **My pack** or **From a friend**, optionally choose the friend's brand, then review and confirm. A personal-pack log removes one cigarette from that pack; a friend log changes neither pack stock nor wallet. Home also shows today's count, recent history, the selected pack, and current Coffee/Turbo status. Turbo settings and warnings are a later-phase feature; Home currently displays the status.
- **Packs (box icon):** Record a budget top-up, buy a pack using an active shared brand, select which pack Home should use, and review active/finished packs and wallet entries. Top-ups are tracking entries only; they do not move real money.
- **Stats (chart icon):** Switch between Today, This week, This month, and All time to review logs, saved purchase spending, wallet balance, averages, and charts. Estimated costs are labeled as estimates.
- **Settings (gear icon):** Open **Browse shared brands**, **Coffee Mode**, admin-only **Manage shared brands**, or **Log out**.
- **Shared brands:** Search the active catalog. If a friend gave you a cigarette, you can optionally record its brand here; it is recorded as a friend log.
- **Coffee Mode:** Start a time or cigarette-count goal, then pause, resume, reset, or stop it. Device alerts depend on platform permissions; web preview does not provide background alerts.
- **Manage shared brands (admins only):** Create, edit, or archive catalog brands. A first admin must be promoted manually in the database; no account is admin by default.
- **Login / Sign up:** Create or access an account. With local Supabase, confirm signup and password-reset emails in the local email inbox at `http://127.0.0.1:54324`.

### Phase 2: local database testing

The schema and feature migrations are in `supabase/migrations`. The local Supabase config enables the REST/Auth API and requires email confirmation. Follow these steps to test against the actual local Supabase stack:

1. Install and start Docker Desktop with its Linux engine.
2. From the repository root, run:

```powershell
npx supabase start
npx supabase migration up
npx supabase test db
npx supabase db lint --schema public --fail-on warning
npm run db:types
```

3. Run the app quality checks:

```powershell
npm test
npm run lint
npm run typecheck
npm run format:check
npm run build
```

`npm test` runs the Jest suite and PostgreSQL-compatible migration/RLS checks. `npx supabase test db` runs the pgTAP assertions against local Supabase. `npx supabase migration up` applies only pending migrations and preserves local data. `npx supabase db reset` rebuilds the local database and deletes its data; use it only when that loss is acceptable.

The current Jest and PGlite counts, pgTAP result, and remaining validation are recorded in the development roadmap. The local Supabase database has the Phase 5–8 and friend-logging migrations applied. The local pgTAP suite has 69 assertions; the latest recorded run passed 64 and failed 5. No feature migrations have been deployed to hosted Dev or Prod. A separate local concurrency check confirmed two simultaneous $7 purchases against a $10 balance yielded one purchase, one pack, and a $3 balance; its temporary fixtures were deleted.

The local stack does not require a Supabase account. Local Auth confirmation emails are captured at `http://127.0.0.1:54324` rather than sent. To connect the app to local Supabase, use `http://127.0.0.1:54321` and the local publishable/anon key printed by the CLI in `.env`. Never use the local or hosted secret/service-role key in the app.

### Phase 2 hosted environment status

Separate hosted Dev and Prod projects are provisioned; only the initial schema migration has been applied to them and remote schema lint passed on both. The Phase 4–8 feature migrations have **not** been deployed to hosted Dev or Prod. The remote Dev pgTAP suite and hosted Auth URL/provider settings remain unverified. In each project's **Authentication → Sign In / Providers → Email** settings, enable email/password and require email confirmation. In **Authentication → URL Configuration**, set the Dev Site URL to `http://localhost:8081` and allow `http://localhost:8081/**`, `http://127.0.0.1:8081/**`, and `smoketracker://**`. For Prod, allow `smoketracker://**`; set its Site URL and add its website redirect only after the production domain is chosen.

The current local pgTAP suite has 69 assertions, with 5 known failures recorded in the roadmap. Hosted Dev has not had the feature migrations deployed, so the remote suite is not ready to run. Deploy and verify the feature migrations on Dev before running it. Run `npx supabase test db --remote=jqepayidqdcctguuffgp` only on Dev; it creates temporary test fixtures. Do not run that suite on Prod or deploy these feature migrations to Prod as part of testing.

### Phase 3: authentication testing

For local testing, point `.env` at the local Supabase API URL `http://127.0.0.1:54321` and its **publishable/anon key**. Find the local API URL and publishable/anon key in `npx supabase status`; do not share the full status output because it can include secret keys. Restart Expo after editing `.env`.

With the local stack running and the app open in a browser:

1. Visit `/` while signed out; it should open Log in. Visit `/packs` directly; it should redirect to Log in and return to Packs after a successful login.
2. Try invalid email, a short password, and mismatched signup passwords; each should show validation feedback and not submit.
3. Create an account with a test email. Because local email confirmation is enabled, open `http://127.0.0.1:54324`, open the captured confirmation email, and follow its link back to `/auth/callback`.
4. Log in, reload the page, and confirm the session is restored and protected tabs remain available.
5. From Log in, request a password reset. Open the captured email, follow the reset link, set a new password, and verify that the new password works.
6. Log out from Settings. The app should return to Log in; protected routes should no longer open.

Use only a test account in local or Dev. Hosted Dev redirects must allow `http://localhost:8081/**`, `http://127.0.0.1:8081/**`, and `smoketracker://**`. Do not test signup or password reset against Prod. The native deep link requires an installed app build with the `smoketracker` scheme; browser testing uses the local web URL.

### Testing Phases 0–8

| Phase | Current state | What remains |
|---|---|---|
| 0 — Product and UX | Scope and journeys are documented and the baseline was approved. | Try the Home source-choice flow and icon navigation yourself; confirm the labels and steps are clear and accessible. |
| 1 — App foundation | Expo app, tabs, quality gates, and web export are implemented. | Check the signed-in pages at phone and desktop sizes and with a screen reader/keyboard. |
| 2 — Database | Local schema/RLS and feature migrations are present; PGlite checks pass. | Fix the 5 failing local pgTAP assertions; verify hosted Auth settings and run the remote suite on Dev after feature migrations are deployed. |
| 3 — Authentication | Signup, login, reset, logout, and protected routes are implemented. | Complete local email confirmation, reset, reload/session restore, logout, and account-switch tests; protected-route/session automated coverage is incomplete. |
| 4 — Brands/admin | Catalog and admin screens and role checks are implemented. | Complete signed-in admin/non-admin acceptance; hosted feature migration is not deployed. |
| 5 — Packs/wallet | Pack purchase, selection, and self-recorded wallet ledger are implemented. | Complete interactive top-up, purchase, insufficient-balance, and pack-finish tests; related pgTAP assertions currently fail. |
| 6 — Smoke logging | Home logging from a pack or friend is implemented and covered by automated checks. | Complete signed-in UI acceptance for inventory changes, friend logs, history, and retries. |
| 7 — Statistics | Period summaries, charts, and profile-time-zone grouping are implemented. | Complete interactive Stats/time-zone acceptance; related pgTAP assertions currently fail. |
| 8 — Coffee Mode | Timer flow and local migration are implemented; automated checks cover timer state transitions. | Test reload, permissions, notifications, and accessibility on physical target devices. |

This is a status summary, not a claim that every phase has passed release acceptance. Follow the steps below for hands-on tests; see the roadmap for evidence and exact outstanding items.

- **Phase 0:** Review `docs/SMOKE_TRACKER_PHASE_0_PRODUCT_UX.md` against the approved scope and decisions; this is a product/UX acceptance review, not an app test command.
- **Phase 1:** Run the quality-check commands below. Start the app with `npm start`, press `w`, and preview Home, Packs, Stats, and Settings after signing in with a local test account.
- **Phase 2:** Start Docker, then run `npx supabase start`, `npx supabase migration up`, `npx supabase test db`, `npx supabase db lint --schema public --fail-on warning`, and `npm run db:types`. `migration up` preserves local data; `db reset` is optional and deletes it. The pgTAP suite is local by default; run the remote suite only on Dev, never Prod. Phase 2 is not fully accepted until the Dev pgTAP and hosted Auth settings are verified.
- **Phase 3:** Follow the signup, confirmation, login, reload/session restoration, password-reset, and logout scenarios above with local Supabase and Inbucket. Use a test account; do not test account flows on Prod.
- **Phase 4:** With a local test account signed in, create a second test account and promote only the first account in the local SQL editor:

  ```sql
  update public.profiles
  set is_admin = true
  where id = '<admin-test-user-uuid>';
  ```

  Sign back in as the admin and open **Settings → Manage shared brands**. Create a brand with a positive pack size and optional non-negative price; verify blank names, zero/negative pack sizes, negative prices, and duplicate names are rejected clearly. Edit and save the brand.

  Sign in as the regular user and confirm the admin link is hidden and `/admin/brands` does not grant access. On Home, tap **I smoked** → **From a friend**, then select **Brand unknown** or the active brand you created. Review and confirm. Verify the success message appears and personal pack inventory and wallet balance do not change. For a database spot-check in the **local** SQL editor, substitute the signed-in test user's UUID:

  ```sql
  select source_type, brand_id, pack_id, is_turbo
  from public.smoke_logs
  where user_id = '<test-user-uuid>'
  order by smoked_at desc
  limit 5;
  ```

  A friend log should have `source_type = 'friend'`, a null `pack_id`, and either a null `brand_id` or the selected active brand ID. Sign back in as the admin, archive the brand, and confirm it remains visible only to the admin while the existing log is retained. The automated migration checks also verify friend-log retries, optional brands, no inventory changes, the inclusive Turbo threshold, no duplicate active Turbo event, archive history retention, and role boundaries. Never run these manual setup steps on Prod.

- **Phase 5:** Use the same local test user and active brand created for Phase 4. In **Packs**, confirm a new account starts with zero balance and no packs. Record a wallet top-up and verify the balance and ledger entry update. This is a self-recorded budget credit only; the app does not charge or verify real money. Select an active brand, check its configured pack size, enter the actual amount paid, and buy a pack. Verify the pack appears with its full cigarette count and price, the purchase debit reduces the balance, and the first pack becomes selected. Buy another pack and confirm it does not silently replace the selected pack. Enter an amount above the available balance; purchase must be disabled and show the shortfall. After recording enough extra balance, the purchase should succeed. Switch between active packs and reload to verify the selection persists. Review active/finished lists and wallet history. The tests also verify retry idempotency, invalid decimal amounts, ownership, direct-write denial, insufficient funds, and a concurrent two-purchase case against local Supabase.

  To repeat the concurrency check locally, create a test user with exactly 10.00 in the wallet and have an active brand ID ready. In two separate terminals, run the query below at nearly the same time, using the same user and brand but a different request UUID in each terminal:

  ```powershell
  npx supabase db query "select set_config('request.jwt.claim.sub', '<test-user-uuid>', false), public.buy_pack('<unique-request-uuid>', '<active-brand-uuid>', 7)"
  ```

  Exactly one call should succeed and the other should report insufficient balance. Verify the local wallet is 3.00 and exactly one pack and purchase were created. This SQL identity override is for the local test database only; never run it against hosted Dev or Prod.

  To independently spot-check the finished-pack selection trigger, use the **local** SQL editor only, replacing both UUIDs with the test account and its selected pack:

  ```sql
  update public.packs
  set cigarettes_remaining = 0, status = 'finished', finished_at = now()
  where id = '<test-pack-uuid>' and user_id = '<test-user-uuid>';
  ```

  Refresh Packs; the pack should appear under Finished and the active selection should clear. Never use this test SQL or create test purchases in Prod.

- **Phase 6:** Start the local stack and app as described above, then sign in with the local test user. Confirm Home shows the local-time-zone daily total, last-log time, selected pack and remaining count, and current Turbo/Coffee status. Tap the prominent **I smoked** button. Choose an active pack, tap **Review**, read the inventory warning, and tap **Confirm and log**. Verify the daily total and history each gain one entry, the pack loses exactly one cigarette, and the last-log display updates. Repeat **I smoked** → **From a friend** → choose **Brand unknown** or an active brand → **Review** → **Confirm and log**. Confirm history says **From a friend** (with the optional brand) and neither pack inventory nor wallet balance changes. The confirmation stays available after an uncertain request failure so retry uses the same request ID; a pending action disables the confirm button. The database tests verify duplicate retries, optional friend brands, no inventory change, pack ownership, ambiguous sources, finished packs, Turbo tagging, and time-zone grouping.

  To spot-check the saved rows in the **local** SQL editor, substitute the signed-in test user's UUID:

  ```sql
  select source_type, pack_id, brand_id, smoked_at, is_turbo
  from public.smoke_logs
  where user_id = '<test-user-uuid>'
  order by smoked_at desc, id desc
  limit 10;

  select cigarettes_remaining, status
  from public.packs
  where user_id = '<test-user-uuid>'
  order by created_at desc;
  ```

  To test a pack finishing from the UI, select an active local test pack in Packs, set its `cigarettes_remaining` to `1` in the local SQL editor, then log one cigarette from it in Home. It should finish at zero, clear the selected pack, and stop appearing as a logging source. For history pagination, create more than 20 local test logs and use **Load more**; pages are fetched in descending order without loading the entire history.

  To repeat the concurrent-request check, use a local test user and a selected active pack. In the **local** SQL editor, set that pack's remaining count to `1`. Then run the following command at nearly the same time in two PowerShell terminals, changing the request UUID in the second terminal:

  ```powershell
  npx supabase db query "with claim as materialized (select set_config('request.jwt.claim.sub', '<test-user-uuid>', false)) select public.log_cigarette('<unique-request-uuid>', '<test-pack-uuid>', null) from claim"
  ```

  One call should succeed and the other should report that the pack is finished. Verify the pack is finished with zero remaining, the profile selection is cleared, and exactly one smoke log exists for that pack. The SQL identity override and fixture changes are local-only; never use them against hosted Dev or Prod.

- **Phase 7:** With a local test user signed in, open **Stats**. Switch between **Today**, **This week**, **This month**, and **All time**. Check cigarette counts, actual purchase spending, wallet balance, daily averages, and the clearly labeled cost estimate; top-ups must affect wallet balance but not spending. Compare values with confirmed smoke logs and saved purchases in the local database. Verify the daily chart shows 30 local dates, the monthly chart shows 12 months, and the busiest-hours chart lists local hours with text labels and counts. Use an account with no logs or purchases to verify the empty state and unavailable all-time averages. For time-zone acceptance, set a local test profile to `America/Los_Angeles`, log around local midnight, and confirm the day grouping follows that profile's time zone. Database tests cover exact Monday/month boundaries, the 2025 spring DST transition, owner isolation, 1,000-row history, empty history, and bounded chart output.

- **Phase 8:** Use a local test account and a local Supabase stack. Apply the migration with `npx supabase migration up`, refresh generated types with `npm run db:types`, restart the app, and open **Settings → Coffee Mode** (or **Home → Open Coffee Mode**).

  1. Select **Time**, start a 1-minute goal, and check that the countdown continues from the saved deadline after navigating away and returning. Pause it, wait at least 15 seconds, resume, and confirm the saved remaining duration—not the old deadline—is used. Reset it and verify a fresh duration; stop it and start another timer.
  2. Turn on **Enable device timer alerts** and allow the device permission. Test while the app is open and backgrounded on a physical Android or iOS device. Then disable permission in device settings and verify the timer still works and the app explains the limitation. Turning the in-app preference off must cancel its scheduled notification. Web preview does not support background timer alerts; the countdown and completion state are visible while Coffee Mode is open.
  3. Select **Cigarette count**, set a goal of 3, and start. Log one cigarette from a personal pack, pause, log another while paused, then resume and log two more. The first log after resuming should bring progress to 2/3 and the next should complete the timer once. The completion alert must not repeat if the same smoke request is retried.
  4. Before each goal is reached, test reset and stop on both rule types. Reload the app and confirm the latest timer and status come from the saved database record. Log out and verify scheduled Coffee notifications for that account are canceled.

  Automated PGlite coverage checks authentication, owner isolation, invalid actions, one-open-timer enforcement, time pause/resume/reset/stop, count progress across paused logs, expiry, threshold completion, and idempotent retry behavior. The Coffee migration is already applied to the local Supabase database; `npx supabase migration up` is safe to rerun to apply any other pending local migrations. Device delivery, permission changes, reload, and visual accessibility still need manual acceptance. Never apply the new migration to hosted Dev or Prod as part of this local test.

- **After each phase:** Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build`. `npm test` reports the exact Jest and PGlite counts; run `npx supabase test db` separately for the pgTAP suite and record its actual result.

**Money display note:** The product specification does not choose a currency. Amounts are currently shown as two-decimal values without a currency symbol; choose the launch currency before production use.

## Run

```powershell
npm start
npm run android
npm run ios
npm run web
```

To preview the app on a phone, install **Expo Go**, run `npm start`, and scan the QR code shown in the terminal with Expo Go (Android) or the Camera app (iOS). Keep the phone and computer on the same network. Press `w` in the Expo terminal to open the web preview.

`npm run ios` requires macOS for a local native build. On Windows, use Expo Go on a physical iPhone or use the web preview.

## Quality checks

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

`npm run build` exports the web bundle to validate the Expo production bundler; native store builds use EAS.

## Project documents

- [Phase 0 product and UX baseline](docs/SMOKE_TRACKER_PHASE_0_PRODUCT_UX.md)
- [Development roadmap](docs/SMOKE_TRACKER_DEVELOPMENT_ROADMAP.md)
- [Product and technical specification](docs/SMOKE_TRACKER_PROJECT.md)
- [Project engineering rules](docs/Agent.md)
