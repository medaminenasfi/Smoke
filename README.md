# Smoke Tracker

Smoke Tracker is an Expo React Native app for tracking cigarettes, packs, spending, Coffee Mode, and Turbo status. The main tabs have icons and text labels. Phases 0–10 are implemented to varying degrees; some automated database checks fail, and signed-in UI/device acceptance is still outstanding. See the [development roadmap](docs/SMOKE_TRACKER_DEVELOPMENT_ROADMAP.md) for exact status.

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

- **Home (house icon):** The **Cigarette spacing** widget is at the top of the app's Home screen. Choose 15 or 20 minutes and start it; each new smoke log restarts its countdown. On a supported phone, turn on **Enable device alerts** in Coffee Mode and allow notifications to receive a local reminder when the interval ends. The timer never blocks logging. Home also shows today's count, current pack, recent history, and Coffee/Turbo status. Tap **I smoked**, choose **My pack** or **From a friend**, optionally choose the friend's brand, then review and confirm. A personal-pack log removes one cigarette from that pack; a friend log changes neither pack stock nor spending.
- **Packs (box icon):** Choose a brand, enter the amount you actually paid, and tap **Buy pack**. Every new pack contains 20 cigarettes. No separate top-up or wallet balance is required. Select which pack Home should use and review active/finished packs.
- **Stats (chart icon):** Switch between Today, This week, This month, and All time to review logs, actual pack-purchase spending, averages, and charts. Estimated costs are labeled as estimates.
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

The current Jest and PGlite counts, pgTAP result, and remaining validation are recorded in the development roadmap. The local Supabase database has migrations through Phase 9 applied; the local migration list was checked on 2026-12-04. Old wallet records are preserved, but the app no longer uses wallet top-ups or balances. No feature migrations have been deployed to hosted Dev or Prod.

The local stack does not require a Supabase account. Local Auth confirmation emails are captured at `http://127.0.0.1:54324` rather than sent. To connect the app running in a desktop browser to local Supabase, use `http://127.0.0.1:54321` and the local publishable/anon key printed by the CLI in `.env`. For Expo Go on a physical phone, replace `127.0.0.1` with the computer's LAN IP address (for example, `http://192.168.1.25:54321`), keep both devices on the same network, and allow the API port through the computer firewall. On a phone, `localhost` and `127.0.0.1` refer to the phone itself. Never use the local or hosted secret/service-role key in the app.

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

### Testing Phases 0–10

| Phase               | Current state                                                                                                                  | What remains                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 — Product and UX  | Scope and journeys are documented and the baseline was approved.                                                               | Try the Home source-choice flow and icon navigation yourself; confirm the labels and steps are clear and accessible.                                          |
| 1 — App foundation  | Expo app, tabs, quality gates, and web export are implemented.                                                                 | Check the signed-in pages at phone and desktop sizes and with a screen reader/keyboard.                                                                       |
| 2 — Database        | Local schema/RLS and feature migrations are present; PGlite checks pass.                                                       | Fix the 5 failing local pgTAP assertions; verify hosted Auth settings and run the remote suite on Dev after feature migrations are deployed.                  |
| 3 — Authentication  | Signup, login, reset, logout, and protected routes are implemented.                                                            | Complete local email confirmation, reset, reload/session restore, logout, and account-switch tests; protected-route/session automated coverage is incomplete. |
| 4 — Brands/admin    | Catalog and admin screens and role checks are implemented.                                                                     | Complete signed-in admin/non-admin acceptance; hosted feature migration is not deployed.                                                                      |
| 5 — Packs/purchases | Pack purchase, direct amount recording, and pack selection are implemented; each new pack is fixed at 20 cigarettes.           | Complete interactive purchase, Stats-spending, and pack-finish checks; inspect the direct-purchase pgTAP results.                                             |
| 6 — Smoke logging   | Home logging from a pack or friend is implemented and covered by automated checks.                                             | Complete signed-in UI acceptance for inventory changes, friend logs, history, and retries.                                                                    |
| 7 — Statistics      | Period summaries, charts, and profile-time-zone grouping are implemented.                                                      | Complete interactive Stats/time-zone acceptance; related pgTAP assertions currently fail.                                                                     |
| 8 — Coffee Mode     | Timer flow and local migration are implemented; automated checks cover timer state transitions.                                | Test reload, permissions, notifications, and accessibility on physical target devices.                                                                        |
| 9 — Turbo Mode      | Smoke logging already evaluates the rolling threshold; Turbo settings, status UI, and trigger warning are implemented locally. | Complete manual UI acceptance and verify the new migration on local Supabase.                                                                                 |
| 10 — Expo alerts    | Coffee and Turbo alerts share a permission setting and reconciliation; PWA work is deferred.                                   | Test install, permission denial/revocation, suspension, and notification delivery on physical Android/iOS devices.                                            |

This is a status summary, not a claim that every phase has passed release acceptance. Follow the steps below for hands-on tests; see the roadmap for evidence and exact outstanding items.

**Current phase:** Phase 8's implementation is complete, but device acceptance remains. Phase 9 (Turbo Mode) is implemented but needs manual acceptance and its local migration. Phase 10's Expo notification integration is implemented; physical-device testing remains. Phase 0 is approved; automated coverage varies by phase. The local pgTAP suite has five known failures. Hosted Dev does not yet have feature migrations, so use local Supabase for Coffee and Turbo testing. The visual refresh is shared across all pages; review it at phone and desktop widths.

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

  Sign in as the regular user and confirm the admin link is hidden and `/admin/brands` does not grant access. On Home, tap **I smoked** → **From a friend**, then select **Brand unknown** or the active brand you created. Review and confirm. Verify the success message appears and personal pack inventory does not change. For a database spot-check in the **local** SQL editor, substitute the signed-in test user's UUID:

  ```sql
  select source_type, brand_id, pack_id, is_turbo
  from public.smoke_logs
  where user_id = '<test-user-uuid>'
  order by smoked_at desc
  limit 5;
  ```

  A friend log should have `source_type = 'friend'`, a null `pack_id`, and either a null `brand_id` or the selected active brand ID. Sign back in as the admin, archive the brand, and confirm it remains visible only to the admin while the existing log is retained. The automated migration checks also verify friend-log retries, optional brands, no inventory changes, the inclusive Turbo threshold, no duplicate active Turbo event, archive history retention, and role boundaries. Never run these manual setup steps on Prod.

- **Phase 5:** In **Packs**, tap **Buy a pack**, choose a brand, enter the amount you actually paid, and buy it. Verify the brand appears on the pack, the purchase amount appears in the purchase record/Stats, and the new pack contains 20 cigarettes. There is no wallet, top-up, or separate balance. Buy a second pack and confirm it does not silently replace the selected pack. Switch active packs and reload to verify selection persists. Log from a pack until its remaining count reaches zero; it should move to Finished and stop appearing as an active source. Check that blank, negative, malformed, and excessive amounts receive clear validation. Local automated database checks cover idempotent retries, ownership, direct-write denial, and concurrent purchases.

  To independently spot-check the finished-pack selection trigger, use the **local** SQL editor only, replacing both UUIDs with the test account and its selected pack:

  ```sql
  update public.packs
  set cigarettes_remaining = 0, status = 'finished', finished_at = now()
  where id = '<test-pack-uuid>' and user_id = '<test-user-uuid>';
  ```

  Refresh Packs; the pack should appear under Finished and the active selection should clear. Never use this test SQL or create test purchases in Prod.

- **Phase 6:** Start the local stack and app as described above, then sign in with the local test user. Confirm Home shows the local-time-zone daily total, last-log time, selected pack and remaining count, and current Turbo/Coffee status. Tap the prominent **I smoked** button. Choose an active pack, tap **Review**, read the inventory warning, and tap **Confirm and log**. Verify the daily total and history each gain one entry, the pack loses exactly one cigarette, and the last-log display updates. Repeat **I smoked** → **From a friend** → choose **Brand unknown** or an active brand → **Review** → **Confirm and log**. Confirm history says **From a friend** (with the optional brand) and personal pack inventory does not change. At the top of Home, select 15 or 20 minutes and start **Cigarette spacing**. Enable device alerts in Coffee Mode on a physical phone; confirm a reminder arrives at the selected interval. Log another cigarette and verify the countdown restarts without a duplicate reminder for the old deadline. The timer should still work on web while open, but web cannot provide background notifications. The confirmation stays available after an uncertain request failure so retry uses the same request ID; a pending action disables the confirm button. The database tests verify duplicate retries, optional friend brands, no inventory change, pack ownership, ambiguous sources, finished packs, Turbo tagging, and time-zone grouping.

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

- **Phase 7:** With a local test user signed in, open **Stats**. Switch between **Today**, **This week**, **This month**, and **All time**. Check cigarette counts, recorded pack spending, daily averages, and the clearly labeled cost estimate. Compare values with confirmed smoke logs and saved purchases in the local database. Verify the daily chart shows 30 local dates, the monthly chart shows 12 months, and the busiest-hours chart lists local hours with text labels and counts. Use an account with no logs or purchases to verify the empty state and unavailable all-time averages. For time-zone acceptance, set a local test profile to `America/Los_Angeles`, log around local midnight, and confirm the day grouping follows that profile's time zone. Database tests cover exact Monday/month boundaries, the 2025 spring DST transition, owner isolation, 1,000-row history, empty history, and bounded chart output.

- **Phase 8:** Use a local test account and a local Supabase stack. Apply the migration with `npx supabase migration up`, refresh generated types with `npm run db:types`, restart the app, and open **Settings → Coffee Mode** (or **Home → Open Coffee Mode**).

  1. Select **Time**, start a 1-minute goal, and check that the countdown continues from the saved deadline after navigating away and returning. Pause it, wait at least 15 seconds, resume, and confirm the saved remaining duration—not the old deadline—is used. Reset it and verify a fresh duration; stop it and start another timer.
  2. Turn on **Enable device alerts** and allow the device permission. Test while the app is open and backgrounded on a physical Android or iOS device. Then disable permission in device settings and verify the timer still works and the app explains the limitation. Turning the in-app preference off must cancel its scheduled notification. Web preview does not support background timer alerts; the countdown and completion state are visible while Coffee Mode is open.
  3. Select **Cigarette count**, set a goal of 3, and start. Log one cigarette from a personal pack, pause, log another while paused, then resume and log two more. The first log after resuming should bring progress to 2/3 and the next should complete the timer once. The completion alert must not repeat if the same smoke request is retried.
  4. Before each goal is reached, test reset and stop on both rule types. Reload the app and confirm the latest timer and status come from the saved database record. Log out and verify scheduled Coffee notifications for that account are canceled.

  Automated PGlite coverage checks authentication, owner isolation, invalid actions, one-open-timer enforcement, time pause/resume/reset/stop, count progress across paused logs, expiry, threshold completion, and idempotent retry behavior. The Coffee migration is already applied to the local Supabase database; `npx supabase migration up` is safe to rerun to apply any other pending local migrations. Device delivery, permission changes, reload, and visual accessibility still need manual acceptance. Never apply the new migration to hosted Dev or Prod as part of this local test.

- **Phase 9:** Use a fresh local test account after running `npx supabase migration up`. Open **Settings → Turbo Mode settings**. Save the default rule (3 cigarettes in 60 minutes, 45-minute cooldown), then try zero, decimal, and over-limit values; each should be rejected with a field message. Set a low local test rule such as 2 cigarettes in 60 minutes and a 1-minute cooldown. Return Home and log two cigarettes: the first should show `1 of 2`, and the second should show Turbo active and an in-app warning. Confirm another cigarette can still be logged during cooldown and its history entry is marked Turbo. The window count and cooldown should refresh as time passes. After cooldown expires, the next log may trigger a new event if the rolling count remains at or above the threshold. Automated migration tests also exercise the inclusive threshold, a log outside the rolling window, cooldown expiry, duplicate events, and continued logging. Keep this test local; do not deploy the migration to hosted Dev or Prod as part of acceptance.

- **Phase 10:** Install **Expo Go** on a physical Android or iOS device, run `npm start`, and scan the QR code. Open **Coffee Mode**, enable **Enable device alerts**, and grant OS permission. Start a short time goal, background the app, and verify one Coffee notification arrives; pause/resume/reset/stop and confirm stale alerts do not arrive. Set Turbo's threshold to 1, enable device alerts, log one cigarette, and verify a Turbo notification. Disable alerts in the app and confirm Turbo still shows an in-app warning but schedules no device notification. Revoke permission in OS settings, return to the app, and verify it explains the permission state while timers and logging remain usable. Test logout and a second account to ensure notifications are canceled for the first account and never shown to the second. On web, expect an unsupported-background-alert explanation; in-app status remains available. PWA install and service-worker behavior are deferred because Expo is the selected client.

- **After each phase:** Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build`. `npm test` reports the exact Jest and PGlite counts; run `npx supabase test db` separately for the pgTAP suite and record its actual result.

### Quick visual and interaction review

1. Start the local database and app as described above. Use a browser at desktop width, then resize to a narrow phone width (about 360 px).
2. Open each tab and the Coffee, shared brands, admin brands, login, sign-up, and password-reset pages. Confirm each page has a matching animated page icon, readable title, working **How to use** popup, and a back button where applicable. Check that cards and actions fit without horizontal scrolling.
3. Sign in as a regular user and verify Settings does not grant admin access. Sign in as the separate local admin account and verify Add brand works; signing in as one user must never make another account an admin.
4. For Coffee Mode, make sure `.env` points to local Supabase (`http://127.0.0.1:54321`), apply migrations, restart Expo, and start a one-minute timer. If the app reports that Coffee Mode is not enabled on the database, it is connected to a database missing the Phase 8 migration. Web can show the countdown while open; test background alerts only on a physical device with permission enabled.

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
