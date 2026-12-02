# Smoke Tracker — Phase 0 Product and UX Definition

This document records the Phase 0 product decisions, user journeys, screen layouts, accessibility rules, and acceptance examples for the MVP. It elaborates the implementation plan in [`SMOKE_TRACKER_DEVELOPMENT_ROADMAP.md`](./SMOKE_TRACKER_DEVELOPMENT_ROADMAP.md) and must stay consistent with [`SMOKE_TRACKER_PROJECT.md`](./SMOKE_TRACKER_PROJECT.md).

## 1. Phase 0 Status

| Work item | Status | Outcome |
|---|---|---|
| MVP scope | Approved | Launch and deferred features are listed below |
| User journeys | Approved | Main, account, pack, timer, admin, and recovery flows are described |
| Screen wireframes | Approved | Mobile-first low-fidelity layouts are specified |
| Accessibility/responsive rules | Approved | Baseline requirements are defined |
| Acceptance examples | Approved | Boundary and error cases are listed |
| Client platform | **Confirmed: Expo** | Use Expo React Native for the MVP |
| Insufficient wallet policy | **Confirmed: block purchase** | User must add a self-recorded top-up before buying |
| Week start | **Confirmed: Monday (ISO)** | Weekly reporting uses Monday as first day |

The owner approved the Phase 0 baseline and confirmed the three blocking product choices. Phase 0 is complete; application implementation begins in Phase 1.

## 2. Product Goal and MVP Scope

### Product goal

Help a person honestly record cigarette use, understand patterns and spending, and receive supportive reminders. The app records behavior; it does not prevent or shame the user.

### MVP users

1. **Regular user**
   - Owns private smoke logs, packs, purchases, wallet entries, settings, and timers.
   - Can read active shared brands.
   - Can log from a personal pack or record a cigarette from a friend, optionally noting a shared brand.
2. **Administrator**
   - Has the regular user's capabilities.
   - Can create, edit, and archive shared brands.
   - Does not gain access to another user's private records.

### Included in MVP

- Email/password signup, login, password reset, and logout.
- Private account data with server-enforced user isolation.
- Dashboard with today's count, last-smoke elapsed time, current source/pack, and mode.
- One-confirmation smoke logging from a personal pack or from a friend, with an optional brand.
- Personal pack inventory, purchase, and finished-pack handling.
- Self-recorded wallet top-ups, balance, and purchase debits; purchases are blocked when the balance is insufficient.
- Today/week/month/all-time cigarette and spending summaries.
- Coffee Mode by elapsed time or number of cigarettes, with pause/resume/reset/stop.
- Turbo settings, rolling-window detection, cooldown status, and non-blocking warning.
- Admin-managed shared brand list.
- Expo install and scheduled local-notification behavior.
- Clear empty, loading, offline, permission, and error states.

### Deferred until after MVP

- Google sign-in.
- Payments or verified cash deposits; a wallet top-up is a self-recorded amount, not a financial transaction.
- Offline smoke-log queue and synchronization.
- Social accounts, shared user data, and multi-admin workflows.
- Account export, unless required by the launch/privacy policy.
- Advanced charts beyond daily trend, monthly trend, and busiest hours.
- A PWA/web client, only if the owner later changes or expands the selected platform.

## 3. Product Rules

1. **Smoke events are never blocked by Turbo.** Warnings are informational and all events remain loggable.
2. **Personal pack source:** one confirmed smoke event decrements exactly one owned, active pack. The pack becomes finished at zero.
3. **Friend source:** one confirmed event from a friend does not create, select, or consume a personal pack; a known active shared brand can be attached as optional detail.
4. **No source ambiguity:** a smoke event is either from one owned pack or from a friend; friend logs may have no brand or one active brand.
5. **Idempotency:** retrying one confirmed action with the same request ID returns the existing result and does not create another log or decrement inventory again.
6. **Turbo threshold:** the configured count is inclusive. Three cigarettes in the rolling 60-minute window triggers at cigarette three. Create a Turbo event only if no unexpired cooldown event exists.
7. **Turbo cooldown:** `cooldown_ends_at > now()` defines active cooldown. It never blocks logging.
8. **Coffee count rule:** count smoke events logged after the timer's baseline, irrespective of whether they came from a pack or a friend.
9. **Coffee pause:** time rules preserve remaining seconds. Count rules preserve count already accumulated before pausing and exclude events during the pause.
10. **Time zone:** save event timestamps in UTC; use the user's validated IANA time zone for calendar-day/week/month summaries. Default proposed zone: `Africa/Tunis`.
11. **Week start:** Monday (ISO week).
12. **Spending:** use actual purchase prices, not current catalog reference prices. Top-ups are wallet credits, not spending.
13. **Wallet purchase rule:** sufficient balance is required. New users top up before their first purchase; negative balances are not allowed.
14. **Data confirmation:** do not display a failed server write as successful. Offline state must be explicit.
15. **Admin archive:** archiving a brand prevents new selection but preserves referenced history.
16. **Privacy:** administrator status is not self-assignable and does not grant private user-data access.

## 4. Primary User Journeys

### 4.1 First visit, signup, and login

1. Visitor opens the app and sees a short value statement plus **Log in** and **Create account**.
2. Visitor submits email and password.
3. Invalid fields are identified inline; network/auth failures are shown in a form-level message.
4. If email confirmation is enabled, show a confirmation-required state and a resend option.
5. After successful authentication, restore any existing profile, then open the dashboard.
6. On later visits, restore the session before fetching private data.
7. Logout clears private cached data before displaying the public login screen.

**Recovery paths:** login offers password reset; reset flow shows a neutral result message and handles expired/invalid links.

### 4.2 First-use dashboard and first pack

1. A newly authenticated user sees the empty dashboard.
2. The screen presents two clear next actions: **Add money** and **Buy a pack**, plus **Log from a brand** if the user wants to track without pack inventory.
3. If wallet balance is insufficient under the selected policy, the purchase form explains the required top-up before the user enters or confirms purchase.
4. A successful purchase creates one pack, one purchase, and one wallet debit atomically.
5. The user can set the new pack as the active smoke source.

### 4.3 Log a cigarette

1. On the dashboard, tap **I smoked**.
2. Choose **My pack** and select an active pack, or choose **From a friend**. A friend log may optionally include a known brand.
3. Review the source and confirm. Explain that only a personal-pack log deducts inventory; a friend log changes neither pack inventory nor wallet balance.
4. Disable the submit action while pending; use the same request ID for a retry.
5. On success, update today's count, time-since-last, pack remaining when applicable, and any timer/Turbo state from the server response.
6. If the selected pack reaches zero, mark it finished and offer **Buy a pack**, **Choose another pack**, and **Done**.
7. On network failure, retain the confirmation and show that the smoke was not confirmed.

### 4.4 Friend log brand detail

1. In the **I smoked** source picker, choose **From a friend**.
2. Choose **Brand unknown** or an active shared brand; brand selection is optional.
3. Confirm and log with `source_type = friend`, `pack_id = null`, and the optional `brand_id`.
4. Do not decrement inventory, create a pack, or change the wallet.
5. If the brand list is unavailable, the user can still log the friend source without a brand.

### 4.5 Buy pack and wallet

1. Open **Packs** and tap **Buy pack**.
2. Select an active shared brand and show its configured pack size.
3. Enter actual price paid.
4. Show current wallet balance and resulting balance before confirmation.
5. If balance is insufficient, block confirmation under the recommended policy, show the shortfall, and offer **Add money**.
6. Confirm purchase; make one idempotent server request.
7. On success, show the new pack and updated balance.
8. If the operation fails, do not show a purchase or debit as completed; allow a safe retry.

**Wallet scope:** user-entered top-ups are self-recorded budget credits. No real money is charged or verified.

### 4.6 Statistics

1. Open **Stats**.
2. Default to the current local day/week/month, with a period selector.
3. Display cigarette counts and actual purchase spending separately.
4. Show average per day and estimated cost per cigarette only when the denominator/data support the calculation; label estimates.
5. Charts have text alternatives and do not rely on color alone.
6. No-data state explains how to start collecting data.

### 4.7 Coffee Mode

1. Open **Coffee** from Home or Settings and select **Time** or **Cigarette count**.
2. Enter a positive interval/count; optionally choose a named preset.
3. Optionally enable timer notifications; request OS permission only after this choice. Explain if permission is denied or the platform does not support background notifications.
4. Start the timer.
5. Active timer screen shows remaining time or count progress and **Pause**, **Reset**, **Stop**.
6. Pausing a time timer saves the remaining duration. Resuming uses a new deadline based on that remainder.
7. Pausing a count timer saves the current progress. Resuming excludes cigarettes smoked while paused but preserves progress from before the pause.
8. On threshold, set the timer complete once and show an in-app alert. A duplicate request must not duplicate completion/alert.
9. A single active or paused timer is allowed per user. Starting another timer completes an expired time timer or requires stopping/completing the existing one.
10. Schedule Expo local notifications for opted-in eligible time alerts; reconcile/cancel schedules when a timer changes, completes, notifications are disabled, or the user logs out. Web background alerts are unsupported.

### 4.8 Turbo Mode

1. In **Settings**, set count limit, rolling-window duration, and cooldown duration.
2. After each confirmed smoke log, server evaluates the rolling window.
3. At the inclusive threshold, create one Turbo event if no active cooldown exists.
4. Dashboard shows **TURBO**, count/window, and time remaining with text plus visual emphasis.
5. Continue to allow smoke logging; each confirmed log retains accurate Turbo snapshot.
6. When cooldown expires, UI derives Normal state from the timestamp; no scheduled database job is needed.
7. Reaching threshold again after cooldown can create a new event if the rolling-window rule still qualifies.

### 4.9 Admin manages brands

1. Admin opens **Admin → Brands**.
2. Admin can list active and archived brands.
3. Create/edit forms validate name, positive pack size, and optional non-negative reference price.
4. Archive action confirms the consequence: brand is unavailable for new selections; historical entries remain.
5. Non-admin users do not see the admin route, and direct unauthorized writes are rejected by RLS.

## 5. Low-Fidelity Wireframes

Layouts are mobile-first for Expo on phones and tablets. Retain the same information hierarchy across device sizes rather than changing behavior.

### 5.1 Dashboard

```text
+----------------------------------+
| Smoke Tracker              [User]|
|                                  |
| Today                            |
|          4 cigarettes            |
| Last one: 32 min ago             |
|                                  |
| Current source                   |
| Pack: Brand A        12 left [v] |
|                                  |
|       [ I SMOKED ]               |
|                                  |
| Mode: Normal                     |
| Coffee: Off       Turbo: Off     |
|                                  |
| [Home] [Packs] [Stats] [Settings]|
+----------------------------------+
```

Interactions:

- Main action opens source selection; it must not log without showing which source is being recorded.
- If no active personal pack exists, the shared-brand choice remains available.
- Display pending/error feedback adjacent to the action.
- If Turbo is active, show a persistent status panel without disabling the button.

### 5.2 Source picker

```text
+----------------------------------+
|             [ I SMOKED ]         |
| Choose where it came from        |
| ( ) My pack                      |
|     Brand A — 12 remaining       |
|     Brand B — 4 remaining        |
| ( ) From a friend                |
|     Brand: optional              |
|                                  |
| Selected: Brand A                |
|             [Cancel] [Continue]  |
+----------------------------------+
```

The form must require exactly one source category: one personal pack or a friend. Brand is optional detail for a friend log. Make inventory impact explicit before confirmation.

### 5.3 Packs and purchase

```text
+----------------------------------+
| Packs                   [+ Buy]  |
| Active                           |
| Brand A      12 / 20   $actual   |
| Brand B       4 / 20   $actual   |
| Finished                         |
| Brand C       0 / 20              |
|                                  |
| Wallet balance: [amount]         |
| [Add money]                      |
| [Home] [Packs] [Stats] [Settings]|
+----------------------------------+
```

Purchase form fields: brand, configured pack size (read-only in MVP), actual amount paid, current balance, resulting balance, and explicit confirmation. Show validation, insufficient balance, and server failure without losing typed values.

### 5.4 Statistics

```text
+----------------------------------+
| Statistics                       |
| [Today] [Week] [Month] [All]     |
| Cigarettes: 4                    |
| Spending: 12.50                  |
| Average/day: 4                   |
|                                  |
| Cigarettes per day               |
| [accessible bar chart]           |
|                                  |
| Busiest hours                    |
| [accessible chart/table]         |
|                                  |
| Wallet balance: 7.50             |
+----------------------------------+
```

Keep cigarette count, purchase spending, and remaining wallet balance as distinct metrics.

### 5.5 Coffee Mode

```text
+----------------------------------+
| Coffee Mode                      |
| Rule: Every [30] minutes         |
|      or every [14] cigarettes    |
|                                  |
|            12:34                 |
|        Time remaining            |
|                                  |
| [Pause] [Reset] [Stop]           |
| Progress: 3 / 14 cigarettes      |
|                                  |
| Alerts: Enabled / Not enabled    |
+----------------------------------+
```

Display only the active rule's progress representation. Paused and completed states must be labeled in text.

### 5.6 Turbo and settings

```text
+----------------------------------+
| Turbo status                     |
| NORMAL                           |
| Rule: 3 cigarettes / 60 minutes  |
| Cooldown: 45 minutes             |
|                                  |
| [count] [window] [cooldown]      |
| [Save settings]                  |
|                                  |
| If triggered:                    |
| TURBO — 3 in the last hour       |
| Cooldown ends at [local time]    |
| Logging remains available.       |
+----------------------------------+
```

### 5.7 Authentication and admin screens

- Login/signup: one focused form, password visibility toggle, reset link, inline validation, explicit loading state.
- Password reset: email entry, neutral confirmation message, password-update form from valid callback.
- Admin brands: active/archived tabs, search, **Add brand**, row actions **Edit** and **Archive**, and confirmation dialog.
- Admin UI is not a security boundary; all operations still require server authorization.

## 6. Accessibility and Responsive Requirements

### Accessibility

- All actions are accessible to screen readers and external keyboards, with visible focus and logical focus order where supported by the platform.
- Use native accessibility roles, labels, hints, dialogs, and navigation semantics.
- Associate validation errors with their form controls and announce submit errors.
- Announce confirmed smoke log, pack depletion, timer completion, and Turbo activation to assistive technology without repeatedly announcing a running countdown.
- Do not use color as the only difference between Normal, Coffee, and Turbo states.
- Ensure text/background contrast meets WCAG AA for normal text and large text.
- Use touch targets at least 44 by 44 platform-independent points where practical.
- Respect reduced-motion preferences; do not use flashing red or alarm-like animation for Turbo.
- Charts include a concise textual summary or accessible data table.
- Forms support operating-system text scaling and screen readers.

### Responsive behavior

- **Small phones:** single-column content; no horizontal scrolling; primary action stays visible without covering content.
- **Phones:** single-column screens and bottom navigation; forms fit the viewport and software keyboard.
- **Tablets:** constrained-width content, two-column summaries where useful.
- Test both portrait and landscape for timer and source-selection screens.

### Content and interaction

- Use neutral, supportive wording; no guilt, shame, or medical guarantees.
- Confirm destructive/irreversible actions such as archiving a brand or deleting an account.
- For any pending operation, show a pending state and prevent duplicate submission.
- Explain whether an alert requires the app to remain open based on platform capability.

## 7. Acceptance Examples

Use the following as observable product behavior and as fixtures for later unit/integration/E2E tests. `Africa/Tunis` is the proposed default IANA zone; use the selected user's time zone in calendar examples.

### Authentication and account isolation

| Given | When | Then |
|---|---|---|
| Signed-out visitor | Opens a protected route | Redirect to login; do not render private cached content |
| User A and User B both have records | User A requests their dashboard | Only User A's data is returned |
| User A signs out and User B signs in on the same device | Private queries load | User A's cached records are cleared and never shown to User B |
| Non-admin is signed in | Calls admin brand mutation directly | Server rejects the operation |

### Smoke and pack behavior

| Given | When | Then |
|---|---|---|
| Owned active pack has 2 remaining | User logs from that pack once | One log is saved and remaining becomes 1 |
| Owned active pack has 1 remaining | User logs from that pack once | One log is saved; remaining becomes 0; pack becomes finished |
| Pack is finished or has 0 remaining | User attempts to log from it | Request fails; no log is created and count stays 0 |
| User logs from a friend, with or without a brand | User confirms once | One friend log is saved; no pack is created/decremented |
| User double-taps/retries same action with same request ID | Server receives duplicate calls | One log and at most one inventory decrement exist |
| User reuses a request ID for another pack/brand | Server receives request | Reject as an idempotency-key conflict |
| User selects another user's pack ID | User submits a smoke action | Reject; no record or inventory change |

### Turbo boundaries

For a rule of **3 cigarettes in a rolling 60 minutes**:

| Events in rolling window before action | Current action | Expected |
|---|---|---|
| 1 | second event | Count 2; no Turbo event |
| 2 | third event | Count 3; create exactly one Turbo event |
| 3, with active cooldown | fourth event | Keep one active event; log remains accepted |
| 3, no active cooldown | next qualifying event | Create one new event and cooldown |
| Any count, active cooldown | cigarette logged | Save log with `is_turbo = true`; do not block |

An event exactly 60 minutes old is outside the window when the query uses `smoked_at >= now() - interval '60 minutes'`; tests should use a deterministic clock or timestamps to avoid boundary flakiness.

### Time zones and reporting

| Stored UTC instant | User zone | Expected local calendar day |
|---|---|---|
| `2026-01-01 23:30:00+00` | `Africa/Tunis` (UTC+1 in January) | `2026-01-02` |
| `2026-01-01 22:30:00+00` | `Africa/Tunis` | `2026-01-01` |

- Same-day, week, and month summaries must use the user time zone, not UTC date casts.
- Invalid timezone names are rejected server-side.
- **Week start:** Monday (ISO), confirmed by the owner.
- For daylight-saving zones, a local calendar day may be 23 or 25 hours; group by local date, not fixed 24-hour windows.

### Wallet and purchases

Under the recommended block-on-insufficient-balance policy:

| Starting wallet | Purchase | Expected balance | Expected records |
|---:|---:|---:|---|
| 0.00 | Top up 20.00 | 20.00 | One top-up credit |
| 20.00 | Buy for 7.50 | 12.50 | One purchase, one pack, one debit |
| 5.00 | Buy for 7.50 | 5.00 | Rejected; no purchase, pack, or debit |
| 20.00 | Retry same purchase request ID | 12.50 | Same purchase returned; no second pack/debit |
| 20.00 | Two concurrent purchases of 15.00 | One succeeds; one rejected | Balance never negative |

Top-ups are self-entered and do not count as spending. The first purchase requires an initial top-up unless the owner chooses a different policy.

### Coffee Mode

| Rule and state | Action/events | Expected |
|---|---|---|
| Time rule has 300 seconds remaining | Pause | Save approximately 300 remaining seconds and mark paused |
| Time rule paused 300 seconds | Resume later | New `ends_at = resume time + saved remaining`; pause duration is excluded |
| Count rule target 5; progress is 2 | Pause; 3 more events occur; resume | Progress remains 2; pause-period events are excluded |
| Count rule target 5; progress is 2 before pause and 1 afterward | Resume then log 2 events | Completion occurs at accumulated progress 5 |
| Any user has active or paused timer | Starts another timer | Reject until current timer is stopped or completed |
| Count timer reaches threshold | A smoke event is confirmed | Timer completes once; duplicate RPC retry does not duplicate completion |
| Time timer deadline has passed | App opens | UI shows completed; no background database job is needed |

### Admin catalog

| Given | When | Then |
|---|---|---|
| Active brand exists in historical logs | Admin archives it | Brand is unavailable for new choices; existing data remains readable |
| Admin creates a brand | Required name/size invalid | Form and server reject; no brand row is created |
| Brand is archived | Normal user requests catalog | Archived brand is not selectable |
| Admin views catalog | Opens archive filter | Archived brand is visible and can be reactivated if supported |

## 8. Confirmed Product Decisions

The owner selected:

- **Platform:** Expo React Native, with Expo local notifications for timer alerts.
- **Insufficient wallet:** block pack purchase until the self-recorded wallet has enough balance.
- **Week start:** Monday (ISO week).

Other suggested defaults for the MVP, unless the owner objects:

- Require authentication to save cloud data.
- Email verification follows Supabase project policy.
- Use `Africa/Tunis` as the initial profile time zone, editable in Settings.
- Turbo default: 3 cigarettes / 60 minutes, 45-minute cooldown; threshold is inclusive.
- One active or paused Coffee timer per user.
- Existing pack remains active when another pack is bought.
- Shared-brand logging does not affect pack inventory.
- Brand deletion is archive-only.

## 9. Phase 0 Exit Checklist

- [x] Owner accepts MVP scope and deferred features.
- [x] Owner selects Expo.
- [x] Owner confirms insufficient-wallet behavior: require top-up before purchase.
- [x] Owner confirms Monday as the week-start day.
- [x] Owner accepts the user journey: personal pack or friend source, with an optional friend brand.
- [x] Owner accepts the pack, wallet, and timer behavior.
- [x] Owner accepts neutral Turbo messaging and Expo notification behavior.
- [x] UX wireframes and acceptance examples are drafted and ready for owner review before Phase 1.

The decisions and UX baseline are approved. Phase 1 repository/app foundation may proceed.
