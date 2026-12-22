# Attendant console: build plan

Status: **draft, awaiting approval.** No attendant UI code is written until this plan is approved.

The screens, states and templates are already fixed in `plan.md` (Attendant rows) and `design-system.md` (T5 staff shell, T6 console, T7 list, T9 auth, QueueRow, §6.3 Now serving). This file only adds the build order and the questions that are new now.

## Screens (from plan.md)
| Screen | Route | Primary action |
|---|---|---|
| Staff sign in (attendants and admins, routed by role) | `/staff/sign-in` | Sign in |
| Choose counter | sheet on first visit to `/attendant` | Start serving at Counter n |
| Serving console | `/attendant` | **Served · call next 043**, or **Call next** when idle |
| Queues (read-only) | `/attendant/queues` | none. Calling out of order is deliberately not offered |
| Queue controls | Service panel on the console, with dialogs | Pause / Resume / Close queue |
| Speaker (ESP32) | `/attendant/speaker` | Send test announcement |

## Stages
**A1. Service layer and mock.**
- `StaffAuthService`: sign in and role.
- `CounterService`: `listCounters`, `open`, `close`, `callNext({completeCurrent})`, `callAgain`, `served`, `missed`.
- `StaffQueueService`: watch both queues and the calling order as `StaffTicketView`. This type has no medical fields.
- `ServiceControlService`: pause, resume, close.
- `DeviceService`: speaker status, test announcement, history.
- The mock implementations reuse the existing reducer, the 2:1 rule and the `too_early` missed rule. The simulator leaves alone any counter a real attendant has claimed.
- Dev panel: add attendant personas, speaker states (online, offline, failing) and "both queues empty".
- Contract: update `api-contract.md` to match.
- Tests: unit tests for `callNext` (atomic serve-then-call, 2:1 streak), the missed timing rule, and counter claiming.

**A2. Shell, sign in and choose counter.**
- Staff TopBar (T5), with role guard and redirect.
- `/staff/sign-in` (T9).
- Choose-counter sheet showing free and taken counters.

**A3. Serving console (T6).** This is the main screen.
- **Focal paper card:** the current number as a giant figure, called time, call count, and time since the first call.
- **ControlBar:** Call again, Missed (disabled with its reason until allowed), and the white circle primary Served · call next.
- **Side panels:**
  - Up next: the next 3 in calling order.
  - Queues: counts, plus the 2:1 streak as dash progress.
  - Service state: pause, resume, close.
  - Speaker status.
- **States:** idle, called, called again, both queues empty, paused, closed with people still waiting, speaker offline, stale connection.
- **Keyboard shortcuts:** N (serve and call next), A (call again), M (missed). They are shown in the UI and ignored while typing in a field.

**A4. Queues list (T7)** with tabs General, Priority and Calling order; 50 rows per page; live updates (reordering animates with FLIP, the technique that slides each row to its new place).

**A5. Speaker page** and **queue controls dialogs** (closing asks for confirmation and shows how many are still waiting).

**A6. Polish.**
- View at 768, 1024 and 1440 (the design targets) and 375.
- Keyboard pass.
- Failure walkthroughs: offline mid-call, two tabs both calling next.
- Update `ui-progress.md`.

Each stage ends with the usual checks, the browser pass, a report, and a stop until you say "Proceed to the next step".

## Questions (my recommendation first)
1. **Which counters can an attendant claim?** *Recommended:* any free counter. Claiming counter 1 or 2 takes it from the simulator, and releasing it hands it back. The dev panel's forced ticket states move to whichever counter is free, so they no longer clash with an attendant on counter 3.
2. **Two attendants, one counter.** *Recommended:* the claim is exclusive, and the second attendant sees "Counter 2 is taken by Mr. Okon". An admin can't force-release from this console yet.
3. **Attendant sign-in identifier.** *Recommended:* staff email and password (students sign in with their matric number). Mock: two attendants and one admin. The admin lands on a placeholder until the admin side is built.
4. **Show the student's name on the console?** *Recommended:* yes, the name and number only, so the attendant can call it out. No queue type is shown to the student, but the attendant sees General or Priority. No medical detail appears anywhere.
5. **Missed rule from the console.** *Recommended:* as the domain already has it. Missed is allowed after a second call or 2 minutes, and the disabled button says which comes first ("Missed is available in 1:12 or after calling again").
6. **Keyboard shortcuts.** *Recommended:* yes (N, A, M), with a visible hint and an Undo toast for "Served · call next".
