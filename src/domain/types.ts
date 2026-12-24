/**
 * Domain types shared by the service layer and the UI.
 * Mirrors docs/api-contract.md; keep the two in step.
 */

export type Role = 'student' | 'attendant' | 'admin';
export type QueueKind = 'general' | 'priority';
export type ServiceState = 'open' | 'paused' | 'closed';

export type TicketStatus = 'waiting' | 'called' | 'served' | 'missed' | 'cancelled';
export type CancelReason = 'student_left' | 'queue_closed' | 'staff';

export interface Ticket {
  id: string;
  number: string;
  queue: QueueKind;
  status: TicketStatus;
  joinedAt: string;
  callCount: number;
  firstCalledAt?: string;
  lastCalledAt?: string;
  counterLabel?: string;
  servedAt?: string;
  missedAt?: string;
  cancelledAt?: string;
  cancelReason?: CancelReason;
  /** Moved from the priority queue to general because the student's code was revoked. */
  movedToGeneral?: boolean;
  version: number;
}

export type WaitEstimate =
  | { kind: 'range'; minMinutes: number; maxMinutes: number }
  | { kind: 'under'; maxMinutes: number }
  | { kind: 'next' }
  | { kind: 'paused'; reason: 'queue_paused' | 'no_counters' };

export interface Position {
  ticketId: string;
  ahead: number;
  aheadAtJoin: number;
  wait: WaitEstimate;
  computedAt: string;
}

export interface CurrentTicket {
  ticket: Ticket;
  /** Present while the ticket is waiting. */
  position?: Position;
}

export interface PublicService {
  state: ServiceState;
  opensAt?: string;
  closesAt?: string;
  waitingTotal: number;
  generalWait: WaitEstimate;
  updatedAt: string;
}

export interface Me {
  id: string;
  role: Role;
  name: string;
  initials: string;
  matricNumber?: string;
  email?: string;
}

export type ApplicationStatus =
  | 'draft'
  | 'submitted'
  | 'more_info'
  | 'approved'
  | 'rejected'
  | 'revoked';

export type SupportCategory = 'health' | 'disability' | 'mobility' | 'other';

export type EvidenceMime = 'application/pdf' | 'image/jpeg' | 'image/png';

export interface EvidenceFile {
  id: string;
  name: string;
  sizeBytes: number;
  mime: EvidenceMime;
  uploadedAt: string;
}

export type ApplicationEventType =
  | 'created'
  | 'submitted'
  | 'info_requested'
  | 'responded'
  | 'approved'
  | 'rejected'
  | 'revoked';

export interface ApplicationEvent {
  at: string;
  type: ApplicationEventType;
  actor: 'student' | 'admin';
  actorName?: string;
  message?: string;
}

export interface Application {
  id: string;
  studentId: string;
  status: ApplicationStatus;
  category?: SupportCategory;
  description?: string;
  impact?: string;
  evidence: EvidenceFile[];
  events: ApplicationEvent[];
  /** Latest student-facing message from an administrator. */
  adminMessage?: string;
  /** Rejection only: what the student can do next. */
  nextStep?: string;
  validUntil?: string | null;
  version: number;
}

export type PriorityCodeStatus = 'active' | 'revoked' | 'expired';

export interface PriorityCode {
  code: string;
  studentId: string;
  applicationId: string;
  issuedAt: string;
  validUntil: string | null;
  status: PriorityCodeStatus;
  revokedReason?: string;
  lastUsedAt?: string;
}

export type ConnectionState = 'live' | 'reconnecting' | 'offline' | 'error';

export interface ConnectionStatus {
  state: ConnectionState;
  /** When data last arrived from the source of truth. */
  lastUpdatedAt?: string;
}

/* ---------- staff ---------- */

/**
 * What staff see of a ticket. Deliberately has no application, category,
 * description or evidence fields: attendants never see medical details.
 */
export interface StaffTicketView {
  id: string;
  number: string;
  queue: QueueKind;
  status: TicketStatus;
  studentName: string;
  joinedAt: string;
  callCount: number;
  firstCalledAt?: string;
  lastCalledAt?: string;
  counterLabel?: string;
}

export interface Counter {
  id: string;
  label: string;
  open: boolean;
  /** The attendant running it, if a person has claimed it. */
  attendant?: { id: string; name: string };
  current?: StaffTicketView;
}

export type SpeakerState = 'online' | 'offline' | 'failing';

export interface Announcement {
  id: string;
  at: string;
  text: string;
  counterLabel: string;
  kind: 'call' | 'call_again' | 'test' | 'retry';
  delivered: boolean;
}

export interface SpeakerStatus {
  state: SpeakerState;
  /** Last heartbeat from the device. */
  lastSeenAt?: string;
  /** Newest first, at most 20. */
  history: Announcement[];
}

/** The last "Served · call next" at a counter, while it can still be undone. */
export interface UndoableCall {
  calledTicketId: string;
  calledNumber: string;
  previousNumber?: string;
  at: string;
}

/** Everything the serving console shows, delivered as one live view. */
export interface ConsoleView {
  counter: Counter;
  upNext: StaffTicketView[];
  waiting: { general: number; priority: number };
  /** Consecutive priority calls; at the limit the next call is general. */
  priorityStreak: number;
  priorityStreakLimit: number;
  serviceState: ServiceState;
  openCounters: number;
  speaker: SpeakerStatus;
  undo?: UndoableCall;
  /** The last services ended at this counter, newest first. */
  recent: ServiceRecord[];
  /** When the current service ends on its own (Settings → automatic end), if it does. */
  autoEndAt?: string;
  updatedAt: string;
}

export interface ServiceRecord {
  ticketId: string;
  number: string;
  studentName: string;
  outcome: 'served' | 'missed';
  calledAt?: string;
  endedAt: string;
  /** `auto`: ended by the time limit. Otherwise the staff member, or null when unknown (simulated). */
  endedBy: 'auto' | { id: string; name: string } | null;
}

export type QueueListKind = QueueKind | 'order';

export interface QueuePage {
  kind: QueueListKind;
  items: StaffTicketView[];
  /** Zero-based offset of the first item. */
  offset: number;
  total: number;
}

/* ---------- administrator ---------- */

/** List tabs. `to_review` is submitted (including students who responded); drafts never reach admins. */
export type AdminListStatus = 'to_review' | 'more_info' | 'approved' | 'rejected' | 'revoked' | 'all';

/** A list row. No description, impact or files: those are only on the review page. */
export interface ApplicationRow {
  id: string;
  studentName: string;
  matricNumber: string;
  category?: SupportCategory;
  status: ApplicationStatus;
  /** Latest submission or response. */
  submittedAt: string;
  /** The student answered a request for more information. */
  responded: boolean;
  evidenceCount: number;
}

export interface Paged<S extends string, T> {
  status: S;
  q: string;
  items: T[];
  offset: number;
  total: number;
  /** Counts per tab for the same search. */
  counts: Record<S, number>;
}

export type ApplicationPage = Paged<AdminListStatus, ApplicationRow>;

export interface AdminApplication extends Application {
  student: { name: string; matricNumber: string; email: string };
  /** The code issued from this application, if any. */
  code?: PriorityCode;
}

/** Code list tabs. `expiring` is active with ≤ `RULES.codeExpiringDays` left. */
export type CodeListStatus = 'active' | 'expiring' | 'expired' | 'revoked' | 'all';
export type CodeRowStatus = 'active' | 'expiring' | 'expired' | 'revoked';

export interface CodeRow {
  code: string;
  studentName: string;
  matricNumber: string;
  applicationId: string;
  category?: SupportCategory;
  issuedAt: string;
  validUntil: string | null;
  status: CodeRowStatus;
  lastUsedAt?: string;
  revokedReason?: string;
}

export type CodePage = Paged<CodeListStatus, CodeRow>;

/* ---------- student accounts ---------- */

/** New sign-ups wait for an administrator when `requireApproval` is on. Only `approved` can sign in. */
export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type AccountListStatus = AccountStatus | 'all';

export interface AccountRow {
  id: string;
  name: string;
  matricNumber: string;
  email: string;
  status: AccountStatus;
  createdAt: string;
  /** When the status last changed, and why (rejected, suspended). */
  decidedAt?: string;
  note?: string;
  /** Has a ticket in the queue right now. */
  inQueue: boolean;
}

export type AccountPage = Paged<AccountListStatus, AccountRow>;

/* ---------- cafeteria settings ---------- */

export interface CafeteriaSettings {
  /** Sign-ups need an administrator's approval before the student can sign in. */
  requireApproval: boolean;
  /** How long "Remember me" keeps a student signed in without opening the app. */
  rememberDays: number;
  /** Check-in: the student must be within `radiusMeters` of this point. */
  location: { lat: number; lng: number };
  radiusMeters: number;
  requireLocation: boolean;
  /** How often the check-in QR code changes. */
  qrRotateSeconds: number;
  /** End a service automatically after this many minutes; `null` means only the attendant ends it. */
  autoEndMinutes: number | null;
  version: number;
  updatedAt: string;
  updatedBy?: string;
}

export type SettingsPatch = Omit<CafeteriaSettings, 'version' | 'updatedAt' | 'updatedBy'>;
