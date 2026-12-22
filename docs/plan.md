# Phase 3 — Plan

Status: **approved 2026-12-22, scoped to the student screens only.** The attendant and administrator rows below are deferred until you say otherwise. The open questions use my recommended answers.

## 1. Design direction

SmartQ uses one ink-dark product for every role, taken from image 1. Each view has a single white paper card holding its one focal answer, set as a giant tabular figure with small grey units: *042*, *12 ahead*, *10–15 min*. Secondary information sits on flat raised-ink panels made of typographic rows, dot timelines and dash progress, with hairlines instead of shadows. Image 2 provides the student's bezel wait ring, the glass capsule ControlBar with its white circle primary action, and the one burst of colour. The maroon-to-orange gradient is held back completely until a student's turn comes close. At that point it rises from the top of the screen, and on "It's your turn" it floods the whole screen behind a huge number. Staff screens are calm, dense and readable at a glance. Student screens are big, slow and impossible to misread.

## 2. Coverage table

Source key: **P1** = taken from image 1, **P2** = taken from image 2, **D** = derived (my design, built from the system), **Prop** = proposed, not built without approval. The stage numbers follow the build plan in §4.

### Student (phone-first)

| Screen | Route | Main job | Primary action | States | Source | Stage |
|---|---|---|---|---|---|---|
| QR landing | `/` (the QR code encodes `/?src=qr`) | See whether the queue is worth joining | Join the queue | open (wait range, waiting count) · paused ("You can still join; serving resumes shortly") · closed (next opening time, no join) · loading · offline · already holding a ticket (goes straight to ticket) | D (T1) | 4 |
| Sign in | `/sign-in?next=` | Get back in fast | Sign in | idle · submitting · wrong details (input kept) · session expired notice · offline | D (T3) | 4 |
| Register | `/register?next=` | Create an account once | Create account | idle · validation errors · matric number or email already used · submitting | D (T3) | 4 |
| Join queue | `/join` | Choose general or priority and confirm | Join general queue / Join priority queue | general only · has an active priority code (offered first, code prefilled) · code entry with errors (wrong owner, revoked, expired, malformed) · queue paused (warn) · queue closed (blocked) · submitting · duplicate ticket (redirect) | D (T3) | 4 |
| Live ticket | `/ticket` | Know how long is left; don't miss the call | (none while waiting) · Leave queue is secondary | waiting · almost your turn · queue paused · stale or offline (last updated time) · no ticket (redirect) | **P2** (dial) | 3 |
| Called | `/ticket` (MomentTakeover) | Go to the counter now | Minimise (screen stays "called" until resolved) | called · called again (2nd call, time shown) | **P2** (gradient, ControlBar) | 3 |
| Served | `/ticket` | Close the loop | Done (back to landing) | served (time waited figure, timeline) | P1 (Approved card pattern) | 4 |
| Missed | `/ticket` | Recover | Rejoin the queue | missed (call times shown) · rejoin unavailable (queue closed) | D (T1) | 4 |
| Cancelled | `/ticket` | Understand why the ticket ended | Join again | cancelled by you · cancelled because the queue closed · cancelled by staff | D (T1) | 4 |
| Leave queue | sheet on `/ticket` | Leave without losing your place by accident | Leave queue (danger, confirmed) | confirm · leaving · Undo toast for 5 s | D (Sheet) | 4 |
| Priority hub | `/priority` | Find out what priority access is and where I stand | Start application / Continue draft / View code | no application · draft · submitted · more information needed · approved · rejected · revoked | P1 (status card) | 4 |
| Priority application | `/priority/apply` | Apply with evidence | Submit application | 4 steps (support type, details, evidence, review) · draft autosaved · upload progress, failure, retry · validation · submit failure (input kept) · responding to "more information needed" (admin message shown on top) | D (T3 + FileUpload) | 4 |
| Application status | `/priority` (same route, status view) | Know the decision and the next step | Depends on state: Respond / View code / Apply again | submitted · more information needed · approved · rejected (reason + next step) · revoked (reason + next step) | P1 (Approved card, Timeline) | 4 |
| Priority code | `/priority/code` | Use the code; trust that it's mine | Join priority queue | active (valid until) · revoked · expired · copied feedback | P1 (KeyValue, CheckBadge) | 4 |
| Account menu | menu in StudentBar | Sign out, see who I am | Sign out | — | D | 2 |

### Attendant (tablet/laptop-first)

| Screen | Route | Main job | Primary action | States | Source | Stage |
|---|---|---|---|---|---|---|
| Staff sign in (**one page for attendants and admins**, routed by role, which corrects the original list's two pages) | `/staff/sign-in` | Get in | Sign in | idle · error · submitting · wrong role for page (to permission denied) | D (T9) | 5 |
| Choose counter | sheet on `/attendant` first visit | Say which service point I'm running (this feeds the wait formula) | Start serving at Counter n | counters free / taken · closing my counter | D (Sheet) | 5 |
| Serving console | `/attendant` | Serve the current number, call the next | **Served · call next 043** (or **Call next** when idle) | idle (no one called) · called (1st) · called again (2nd, with time since first call) · announcing · announcement failed · both queues empty · queue paused (Call next disabled, with reason) · queue closed with tickets left · speaker offline · stale connection · 2:1 streak (next call forced general) | **P1** (shell + white focal card) + **P2** (ControlBar) | 3 |
| Queues | `/attendant/queues` | See everyone waiting in both queues None: read-only. Calling happens on the console, and calling out of order is deliberately not offered, which keeps the 2:1 rule | general / priority / calling-order tabs · empty · 300 waiting (paginated 50) · live reorder | D (T7) | 5 |
| Queue controls | in console Service panel + dialogs | Pause, resume or close | Pause queue / Resume / Close queue | open · paused · closed · confirm close with n waiting | D (Dialog) | 5 |
| Speaker (ESP32) | `/attendant/speaker` | Know if announcements work | Send test announcement | online · offline · announcement failed (retry) · announcing · history of last 20 announcements | D (T5) | 5 |

### Administrator (laptop-first)

| Screen | Route | Main job | Primary action | States | Source | Stage |
|---|---|---|---|---|---|---|
| Staff sign in | `/staff/sign-in` | (shared, see above) | | | | 5 |
| Application list | `/admin/applications?status=` | Find what needs a decision | Open the oldest waiting | tabs: To review · More info · Approved · Rejected · Revoked · All · search by name or matric · empty per tab · paginated · loading | D (T7) | 6 |
| Application review | `/admin/applications/[id]` | Check evidence and decide | Approve (with validity) · secondary Request information, Reject | submitted · more info requested (waiting for student) · student responded · approved (code shown) · rejected · revoked · evidence file failed to load · viewer zoom/page · decision dialogs with required reason · conflict (already decided by another admin) | **P1** (closest analogue) | 3 |
| Approved students & codes | `/admin/priority-students` | Manage who holds a code | Revoke code (per row, confirmed with reason) | active · expiring soon (≤ 14 days) · revoked · expired · search · empty · paginated | D (T7) | 6 |
| Revoke code | drawer from the list or review | Revoke safely | Revoke code (danger) | reason required · student-facing message preview · done toast | D (Drawer) | 6 |

### Shared

| Screen | Route | Main job | Primary action | States | Source | Stage |
|---|---|---|---|---|---|---|
| Not found | `not-found.tsx` | Get back on track | Go to the queue / Go to dashboard (by role) | — | D (T10) | 2 |
| Error | `error.tsx`, `global-error.tsx` | Recover | Try again | with error ID | D (T10) | 2 |
| Offline | ConnectionIndicator + Banner + full-page state when nothing is cached | Know data is stale and when it was updated | Retry now | reconnecting · offline with last data · offline with no data | D (T10) | 2 |
| Permission denied | rendered by role layouts (`/denied`) | Understand why you can't see it | Sign in as a different user / Go back | signed out · wrong role | D (T10) | 2 |
| Loading | `loading.tsx` per segment | — | — | skeleton at final geometry | D | 2 |
| Dev panel | floating, dev only | Switch role, force every state | — | see design-system §5.7 | D | 1 |

### Proposed (not built unless you approve)

| Item | Why |
|---|---|
| Printable QR poster (`/staff/poster`) | You need something to print for the counters. A small QR library (~10 kB) would be needed. |
| Public "Now serving" display for a TV (`/display`) | A second visual signal in the room, helpful for students with hearing loss and students without data |
| "I'm on my way" button on the called screen | Attendants see the call was seen, so fewer unnecessary call-agains and missed marks |
| Web push notifications | The only reliable way to alert a student whose phone is locked (see Risk 1). Needs a backend and a service worker. On iOS it only works if the app is added to the home screen |
| Queue settings (service-time window, 2:1 ratio, "almost" threshold, opening hours) | Currently constants in the mock |
| Reports (served per hour, average wait, no-show rate) | |
| Staff accounts management | |
| Admin audit log page | Decisions are already recorded in each application's timeline |
| Forgot password | Shown as "Unavailable in this demo — ask the cafeteria office" until a backend exists |

## 3. Working rules: how I'll apply them, and where they cause problems

| Rule | Interpretation | Problem / decision |
|---|---|---|
| Priority first, 2:1 | One global streak counter across all counters. A call counts when a ticket is *first* called. "Call again" doesn't count. If general is empty, the streak doesn't force anything. | If priority students keep arriving, general wait estimates are optimistic. **Decision**: general ETA counts priority tickets *already waiting* through the interleave, and the upper bound of the range is widened by 25% while priority has 3 or more waiting. |
| Wait = ahead × avg ÷ points | `ahead` is the position in the simulated calling order (interleave applied). `avg` is the rolling mean of the last 20 service durations, floor 30 s. `points` is the counters open now. Range = [est × 0.8, est × 1.2], rounded to 5 min. | Divide by zero when no counter is open or the queue is paused. **Decision**: show "Wait paused — no counters are serving" instead of a number. Below 5 min it shows "Under 5 min". 0 ahead shows "You're next". |
| Code belongs to one account | Validated against the signed-in account at join. The code is also remembered on the device for one-tap reuse. | Since the account already carries priority status, the code is really a consent and check step. That's fine; flagging it in case you'd rather drop the code step. |
| Call again, then missed | **Missed** becomes available after one call-again, or 2 minutes after the first call. Unlimited call-agains, each shown with its time. | Missed rejoin position is Question 4. |
| Medical evidence admin-only | Attendant APIs and types never contain category, description or files. The type system enforces this: `StaffTicketView` has no such fields. Students see their own file *names*, not previews, after submitting. | — |
| Speaker never the only signal | Full-screen takeover, assertive screen-reader message, vibration, title and favicon flash, and wake lock. | **Conflict:** a web page cannot alert a student whose phone is locked or whose browser is in the background, especially on iOS. See Risk 1. |
| Ticket numbers | Daily sequence starting at 001. | Question 1 (prefix). |
| "Almost your turn" | 3 or fewer people ahead in calling order. | Constant, listed under proposed settings. |

## 4. Components, build order and stages

**Stage 1. Setup, tokens, core, services, mocks**
- Next.js (latest stable, App Router), TypeScript strict (`noUncheckedIndexedAccess`), Tailwind v4 with `@theme inline` mapped to `tokens.css`, ESLint (next + jsx-a11y + `no-restricted-imports`, which bans `@/mocks/*` everywhere except `src/services/index.ts`), Prettier.
- `src/services/`: domain types, interfaces (`AuthService`, `QueueService`, `TicketService`, `ApplicationService`, `PriorityCodeService`, `DeviceService`, `EventStream`), `ServicesProvider`, and typed hooks.
- `src/mocks/`: seeded data (realistic Nigerian university names, matric numbers and departments; 0, 12 or 300 waiting presets), a reducer-based store, simulated latency (150–900 ms, with slow-3G mode), error injection, a simulator (arrivals, other counters serving, speaker heartbeats and failures, clock speed), localStorage persistence plus **BroadcastChannel**, so the student tab and attendant tab share state. A Web Lock elects one tab to run the simulator. Evidence files are stored in IndexedDB.
- Pure domain logic with unit tests: calling order (2:1), ETA range, ticket and application state machines, code validation.
- Core components: Surface, Figure, Icon, Button, IconButton, ControlBar, Field and inputs, ListRow, StatusLabel, CheckBadge, Timeline, KeyValue, SegmentedProgress, Banner, Toast, Dialog, Sheet/Drawer, Skeleton, EmptyState, LiveRegion, ConnectionIndicator, DevPanel.
- Token contrast test.

**Stage 2. App shells and navigation**: StudentBar, TopBar, Tabs, Breadcrumb, Avatar menu, role layouts with mock route guards, shared system pages, loading states.

**Stage 3. Provided screens**: Live ticket + Dial (P2), "It's your turn" MomentTakeover (P2), Serving console (P1 + P2), Application review (P1).

**Stage 4. Student flow**: landing, auth, join, served, missed, cancelled, leave, priority hub, application form + FileUpload, status, code.

**Stage 5. Attendant flow**: staff sign-in, choose counter, queues list with FLIP rows, queue controls, speaker page, QueueRow, DeviceStatus.

**Stage 6. Administrator flow**: application list, decision drawers, approved students and codes, revoke.

**Stage 7. Consistency pass**: side-by-side review against the references, motion audit, reduced motion, keyboard pass, 320 px pass, performance budget, and `api-contract.md` finalised.

**Checks after every stage**: `lint`, `typecheck`, `test`, `build`. Then a visual pass in the built-in browser at 375, 768, 1024 and 1440, and keyboard runs of the main flows. Then `docs/ui-progress.md` is updated.

**Performance budget (student routes)**: app code ≤ 40 kB gzipped on top of the framework baseline, one font file (Inter variable, latin), no raster images, CLS 0. *Revised in Stage 1:* the original ≤ 130 kB total was unreachable. The Next 16.5 + React 19 baseline alone measures about 170 kB gzipped, and Stage 1 app code (services, mocks, providers) adds about 16 kB. Animation uses CSS and the Web Animations API plus a small FLIP helper, with **no animation library**.

## 5. Risks

1. **Locked phones.** The web can't wake a locked phone or a backgrounded tab reliably, and iOS also throttles timers in background tabs. Mitigation: on join, a one-line tip ("Keep this page open — we'll turn the screen orange when it's your turn"), an optional "Keep screen on" (Wake Lock), and catching up immediately on `visibilitychange`. The real fix is web push (proposed).
2. **Shared mock state across tabs.** BroadcastChannel and single-leader simulation can drift if two tabs both think they lead. Mitigation: Web Locks with a version number on every state change, and a reducer that ignores stale versions. Tested in Stage 1.
3. **Gradient contrast**: handled by token choice (R1 in Phase 1). The final screen will be checked with a contrast probe at each text position.
4. **View Transitions support.** Shared-element motion needs the View Transitions API (supported in current Chromium and Safari 18+, but not yet everywhere in Firefox). It falls back to a fade.
5. **Hydration and time.** Relative times ("4 min ago") and live data render on the client only to avoid mismatches. Server components render the static shells.
6. **Inter's look.** Image 1 looks more like a Suisse or Neue Haas style grotesk than Inter. Inter with display optical size is the closest free, small option. A licensed grotesk would match more closely.
7. **No brand assets.** The SmartQ name, the wordmark and the absence of photography are my assumptions.

## 6. Questions (only the ones that change the result)

1. **Public ticket numbers: one sequence, or separate prefixes?** A `P`/`G` prefix ("P-007") announced over the speaker tells the whole cafeteria who has priority.
   *Recommended:* one shared daily sequence (`042`) on screens and announcements, with priority shown only on staff screens.
2. **Do students need an account to join the general queue?** Requiring sign-in costs about 20 seconds the first time, but stops one person holding several tickets.
   *Recommended:* yes, require an account for both queues, with a long-lived session so it's sign-in once per semester. It also gives the attendant a name to call.
3. **Closing the queue while people are waiting.**
   *Recommended:* Close stops new joins, and people already waiting are still served. A separate "End service and cancel n tickets" action needs confirmation and tells each student why.
4. **Where does a missed student rejoin?**
   *Recommended:* at the back of their own queue (a priority student stays priority), any time while the queue is open.
5. **Do priority codes expire?** Many conditions are temporary, such as an injury.
   *Recommended:* the admin sets a validity on approval, defaulting to the end of the current semester, with a "No end date" option. A reminder shows on the student's code screen 14 days before expiry.
6. **Dev-only test dependencies.** I'd like to add:
   - **Vitest + Testing Library** (about 15 MB in dev, nothing shipped), for the queue logic and component behaviour.
   - **Playwright + @axe-core/playwright** (downloads about 150 MB of browsers), for automated flows, the four viewports and accessibility scans.

   *Recommended:* add both. Without Playwright I'd still check by hand in the built-in browser, but those checks couldn't be repeated automatically.

Everything else uses my recorded defaults (§3), and you can override any of them.
