# UI progress

The handover log. A new session should read this file first, then `docs/plan.md` and `docs/design-system.md`.

## Scope (decided 2026-12-22)

The plan was approved and **scoped to the student screens only**. Attendant and administrator screens are deferred. The open questions in `docs/plan.md` §6 use my recommended answers:
- one shared ticket number sequence with no P/G prefix
- an account is required for both queues
- closing the queue stops new joins but serves the people already waiting
- a missed student rejoins at the back of their own queue
- codes expire at the end of the semester by default
- Vitest is added now; Playwright is deferred (see below)

Staff actions a student experiences (being called, served, missed; an application being approved or rejected) are driven by the **dev panel** and the **queue simulator** until the staff screens exist.

## Stage 1: setup, tokens, core components, service layer, mocks (done)

### What exists
| Area | Where |
|---|---|
| Next.js 16.5 (App Router, Turbopack, `cacheComponents`), TypeScript strict + `noUncheckedIndexedAccess`, Tailwind v4 | `package.json`, `tsconfig.json`, `next.config.ts` |
| Tokens (primitives, ink, paper and moment contexts, motion, z-index) | `src/styles/tokens.css` |
| Tailwind theme mapped to tokens; default palette, radii and sizes cleared | `src/app/globals.css` |
| Domain rules and pure logic: calling order (2:1), wait range, ticket state machine, codes, applications | `src/domain/*` |
| Service contracts, error codes and student-facing error copy | `src/services/contracts.ts`, `errors.ts`, `errorCopy.ts` |
| Single implementation switch | `src/services/index.ts` |
| React hooks: `useServices`, `useLive`, `useMe`, `useCurrentTicket`, `usePublicService`, `useMyApplication`, `useConnection`, `useAction` | `src/services/react.tsx` |
| Mock implementation (see below) | `src/mocks/*` |
| Core UI components | `src/components/ui/*` |
| Dev panel (development builds only) | `src/components/dev/DevPanel.tsx` |
| Component gallery (development only; 404 in production) | `/dev/components` |
| Temporary placeholder (becomes the QR landing in Stage 4) | `src/app/page.tsx` |

### Mock architecture
- **Shared state.** `MockStore` keeps the state in localStorage and broadcasts it to other tabs with `BroadcastChannel`. Versions are clock-based, so concurrent writes from two tabs don't cancel each other out.
- **Simulator.** `simulate.ts` adds arrivals at a set rate per data size. Counters 1 and 2 are run by the simulator and follow the 2:1 rule. A real student who is called gets an extra 20 s before being served. Counter 3 is reserved for the future attendant screen and for states forced from the dev panel. The simulator runs in exactly one tab, chosen with a Web Lock.
- **Network.** Latency, offline mode and 20% errors are simulated. The live feed stops delivering while offline, and the connection passes through "reconnecting" on the way back, so stale data is real.
- **Session.** A normal sign-in is stored per browser. The dev panel signs in per tab, so two tabs can be two different students.
- **Accounts.** Seeded students: Ada (general student, no application), Ibrahim (approved code `7K4M-29QX`), and Chidinma (long name, application needs more information). Their password is in `src/mocks/seed.ts`.
- **Import boundary.** ESLint blocks `@/mocks` imports everywhere except `src/mocks` and `src/services/index.ts`.

### Verified
- `npm run check` passes: lint, typecheck, 58 unit tests and the production build. The tests cover the 2:1 calling order, wait ranges including 0 counters and 300 waiting, the ticket state machine, code ownership, application validation, the simulator, formatting, and **token contrast** (§2.3 of the design system is enforced by a test).
- Checked in the browser (`/dev/components`):
  - 1440 px: visual check.
  - 320, 375, 768 and 1024 px: no horizontal scroll, measured.
  - Dialog: focus moves inside, Escape closes, focus returns to the trigger.
  - Radio choices: arrow-key selection and a visible focus ring on paper.
  - Dev panel: signing in as a persona, and forcing "almost" (2 ahead) and "called again".
  - Two tabs: a change forced in one reached the other, and the simulator moved the ticket from 2 to 1 ahead on its own.
  - Offline: offline mode reached the second tab, showing "Offline · updated {time}".
- Production bundle: the dev panel is excluded and the mocks are included (intended, since the app is frontend-only).

### Not verified
- VoiceOver and NVDA announcements (the announcer is built but untested with a real screen reader).
- Real phone hardware and real 3G.
- Reduced-motion rendering. The global rule exists but hasn't been viewed with the OS setting on.
- Playwright and axe automation were not added. Checks so far are manual in the built-in browser.

### Decisions made in Stage 1
- **Performance budget revised.** The Next 16.5 + React 19 baseline is about 170 kB gzipped on its own; app code adds about 16 kB. The budget is now "app code ≤ 40 kB gzipped".
- **Hero figure size** reduced to `clamp(112px, 40vw, 240px)` so "042" fits at 320 px with padding.
- **Moment context.** All text on the gradient is solid snow, because translucent white fails AA on the lighter end.
- **Short waits** read "*under* 5 *min*" using a small grey prefix, not "< 5".
- **Times** use a 12-hour clock with a lowercase meridiem ("4:44 pm"), as in reference 1.
- **Browser-only state** (connection, dev snapshot) is read only after mount, to avoid hydration mismatches. Rule for later stages: never read the clock, storage or live data during render.
- **Dialogs** use the native `<dialog>` element.
- **Testing.** Vitest is installed (dev only). Playwright is deferred, because only the student UI is in scope and manual browser checks cover it for now.

## Stage 2: student shell and navigation (done)

### What exists
| Piece | Where |
|---|---|
| Wordmark (mark with a cut "Q" + `smartq`) | `src/components/student/Wordmark.tsx` |
| StudentBar: wordmark or back link, connection indicator, account menu or "Sign in" | `src/components/student/StudentBar.tsx` |
| Account menu: name (wraps to 2 lines), matric number, My ticket, Priority access, Sign out. Keyboard: Enter opens, arrows move, Escape closes and returns focus, Tab closes | `src/components/student/AccountMenu.tsx` |
| Templates T1 `FocusPage`, T3 `FormPage` (paper sheet; full-bleed on phones, centred card from 768), T4 `StatusPage` | `src/components/student/templates.tsx` |
| Offline banner: appears after 15 s offline, with the last-updated time | `src/components/student/OfflineBanner.tsx` |
| Auth guard `RequireStudent` → `/sign-in?next=…` | `src/components/student/RequireStudent.tsx` |
| System pages: not found (404), route error, global error, permission denied (`/denied`), and `OfflineNoData` | `src/app/not-found.tsx`, `error.tsx`, `global-error.tsx`, `denied/page.tsx`, `src/components/system/*` |
| Dev-only previews of T3 and T4 (T4 sits behind the guard), linked from the gallery | `/dev/templates/form`, `/dev/templates/status` |

### Verified
- `npm run check` passes (lint, types, 58 tests, build).
- In the browser:
  - Viewed at 375 px: 404 page, form template, status template.
  - Form template at 1024 px: centred card, no horizontal scroll.
  - At 320 px: no horizontal scroll, and the account menu stays inside the screen (16–304 px).
  - Account menu by keyboard (Enter, ArrowDown to "Priority access", Escape returns focus to the avatar).
  - Signing out redirects a guarded page to `/sign-in?next=%2Fdev%2Ftemplates%2Fstatus`.

### Not verified
- The 15 s offline banner was not watched in the browser; the logic is a single timer.
- The error and global-error pages were not triggered.
- No screen-reader pass.

### Decisions
- Sign-out navigates home first, then signs out, so a guarded page doesn't bounce to sign-in.
- `/sign-in` returns 404 until Stage 4 builds it.
- Route errors say the student's place in the queue is not affected, and show the error code to read out at the counter.

## Stage 3: live ticket and "It's your turn" (done)

### What exists
| Piece | Where |
|---|---|
| `/ticket` route (behind the sign-in guard) | `src/app/ticket/page.tsx`, `src/components/ticket/TicketScreen.tsx` |
| Bezel dial (reference 2): the arc closes as people ahead are served; white bezel with ticks; states waiting, almost (ember arc + approach gradient), paused (grey arc), stale (dimmed) | `src/components/ticket/Dial.tsx` |
| Waiting view: wait figure sized to the dial (container units, fitted to text length), people ahead, joined time / offline time, control bar (Leave · alerts · Details), leave confirm, details sheet, polite announcements (≤ 1 per 30 s, "almost" at once), wake lock when almost | `src/components/ticket/WaitingView.tsx` |
| "It's your turn" takeover: native modal `<dialog>` on the ember gradient, wipe-in (fade with reduced motion), hero ticket number, "Go to counter N now", called-again copy, assertive announcement, vibration + chime when alerts are on, title flash, wake lock, Stop alert; Escape does not dismiss it | `src/components/ticket/MomentTakeover.tsx` |
| Alert helpers: sound unlock on tap, chime, vibrate, wake lock, title flash, alerts preference | `src/components/ticket/alerts.ts` |
| `counterName("2")` → "counter 2" | `src/lib/format.ts` |

### Verified
- `npm run check` passes (lint, types, 59 tests, build; `/ticket` is static).
- Browser, driven by the dev panel and the simulator:
  - 375 px: almost (next), waiting (8 ahead), paused, offline/stale, called, called again.
  - 320 px and 1024 px: no horizontal scroll; the wait figure stays inside the bezel for "under 5", "under 10" and "Paused".
  - The simulator called the ticket by itself and the takeover appeared, with the title flashing "Your turn · counter 2".
  - Leave → confirm → toast → Undo restored the ticket.
  - Takeover is a true modal (`:modal`), focus starts on the heading, Tab reaches Stop alert, Escape is ignored; marking served from the dev panel closes it.

### Not verified
- Vibration, chime and wake lock on a real phone (the desktop browser has no vibration motor; no audio check).
- The wipe animation with the OS reduced-motion setting on.
- A long range such as "90–175 min" inside the dial (the fit formula covers it, but I didn't see it on screen).
- Screen readers.

### Decisions and fixes
- **Undo window conflict, resolved:** the toast offered Undo for 8 s (longer while hovered) but the rule allows 5 s, so a late Undo failed. The toast now closes exactly at 5 s (`durationMs`, not paused by hover), and the server accepts restores up to 3 s later to cover the request in flight (`RULES.leaveUndoGraceMs`).
- The control bar's primary is **alerts on/off**: browsers only allow sound after a tap, so this is the action that actually matters while waiting.
- The paused dial uses a grey arc, not a dashed one (the dashes looked like a wreath).
- Next's dev badge is hidden (`devIndicators: false`; errors still show), and the DEV button moved to the top right under the bar. **Alt+Shift+D** opens the dev panel even while the takeover is up.
- Served, missed and cancelled show a plain placeholder until Stage 4.

## Stage 4: remaining student screens (done)

### What exists
| Route | What it does | Where |
|---|---|---|
| `/` | QR landing: live queue state (serving / paused / closed), wait if you join now, people waiting, closing time; the next step depends on the visitor (sign in, join, or view your ticket) | `src/components/landing/Landing.tsx` |
| `/sign-in`, `/register` | Field-level validation that focuses the first problem; server errors next to the right field (matric or email taken) or above the form; `?next=` limited to same-site paths; signed-in visitors are sent on | `src/components/auth/AuthForms.tsx`, `src/lib/safeNext.ts` |
| `/join` | General or priority; an approved code is filled in from the account; code errors shown on the code field; closed and paused states; already in the queue → `/ticket` | `src/components/join/JoinScreen.tsx` |
| `/ticket` end states | Served (minutes waited), missed (rejoin at the back of the same queue), left (join again), queue closed, cancelled by staff; each with its ticket history | `src/components/ticket/EndStates.tsx` |
| `/priority` | Hub by status: none / rejected / revoked / expired → apply; draft → continue; submitted → pending; more info → the administrator's message and "Reply and resubmit"; approved → the code with validity, last use, copy, "Join the priority queue" | `src/components/priority/PriorityHub.tsx` |
| `/priority/apply` | One-page form: category, description, impact, evidence uploads (progress, cancel, remove, limits), reply when more information was asked; saves as you go; an error summary plus focus on the first problem | `src/components/priority/ApplyForm.tsx` |

### Verified
- `npm run check` passes: lint, types, 61 tests (new: hour-range waits, `safeNext`) and the build. All 12 routes are static.
- In the browser at 375 px:
  - Landing signed out.
  - Sign-in: empty submit, wrong password (clear message, input kept), then Ibrahim → `/join` with his code filled in.
  - Joined the priority queue → live ticket.
  - Missed → rejoin → served.
  - The approved code card.
  - Chidinma's "more info" hub and form.
  - A PNG upload with a progress bar, then resubmit → "Application submitted".
  - Ada's empty application: the summary lists 3 problems and focus moves to the category.
- No horizontal scroll at 320 px on all 7 student routes (measured). Landing and register checked at 1024 px.

### Not verified
- Registering a new account end to end (validation logic only).
- Upload failure and cancel paths (the "20% errors" network mode) and the 5-file limit.
- The rejected, revoked and expired hub states (built, not viewed).
- Keyboard-only walk through the new forms; screen readers.

### Decisions and fixes
- **Long waits are shown in hours** once the range reaches 90 min ("3–6 h", spoken "3 to 6 hours"). "235–360 min" overflowed the card and was hard to read.
- The application is **one page, not a 4-step stepper**. With 3 short questions and one upload it is quicker and keeps the error summary in one place. The stepper component stays in the gallery.
- The priority code is only filled in for its owner and is read out letter by letter to screen readers.
- The admin's message appears once (in the card, signed with their name), not again in the history.
- The dev panel's forced call states now backdate the join, so the history isn't out of order.
- The "Sign in" link in the bar is hidden on the sign-in and register pages.

## Stage 5: student polish and hardening (done)
**Fixed**
- Evidence upload: cancelling, dismissing or removing a file moved keyboard focus to the page body. Focus now goes to "Add a photo or PDF".
- Evidence upload: failures caused by the network (offline, timeout, server error, upload failed) keep the file and show "Try again", so the student doesn't have to pick it again.
- Evidence upload: an uploaded file vanished until a second fetch returned. On slow 3G that left a gap, and the file never appeared if the fetch failed. The file returned by the upload is now shown straight away, and removal updates the list locally.
- Application form: if it fails to load while offline, it now reloads by itself when the connection returns. "Try again" retries without reloading the whole page.
- Register: when the server rejects a field (matric number or email already taken, weak password), focus now moves to that field.
- `docs/api-contract.md`: the restore window is documented (5 s offered in the app, 8 s accepted by the server, `invalid_state` after that), and `POST /tickets/:id/dismiss` is added. `ConnectionService.current` was never in the contract, so there was nothing to drop.

**Verified (375 px)**
- Uploads on slow 3G: cancel; wrong file type; going offline mid-upload, then "Try again"; the 5-file limit.
- Loading the form offline, then automatic recovery when back online.
- Registering a new account end to end, including the "matric number taken" error and a malformed matric number.
- The rejected and revoked priority screens.
- Keyboard-only join. The radio group is one tab stop, arrow keys switch queue, and the code field appears next in the tab order.
- Reduced motion: a global CSS rule covers every animation, and no animation is driven from code.

**Not verified**
- A real screen reader (VoiceOver or TalkBack).
- Real-phone vibration, sound and wake lock.
- The expired-code screen (the dev panel has no button for it).
- A file over 10 MB (the browser tool can't send one; the size check is in the mock and in the form copy).
- Playwright smoke tests (deferred).

**Noted, not changed**
- The Join intro gives the general-queue wait even when Priority is selected.
- Next keeps the previous route mounted but hidden, so the DOM briefly holds two account menus. The hidden one is `display:none` and unreachable.

## Attendant A1: service layer and mock (done)
Plan: `docs/plan-attendant.md`, approved with the recommended answers.

- **Types (`src/domain/types.ts`):** `StaffTicketView` (has no medical or application fields; a test checks this), `Counter`, `ConsoleView`, `QueuePage`, `SpeakerStatus`, `Announcement`.
- **Contracts:** `StaffAuthService`, `CounterService` (claim, release, callNext with completeCurrent, undoCallNext, callAgain, served, missed, watchConsole), `StaffQueueService`, `ServiceControlService`, `DeviceService`.
- **Mock:**
  - The counter logic is in pure functions in `src/mocks/counters.ts`, with 22 tests.
  - Any free counter can be claimed. Claiming counter 1 or 2 takes it from the simulator; releasing it gives it back.
  - One counter per attendant.
  - Call next follows the 2:1 rule and announces the call; if the speaker is offline or failing, the announcement is recorded as not delivered.
  - Undo is allowed within 8 s, but not after a call-again.
  - Calling is blocked while the queue is paused, but continues after closing.
  - Missed is refused until a second call or 2 minutes.
  - A student who leaves while called stops being current.
- **Seed:** attendants Emmanuel Okon and Amina Yusuf and administrator Grace Udo, all on the test password; a speaker with a 30 s heartbeat. Schema bumped to 2, so saved mock data is reseeded once.
- **Dev panel:** separate Student and Staff rows; a Speaker control (online, failing, offline). Forced ticket states now use a counter no attendant holds.
- **Contract:** the counters, console, queues and service-control endpoints are documented, along with the errors and the undo rule.
- **New rules:** `callNextUndoMs` 8000 and `speakerHistory` 20.

**Not verified:** no attendant UI yet, so nothing is visible in the browser beyond the dev panel. Known gap for A2: a staff account on a student page sees a skeleton forever (`RequireStudent` waits for a student). A2 adds role routing.

## Attendant A2: staff shell, sign in, choose counter (done)
- **Staff shell (T5), `src/components/staff/StaffShell.tsx`:** a 64 px top bar on the shell colour with the wordmark, area name, tabs and context ("Counter 3"), connection status and account menu. On large screens the tabs sit in the bar; below `lg` they move to a second row.
- **`RequireStaff` guard:** signed out goes to `/staff/sign-in?next=`; the wrong role goes to `/denied`.
- **Role routing (`src/lib/roles.ts`, tested):**
  - Each role has a home: `/` for students, `/attendant` for attendants, `/admin` for administrators.
  - Staff on student pages, and on the student sign-in or register pages, are sent to their home.
  - The landing page shows staff "Go to the serving console".
  - `next` only works inside the role's own area.
- **`/staff/sign-in` (T9):** a paper card on ink with staff email and password. Missing fields move focus to the first one. If a student account is used, the message points to the student sign-in. A student who is already signed in gets a note that this browser will switch accounts. An attendant who is already signed in is passed straight on.
- **`/attendant`:**
  - A "Choose your counter" panel: a drawer 480 px wide from `md`, a bottom sheet on phones (new `side` variant of Dialog). Counters show Free, Taken by Name (shown but not selectable), or You.
  - On first visit it can't be dismissed and offers Sign out.
  - After choosing, focus moves to the counter heading.
  - A placeholder card offers Change counter and Hand back counter until A3.
- **`/admin`:** placeholder until the admin side is built.
- **Account menu:** for staff it shows role and email instead of the student links, and signing out goes to staff sign in.
- **Denied page:** wording is now about staff roles, with a Staff sign in button.

**Bug fixed:** a Dialog opened while Next kept its route hidden stayed open but not modal; it appeared halfway down the page and the page behind wasn't inert. Dialog now reopens as a modal when shown and closes on cleanup.

**Verified:**
- At 1024 px:
  - signed-out redirect to staff sign in;
  - a student's credentials refused with clear copy;
  - attendant sign in, then the drawer, choosing a counter by keyboard, and focus on the heading.
- In a second tab as Amina: Counter 3 shown as taken by Emmanuel Okon; claimed Counter 1 at 375 px with no sideways scroll; handed it back.
- Admin on `/attendant` goes to `/denied`; attendant on `/ticket` goes to `/attendant`; student on `/attendant` goes to `/denied`.

**Not verified:** 768 and 1440 px; a screen reader. The Queues and Speaker tabs lead to pages that don't exist yet (A4, A5).

## Attendant A3: serving console (done)
`/attendant` is now the T6 console: on large screens the focal paper card takes 7 of 12 columns and the panels 5. Below `lg` the card is full width with the panels in 2 columns; below `md` everything is one column.

- **Now serving card (`NowServing.tsx`):**
  - With a student called: the ticket number as a large figure, the student's name, Priority marked with ◆ or General, the time of the call and a live elapsed timer, and "Called 1×" or "Called 2×".
  - With no one called: "Ready to call", "Queue paused" or "Queue is empty", plus who is next.
  - Banners for: paused; closed with students still waiting; and the speaker failing to announce the current number ("Call the number out").
  - **ControlBar:** Again, the white circle "Served, call next 069" (or "Call next"), and Missed.
  - Each disabled action gives its reason: offline, paused, no one waiting, or "Available in 1:42, or after calling again".
  - The action label is shown under the bar, with a "Mark served without calling next" link (also offered while paused).
- **Panels (`ConsolePanels.tsx`):**
  - **Up next:** QueueRows showing number, name, join time and minutes waited, and a priority marker. No category or reason ever appears.
  - **Queues:** general and priority counts; the 2:1 streak as dash progress; "Next call goes to the general queue" when a general student is owed.
  - **Service:** state, open counters, Pause or Resume. Close comes in A5.
  - **Speaker:** state, heartbeat age, and the last announcement with Played or Not played.
- **Shortcuts:** N (served and call next), A (call again), M (missed). They are shown on `md`+, ignored in fields and while a dialog is open, and only fire when the action is allowed.
- **Undo:** toast after each call ("079 served. 068 called to counter 3.") with Undo, closing 2 s before the 8 s server window.
- **Screen reader announcements:** results are polite; a speaker failure is assertive.
- **Double press:** guarded synchronously, so two calls can't go out before the next render.
- **New helpers:** `useNow` clock hook; `src/lib/staff.ts` for elapsed time, the missed rule and the shortcut check, with tests.
- **Dev:** the DEV button sits bottom left on staff pages, so it no longer covers "Hand back counter".

**Verified at 1440 px:**
- N called priority 079 first; the streak showed 2 of 2 with "Next call goes to the general queue".
- N again served 079 and called 068; Undo put 079 back at the counter and 068 back first in line, with the streak restored.
- M early was ignored; A gave "Called 2×"; then M marked the student missed.
- With the speaker failing, the red banner showed and the panel said Not played.
- Pause disabled the primary with the reason shown; Resume worked.
- 768 and 375 px laid out correctly with no sideways scroll.

**Not verified:**
- A screen reader.
- The offline state on the console.
- Two tabs pressing N at the same moment.
- The design's shared-element animation (§6.3): the new number slides in instead.

**Known limits:**
- Undo can't take back a speaker announcement. The undone student briefly saw "It's your turn".
- In the mock, the speaker heartbeat only updates in the tab running the simulator, and background tabs are throttled, so "Heartbeat 3:07 ago" can appear.

## Attendant A4: queues list (done)
- **`/attendant/queues` (T7):**
  - Tabs: Calling order (the 2:1 rule applied), General and Priority, each with a live count.
  - Rows show position, number, name, join time, minutes waited, and Priority ◆ or General. No category or reason is ever shown.
  - Pages of 50: "Showing 51–100 of 288" with Previous and Next.
  - It's read-only, and the copy says why: students are called from the console, in calling order.
- **New `Tabs` component (`ui/Tabs.tsx`):** role=tablist with roving tabindex; arrow keys, Home and End.
- **`useFlip` (`lib/useFlip.ts`):** live reorders glide over 200 ms and new rows fade up 8 px. Skipped under reduced motion.
- **`AttendantFrame`:** guard and shell for the attendant's secondary pages, with "Counter n" in the top bar.

**Fixed during review:**
- Changing page swapped the list for a skeleton, which removed the pager and dropped keyboard focus. The old page now stays until the new one arrives.
- Tab names read as "General286". A hidden comma now separates them.

**Verified:**
- At 1024 px with 300 waiting: the calling order alternated correctly (priority, priority, general), and the counts updated live as students joined.
- Arrow keys switch tabs.
- Next five times by keyboard reached "251–288 of 288" with focus kept, and Next disabled at the end.
- 375 px with no sideways scroll.

**Not verified:**
- Watching the FLIP motion closely (rows reorder as the simulator calls students).
- A screen reader.
- Search, which T7 mentions, was left out: with 50 rows per page and the order fixed, it hasn't been needed. Can add if wanted.

## Attendant A5: speaker page and queue controls (done)
- **`/attendant/speaker`:**
  - Paper card showing the state (Online / Connected, not playing / Offline), last heartbeat or last seen, and what to do when the speaker is down.
  - "Send test announcement", which needs a counter.
  - History of the last 20 announcements with Played or Not played. Failed calls have Replay, which hides once a later replay of the same call has played.
- **Replay on the console:** the "couldn't announce" banner has a Replay button. Replaying doesn't count as calling the student again.
- **Mock and service:** `devices.retryAnnouncement(id)` and the `retry` kind, with a unit test.
- **Close and reopen the queue from the Service panel:**
  - Close asks first: "No one new can join. The 12 students already waiting stay in line and are still served."
  - Reopen needs no confirmation.

**Fixed during review:**
- A replayed call kept its Replay button.
- At 375 px the history text was squeezed into a narrow column; the status now sits on its own line.

**Verified (1024 and 375 px):**
- Close: the dialog showed the right count, and N was ignored while it was open. After closing, the console banner showed.
- Reopen brought back Pause.
- Replay cleared the console banner.
- Test with the speaker offline showed "Not played" and the offline guidance.
- No sideways scroll at 375 px.

**Not verified:** screen reader; 768 px (left for A6).

## Attendant A6: polish (done)
- **768 px:** the console, queues and speaker pages all fit, with no sideways scroll. The console stacks its panels under Now serving.
- **Keyboard:**
  - The console's tab order is: counter actions, Again / primary / Missed, Mark served, Full queue, Pause, Close, Details, then the shell.
  - Every control shows a focus ring.
  - Shortcuts are ignored while a dialog is open.
- **Offline (fixed):** Pause, Close, Reopen and Hand back counter stayed clickable and could only fail. They're now disabled while offline, with "Available when you're back online". The serving actions were already disabled with a reason. All actions came back on reconnect.
- **Two screens on one counter (fixed):** if both pressed "Served, call next", the second press served the student the first press had just called, so that student was skipped.
  - Call next, Served and Missed now send `expectCurrent` (the ticket the screen showed). The mock refuses a mismatch with `invalid_state` and changes nothing.
  - The console says "Another screen on this counter acted first…" (as a toast and read aloud).
  - Covered by a unit test, and checked in two tabs: one student was called and the other tab was refused.

**Still not verified:**
- A screen reader.
- The shared-element animation from the design.

**Known limits:**
- Undo can't take back a spoken announcement.
- The speaker heartbeat goes stale in throttled background tabs (mock only).

## Admin D1: service layer and mock (done)
- **Plan:** `docs/plan-admin.md` was approved with the recommended answers.
- **Types:** `ApplicationRow`, `ApplicationPage`, `AdminApplication`, `CodeRow`, `CodePage`.
  - List rows never carry the description, impact or files.
  - `Ticket.movedToGeneral` added.
- **Services:**
  - `AdminApplicationService`: `watchList`, `watch(id)`, `evidenceUrl`, `approve`, `requestInfo`, `reject`. Each decision sends the `version` the screen saw.
  - `AdminCodeService`: `watchList`, `revoke`.
  - New error `already_decided`. Student-facing messages must be at least 20 characters.
- **Rules:** `RULES.semesterEnd` (May 30) gives the default validity, and the domain now owns `endOfSemester`. A code with 14 days or fewer left counts as "expiring" (`codeStatusAt`).
- **Revoking a code:** the application becomes revoked with the reason shown to the student. A waiting priority ticket moves to the general queue, keeping its join time.
- **Mock:**
  - Uploaded evidence is now kept in IndexedDB (`mocks/files.ts`), so admins will see the real file.
  - Seeded files get a generated "SAMPLE" letter, as a hand-written PDF or a canvas image.
  - One seeded file is unreadable on purpose, for the "failed to load" state.
- **Seed (schema 3, reseeds once):**
  - 28 applicants: 9 to review (2 of them responded), 4 more info, 9 approved, 3 rejected, 3 revoked.
  - Their codes are active, open-ended, expiring and expired.
- **Dev:** new second admin, Tolu Okafor. `decideAsOtherAdmin(id)` for conflict testing; its dev-panel button comes in D3. Reset also clears stored files.
- **Tests:** 10 new (8 for decisions, lists and revoke; 2 for code expiry). 99 in total.

**Also fixed:** the shortcut check crashed on events whose target is the document (seen in the console). It now ignores them safely.

**Verified in the browser:** reset reseeds to 30 applications, 13 codes, 4 staff and one unreadable file.

**Not verified:** there's no UI for these yet, so the evidence URLs, the generated samples and IndexedDB haven't been run in a browser. They will be in D3.

## Admin D2: application list (done)
- **Admin shell:** `AdminFrame` guards for the admin role and uses `StaffShell` with `ADMIN_TABS` (Overview, Applications, Students and codes). A tab can match its sub-pages, so an open application keeps Applications highlighted.
- **`/admin/applications` (T7):**
  - **Header:** "9 waiting for a decision · oldest sent 6 days ago", and the primary action, **Open the oldest waiting**.
  - **Tabs:** To review, More info, Approved, Rejected, Revoked, All. Counts follow the current search.
  - **Search:** by name or matric number, waiting 250 ms after typing stops.
  - **Pages:** 50 rows each.
  - **URL:** tab, search and page are kept in it (`?status=&q=&page=`). It's updated in place, so lists can be shared.
- **Rows:**
  - Each shows name, matric number, support type, sent or replied date, waiting time (to review only), file count and status.
  - Students who replied to a request say "Student replied".
  - No description or evidence appears in the list.
  - Below 1024 px, rows collapse to two lines.
- **Empty states:** one per tab, plus "No … applications match 'q'" with **Clear search**.
- **Helpers:** `lib/admin.ts` holds the labels, `waitingFor` and safe URL parsing, with tests. A `search` icon was added.

**Fixed during review:**
- The "Open the oldest waiting" button showed the text "arrow-right".
- Clear search dropped focus; it now moves to the search box.
- At 1024 px the "Sent" column wrapped mid-phrase; the waiting time now has its own line.
- At 375 px the tabs widened the page to 542 px; they now scroll in their own row.

**Verified (1440, 1024, 768, 375 px):**
- An attendant on this page was sent to `/denied`.
- Searching "eze" updated the URL, the counts and the rows, with focus kept in the box.
- End moved to the All tab.
- The revoked tab plus a search showed the empty state, and Clear search restored the list.
- No sideways scroll at any width.

**Not verified:**
- Paging past 50 rows (the seed has 30).
- Live arrival of a new application (the feed is the same one already proven on the queues page).
- A screen reader.

## Admin D3: application review (done)
- **`/admin/applications/[id]`, modelled on reference image 1 (P1):**
  - **Left, 7 columns:** the evidence viewer.
  - **Right, 5 columns:**
    - A paper card: student name, matric number and status; support type, first sent and file count; the student's latest reply, highlighted; "What they told us" and "How the queue affects them"; the message given to the student or the issued code; and the decision buttons.
    - Below the card, the History timeline.
  - **Below 1024 px:** the details come first, then the evidence.
- **Evidence viewer:**
  - Switches between files, showing each one's name, type, size and "n of m".
  - PDFs open in the browser's own viewer, so it handles paging.
  - Images zoom (Fit, 1.5×, 2×, 3×) and scroll.
  - "This file couldn't be opened" offers Try again and suggests Request information.
  - Says "Only administrators can see these files."
  - Object URLs are revoked when you leave.
- **Decision drawers (right-hand drawer on md+, bottom sheet on phones):**
  - **Approve:** until the end of semester (May 30, 2027), a chosen date (tomorrow or later), or no end date. The preview matches what the student sees.
  - **Request information:** one message.
  - **Reject:** a reason and a next step.
  - **All three:** messages need at least 20 characters, with a preview of exactly what the student will read. Errors focus their field and clear as you type.
- **Conflict:** each drawer remembers the version it opened. If the application changes meanwhile (another admin, or the student replying), a banner names who did what and when. Nothing is sent, the text is kept, and only Close remains. `already_decided` from the server shows the same thing.
- **Not found:** an empty state with a link back.
- **Dev panel:** on a review page, "Another admin approves it now" (as Tolu Okafor).

**Fixed during review:**
- **Dynamic-route warning:** the first dynamic route made `DevPanel`'s use of `usePathname` in the root layout block prerendering. It's now wrapped in Suspense.
- **Approve preview:** it read "works until no end date"; it now mirrors the student's "Valid until" card.
- **Zoom label:** "100%" meant fit-to-width; it's relabelled Fit, 1.5×, 2×, 3×.
- **Errors:** a field error stayed after the input became valid, and still showed under the conflict banner. Both fixed.
- **Focus after a decision:** it fell to the page body, because the opening button no longer existed. It now lands on the student's name. This needed an effect that runs after the dialog's own effect.
- **Focus on open:** the typing drawers opened on their close button. They now start in the first text box. React's `autoFocus` doesn't reach a native modal dialog, so an effect does it.
- **375 px:** the file row pushed the page to 737 px. The grid columns now have `min-w-0`.

**Verified at 1440 px, plus layout at 1024, 768 and 375 px:**
- **Viewer:** the generated sample PDF and JPEG rendered; 2× zoom scrolled; the unreadable file showed its error state.
- **Request information:** an empty send was refused, with focus on the field.
- **Conflict:** with Grace's drawer open, Tolu approved in a second tab. The drawer showed "Tolu Okafor approved this at 8:26 pm", the text was kept, and the page updated live to Approved with the code.
- **Approve:** with no end date, it issued a code and showed "No end date".
- **Reject:** done by keyboard, with focus on open and tabbing between fields. The toast appeared, the reason showed on the page, the history read "Grace Udo rejected it", and focus moved to the heading.
- **Not found:** a bad id showed "Application not found".

**Not verified:**
- A student's own screen after a decision on one of the seeded applicants (those students can't sign in). The persona flow uses the same store and was tested in the student stages.
- A screen reader.
- PDF paging with more than one page (the samples have one).

## Admin D4: students and codes, revoke (done)
- **`/admin/priority-students`:**
  - Tabs: Active, Expiring soon (14 days), Expired, Revoked and All, each with a count.
  - Search by name, matric number or code. Tab, search and page live in the URL.
  - The header says how many codes work now and how many end within 14 days.
  - Rows show the student (linking to their application), code, support type, end date with "in N days" (soonest first), status and Revoke.
  - Revoked rows show the reason instead of a date.
  - Below 1024 px, rows stack.
- **Revoke drawer** (`RevokeDrawer`, also on the review page as "Revoke code" while the code works):
  - Says what happens: the code stops at once, a waiting priority ticket moves to general and keeps its join time, and the student can reapply.
  - Takes a reason of at least 20 characters and previews the student's "Your priority code was revoked" banner.
  - On success, a toast and an announcement.
- **Student side:** a waiting ticket with `movedToGeneral` shows "You're now in the general queue" with the reason to look in Priority access.
- **Shared pieces:** `ListParts` (URL list params, debounced search, pager, clear search) are now used by both admin lists.

**Fixed during review:**
- **Focus after revoking:** it fell to the page, because the row and its Revoke button leave the list after the drawer has already handed focus back. A successful revoke now focuses the search box.
- **Revoked rows:** they said "Revoked" twice; they now show the reason.
- **Header:** "10 active codes" didn't match the Active tab's 8 (expiring codes have their own tab); it now reads "10 codes work now".

**Verified:**
- Revoke from the list, by mouse and by keyboard: an empty reason was refused with focus on the field. Counts moved, the row appeared under Revoked with its reason, and the application list showed it as Revoked.
- **End to end:** Ada (persona) was waiting in the priority queue as 074 in another tab. Revoking her code turned her live ticket to "074 · General" with the new notice.
- "Revoke code" appears on an approved application's review page.
- No sideways scroll at 1440 or 375 px (and 754 px).

**Not verified:** paging past 50 codes (the seed has 16), and a screen reader.

## Admin D5: overview and final pass (done)
- **`/admin` overview** (replaces the placeholder) has three live cards:
  - **Applications:** to review, waiting on the student, the three waiting longest, and "Open the oldest waiting".
  - **Priority codes:** codes that work now, codes ending within 14 days, and who they belong to.
  - **Cafeteria now:** waiting in general and priority, queue state, counters open, and the speaker.
- **Admins on the attendant side** (plan Q6):
  - Queues and Speaker are now in the admin tabs, shown inside the admin shell and marked "Read-only".
  - On Speaker, test and replay are hidden behind a note. The mock refuses them for admins (`forbidden`), as the contract already said.
  - The serving console still sends admins to /denied.
  - `RequireStaff` accepts several roles.
- `AdminPlaceholder` removed.

**Fixed during review:**
- **Offline message:** staff pages announced "Your ticket may be out of date" on going offline (this was already true in the attendant console). `ConnectionIndicator` takes a `subject`, and staff hear "This page…".
- **Speaker link:** on the overview, its accessible name was just "Online". It is now "Speaker: Online. Open the speaker page".

**Verified:**
- **Overview:** loads at 1440, 1024, 768 and 375 px with no sideways scroll. At 375 the section tabs scroll inside their bar. The tab order follows reading order.
- **Two admins:** with Grace's overview open, Tolu approved app_seed6 in another tab. Grace's "To review" went from 5 to 4 and "Codes that work now" from 8 to 9 without a reload.
- **Offline:**
  - The header showed "Offline · updated 8:40 pm".
  - Sending Request information failed with the offline message, and the drawer and text were kept.
  - Back online, the same send went through and the page showed "Waiting for student", with focus on the heading.
- **As Grace:**
  - Queues and Speaker opened read-only, with no test or replay buttons.
  - `/attendant` redirected to /denied.

**Not verified:** a screen reader on the admin pages, and a real backend (the mock only).

## Admin dashboard layout (done)
- **Sidebar (`AdminShell`):** the admin pages use a 256 px sidebar from 1024 px, replacing the top tabs.
  - It holds the wordmark, "Priority access" (Overview, Applications with a live to-review badge, Students and codes) and "Cafeteria · Read-only" (Queues, Speaker).
  - The top bar names the current section and holds the connection status and account menu.
  - Below 1024 px, a Menu button opens the same navigation under the top bar. Escape closes it and returns focus; choosing a page closes it.
- **The overview is a dashboard:**
  - A row of four live key figures: to review, waiting on students, codes that work, and in the queue now. Each tile links to its list.
  - Below, a "Waiting longest" table (student, support, sent, waiting) and side cards: "Codes ending soon" and "Cafeteria now".
- **Layout breakpoints:** with the sidebar taking width, the overview's three columns and the review page's two columns start at 1280 px.
- **Admins on Queues and Speaker:** these pages render inside the same sidebar shell. `ADMIN_TABS` removed.

**Verified:**
- Layout at 1440, 1024, 768 and 375 px with no sideways scroll. At 1024 px the dashboard columns were cramped, so they now start at 1280 px.
- The DEV button no longer covers the sidebar footer.
- The phone menu works by keyboard.
- The review page renders next to the sidebar.

## Stage 1 of the check-in work: student accounts and admin settings (done)
- **Sign-up needs approval:** new accounts are `pending` and can't sign in. After signing up the student sees "Waiting for approval" with their matric number and a link to sign in.
  - Sign-in explains pending, rejected and suspended accounts in plain words, after checking the password.
  - Turning off "New sign-ups need approval" in Settings lets sign-ups straight in, as before.
- **Student accounts page (`/admin/students`):**
  - Tabs: Waiting for approval (default, oldest first), Approved, Rejected, Suspended, All, with live counts and search by name, matric or email.
  - Approve and Reject from the row. Manage opens a drawer to edit details, suspend, approve again or delete.
  - Add student creates an approved account with a starting password.
  - Reject and suspend need a reason (≥ 20 characters), kept for admins.
  - Suspending signs the student out in every open tab and cancels a waiting ticket. It's refused while the student is at a counter.
  - Delete is permanent: the account, tickets, applications, evidence and codes. The admin must type the matric number to confirm.
  - A suspended, rejected or deleted student's sign-in is dropped, so approving them again doesn't sign that device back in.
- **Settings page (`/admin/settings`):** sign-up approval, Remember me length (default 30 days), the check-in location (with "Use this device's location"), the allowed distance, the location check on or off, how often the QR code changes, and the automatic end of service.
  - Saving sends the version the form loaded. If another admin saved first, the form says so and offers "Load their values". An untouched form just updates.
  - The QR, location, remember-me and auto-end settings are stored now and take effect in the next stages.
- **Sidebar:** groups are now Students (Overview, Student accounts with a pending badge), Priority access (Applications, Priority codes, renamed from "Students and codes"), Cafeteria (read-only) and Setup (Settings).
- **The overview:** shows a banner with a link when sign-ups are waiting.
- **Mock data:** schema 4, so stored data resets once. Seeded: 4 pending sign-ups, 1 rejected and 1 suspended account. The demo accounts stay approved.

**Verified:**
- `npm run check`: 110 tests, including new account and settings tests.
- **Approve and reject:** a row approve moved Tari to Approved, with focus in search. Reject by keyboard: an empty reason showed an error and kept focus; with a reason, Musa moved to Rejected.
- **Sign-in:** Kemi (pending) was told she's waiting; after approval she signed in. Suspending her signed her other tab out live.
- **Delete:** Musa's account was deleted after typing his matric number.
- **Add student:** a duplicate matric number showed an error on that field (admin wording).
- **Settings:** 0 days was refused at the field. A second admin's save showed the conflict banner, then "Load their values" loaded theirs.
- **Layout:** sign-up at 375 px. Accounts at 1024 and 1440 px, and Settings at 375 and 1440 px, with no sideways scroll.

**Not verified:** a screen reader; paging past 50 accounts; the "Use this device's location" button with a real location fix (the browser pane didn't grant one).

## Stage 2 of the check-in work: Remember me (done)
- **Sign-in:** a "Remember me" checkbox, ticked by default, with the hint "Stay signed in on this device until you haven't opened SmartQ for 30 days. Untick on a shared phone." The number of days comes from Settings.
- **Expiry slides:** each time the app is opened (or used) the 30 days start again. After 30 days without opening it, the student must sign in again.
- **Without Remember me:** the sign-in ends after 12 hours without opening the app (`RULES.sessionIdleHours`). A browser can't be told "end when the browser closes" across tabs without a real cookie, so this stands in for that.
- **Others:**
  - Sign-up signs the student in remembered, when approval is off.
  - Staff devices stay signed in as remembered.
  - A DEV-panel tab persona never expires.
- **After an expiry or a suspension:** the sign-in page explains why the student was signed out. The note clears at the next sign-in.
- **DEV panel:** shows when this browser's sign-in ends, and "Pretend it wasn't opened since" to test expiry without waiting.
- **Real backend:** the contract now specifies an HttpOnly cookie with a sliding expiry and 401 reasons `expired` and `revoked`.

**Verified:**
- `npm run check`: 114 tests, including 4 new session tests (30 days, sliding, 12 hours, no revival after expiry).
- **Remembered:** Ada signed in with it ticked; the stored end was 30 days on (Jan 23, 2027).
- **Not remembered:** unticked by keyboard (Space); the end was 12 hours on.
- **Expiry:** "Pretend it wasn't opened since" signed the tab out live, and the sign-in page showed the expiry message.
- **Server render:** a first version read the device while rendering and caused a hydration error; it now reads after load.

**Not verified:** a real 30-day wait (simulated by ageing the stored time); a screen reader.

## Stage 3 of the check-in work: QR check-in, location and scanner (done)
- **Cafeteria screen (`/attendant/check-in-qr`):** for any attendant or admin, linked in both navigations.
  - A large QR code, with the same 6-character code as text for typing.
  - A countdown bar: "New code in 42 s · photos of old codes stop working".
  - The code changes every `qrRotateSeconds` (Settings), and the previous code is still accepted.
- **Check-in page (`/check-in?code=…`):** what the QR opens, from the phone camera or the in-app scanner.
  - It turns the code into a 10-minute pass kept in the tab, and removes the code from the address.
  - Signed out: "Sign in to get your number", and after sign-in or sign-up it carries on without a second scan.
  - Signed in: it checks the location (when Settings requires it), then issues a ticket and opens it, with no button to press.
  - A student with a working priority code goes into the priority queue.
  - Failures explain themselves and offer the right next step: too far, weak GPS, location blocked (with steps), old or wrong code (Scan again), or queue closed.
- **In-app scanner (`/scan`):** Start camera (rear camera) reads the code. It uses the browser's own QR reader where there is one (Chrome on Android), and jsQR, loaded only on this page, elsewhere (iPhone).
  - Other QR codes get "That isn't the SmartQ check-in code".
  - Blocked camera, no camera, camera busy and http-only cases each get their own message.
  - "Or type the code under the QR" is the fallback.
- **Join queue removed:**
  - Home, the empty ticket page and priority access now say "Scan to join". `/join` redirects to `/scan`.
  - The join-queue screen is deleted.
  - The queue choice is gone; the priority queue is chosen from the student's code.
- **DEV panel:** the device location (at the cafeteria, 2 km away, weak GPS, permission denied, real device), and "Open check-in as if the QR was scanned".
- **New dependencies (no dependencies of their own):** `jsqr` 1.4.0 (approved) and `qrcode-generator` 2.0.4 (draws the QR on the screen).

**Verified:**
- `npm run check`: 122 tests. New tests cover codes (current, previous, expired, invalid), distance and the location rule, reading scanned text, and a full QR round trip (generated, then decoded with jsQR).
- **QR display:** the code changed on schedule. The browser's QR reader decoded the screen's QR to `/check-in?code=YN43E7`.
- **Signed-out scan:** "Open check-in as if scanned", then sign in as Ada: she was taken straight to ticket 095 (General).
- **Too far:** "2 km away" showed the too-far message. After switching to "At the cafeteria", Try again issued 097 using the same scan.
- **Typed codes:** a short code was refused at the field; a made-up code showed "That isn't a SmartQ check-in code" with Scan again.
- **Camera blocked:** the browser pane blocks the camera, and the page showed the blocked-camera steps.
- **Layout:** the scanner at 375 px with no sideways scroll.

**Not verified:**
- A real camera scan on a phone (the browser pane has no camera), and a real GPS fix.
- The priority-queue path in the browser (covered by code review only).
- A screen reader.
- On a phone over plain `http://` on the local network, browsers block the camera, so the in-app scanner needs https. The phone's own camera app works on http.

## Stage 4 of the check-in work: End service and the automatic end (done)
- **End service:** the console's main button now reads "End service, call 105" (or "End service" when no one is next), with N as the shortcut. The link under it reads "End service without calling next". These replace "Served, call next" and "Mark served"; the behaviour is the same.
  - The toast and screen-reader message say "104 ended. Now serving 105 at counter 3.", with Undo as before.
- **Who ended it:** each served or missed ticket records who ended it. A new "Recent services" panel lists the last 5 at the counter: number, name, ended time, time at the counter, and "By you", "By Amina" or "Automatically".
- **Automatic end:** with Settings → "End services automatically" on, the current student shows "Ends automatically at 7:06 pm (in 9:10) if you don't end it".
  - At the limit the service is ended (recorded as Automatically) and the next student is called and announced.
  - The attendant gets a toast and an announcement: "105 ended automatically at the time limit. Now serving 108."
  - It can't be undone, because no one pressed anything.
  - Simulated counters keep their own timing; the rule applies to counters an attendant has claimed.

**Verified:**
- `npm run check`: 125 tests. New tests: who ended a service, the auto-end time and the next call, and no auto-end when off.
- **By hand, as Emmanuel at counter 3:** N called 104. N again showed "104 ended", 105 called, and Recent showed "104 · By you".
- **Auto-end:** with the limit set to 1 minute in Settings by Grace, 105 ended on its own after 1:00, Recent showed "Automatically", and the next student was at the counter.
- **Settings changes apply live:** setting the limit back to 10 minutes moved the countdown on the current student.
- **Layout:** the console at 1440 px.

**Not verified:**
- The auto-end toast itself: it had faded before I read the page, though the record and the next call were there.
- A screen reader.
- The console at 375 px after the new panel. The panel uses the existing panel layout, which was checked in earlier stages.

**Mock data left by testing:** auto-end is on at 10 minutes (it was on at 10 from the stage 1 conflict test; the default for fresh data is off). Counter 3 was handed back.
