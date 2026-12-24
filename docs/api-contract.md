# API contract (draft v0)

Status: **draft from Phase 3**. It will be finalised in Stage 7 against the built service layer (`src/services/`). The mock implementation must satisfy exactly this contract, so that an HTTP implementation can replace it without component changes.

Conventions:
- Base path `/api/v1`. JSON. Times are ISO 8601 UTC. IDs are opaque strings.
- Auth uses an HTTP-only session cookie. Roles are `student`, `attendant` and `admin`.
- Errors use `application/problem+json` (RFC 9457) with a stable `code`. The UI maps `code` to copy and never shows `detail` raw.
- Every mutable resource carries a `version` (integer). Mutations take `If-Match: <version>` and return `409 conflict` when it's stale.
- Mutations accept an `Idempotency-Key` header, which matters because staff double-tap on bad Wi-Fi.

## 1. Types

```ts
type Role = 'student' | 'attendant' | 'admin';
type QueueKind = 'general' | 'priority';
type ServiceState = 'open' | 'paused' | 'closed';

type TicketStatus = 'waiting' | 'called' | 'served' | 'missed' | 'cancelled';
// "almost your turn" is derived on the client: status === 'waiting' && ahead <= ALMOST_THRESHOLD (3)
type CancelReason = 'student_left' | 'queue_closed' | 'staff';

interface Ticket {            // student's own view
  id: string; number: string; queue: QueueKind; status: TicketStatus;
  joinedAt: string; calledAt?: string; callCount: number; lastCalledAt?: string;
  counterLabel?: string; servedAt?: string; missedAt?: string;
  cancelledAt?: string; cancelReason?: CancelReason; version: number;
}
interface Position {           // student's live position
  ticketId: string; ahead: number; aheadAtJoin: number;
  eta: { minMinutes: number; maxMinutes: number } | { paused: true };
  computedAt: string;
}
interface StaffTicketView {    // NEVER contains category, description, impact, evidence or studentId
  id: string; number: string; queue: QueueKind; status: TicketStatus;
  studentName: string; joinedAt: string; callCount: number;
  firstCalledAt?: string; lastCalledAt?: string; counterLabel?: string;
}
interface Counter {
  id: string; label: string; open: boolean;
  attendant?: { id: string; name: string };   // set when a person has claimed it
  current?: StaffTicketView;                    // the student called here, while still `called`
}
interface ConsoleView {          // one live view for the serving console
  counter: Counter;
  upNext: StaffTicketView[];     // first 3 in calling order (2:1 applied)
  waiting: { general: number; priority: number };
  priorityStreak: number; priorityStreakLimit: number;   // 0..2 of 2
  serviceState: ServiceState; openCounters: number;
  speaker: SpeakerStatus;
  undo?: { calledTicketId: string; calledNumber: string; previousNumber?: string; at: string };
  updatedAt: string;
}
interface QueuePage { kind: QueueKind | 'order'; items: StaffTicketView[]; offset: number; total: number; }

type ApplicationStatus = 'draft' | 'submitted' | 'more_info' | 'approved' | 'rejected' | 'revoked';
type SupportCategory = 'health' | 'disability' | 'mobility' | 'other';
interface EvidenceFile { id: string; name: string; sizeBytes: number; mime: 'application/pdf' | 'image/jpeg' | 'image/png'; uploadedAt: string; }
interface ApplicationEvent { at: string; type: 'created' | 'submitted' | 'info_requested' | 'responded' | 'approved' | 'rejected' | 'revoked'; actor: 'student' | 'admin'; actorName?: string; message?: string; }
interface Application {
  id: string; studentId: string; status: ApplicationStatus;
  category?: SupportCategory; description?: string; impact?: string;
  evidence: EvidenceFile[]; events: ApplicationEvent[];
  adminMessage?: string;           // latest info request / rejection / revocation reason, student-facing
  validUntil?: string | null;      // null = no end date
  version: number;
}
interface PriorityCode { code: string; studentId: string; applicationId: string; issuedAt: string; validUntil: string | null; status: 'active' | 'revoked' | 'expired'; revokedReason?: string; lastUsedAt?: string; }
// Administrator views (admin role only)
type AdminListStatus = 'to_review' | 'more_info' | 'approved' | 'rejected' | 'revoked' | 'all';
interface ApplicationRow { id: string; studentName: string; matricNumber: string; category?: SupportCategory; status: ApplicationStatus; submittedAt: string; responded: boolean; evidenceCount: number; }
interface Paged<S, T> { status: S; q: string; items: T[]; offset: number; total: number; counts: Record<S, number>; }
type ApplicationPage = Paged<AdminListStatus, ApplicationRow>;
interface AdminApplication extends Application { student: { name: string; matricNumber: string; email: string }; code?: PriorityCode; }
type CodeListStatus = 'active' | 'expiring' | 'expired' | 'revoked' | 'all';
interface CodeRow { code: string; studentName: string; matricNumber: string; applicationId: string; category?: SupportCategory; issuedAt: string; validUntil: string | null; status: 'active' | 'expiring' | 'expired' | 'revoked'; lastUsedAt?: string; revokedReason?: string; }
type CodePage = Paged<CodeListStatus, CodeRow>;
// Ticket also gains `movedToGeneral?: boolean` (set when the student's code is revoked while waiting).
// New error: 409 `already_decided` (an admin decision sent a stale `version`).

type SpeakerState = 'online' | 'offline' | 'failing';   // failing: heartbeats arrive but playback fails
interface SpeakerStatus { state: SpeakerState; lastSeenAt?: string; history: { id: string; at: string; text: string; counterLabel: string; kind: 'call' | 'call_again' | 'test' | 'retry'; delivered: boolean }[] }  // newest first, ≤ 20
// The mock serves one speaker as SpeakerStatus. The fuller Device/Announcement shapes below are for several devices.
type DeviceStatus = 'online' | 'offline';
interface Announcement { id: string; ticketNumber: string; counterLabel: string; status: 'pending' | 'played' | 'failed'; failureReason?: 'audio_error' | 'busy' | 'timeout' | 'offline'; createdAt: string; }
type AccountStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
interface AccountRow { id: string; name: string; matricNumber: string; email: string; status: AccountStatus; createdAt: string; decidedAt?: string; note?: string; inQueue: boolean; }
type AccountPage = Paged<AccountStatus | 'all', AccountRow>;
interface CafeteriaSettings {
  requireApproval: boolean;          // sign-ups wait for an admin
  rememberDays: number;              // 1–90; "Remember me" session length, renewed on each visit
  location: { lat: number; lng: number };
  radiusMeters: number;              // 50–2000
  requireLocation: boolean;
  qrRotateSeconds: number;           // 30–900
  autoEndMinutes: number | null;     // 1–60, or null for attendant-only
  version: number; updatedAt: string; updatedBy?: string;
}
interface Device { id: string; name: string; status: DeviceStatus; lastHeartbeatAt?: string; rssi?: number; firmware?: string; lastAnnouncement?: Announcement; }
```

## 2. Endpoints

### Auth
| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/auth/students/register` | — | `{name, matricNumber, email, password}` → 201 `{status: 'approved', me}` (signed in) or `{status: 'pending'}` (no session; when `requireApproval` is on). Errors: `matric_taken`, `email_taken`, `weak_password` |
| POST | `/auth/sign-in` | — | `{identifier, password, audience: 'student'|'staff', remember: boolean}`. Sets an HttpOnly, Secure, SameSite=Lax session cookie. With `remember` the session ends after `rememberDays` (Settings, default 30) without a request; without it, after 12 hours idle. Every authenticated request slides the end forward. An expired session gets 401 with `reason: 'expired'`; a revoked one (suspended, rejected, deleted) gets 401 with `reason: 'revoked'`, so the sign-in page can explain. Students use matric number or email; staff use their staff email. Errors: `invalid_credentials`, `wrong_audience`, and for students with a correct password `account_pending`, `account_rejected`, `account_suspended` (checked after the password so a guess doesn't reveal the status) |
| POST | `/auth/sign-out` | any | |
| GET | `/me` | any | `{id, name, role, initials, counterId?}`, or 401 |

### Service and queue
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/service` | public | Public subset for the landing page: `{state, opensAt, closesAt, waitingTotal, etaGeneral}` |
| POST | `/service/state` | attendant | `{state: 'open'|'paused'|'closed'}`. Closing does not cancel tickets |
| POST | `/service/end` | attendant | Cancels all waiting tickets with `queue_closed`. Body `{confirmWaitingCount}` must match, else `409 count_changed` |
| GET | `/queues/:kind/tickets?cursor&limit=50` | attendant | `StaffTicketView[]` in queue order, cursor-paginated |

### Tickets (student)
| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/tickets` | student | `{queue, priorityCode?}`. Errors: `already_in_queue` (returns existing id), `queue_closed`, `code_invalid`, `code_not_yours`, `code_revoked`, `code_expired` |
| GET | `/tickets/current` | student | `{ticket, position}`, or 204 |
| POST | `/tickets/:id/leave` | student | → `cancelled/student_left`. Undo: `POST /tickets/:id/restore` puts the ticket back in the same place. The client offers undo for 5 s (`leaveUndoMs`); the server accepts restore for 8 s (`leaveUndoMs + leaveUndoGraceMs`, 3 s grace for slow networks). Later: `invalid_state` |
| POST | `/tickets/:id/dismiss` | student | Only from `served`, `missed` or `cancelled`. Clears the finished ticket so `/tickets/current` returns 204 |
| POST | `/tickets/:id/rejoin` | student | Only from `missed` or `cancelled`. Creates a new ticket at the back of the same queue |

### Counters (attendant)
Every action returns the fresh `ConsoleView`. Actions on a counter the caller doesn't hold fail with `counter_taken` (someone else holds it) or `counter_not_open` (no one does).

| Method | Path | Notes |
|---|---|---|
| GET | `/counters` | `Counter[]` (attendant, admin) |
| GET | `/counters/:id/console` | `ConsoleView`. Live: `console.updated` |
| POST | `/counters/:id/claim` | One counter per attendant: claiming another hands back the first. Errors: `counter_taken`, `counter_busy` (the first still has a student called) |
| POST | `/counters/:id/release` | Errors: `counter_busy` while a student is called there |
| POST | `/counters/:id/call-next` | Body `{completeCurrent: boolean, expectCurrent?: string or null}`. `expectCurrent` is the ticket id the screen showed as current (`null` = none); if it no longer matches, `409 invalid_state` and nothing changes (two screens on one counter). With true, the current ticket is marked served first, atomically. The server applies the 2:1 rule. Allowed while the queue is closed (those already waiting are still served). If no one is waiting, the current ticket is still served and no one is called. Errors: `queue_paused`, `queues_empty` (nothing to serve or call), `counter_busy` (a student is called and `completeCurrent` is false) |
| POST | `/counters/:id/call-next/undo` | Within 8 s (`callNextUndoMs`) and before any call-again: the called ticket goes back to waiting in its old place, the previous ticket returns to `called`, and the streak is restored. Errors: `undo_expired` |
| POST | `/counters/:id/call-again` | Increments `callCount` and re-announces. Errors: `invalid_state` (no one called) |
| POST | `/counters/:id/served` | Marks the current ticket served without calling the next. Optional body `{expectCurrent}` as for call-next |
| POST | `/counters/:id/missed` | Allowed if `callCount >= 2` or 120 s since the first call, else `409 too_early`. Optional body `{expectCurrent}` as for call-next |

**Ending a service:** "End service" in the console is `call-next` with `completeCurrent: true` (or `served` without calling next). Each served or missed ticket records `endedBy` (the staff id, or `auto`). `ConsoleView` adds `recent: ServiceRecord[]` (the last 5 ended at that counter, newest first: `{ticketId, number, studentName, outcome: 'served'|'missed', calledAt?, endedAt, endedBy: 'auto' | {id, name} | null}`) and `autoEndAt?` (when the current service will end on its own).
**Automatic end:** when `autoEndMinutes` is set, the server ends a service at an attendant-run counter that many minutes after the first call: it is marked served with `endedBy: 'auto'`, and if the queue is open and someone is waiting, the next student is called and announced. This can't be undone. It is pushed as `console.updated`.

### Staff queues and service controls
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/queues/:kind?offset&limit=50` | attendant, admin | `kind` is `general`, `priority` or `order` (calling order). `QueuePage`; an offset past the end is clamped |
| POST | `/service/pause` · `/resume` | attendant, admin | Pause from open; resume from paused. Else `invalid_state` |
| POST | `/service/close` · `/open` | attendant, admin | Close stops new joins; those waiting are still served. Open reopens after closing |

### Applications
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/applications/mine` | student | Latest application, or 204 |
| PUT | `/applications/mine/draft` | student | Autosave fields |
| POST | `/applications/mine/evidence` | student | `multipart/form-data`, one file. Max 10 MB, ≤ 5 files. Errors: `file_too_large`, `file_type`, `too_many_files` |
| DELETE | `/applications/mine/evidence/:fileId` | student | Draft or `more_info` only |
| POST | `/applications/mine/submit` | student | From draft or `more_info` (with `{response}`) |
| GET | `/admin/applications?status&q&offset&limit=50` | admin | `ApplicationPage`. `status`: `to_review` (submitted, including responses; oldest first), `more_info`, `approved`, `rejected`, `revoked`, `all` (newest first). `q` matches name or matric. Rows carry no description or files. `counts` per tab for the same `q`. Drafts are never returned |
| GET | `/admin/applications/:id` | admin | `AdminApplication`: the `Application`, `student {name, matricNumber, email}` and the issued `code` if any. Drafts are `404 not_found` |
| GET | `/admin/applications/:id/evidence/:fileId` | admin | Streams the file. Short-lived signed URL, `Cache-Control: private, no-store`. `404 not_found` if the file is missing or unreadable |
| POST | `/admin/applications/:id/approve` | admin | `{version, validUntil}` (`null` = no end date; else in the future) → `PriorityCode` |
| POST | `/admin/applications/:id/request-info` | admin | `{version, message}` (≥ 20 characters, student-facing, stored as written) |
| POST | `/admin/applications/:id/reject` | admin | `{version, reason, nextStep}` (each ≥ 20 characters, student-facing). All three decisions: `409 already_decided` if `version` is stale or the application isn't `submitted`; nothing changes |

### Priority codes
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/priority-codes/mine` | student | |
| POST | `/priority-codes/validate` | student | `{code}` → `{valid: true}` or an error code (see tickets) |
| GET | `/admin/priority-codes?status&q&offset&limit=50` | admin | `CodePage`. `status`: `active`, `expiring` (≤ 14 days left), `expired`, `revoked`, `all`; soonest end first. `q` matches name, matric or code |
| POST | `/admin/priority-codes/:code/revoke` | admin | `{reason}` (≥ 20 characters, student-facing) → the application becomes `revoked`. A waiting priority ticket moves to the general queue at its original join time, with `movedToGeneral: true`. `409 invalid_state` if already revoked or expired |

### Student accounts (admin)
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/admin/students?status&q&offset&limit=50` | admin | `AccountPage`. `status`: `pending` (default, oldest first), `approved`, `rejected`, `suspended`, `all` (by name). `q` matches name, matric or email |
| POST | `/admin/students` | admin | `{name, matricNumber, email, password}` → 201 `AccountRow`, already approved. Errors: `matric_taken`, `email_taken`, `weak_password` |
| PATCH | `/admin/students/:id` | admin | `{name, matricNumber, email}`. Same uniqueness errors (case-insensitive) |
| POST | `/admin/students/:id/approve` | admin | From `pending`. `409 invalid_state` otherwise |
| POST | `/admin/students/:id/reject` | admin | From `pending`. `{note}` (≥ 20 characters, kept for admins) |
| POST | `/admin/students/:id/suspend` | admin | From `approved`. `{note}`. Revokes every session of the student and cancels a waiting ticket (`cancelReason: staff`). `409 student_at_counter` while one is called |
| POST | `/admin/students/:id/reinstate` | admin | From `rejected` or `suspended` → `approved`. Old sessions stay revoked |
| DELETE | `/admin/students/:id` | admin | Permanent: the account, its sessions, tickets, applications, evidence files and codes. `409 student_at_counter` while one is called |

### Settings
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/settings` | any | `CafeteriaSettings` (the check-in page needs the location and radius) |
| PUT | `/admin/settings` | admin | `CafeteriaSettings` without `updatedAt`/`updatedBy`, with the `version` the form loaded. `409 settings_changed` if stale; `422 invalid_state` if out of range |

### Check-in
Tickets are issued only through check-in; the old `POST /tickets` join is for internal use only.

| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/check-in/display` | attendant, admin | `{code, path, changesAt, rotateSeconds}`. `code` is 6 characters from `23456789ABCDEFGHJKMNPQRSTUVWXYZ`, `HMAC(secret, floor(now / qrRotateSeconds))`. Also pushed as `checkin.display` |
| POST | `/check-in/scan` | — | `{code}` → `{pass, expiresAt}`. Accepts the current and previous code. `pass` is signed and lasts 10 minutes, so a student can sign in first. Errors: `checkin_code_expired` (a recent but old code), `checkin_code_invalid` |
| POST | `/check-in/join` | student | `{pass, position: {lat, lng, accuracy} | null}` → `CurrentTicket`. When `requireLocation`: inside `radiusMeters` passes; outside with `accuracy > radiusMeters` is `location_inaccurate`, otherwise `location_too_far`. A working priority code puts the ticket in the priority queue. Returns the existing ticket if one is active. Errors: `checkin_pass_expired`, `location_required`, `location_too_far`, `location_inaccurate`, `queue_closed`. The server must check the position itself; the browser's reading can be faked, so this deters rather than proves |

### Devices
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/devices` | attendant, admin | `Device[]` |
| GET | `/devices/:id/announcements?limit=20` | attendant, admin | Admins read it on the read-only Speaker page |
| POST | `/devices/:id/test` | attendant | Plays "This is a test of the SmartQ speaker." |
| POST | `/announcements/:id/retry` | attendant | Replays the text as a new history entry (`kind: retry`); does not change `callCount`. Errors: `not_found` |

## 3. Live events (Server-Sent Events)

`GET /api/v1/events` (`text/event-stream`), scoped by the session's role. SSE is used because it is one-way, reconnects automatically, resumes with `Last-Event-ID`, and works through campus proxies. The server sends `: ping` every 20 s. The client treats more than 45 s of silence as "reconnecting".

| Event | Audience | Payload |
|---|---|---|
| `ticket.updated` | owning student, staff | `Ticket` (student) / `StaffTicketView` (staff) |
| `console.updated` | the attendant holding the counter | `ConsoleView` |
| `ticket.called` | owning student, staff | `{ticketId, number, counterLabel, callCount, at}` |
| `position.updated` | owning student | `Position`, sent at most every 5 s and immediately when crossing the "almost" threshold |
| `service.updated` | everyone | Public subset for students; staff get `console.updated` instead |
| `application.updated` | owning student, admins | `{id, status, version}` (the client refetches) |
| `priority_code.updated` | owning student, admins | `PriorityCode` |
| `device.updated` | staff | `Device` |
| `announcement.updated` | staff | `Announcement` |
| `account.updated` | admins | `{id, status}` (the client refetches the list) |
| `settings.updated` | everyone | `CafeteriaSettings` |
| `session.revoked` | the affected student | `{}`; the client signs out (suspended, rejected or deleted) |

Each event carries `id` (monotonic) and `version`. Clients drop events older than the version they hold.

## 4. ESP32 speaker protocol

Transport: WebSocket `wss://<host>/device/ws`, authenticated with the header `Authorization: Bearer <device-token>`. JSON text frames. Chosen over MQTT so no separate broker is needed. An MQTT mapping works one-to-one if preferred.

Device → server
```json
{ "type": "hello", "deviceId": "spk-main-01", "firmware": "1.0.3", "rssi": -61 }
{ "type": "heartbeat", "uptimeS": 5321, "rssi": -63 }                      // every 15 s
{ "type": "announce.ack", "announcementId": "an_8f2", "status": "played" }
{ "type": "announce.failed", "announcementId": "an_8f2", "reason": "audio_error" }   // audio_error | busy
```

Server → device
```json
{ "type": "announce", "announcementId": "an_8f2", "ticketNumber": "042", "counterLabel": "2",
  "text": "Number zero four two, please go to counter two.", "repeat": 2 }
{ "type": "ping" }
```

Rules:
- `offline` if there has been no heartbeat for 45 s.
- An announcement is `failed/timeout` if there is no ack within 10 s, and `failed/offline` if the device is offline at send time.
- Calls are **never blocked** by speaker state. Students' screens are the primary signal.
- Announcements queue on the device in FIFO order, and the device replies `busy` beyond 5 queued.
