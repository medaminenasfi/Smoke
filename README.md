# Smoke Tracker

Smoke Tracker is an Expo React Native app for tracking cigarette use, packs, spending, Coffee Mode, and Turbo Mode. Phases 0–1 are complete; Phases 3–5 are implemented, with interactive acceptance still pending for authentication, brands, packs, and wallet flows. Hosted Phase 2 checks and the local pgTAP runner remain unverified. See the [development roadmap](docs/SMOKE_TRACKER_DEVELOPMENT_ROADMAP.md) for exact status.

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

`npm test` runs the Jest suite and 40 PostgreSQL-compatible migration/RLS checks. `npx supabase test db` runs the 50 pgTAP assertions against local Supabase. `npx supabase migration up` applies only pending migrations and preserves local data. `npx supabase db reset` rebuilds the local database and deletes its data; use it only when that loss is acceptable.

The 42 PGlite checks pass. An earlier 50-assertion `supabase test db` run did not return after 120 seconds. The current 52-assertion suite has not been run, so no pgTAP result is reported. The Phase 5 RPCs were applied to the local Supabase database. A separate local concurrency check confirmed two simultaneous $7 purchases against a $10 balance yielded one purchase, one pack, and a $3 balance; its temporary fixtures were deleted.

The local stack does not require a Supabase account. Local Auth confirmation emails are captured at `http://127.0.0.1:54324` rather than sent. To connect the app to local Supabase, use `http://127.0.0.1:54321` and the local publishable/anon key printed by the CLI in `.env`. Never use the local or hosted secret/service-role key in the app.

### Phase 2 hosted environment status

Separate hosted Dev and Prod projects are provisioned; only the initial schema migration has been applied to them and remote schema lint passed on both. The Phase 4 and Phase 5 migrations have **not** been deployed to hosted Dev or Prod. The remote Dev pgTAP suite and hosted Auth URL/provider settings remain unverified. In each project's **Authentication → Sign In / Providers → Email** settings, enable email/password and require email confirmation. In **Authentication → URL Configuration**, set the Dev Site URL to `http://localhost:8081` and allow `http://localhost:8081/**`, `http://127.0.0.1:8081/**`, and `smoketracker://**`. For Prod, allow `smoketracker://**`; set its Site URL and add its website redirect only after the production domain is chosen.

The current pgTAP suite covers Phases 4 and 5. Deploy and verify both migrations on Dev before running it. Run `npx supabase test db --remote=jqepayidqdcctguuffgp` only on Dev; it creates temporary test fixtures. Do not run that suite on Prod or deploy these feature migrations to Prod as part of testing.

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

### Testing Phases 0–5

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

  Sign in as the regular user, confirm the admin link is hidden and `/admin/brands` does not grant access. In **Shared brands**, search for the active brand, start logging, and confirm the action. Verify a success message appears and the user's personal pack count is unchanged. For a database spot-check in the **local** SQL editor, substitute the signed-in test user's UUID:

  ```sql
  select source_type, brand_id, pack_id, is_turbo
  from public.smoke_logs
  where user_id = '<test-user-uuid>'
  order by smoked_at desc
  limit 5;
  ```

  A direct brand log should have `source_type = 'admin_brand'`, a non-null `brand_id`, and a null `pack_id`. Sign back in as the admin, archive the brand, and confirm it remains visible only to the admin while the existing log is retained. The automated migration checks also verify idempotent retries, the inclusive Turbo threshold, no duplicate active Turbo event, archive history retention, and role boundaries. Never run these manual setup steps on Prod.

- **Phase 5:** Use the same local test user and active brand created for Phase 4. In **Packs**, confirm a new account starts with zero balance and no packs. Record a wallet top-up and verify the balance and ledger entry update. This is a self-recorded budget credit only; the app does not charge or verify real money. Select an active brand, check its configured pack size, enter the actual amount paid, and buy a pack. Verify the pack appears with its full cigarette count and price, the purchase debit reduces the balance, and the first pack becomes selected. Buy another pack and confirm it does not silently replace the selected pack. Enter an amount above the available balance; purchase must be disabled and show the shortfall. After recording enough extra balance, the purchase should succeed. Switch between active packs and reload to verify the selection persists. Review active/finished lists and wallet history. The tests also verify retry idempotency, invalid decimal amounts, ownership, direct-write denial, insufficient funds, and a concurrent two-purchase case against local Supabase.

  To repeat the concurrency check locally, create a test user with exactly 10.00 in the wallet and have an active brand ID ready. In two separate terminals, run the query below at nearly the same time, using the same user and brand but a different request UUID in each terminal:

  ```powershell
  npx supabase db query "select set_config('request.jwt.claim.sub', '<test-user-uuid>', false), public.buy_pack('<unique-request-uuid>', '<active-brand-uuid>', 7)"
  ```

  Exactly one call should succeed and the other should report insufficient balance. Verify the local wallet is 3.00 and exactly one pack and purchase were created. This SQL identity override is for the local test database only; never run it against hosted Dev or Prod.

  To verify finished-pack handling before Phase 6 smoke logging exists, use the **local** SQL editor only, replacing both UUIDs with the test account and its selected pack:

  ```sql
  update public.packs
  set cigarettes_remaining = 0, status = 'finished', finished_at = now()
  where id = '<test-pack-uuid>' and user_id = '<test-user-uuid>';
  ```

  Refresh Packs; the pack should appear under Finished and the active selection should clear. Never use this test SQL or create test purchases in Prod.

- **After each phase:** Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`, and `npm run build`. `npm test` includes 42 PGlite migration/RLS checks; run `npx supabase test db` separately for the current 52 pgTAP database assertions. An earlier 50-assertion run did not return after 120 seconds; rerun the current suite in your local Docker/Supabase setup and record its actual result.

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
