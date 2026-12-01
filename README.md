# Smoke Tracker

Smoke Tracker is an Expo React Native app for tracking cigarette use, packs, spending, Coffee Mode, and Turbo Mode. Phase 1's app foundation and Phase 2's local database foundation are complete. App authentication and product features remain for later roadmap phases.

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

### Preview Phase 1 without Supabase

The current Phase 1 screens are only the app shell and placeholders; they do not call Supabase yet. The example values in `.env.example` are enough to run and preview those screens. No Supabase account is needed for this UI-only check.

### Connect a Supabase project

For hosted authentication and data features, create a Supabase account and separate development/test and production projects. You do not need a Supabase account to run the local database setup below. In the Supabase dashboard, copy a hosted project's **Project URL** and **publishable key** (older projects may label this the `anon` key) into `.env`:

- `EXPO_PUBLIC_SUPABASE_URL`: the Project URL.
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: the publishable/anon key.

These are public client settings, not secrets. Never put a Supabase service-role/secret key or database password in the app. If either setting is missing or the URL is malformed, the app displays a configuration error.

### Phase 2: local database testing

The initial schema migration is in `supabase/migrations`. The local Supabase config enables the REST/Auth API and requires email confirmation. Follow these steps to test against the actual local Supabase stack:

1. Install and start Docker Desktop with its Linux engine.
2. From the repository root, run:

```powershell
npx supabase start
npx supabase db reset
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

`npm test` runs the app unit tests and PostgreSQL-compatible checks. `npx supabase test db` runs the 22 pgTAP integration tests against the local Supabase database. `npx supabase db reset` resets only the local database and reapplies migrations; it deletes local test data.

The local stack does not require a Supabase account. Local Auth confirmation emails are captured at `http://127.0.0.1:54324` rather than sent. To connect the app to local Supabase, use `http://127.0.0.1:54321` and the local publishable/anon key printed by the CLI in `.env`. Never use the local or hosted secret/service-role key in the app.

### Phase 2 hosted environment status

Separate hosted Dev and Prod projects are provisioned, the initial migration has been applied to both, and remote schema lint passes in both. The remote pgTAP suite still needs a successful result on Dev. In each project's **Authentication → Sign In / Providers → Email** settings, enable email/password and require email confirmation. In **Authentication → URL Configuration**, set the Dev Site URL to `http://localhost:8081` and allow `http://localhost:8081/**`, `http://127.0.0.1:8081/**`, and `smoketracker://**`. For Prod, allow `smoketracker://**`; set its Site URL and add its website redirect only after the production domain is chosen. These dashboard settings are not verified yet.

The app currently has no authentication screens, so hosted sign-in is not yet a user-facing test. Run `npx supabase test db --remote` only while linked to Dev; it creates temporary test fixtures. Do not run that fixture suite on Prod.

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
