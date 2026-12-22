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
interface StaffTicketView {    // NEVER contains category, description or evidence
  id: string; number: string; queue: QueueKind; status: TicketStatus;
  studentName: string; joinedAt: string; callCount: number; lastCalledAt?: string;
  counterId?: string; version: number;
}
interface ServiceSnapshot {
  state: ServiceState; opensAt?: string; closesAt?: string;
  counters: { id: string; label: string; open: boolean; attendantName?: string; currentTicketId?: string }[];
  waiting: { general: number; priority: number };
  priorityStreak: number;            // 0..2, consecutive priority calls
  avgServiceSeconds: number;         // rolling mean, last 20
  nextInCallingOrder: StaffTicketView[]; // first 5
  version: number; updatedAt: string;
}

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

type DeviceStatus = 'online' | 'offline';
interface Announcement { id: string; ticketNumber: string; counterLabel: string; status: 'pending' | 'played' | 'failed'; failureReason?: 'audio_error' | 'busy' | 'timeout' | 'offline'; createdAt: string; }
interface Device { id: string; name: string; status: DeviceStatus; lastHeartbeatAt?: string; rssi?: number; firmware?: string; lastAnnouncement?: Announcement; }
```

## 2. Endpoints

### Auth
| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/auth/students/register` | — | `{name, matricNumber, email, password}` → 201. Errors: `matric_taken`, `email_taken`, `weak_password` |
| POST | `/auth/sign-in` | — | `{identifier, password, audience: 'student'|'staff'}`. Errors: `invalid_credentials`, `wrong_audience` |
| POST | `/auth/sign-out` | any | |
| GET | `/me` | any | `{id, name, role, initials, counterId?}`, or 401 |

### Service and queue
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/service` | public | Public subset for the landing page: `{state, opensAt, closesAt, waitingTotal, etaGeneral}` |
| GET | `/service/snapshot` | attendant, admin | `ServiceSnapshot` |
| POST | `/service/state` | attendant | `{state: 'open'|'paused'|'closed'}`. Closing does not cancel tickets |
| POST | `/service/end` | attendant | Cancels all waiting tickets with `queue_closed`. Body `{confirmWaitingCount}` must match, else `409 count_changed` |
| GET | `/queues/:kind/tickets?cursor&limit=50` | attendant | `StaffTicketView[]` in queue order, cursor-paginated |
| GET | `/queues/calling-order?cursor&limit=50` | attendant | Merged order after the 2:1 rule |

### Tickets (student)
| Method | Path | Role | Notes |
|---|---|---|---|
| POST | `/tickets` | student | `{queue, priorityCode?}`. Errors: `already_in_queue` (returns existing id), `queue_closed`, `code_invalid`, `code_not_yours`, `code_revoked`, `code_expired` |
| GET | `/tickets/current` | student | `{ticket, position}`, or 204 |
| POST | `/tickets/:id/leave` | student | → `cancelled/student_left`. Undo: `POST /tickets/:id/restore` puts the ticket back in the same place. The client offers undo for 5 s (`leaveUndoMs`); the server accepts restore for 8 s (`leaveUndoMs + leaveUndoGraceMs`, 3 s grace for slow networks). Later: `invalid_state` |
| POST | `/tickets/:id/dismiss` | student | Only from `served`, `missed` or `cancelled`. Clears the finished ticket so `/tickets/current` returns 204 |
| POST | `/tickets/:id/rejoin` | student | Only from `missed` or `cancelled`. Creates a new ticket at the back of the same queue |

### Counter actions (attendant)
| Method | Path | Notes |
|---|---|---|
| POST | `/counters/:id/open` · `/close` | Claim or release a counter |
| POST | `/counters/:id/call-next` | Body `{completeCurrent: boolean}`. If true, marks the current ticket served first, atomically. Server applies the 2:1 rule. Errors: `queue_paused`, `queues_empty`, `counter_not_open` |
| POST | `/counters/:id/call-again` | Increments `callCount` and re-announces |
| POST | `/counters/:id/served` | Marks the current ticket served without calling the next |
| POST | `/counters/:id/missed` | Allowed if `callCount >= 2` or 120 s since the first call, else `409 too_early` |

### Applications
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/applications/mine` | student | Latest application, or 204 |
| PUT | `/applications/mine/draft` | student | Autosave fields |
| POST | `/applications/mine/evidence` | student | `multipart/form-data`, one file. Max 10 MB, ≤ 5 files. Errors: `file_too_large`, `file_type`, `too_many_files` |
| DELETE | `/applications/mine/evidence/:fileId` | student | Draft or `more_info` only |
| POST | `/applications/mine/submit` | student | From draft or `more_info` (with `{response}`) |
| GET | `/admin/applications?status&q&cursor&limit` | admin | List rows: `{id, studentName, matricNumber, category, submittedAt, status, evidenceCount}` |
| GET | `/admin/applications/:id` | admin | Full `Application` + student details |
| GET | `/admin/evidence/:fileId` | admin | Streams the file. Short-lived signed URL, `Cache-Control: private, no-store` |
| POST | `/admin/applications/:id/approve` | admin | `{validUntil: string|null}` → returns `PriorityCode` |
| POST | `/admin/applications/:id/request-info` | admin | `{message}` (required, student-facing) |
| POST | `/admin/applications/:id/reject` | admin | `{reason, nextStep}` (both required, student-facing) |

### Priority codes
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/priority-codes/mine` | student | |
| POST | `/priority-codes/validate` | student | `{code}` → `{valid: true}` or an error code (see tickets) |
| GET | `/admin/priority-codes?status&q&cursor` | admin | |
| POST | `/admin/priority-codes/:code/revoke` | admin | `{reason}` (student-facing) → the application becomes `revoked` |

### Devices
| Method | Path | Role | Notes |
|---|---|---|---|
| GET | `/devices` | attendant, admin | `Device[]` |
| GET | `/devices/:id/announcements?limit=20` | attendant | |
| POST | `/devices/:id/test` | attendant | Plays "This is a test of the SmartQ speaker." |
| POST | `/announcements/:id/retry` | attendant | |

## 3. Live events (Server-Sent Events)

`GET /api/v1/events` (`text/event-stream`), scoped by the session's role. SSE is used because it is one-way, reconnects automatically, resumes with `Last-Event-ID`, and works through campus proxies. The server sends `: ping` every 20 s. The client treats more than 45 s of silence as "reconnecting".

| Event | Audience | Payload |
|---|---|---|
| `ticket.updated` | owning student, staff | `Ticket` (student) / `StaffTicketView` (staff) |
| `ticket.called` | owning student, staff | `{ticketId, number, counterLabel, callCount, at}` |
| `position.updated` | owning student | `Position`, sent at most every 5 s and immediately when crossing the "almost" threshold |
| `service.updated` | everyone | Public subset for students, `ServiceSnapshot` for staff |
| `application.updated` | owning student, admins | `{id, status, version}` (the client refetches) |
| `priority_code.updated` | owning student, admins | `PriorityCode` |
| `device.updated` | staff | `Device` |
| `announcement.updated` | staff | `Announcement` |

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
