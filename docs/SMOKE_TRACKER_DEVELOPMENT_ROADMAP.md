# Smoke Tracker — Detailed Development Roadmap

This document turns the product specification in [`SMOKE_TRACKER_PROJECT.md`](./SMOKE_TRACKER_PROJECT.md) into an implementation-ready work breakdown. Work is organized by phase, with concrete tasks, dependencies, and acceptance criteria.

## 1. How to Use This Roadmap

- Complete phases in order where dependencies require it.
- Tasks inside a phase can be split into issues or cards using the task IDs below.
- A task is complete only when its acceptance criteria are met and the relevant tests pass.
- Do not put credentials, service-role keys, or database passwords into source control.
- Treat the database as the authority for access control, pack inventory, and saved records.
- Keep each phase deployable where possible; use feature flags or hide unfinished routes rather than exposing incomplete features.

## 2. Product Decisions to Confirm Before Implementation

These decisions affect the database and user experience. Use the recommended MVP choices unless the product owner decides otherwise.

| Decision            | Recommended MVP behavior                                                                                                                 |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| App platform        | **Confirmed: Expo React Native** with scheduled local notifications for Coffee/Turbo timers                                              |
| Account requirement | Require sign-in to save cloud data                                                                                                       |
| Admin setup         | Promote the initial admin through a controlled database operation, never public signup                                                   |
| Friend logging      | Log from an owned pack or from a friend; a friend log may optionally include an active shared brand and never changes personal inventory |
| Pack switching      | Let the user select any active pack; do not silently finish another pack                                                                 |
| Empty pack          | Reject logging against an empty/finished pack and offer to buy or select another                                                         |
| Turbo threshold     | Trigger when the configured threshold is reached, such as the third cigarette in the configured window                                   |
| Turbo cooldown      | Cooldown changes the displayed mode and notification state; it never blocks logging                                                      |
| Pack purchase       | Buy directly; record the amount paid on the purchase for spending statistics; no separate wallet/top-up                                  |
| Week start          | **Confirmed: Monday (ISO week)**                                                                                                         |
| Offline logging     | MVP shows a clear offline error; do not claim a log was saved before server confirmation                                                 |
| Notifications       | **Confirmed Expo direction:** schedule local notifications and verify delivery on target devices                                         |
| Time zone           | Store timestamps in UTC and group/report by each profile's validated IANA time zone (default `Africa/Tunis`)                             |

## 3. Release Milestones

### Milestone A — Foundation

Expo app boots as an installable test build, has working authentication, and enforces user isolation.

### Milestone B — Tracking MVP

Users can buy/select packs, log cigarettes, see inventory, and view basic totals.

### Milestone C — Complete Feature MVP

Brand administration, spending statistics, Coffee Mode, Turbo Mode, and notifications are available.

### Milestone D — Public Release

Selected-client installability, responsive behavior, accessibility, security checks, support documentation, and production monitoring are complete.

## 4. Phase 0 — Product and UX Definition

Detailed Phase 0 deliverables, journeys, wireframes, accessibility requirements, and acceptance examples are tracked in [`SMOKE_TRACKER_PHASE_0_PRODUCT_UX.md`](./SMOKE_TRACKER_PHASE_0_PRODUCT_UX.md). Keep this roadmap as the task tracker; use the companion document as the product/UX baseline.

### Tasks

- [x] **P0-01: Confirm MVP scope**
  - Review the MVP inclusion/defer lists and product rules in the Phase 0 companion document.
  - Confirm the owner's scope acceptance before Phase 1.
- [x] **P0-02: Map user journeys**
  - Document account, dashboard, personal-pack/friend-source, purchase, statistics, Coffee Mode, Turbo, and admin journeys in the Phase 0 companion document.
  - Include success, failure, and recovery behavior for each critical flow.
- [x] **P0-03: Define wireframes**
  - Draft mobile-first text wireframes for dashboard, source picker, packs/purchase, statistics, Coffee Mode, Turbo/settings, and auth/admin screens.
  - Represent loading, empty, offline, permission-denied, validation, and error states.
- [x] **P0-04: Define accessibility and responsive rules**
  - Document accessibility and responsive requirements for the Expo client in the Phase 0 companion document.
  - Cover keyboard, screen-reader, contrast, reduced-motion, touch-target, chart alternative, and small-screen behavior.
- [x] **P0-05: Create acceptance examples**
  - Use the companion document's observable examples for authorization, smoke/pack, Turbo, time-zone, purchase, Coffee, and admin behavior.
- [x] **P0-06: Decide notification/platform requirement**
  - Owner selected Expo so local notifications can be scheduled for timer alerts; validate device behavior during implementation.
- [x] **P0-07: Confirm pack purchase flow**
  - Owner selected direct pack purchases; record the amount paid on each purchase without a separate wallet/top-up.
- [x] **P0-08: Accept UX baseline**
  - Week start is confirmed as Monday (ISO).
  - Owner approved the Phase 0 UX baseline and proposed defaults.
  - Week start is Monday (ISO); Expo and direct pack purchases are confirmed.

### Exit criteria

- MVP behaviors are unambiguous.
- Wireframes cover all launch routes and non-happy states.
- Product owner has accepted the time-zone behavior and Turbo threshold rule.
- Product owner has selected Monday as the week-start day.
- Product owner has selected Expo and confirmed pack purchases do not require a separate wallet.
- Product owner accepted scope, user journeys, and the UX baseline.

## 5. Phase 1 — Repository and App Foundation

### Tasks

- [x] **P1-01: Create the frontend project**
  - Scaffold the selected Expo React Native and TypeScript client.
  - Enable strict TypeScript checks.
  - Add scripts for development, build, lint, formatting, and tests.
- [x] **P1-02: Add core dependencies**
  - Add Expo Router.
  - Add Supabase JavaScript client.
  - Add React Query for server state.
  - Add styling system and chart package only when their screens are implemented.
- [x] **P1-03: Establish source structure**
  - Add `app`, `src/components`, `src/features`, `src/lib`, `src/types`, and `src/styles`.
  - Keep feature-specific UI, queries, and services close to their feature.
- [x] **P1-04: Add environment configuration**
  - Add `.env.example` with the public `EXPO_PUBLIC_` Supabase URL and anon key only.
  - Ignore local `.env` files.
  - Validate required environment variables at startup and show a useful configuration error.
- [x] **P1-05: Add quality gates**
  - Configure lint, format, TypeScript, unit test, and production build checks.
  - Add a CI workflow that runs these checks on proposed changes.
- [x] **P1-06: Create application shell**
  - Add route layout, header, navigation, content container, and responsive navigation.
  - Show recognizable icons with visible labels on the main tabs.
  - Add consistent loading, empty, and error components.
- [x] **P1-07: Establish design tokens**
  - Define typography, spacing, colors, focus indicators, surfaces, and semantic colors.
  - Support a readable dark theme and a light theme if both are in scope.

### Exit criteria

- [x] A clean dependency install succeeds with `npm ci`, and the Expo development server starts.
- [x] Formatting, lint, type-check, unit tests, and production web export pass locally.
- [x] The Home, Packs, Stats, and Settings shell routes render in the web preview.

The GitHub Actions workflow is configured to repeat the local checks. Its hosted run will be observable after this branch is pushed; native Android/iOS device testing is a later release-validation step.

## 6. Phase 2 — Supabase and Database Foundation

### Current progress

The local PostgreSQL endpoint is reachable. The current `npm test` run passes 90 Jest tests and 86 PGlite migration/RLS checks. The local pgTAP suite runs 69 assertions; 64 pass and 5 fail: two expect only the test profiles globally, while three cover statistics, wallet top-ups, and purchases and remain unresolved. The local Coffee and friend-logging migrations are applied; feature migrations have not been applied to hosted Dev or Prod. Separate local concurrency checks confirmed that simultaneous purchases and smoke requests preserve wallet and pack invariants. Local schema lint exits with a pre-existing unused `v_profile` variable warning in `public.add_wallet_topup`; this Phase 5 issue was not changed. Hosted Auth URL/provider settings and a passing remote Dev pgTAP run remain unverified, so P2-01 remains in progress.

### Tasks

- [ ] **P2-01: Create Supabase environments**
  - [x] Create separate development/test and production projects.
  - [ ] Set and verify allowed redirect URLs for each environment.
  - [ ] Enable email/password authentication and require email confirmation in each environment.
  - [x] Apply the initial migration to both hosted projects and verify schema lint passes.
  - [ ] Obtain a passing remote pgTAP result on the hosted Dev project.
- [x] **P2-02: Create versioned migrations**
  - Put schema changes in `supabase/migrations`.
  - Add tables for profiles, brands, packs, smoke logs, purchases, wallet entries, Coffee timers, and Turbo events.
  - Add profile `timezone`, smoke-log `request_id`, and a unique `(user_id, request_id)` constraint.
  - Add foreign keys, unique constraints, non-negative checks, and timestamp defaults.
- [x] **P2-03: Add profile initialization**
  - Create a profile for each new authenticated user.
  - Ensure failed profile creation does not leave a partially usable account.
  - Do not allow users to assign themselves admin status.
- [x] **P2-04: Enable RLS on every user-data table**
  - Users can read only their own private records and modify only their own editable profile settings.
  - Users can read the shared brand catalog.
  - Only admins can create, edit, or archive shared brands.
  - Ensure all foreign-key relationships cannot be used to reference another user's records.
  - Use select-only client policies for inventory, logs, purchases, wallet entries, timers, and Turbo events; keep direct writes revoked until each feature's validated RPC is implemented.
  - Grant profile updates only on user-editable columns; clients must never update `is_admin`.
  - Implement an `is_admin()` security-definer helper with a fixed search path to avoid recursive profile RLS checks.
  - Scope the shared brand `SELECT` policy to `authenticated`; anonymous users do not need catalog access.
- [x] **P2-05: Add supporting indexes**
  - Add `(user_id, smoked_at desc)` on smoke logs for Turbo-window counts and history.
  - Add `(user_id, purchased_at desc)` on purchases and `(user_id, cooldown_ends_at desc)` on Turbo events.
  - Add a partial `(user_id, created_at desc) where status = 'active'` index on packs.
  - Add `(user_id, status)` on Coffee timers and a partial unique `(user_id) where status in ('active', 'paused')` index.
  - Keep the unique brand-name index created by the schema; do not add a duplicate index.
- [x] **P2-06: Maintain update timestamps**
  - Add a shared `set_updated_at()` trigger function and attach it to profiles and brands.
- [x] **P2-07: Generate and maintain database types**
  - Generate TypeScript types from the Supabase schema.
  - Include generated types in the application without editing generated output by hand.
- [x] **P2-08: Test RLS with at least two users**
  - Confirm user A cannot read, update, or delete user B's records.
  - Confirm a non-admin cannot mutate brands.
  - Confirm an admin can manage brands but cannot read other users' private data.
  - Test anonymous access and signed-out behavior.
  - Verify anonymous callers cannot execute authenticated RPCs or read the brand catalog.
- [x] **P2-09: Review database functions**
  - Use least privilege and a fixed safe `search_path` where applicable.
  - Avoid recursive policy evaluation.
  - Revoke `EXECUTE` from `PUBLIC` and `anon` on every client RPC and helper, then grant only to `authenticated` as needed.
  - Validate behavior in a local or non-production Supabase environment.
  - Reapply this review whenever feature phases add client RPCs.
- [x] **P2-10: Test account deletion cascades**
  - In a development project, delete a test `auth.users` account after creating packs, logs, purchases, wallet entries, timers, and Turbo events.
  - Verify dependent rows are removed without foreign-key errors and no other user's data is affected.
- [x] **P2-11: Bootstrap the first admin**
  - Create the initial account normally.
  - Promote it manually in the Supabase SQL editor: `update public.profiles set is_admin = true where id = '<your-user-id>';`
  - Never add public signup or client functionality that sets admin status.

### Exit criteria

- [x] Migrations can create the complete initial schema from an empty local database.
- [x] RLS tests pass for owner, non-owner, admin, and anonymous roles.
- [x] Test account deletion removes the user's dependent data cleanly.
- [x] No frontend secret beyond the public Supabase URL and anon key is required.

## 7. Phase 3 — Authentication and Account Lifecycle

### Implementation status

Signup, login, session restoration, protected routing, password reset, logout, and auth-service/validation tests are implemented. The automated test suite passes. The local email-confirmation and password-reset flows, reload/session restoration, logout, and account-switch behavior still need manual acceptance against local Supabase; keep the exit criteria open until those flows are exercised.

### Tasks

- [x] **P3-01: Implement signup**
  - Validate email and password.
  - Display clear errors for invalid input, duplicate account, and network failures.
  - Show email verification guidance if confirmation is enabled.
- [x] **P3-02: Implement login**
  - Persist Supabase session using the supported client behavior.
  - Handle invalid credentials and locked/unverified account states.
- [x] **P3-03: Implement session restoration**
  - Restore the session on reload.
  - Handle expired sessions and token refresh.
  - Avoid rendering protected data before the session state is resolved.
- [x] **P3-04: Protect routes**
  - Redirect signed-out visitors to login.
  - Return users to their intended route after login when safe.
  - Restrict admin routes using server-derived profile role and RLS.
- [x] **P3-05: Implement password reset**
  - Request reset email.
  - Handle callback route and password update.
  - Display success and failure states without exposing account-existence details unnecessarily.
- [x] **P3-06: Implement logout**
  - End the session.
  - Clear cached private query data.
  - Return to the public login route.
- [ ] **P3-07: Complete auth test coverage**
  - [x] Test auth-service operations, validation, and safe return destinations.
  - [ ] Add automated coverage for session restoration and protected-route behavior.

### Exit criteria

- A user can create an account, authenticate, recover access, and log out.
- Private data is not rendered across user switches or stale cached sessions.

## 8. Phase 4 — Shared Brands and Admin

### Implementation status

The shared catalog, searchable user view, admin create/edit/archive screens, and legacy direct-brand logging RPC are implemented. Home and the catalog shortcut record friend logs with an optional brand, rather than using a separate direct-brand source. Interactive admin/user acceptance has not been performed. The Phase 4 migration has not been applied to hosted Dev or Prod.

### Tasks

- [x] **P4-01: Build shared brand read experience**
  - Display brand name, reference price when available, and pack size.
  - Add loading, empty, and search states.
- [x] **P4-02: Build admin brand list**
  - Display current brands and relevant pack-size/price details.
  - Confirm before archiving a brand.
- [x] **P4-03: Build create and edit forms**
  - Validate unique name, positive pack size, and non-negative optional price.
  - Show database constraint errors in a human-readable way.
- [x] **P4-04: Define brand archive behavior**
  - Preserve historical data when a brand is no longer available.
  - Set `is_active = false` instead of deleting a brand with existing references.
  - Keep archived brands visible to admins but unavailable for new user selections.
  - Do not cascade-delete user logs, packs, or purchases.
- [x] **P4-05: Define brand-linked smoke history**
  - Preserve the legacy direct-brand RPC for compatibility and historical rows.
  - Home and the catalog shortcut record a friend source with an optional active brand and leave personal pack inventory unchanged.
- [x] **P4-06: Test role boundaries**
  - Hide admin navigation for non-admins as a UX measure.
  - Confirm RLS still rejects non-admin mutations even when requests are made directly.

### Exit criteria

- All signed-in users can read brands.
- Only authorized admins can create, edit, or archive them.
- Historical user activity remains intact after catalog changes.

## 9. Phase 5 — Packs and Purchases

### Implementation status

The Packs screen lists active and finished packs, records the amount paid with each direct purchase, and persists the selected active pack. Every new pack contains exactly 20 cigarettes. A separate wallet/top-up is not part of the purchase flow; legacy wallet schema and data are retained but are not used by the app. The direct purchase RPC is idempotent and creates the purchase and pack atomically. Interactive Phase 5 acceptance remains outstanding; hosted deployment status is described in the repository README. Amounts use two decimal places without a currency symbol because no currency was selected.

### Tasks

- [x] **P5-01: Build pack list**
  - Show active and finished packs separately.
  - Show brand, remaining/initial cigarettes, purchase date, and paid price where available.
  - Allow a user to select an active pack for the dashboard.
- [x] **P5-02: Build buy-pack form**
  - Select an active shared brand and display its configured pack size.
  - Use the brand's configured pack size for the new pack.
  - Enter and validate actual price paid.
- [x] **P5-03: Record purchase amount**
  - Record the actual amount paid with the pack purchase for spending statistics.
  - Do not require or display a separate wallet/top-up flow.
- [x] **P5-04: Implement atomic purchase operation**
  - Create the purchase and new pack in one database transaction/RPC.
  - Accept an idempotency request ID and return the prior result on retries.
  - Associate the selected brand and actual paid amount.
  - Return the created pack and purchase record.
- [x] **P5-05: Implement pack switching**
  - Let users select an active pack.
  - Persist the selection per user.
  - Validate ownership and availability on the server; Phase 6 smoke logging will consume only the chosen source.
- [x] **P5-06: Handle finished packs**
  - Prevent remaining count from going below zero.
  - Clear the active selection when a pack is marked finished and show it in the finished list.
  - Show an empty active-pack state with a direct route to buying another pack.
- [x] **P5-07: Add pack and purchase tests**
  - Test direct purchase, fixed pack size, invalid price, idempotent retry, and ownership boundaries.
  - Verify purchase and pack creation cannot diverge on a failed operation or retry.

### Exit criteria

- [x] Pack inventory and purchase records are updated atomically and remain consistent after refresh.
- [x] A user cannot create or select another user's packs.
- [x] Pack consumption cannot become negative for smoke logging; the RPC locks the user and pack rows and the database and local concurrency tests cover retry, finish-at-zero, and finished-pack rejection.

## 10. Phase 6 — Smoke Logging and Dashboard

### Implementation status

The Home route shows a prominent **I smoked** action, followed by a choice of an owned personal pack or **From a friend**. Friend logs may optionally include an active shared brand; they never change pack inventory or wallet balance. The user reviews and confirms the source, retries retain the same request ID, and the pending action is disabled. Pack logging decrements/finishes atomically; history identifies friend logs and their optional brand. Dashboard, pack, and bounded keyset-paginated history queries refresh after a successful log. The invoker-secure `daily_smoke_stats` view groups by each profile's IANA time zone.

The Phase 6 and friend-logging migrations are applied only to local Supabase; the latest local migration history confirms both. Validation passes: 57 Jest tests, 79 PGlite migration/RLS checks, TypeScript, lint, formatting, and the production web export. The 69-assertion local pgTAP suite runs but has 5 remaining failures tracked under Phase 2 (two global profile-count assumptions and three statistics/wallet/purchase checks); the smoke/friend-log assertions pass. Interactive acceptance and hosted deployment are not complete. Coffee configuration/notifications remain in their later roadmap phase; Turbo event detection is implemented in the smoke RPC.

### Tasks

- [x] **P6-01: Build dashboard**
  - Show today's total, time since last smoke, active pack remaining, and current mode.
  - Show a clear empty state before the first log or pack purchase.
- [x] **P6-02: Build the smoke action**
  - Put a prominent **I smoked** action on Home, then offer an owned active pack or **From a friend**.
  - Allow a friend log to include an optional active shared brand.
  - Decrement inventory only for a personal-pack log; friend logs do not change inventory or wallet balance.
  - Disable the action while pending; use a confirmation step and idempotent request ID to prevent accidental duplicate logs.
  - Keep the action accessible by keyboard and touch.
- [x] **P6-03: Implement transactional smoke RPC**
  - Accept an idempotency request ID for every log.
  - Verify authentication and pack ownership for personal-pack logs.
  - Validate an optional active brand for friend logs; save these with `source_type = friend` and no pack.
  - Lock the user's profile row and active pack row before changing state.
  - Reject finished or empty packs; do not mutate inventory or wallet for friend logs.
  - Insert the smoke log atomically with correct `source_type`, `brand_id`, and `is_turbo`.
  - Trigger Turbo at `window_count >= configured_limit` and create an event only if no unexpired active cooldown exists.
  - Return the authoritative updated pack and log.
- [x] **P6-04: Add idempotency protection**
  - Generate one request ID per user-confirmed action.
  - Enforce uniqueness on `(user_id, request_id)` so retries cannot create duplicate logs or decrement a pack twice.
- [x] **P6-05: Connect the UI to server state**
  - Update dashboard only from confirmed server responses.
  - Invalidate or update today's totals, pack details, and latest-log queries.
  - Show retryable errors without pretending the action succeeded.
- [x] **P6-06: Implement historical log list**
  - Show date/time, brand, and pack.
  - Paginate or limit requests to avoid loading unlimited history.
- [x] **P6-07: Test smoke behavior**
  - Test successful log, no active pack, finished pack, concurrent tap, retry, and ownership rejection.

### Exit criteria

- A confirmed action creates exactly one log; personal-pack logs decrement exactly one owned pack, while friend logs—with or without a brand—do not change inventory or wallet.
- [x] Failed requests do not show success or change authoritative counts.
- [x] Dashboard counters match database results after refresh.
- [ ] Interactive local acceptance is still required before Phase 6 release acceptance.

## 11. Phase 7 — Statistics and Spending

### Implementation status

The local statistics migration adds an authenticated, `SECURITY INVOKER` RPC that scopes results to `auth.uid()`, groups dates and hours in the profile's validated time zone, and returns day/week/month/all-time cigarette and saved-purchase totals, daily averages, an explicitly estimated purchase cost per cigarette, and bounded chart series. Summary totals use the user/time indexes; daily, monthly, and hourly chart queries constrain timestamps to their local-calendar windows. The Stats screen has accessible period radio controls, spending figures, explanatory estimate/average labels, bounded bar charts with text values, and loading/error/empty states. PGlite covers exact Monday and month boundaries, a spring DST transition, owner isolation, empty history, purchase-only and missing-pack-size cases, and 1,000 smoke logs. The latest `npm test` run passes 90 Jest tests and 86 PGlite checks. The 69-assertion local pgTAP suite has 5 failures tracked under Phase 2, including statistics, wallet, and purchase checks. Hosted deployment and interactive local UI acceptance remain outstanding.

### Tasks

- [x] **P7-01: Define period boundaries**
  - Implement local-day, Monday-start ISO week, month, and selected time-zone behavior.
  - Test daylight-saving transitions.
- [x] **P7-02: Implement cigarette summaries**
  - Today, current week, current month, all-time, and average per day.
  - Define denominator behavior for days with no logs.
- [x] **P7-03: Implement spending summaries**
  - Today, current week, current month, and all-time purchase totals.
  - Count only saved purchases; do not infer purchase cost from the current brand price.
- [x] **P7-04: Summarize recorded purchase spending**
  - Sum saved pack purchase amounts for the selected period.
  - Do not include self-recorded wallet credits or balances in the app's spending flow.
- [x] **P7-05: Implement cost metrics**
  - Define cost per cigarette and behavior when there are purchases but no logs, or logs but no known purchase price.
  - Label estimates clearly.
- [x] **P7-06: Build charts**
  - Daily cigarette bar chart.
  - Monthly trend chart.
  - Busiest hours chart.
  - Accessible text/table alternative for chart values.
- [x] **P7-07: Optimize summary queries**
  - Use bounded date ranges and indexes.
  - Group local calendar days by `(smoked_at at time zone profiles.timezone)::date`.
  - Use `security_invoker = true` for private-data views, or explicitly user-scoped authenticated RPCs.
  - Enforce user scoping in RLS and query parameters.
- [x] **P7-08: Test statistics**
  - Include empty data, period boundary, time-zone, and high-volume cases.

### Exit criteria

- [x] Displayed figures match independently calculated fixture data in database tests.
- [x] Period boundaries are consistent across statistics summaries and chart windows; dashboard uses the same validated profile time zone.
- [x] No query exposes another user's data in the owner-isolation tests.

Manual UI acceptance and hosted deployment remain release follow-ups; they are not represented as automated test results.

## 12. Phase 8 — Coffee Mode

### Implementation status

The local Phase 8 implementation adds the authenticated `coffee_timer_action` RPC and a protected Coffee Mode screen. Server-side checks enforce ownership, valid transitions, one open timer, positive values, and time/count pause-resume semantics. The screen supports time and cigarette-count goals, named presets, progress, pause/resume/reset/stop, and optional notification permission. Count completion is returned by smoke logging once; time notifications are reconciled on session restore and app foreground, canceled on timer changes and logout, and fall back to an in-app alert while active when native permission is unavailable. Web and device background delivery limitations are described in the UI and README.

The Coffee migration is applied to local Supabase and covered by PGlite; no feature migrations have been deployed to hosted projects. The latest `npm test` run passes 90 Jest tests and 86 PGlite checks. The Expo web export validates bundling only, not interactive acceptance. Local notification delivery, app reload, and accessibility still require manual testing on target devices.

### Tasks

- [x] **P8-01: Define timer state machine**
  - Specify valid transitions among active, paused, stopped, and completed.
  - On pause, save `paused_at` and the remaining duration.
  - On resume, set `ends_at = now() + saved_remaining_duration`; do not continue using the stale pre-pause deadline.
  - For count timers, save `counted_before_pause = current_total - baseline_smoke_count` on pause.
  - On resume, set `baseline_smoke_count = current_total - counted_before_pause`, then clear `counted_before_pause` so progress before and after the pause is preserved.
- [x] **P8-02: Build timer setup**
  - Support time-based and count-based rules.
  - Validate positive interval/count values.
  - Add optional named presets.
- [x] **P8-03: Persist timer state**
  - Save the active rule and start/end timestamps in Supabase.
  - Save the cigarette baseline and `counted_before_pause` for count-based rules.
  - Enforce one active/paused timer per user with a partial unique index on `user_id`.
  - Implement `coffee_timer_action` for start, pause, resume, reset, and stop; validate owner and legal transitions server-side.
- [x] **P8-04: Build timer display and controls**
  - Display remaining time or count progress.
  - Implement pause, resume, reset, and stop.
  - Recalculate from timestamps after reload instead of relying on an in-memory interval.
- [x] **P8-05: Trigger alerts**
  - Alert when the rule is met while the app is active.
  - Reconcile timer state on app focus and after session restoration.
  - Explain notification permission and unsupported background behavior.
- [ ] **P8-06: Test timer correctness**
  - [x] Automated coverage for owner isolation, invalid transitions, pause/resume progress, expiry, count threshold, and duplicate request behavior.
  - [ ] Manual reload, time-zone-change, and target-device notification/accessibility acceptance.

Automated database and client tests cover the state transitions, count threshold, retries, and validation; real reload/notification/accessibility acceptance remains outstanding.

### Exit criteria

- [x] Timer state is persisted and the client derives countdowns from saved timestamps; time-zone changes do not alter the saved instant.
- [x] The app does not promise a background notification capability that the platform cannot provide.

Target-device delivery and interactive UI acceptance remain release follow-ups.

## 13. Phase 9 — Turbo Mode

### Implementation status

Phase 9 is implemented locally. Smoke logging evaluates the user's rolling window on the server, creates one cooldown event at the inclusive threshold, snapshots Turbo status on each log, and continues accepting logs during cooldown. The new Turbo settings screen saves bounded user-owned values through a validated RPC; dashboard/Home shows the rolling count and cooldown, and a newly triggered event produces an in-app warning. PGlite now covers settings authorization and bounds, rolling-window exclusion, threshold crossing, cooldown expiry, duplicate suppression, and logging during cooldown. All migrations through Turbo are now applied to local Supabase, confirmed with the local migration list on 2026-12-04. Manual UI acceptance remains outstanding; no hosted migrations were deployed.

### Tasks

- [x] **P9-01: Build Turbo settings**
  - Configure cigarettes per window, window duration, and cooldown duration.
  - Validate all values and explain threshold semantics.
- [x] **P9-02: Implement server-side evaluation**
  - Evaluate after a confirmed smoke log.
  - Use the user's configured rolling window.
  - Trigger when count is greater than or equal to the configured threshold.
  - Store a Turbo event and cooldown end timestamp only when no unexpired event exists.
  - Serialize per-user evaluation to prevent concurrent logs from creating duplicate active events.
  - Set the log's `is_turbo` snapshot for an already active or newly triggered event.
- [x] **P9-03: Build Turbo status UI**
  - Show current window count, configured threshold, and cooldown remaining.
  - Use text/icon plus color to convey status.
  - Allow cigarette logging during cooldown.
- [x] **P9-04: Implement event completion**
  - Derive active status from `cooldown_ends_at > now()` on read; no scheduled job is required.
  - Preserve event rows for history without a mutable `completed` flag.
- [x] **P9-05: Implement warning**
  - Show an in-app warning on trigger.
  - Schedule or display a notification only where platform support is available.
  - Keep warning language factual and non-judgmental.
- [x] **P9-06: Test threshold and cooldown**
  - [x] Test below, exactly at, and above threshold.
  - [x] Test events on both sides of the rolling-window boundary.
  - [x] Test repeated requests, cooldown expiry, and continued logging during cooldown.
  - [x] Apply the Turbo settings migration to local Supabase; local migration history includes `20261203000900`.
  - [ ] Complete manual settings, Home status, and warning acceptance.

### Exit criteria

- [x] Turbo logic is server-consistent and does not lose smoke logs.
- [x] A Turbo warning never prevents honest tracking.
- [x] The displayed active state is derived from the saved cooldown timestamp.
- [x] Turbo settings migration is applied to the local Supabase stack.
- [ ] Manual UI acceptance is complete.

## 14. Phase 10 — Expo Notifications and Client Setup

Expo is selected for the MVP. PWA-only tasks below are deferred and must not be treated as launch blockers.

### Implementation status

Phase 10's Expo client work is implemented. Coffee timer alerts and Turbo trigger warnings now share one per-user device-alert preference and one OS-permission request path. Existing Coffee preference values are migrated in AsyncStorage without losing the user's choice. Turbo notifications are scheduled only on supported native platforms when the preference and permission are enabled; otherwise the app gives an in-app warning. Disabling alerts or logging out cancels both features' scheduled notifications. Coffee reconciliation retains a matching deadline schedule and removes stale Coffee schedules. Automated checks cover notification policy, Expo plugin/scheme configuration, settings migration compatibility, and the related Coffee/Turbo behavior.

Physical Android/iOS installation, denied/revoked permission, suspension/reboot, and notification delivery remain manual acceptance items. Expo Go instructions are documented in the README. The PWA manifest and service worker remain deferred.

### Tasks

- [ ] **P10-01: Add PWA manifest (deferred; PWA only)**
  - Set app name, short name, icons, theme colors, and standalone display mode.
- [ ] **P10-02: Add service worker (deferred; PWA only)**
  - Cache only versioned static assets and app shell.
  - Define cache upgrade and cleanup behavior.
  - Do not cache authenticated API responses in a way that can leak between accounts.
- [x] **P10-03: Document Expo client installation**
  - Document Expo Go setup and Windows/iOS build limitations.
- [x] **P10-04: Implement shared platform notification permissions**
  - Reuse the Phase 8 Expo permission preference and reconciliation for Turbo warnings; do not duplicate permission prompts.
  - Handle denied, revoked, and unsupported states and preserve in-app fallback behavior.
- [ ] **P10-05: Test target devices**
  - [x] Verify Expo Notifications plugin and app scheme configuration in automated checks.
  - [ ] Test install and scheduled local alerts on physical Android and iOS devices, including app suspension and reboot.
  - [x] Document platform limitations and in-app fallback behavior.
- [x] **P10-06: Implement notification reconciliation**
  - Prevent duplicate schedules after pause, resume, reset, logout, or timer replacement.
  - Cancel stale scheduled alerts and reconcile them against persisted timer state.
  - [ ] Manually confirm behavior on target devices.

### Exit criteria

- [ ] The Expo client installs and delivers notifications on supported target devices.
- [x] The PWA service worker is deferred; no private web API data is cached.
- [x] Notification UX describes platform support and provides an in-app fallback.

## 15. Phase 11 — Quality, Privacy, and Release Readiness

### Tasks

- [ ] **P11-01: Unit tests**
  - Date boundaries, statistics, pack math, Turbo thresholds, timer state, and formatting.
- [ ] **P11-02: Database integration tests**
  - Migrations, RLS, RPC atomicity, idempotency, and role permissions.
- [ ] **P11-03: End-to-end tests**
  - Signup/login, buy pack, smoke log, stats, timer, admin brand management, and logout.
- [ ] **P11-04: Accessibility review**
  - Keyboard navigation, focus handling, labels, contrast, screen-reader announcements, and chart alternatives.
- [ ] **P11-05: Responsive and device testing**
  - Test small and large phones, tablets, supported Android/iOS versions, and both portrait and landscape layouts.
- [ ] **P11-06: Security review**
  - Check every table's RLS and every RPC's privilege model.
  - Confirm no service-role key or private secret is bundled.
  - Test direct API calls as anonymous, ordinary, and admin users.
  - Review logging to ensure personal data and tokens are not recorded.
- [ ] **P11-07: Privacy and account lifecycle**
  - Publish a privacy notice explaining stored data and purpose.
  - Define account deletion and export behavior.
  - Ensure deletion removes or anonymizes records according to the chosen retention policy.
- [ ] **P11-08: Error handling**
  - Add a user-visible error boundary.
  - Capture non-sensitive error telemetry if enabled.
  - Provide recovery guidance for common authentication/network errors.
- [ ] **P11-09: Performance**
  - Check initial bundle size and route loading.
  - Paginate historical logs.
  - Check database query plans for dashboard and statistics queries.
- [ ] **P11-10: Release checklist**
  - Verify production environment variables and redirect URLs.
  - Apply migrations to production.
  - Confirm backup and restore plan.
  - Smoke-test registration, logging, purchase, and RLS on production.

### Exit criteria

- Critical user journeys pass automated and manual checks.
- RLS and secret-handling checks pass.
- Known platform limitations and data-retention behavior are documented.

## 16. Phase 12 — Deployment and Operations

### Tasks

- [ ] **P12-01: Configure hosting**
  - Configure EAS/build credentials and the chosen Android/iOS distribution path.
- [ ] **P12-02: Configure CI/CD**
  - Run lint, type-check, tests, and build for every proposed change.
  - Deploy preview builds for review.
  - Restrict production deployment to the protected release branch.
- [ ] **P12-03: Configure Supabase production**
  - Apply reviewed migrations.
  - Set Auth URL configuration and allowed redirect URLs.
  - Set appropriate resource and abuse limits.
- [ ] **P12-04: Add operational monitoring**
  - Monitor application availability, frontend errors, and Supabase health.
  - Avoid logging passwords, tokens, or unnecessary personal data.
- [ ] **P12-05: Prepare support runbook**
  - Document deployment rollback, migration recovery, account support, and incident contact.
- [ ] **P12-06: Run launch smoke test**
  - Create a test account.
  - Verify email/auth, create a pack, log a cigarette, inspect stats, test timer, and log out.
  - Verify a second account cannot access the first account's records.

### Exit criteria

- Production deployment succeeds from the documented release process.
- Monitoring and rollback procedures are available.
- Cross-account isolation has been retested against production configuration.

## 17. Phase 13 — Post-MVP Enhancements

Only start these after the MVP milestones are stable and user feedback supports the work.

- [ ] **P13-01: Web client and Web Push**
  - Consider a PWA only if user feedback supports adding a web client after the Expo MVP.
  - Add subscription storage, unsubscribe handling, and secure server-side delivery.
  - Support permission revocation and expired subscriptions.
- [ ] **P13-02: Offline smoke queue**
  - Add durable device-local storage, idempotency keys, conflict handling, retry policy, and sync status UI.
  - Never silently discard pending smoke logs.
- [ ] **P13-03: Google sign-in**
  - Configure OAuth provider and redirect URLs.
  - Test account linking and existing email/password users.
- [ ] **P13-04: Budget planning and payments**
  - This is limited to budget planning or payment integrations; direct purchase price records are already part of the MVP.
- [ ] **P13-05: Data export**
  - Provide user-owned CSV/JSON export with safe download handling.
- [ ] **P13-06: Presets and personalization**
  - Add saved Coffee Mode presets, dashboard settings, and optional themes.

## 18. Suggested Issue/Task Board

Suggested columns:

1. **Backlog** — scoped but not ready.
2. **Ready** — acceptance criteria and dependencies are clear.
3. **In progress** — actively being implemented.
4. **Review** — code, UX, tests, and security reviewed.
5. **Done** — acceptance criteria pass and changes are integrated.

Recommended issue title format:

```text
[P6-03] Implement atomic smoke logging RPC
```

Each issue should contain:

- task ID and phase;
- user-facing outcome;
- implementation notes;
- dependencies;
- acceptance criteria;
- tests to run;
- security or privacy considerations, when relevant.

## 19. Dependency Map

```text
Phase 0 Product/UX
  -> Phase 1 App foundation
  -> Phase 2 Database/RLS
       -> Phase 3 Authentication
       -> Phase 4 Brands/Admin
       -> Phase 5 Packs/Purchases
            -> Phase 6 Smoke logging/Dashboard
                 -> Phase 7 Statistics
                 -> Phase 8 Coffee Mode
                 -> Phase 9 Turbo Mode
  -> Phase 10 Selected client/Notifications
  -> Phase 11 Quality/Privacy/Release readiness
  -> Phase 12 Deployment/Operations
  -> Phase 13 Post-MVP enhancements
```

Some visual design and frontend scaffolding can proceed in parallel with database work, but end-to-end feature acceptance depends on the corresponding schema, RLS, and server operations being ready.

## 20. Definition of Done for Every Task

A task is done only when all applicable checks below are satisfied:

- The requested behavior works on the intended screen and device sizes.
- Loading, empty, validation, permission, and error states are handled.
- Data access is protected by RLS or an equivalent server-side authorization check.
- Database writes preserve invariants and are safe under retries/concurrent requests.
- Types, lint, and relevant tests pass.
- Documentation or environment examples are updated when behavior or setup changes.
- No secrets or unrelated user data are exposed.

## 21. MVP Completion Checklist

- [ ] Account creation, login, password reset, and logout work.
- [ ] Each user can only access their own packs, logs, purchases, and settings.
- [ ] Shared brands are readable by users and writable only by admins.
- [ ] A user can buy a pack and the purchase and pack are saved consistently.
- [ ] A user can log a cigarette and the correct pack count is decremented exactly once.
- [ ] Empty and finished packs cannot be decremented.
- [ ] Dashboard and statistics match saved data.
- [ ] Spending is based on actual recorded purchase amounts.
- [ ] Coffee Mode persists state and reports timer/count progress correctly.
- [ ] Turbo Mode triggers at the documented threshold and never prevents logging.
- [ ] Notification behavior matches actual browser/device capability.
- [ ] The selected client can be installed; if it is a PWA, cached private data is not exposed across users.
- [ ] Automated checks, security review, production smoke test, and rollback plan are complete.
