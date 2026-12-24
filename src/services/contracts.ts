/**
 * The typed service layer. Components talk only to these interfaces, via
 * `useServices()`. The mock implementation lives in src/mocks; an HTTP one
 * replaces it by implementing the same interfaces against docs/api-contract.md.
 */
import type { CodeCheck } from '@/domain/priorityCode';
import type {
  AccountListStatus,
  AccountPage,
  AccountRow,
  CafeteriaSettings,
  SettingsPatch,
  AdminApplication,
  AdminListStatus,
  Announcement,
  Application,
  ApplicationPage,
  CodeListStatus,
  CodePage,
  ConsoleView,
  Counter,
  QueueListKind,
  QueuePage,
  SpeakerState,
  SpeakerStatus,
  ConnectionStatus,
  CurrentTicket,
  EvidenceFile,
  Me,
  PriorityCode,
  PublicService,
  QueueKind,
  Role,
  ServiceState,
  SupportCategory,
  Ticket,
} from '@/domain/types';

export type Unsubscribe = () => void;

export interface AuthService {
  me(): Promise<Me | null>;
  /**
   * `remember`: stay signed in until the app hasn't been opened for `rememberDays` (Settings);
   * otherwise for `RULES.sessionIdleHours`. Each visit restarts the count.
   */
  signIn(input: { identifier: string; password: string; remember: boolean }): Promise<Me>;
  register(input: {
    name: string;
    matricNumber: string;
    email: string;
    password: string;
  }): Promise<RegisterResult>;
  signOut(): Promise<void>;
  watchMe(listener: (me: Me | null) => void): Unsubscribe;
  /** Why this device was signed out without asking, for the sign-in page. Cleared by the next sign-in. */
  signOutNotice(): 'expired' | 'revoked' | null;
}

/**
 * `pending`: the account was created but can't sign in until an administrator approves it.
 * Sign-in for pending, rejected and suspended accounts fails with `account_pending`,
 * `account_rejected` or `account_suspended`.
 */
export type RegisterResult = { status: 'approved'; me: Me } | { status: 'pending' };

export interface QueueStatusService {
  getPublic(): Promise<PublicService>;
  watchPublic(listener: (service: PublicService) => void): Unsubscribe;
}

export interface TicketService {
  getCurrent(): Promise<CurrentTicket | null>;
  watchCurrent(listener: (current: CurrentTicket | null) => void): Unsubscribe;
  join(input: { queue: QueueKind; priorityCode?: string }): Promise<CurrentTicket>;
  leave(ticketId: string): Promise<Ticket>;
  /** Undo leaving, within the undo window. */
  restore(ticketId: string): Promise<CurrentTicket>;
  /** New ticket at the back of the same queue, after missed or cancelled. */
  rejoin(ticketId: string): Promise<CurrentTicket>;
  /** Clear a finished ticket from the student's view. */
  dismiss(ticketId: string): Promise<void>;
}

export interface DraftPatch {
  category?: SupportCategory;
  description?: string;
  impact?: string;
}

export interface ApplicationService {
  getMine(): Promise<Application | null>;
  watchMine(listener: (application: Application | null) => void): Unsubscribe;
  /** Create a draft, or return the editable one. */
  startDraft(): Promise<Application>;
  saveDraft(patch: DraftPatch): Promise<Application>;
  uploadEvidence(
    file: File,
    options: { onProgress: (fraction: number) => void; signal?: AbortSignal },
  ): Promise<EvidenceFile>;
  removeEvidence(fileId: string): Promise<void>;
  submit(input?: { response?: string }): Promise<Application>;
}

export interface PriorityCodeService {
  getMine(): Promise<PriorityCode | null>;
  validate(code: string): Promise<CodeCheck>;
}

export interface ConnectionService {
  watch(listener: (status: ConnectionStatus) => void): Unsubscribe;
}

/* ---------- staff ---------- */

export interface StaffAuthService {
  /** Attendants and administrators sign in with their staff email. */
  signIn(input: { email: string; password: string }): Promise<Me>;
}

export interface CounterService {
  list(): Promise<Counter[]>;
  watchList(listener: (counters: Counter[]) => void): Unsubscribe;
  /** Claim a counter for the signed-in attendant. Errors: `counter_taken`. */
  claim(counterId: string): Promise<Counter>;
  /** Hand a counter back. Errors: `counter_busy` while a student is called there. */
  release(counterId: string): Promise<void>;
  watchConsole(counterId: string, listener: (view: ConsoleView) => void): Unsubscribe;
  /**
   * Call the next student in calling order (the 2:1 rule is applied here, not by the client).
   * With `completeCurrent`, the current student is marked served first, in the same step.
   * Errors: `queue_paused`, `queues_empty`, `counter_not_open`, `counter_busy`.
   */
  /**
   * `expectCurrent`: the ticket id the client saw as current (`null` for none). If it has changed
   * (another tab or device acted first) the call fails with `invalid_state` and nothing happens.
   */
  callNext(counterId: string, options: { completeCurrent: boolean; expectCurrent?: string | null }): Promise<ConsoleView>;
  /** Undo the last "Served · call next" within `RULES.callNextUndoMs`. Errors: `undo_expired`. */
  undoCallNext(counterId: string): Promise<ConsoleView>;
  callAgain(counterId: string): Promise<ConsoleView>;
  served(counterId: string, options?: { expectCurrent?: string }): Promise<ConsoleView>;
  /** Errors: `too_early` before a second call or `RULES.missedAfterSeconds`. */
  missed(counterId: string, options?: { expectCurrent?: string }): Promise<ConsoleView>;
}

export interface StaffQueueService {
  watchPage(
    query: { kind: QueueListKind; offset: number; limit: number },
    listener: (page: QueuePage) => void,
  ): Unsubscribe;
}

export interface ServiceControlService {
  pause(): Promise<void>;
  resume(): Promise<void>;
  /** Stops new joins. Students already waiting are still served. */
  close(): Promise<void>;
  /** Reopen after closing. */
  open(): Promise<void>;
}

export interface DeviceService {
  watchSpeaker(listener: (status: SpeakerStatus) => void): Unsubscribe;
  testAnnouncement(counterId: string): Promise<Announcement>;
  /** Play a failed announcement again. Doesn't count as a call. Errors: `not_found`. */
  retryAnnouncement(announcementId: string): Promise<Announcement>;
}

/**
 * Administrator decisions. Each one sends the `version` the screen showed; if the application
 * changed since (another admin decided, or the student responded) it fails with `already_decided`
 * and nothing changes. Messages are student-facing and stored as written.
 */
export interface AdminApplicationService {
  watchList(
    query: { status: AdminListStatus; q: string; offset: number; limit: number },
    listener: (page: ApplicationPage) => void,
  ): Unsubscribe;
  /** Errors (via `onError`): `not_found`. */
  watch(id: string, listener: (app: AdminApplication) => void, onError?: (error: unknown) => void): Unsubscribe;
  /** A short-lived URL for one evidence file. Errors: `not_found` (file missing or unreadable). */
  evidenceUrl(applicationId: string, fileId: string): Promise<string>;
  /** `validUntil: null` means no end date. Returns the new code. */
  approve(id: string, input: { version: number; validUntil: string | null }): Promise<PriorityCode>;
  requestInfo(id: string, input: { version: number; message: string }): Promise<void>;
  reject(id: string, input: { version: number; reason: string; nextStep: string }): Promise<void>;
}

export interface AdminCodeService {
  watchList(
    query: { status: CodeListStatus; q: string; offset: number; limit: number },
    listener: (page: CodePage) => void,
  ): Unsubscribe;
  /**
   * Revokes an active code. A waiting priority ticket moves to the general queue at its
   * original join time. Errors: `not_found`, `invalid_state` (already revoked or expired).
   */
  revoke(code: string, input: { reason: string }): Promise<void>;
}

export interface AccountInput {
  name: string;
  matricNumber: string;
  email: string;
}

/**
 * Student accounts. Rejecting or suspending signs the student out everywhere and cancels any
 * waiting ticket. Errors: `not_found`, `matric_taken`, `email_taken`, `weak_password`,
 * `invalid_state` (e.g. approving an approved account), `student_at_counter` (being served now).
 */
export interface AdminAccountService {
  watchList(
    query: { status: AccountListStatus; q: string; offset: number; limit: number },
    listener: (page: AccountPage) => void,
  ): Unsubscribe;
  /** Created by an administrator, so already approved. */
  create(input: AccountInput & { password: string }): Promise<AccountRow>;
  update(id: string, input: AccountInput): Promise<AccountRow>;
  approve(id: string): Promise<void>;
  /** `note` (at least `RULES.minAdminMessage` characters) is kept on the account for administrators. */
  reject(id: string, input: { note: string }): Promise<void>;
  suspend(id: string, input: { note: string }): Promise<void>;
  /** Approve a rejected or suspended account again. */
  reinstate(id: string): Promise<void>;
  /** Permanent: the account, tickets, applications, codes and evidence files are deleted. */
  remove(id: string): Promise<void>;
}

export interface SettingsService {
  /** Anyone can read the settings (the check-in page needs the location). */
  watch(listener: (settings: CafeteriaSettings) => void): Unsubscribe;
  /** Admin only. Sends the `version` the screen showed; errors: `settings_changed`, `invalid_state` (bad values). */
  update(input: SettingsPatch & { version: number }): Promise<CafeteriaSettings>;
}

/* ---------- check-in ---------- */

export interface GeoReading {
  lat: number;
  lng: number;
  /** Metres. */
  accuracy: number;
}

/** What the cafeteria screen shows. `path` is what the QR code opens. */
export interface CheckInDisplay {
  code: string;
  path: string;
  /** When the code next changes. */
  changesAt: string;
  rotateSeconds: number;
}

export interface CheckInService {
  /** Attendant or admin: the current code, updated when it changes. Errors (via `onError`): `forbidden`. */
  watchDisplay(listener: (display: CheckInDisplay) => void, onError?: (error: unknown) => void): Unsubscribe;
  /**
   * No sign-in needed. Checks a scanned or typed code and returns a pass that stays good for
   * `RULES.scanPassMinutes`, so signing in first doesn't make the scan stale.
   * Errors: `checkin_code_expired`, `checkin_code_invalid`.
   */
  scan(code: string): Promise<{ pass: string; expiresAt: string }>;
  /**
   * Student: issue a ticket. Priority queue when the student holds a working priority code, otherwise
   * general. If they already have an active ticket, that one is returned.
   * `position` is required when Settings has `requireLocation`.
   * Errors: `checkin_pass_expired`, `location_required`, `location_too_far`, `location_inaccurate`,
   * `queue_closed`, `unauthorized`.
   */
  join(input: { pass: string; position: GeoReading | null }): Promise<CurrentTicket>;
}

/** The device's location. Errors: `location_denied`, `location_unavailable`. */
export interface LocationService {
  current(): Promise<GeoReading>;
}

/* ---------- development-only controls (mock implementation only) ---------- */

export type DevTicketState =
  | 'none'
  | 'waiting'
  | 'almost'
  | 'called'
  | 'called_again'
  | 'served'
  | 'missed'
  | 'cancelled_left'
  | 'cancelled_closed';

export type DevApplicationState =
  | 'none'
  | 'draft'
  | 'submitted'
  | 'more_info'
  | 'approved'
  | 'rejected'
  | 'revoked';

export type DevNetworkMode = 'normal' | 'slow' | 'flaky' | 'offline';
/** Where the mock says this device is. `real` asks the browser. */
export type DevLocationMode = 'cafeteria' | 'far' | 'vague' | 'denied' | 'real';
export type DevDataSize = 'empty' | 'normal' | 'busy';

export interface DevPersona {
  id: string;
  label: string;
  description: string;
  role: Role;
}

export interface DevSnapshot {
  personaId: string | null;
  serviceState: ServiceState;
  network: DevNetworkMode;
  dataSize: DevDataSize;
  clockSpeed: number;
  waiting: { general: number; priority: number };
  speaker: SpeakerState;
  location: DevLocationMode;
  /** This browser's sign-in ends then if the app isn't opened (ignores a per-tab persona). */
  sessionExpiresAt: string | null;
}

export interface DevControls {
  personas: readonly DevPersona[];
  snapshot(): DevSnapshot;
  watch(listener: (snapshot: DevSnapshot) => void): Unsubscribe;
  signInAs(personaId: string | null): void;
  /** Make this browser's sign-in look unused past its limit, to test expiry. */
  ageSession(): void;
  setTicketState(state: DevTicketState): void;
  setApplicationState(state: DevApplicationState): void;
  setServiceState(state: ServiceState): void;
  setNetwork(mode: DevNetworkMode): void;
  setLocation(mode: DevLocationMode): void;
  /** The code the cafeteria screen shows now (to open the check-in page as if scanned). */
  currentCheckInCode(): string;
  setDataSize(size: DevDataSize): void;
  setClockSpeed(speed: number): void;
  setSpeaker(state: SpeakerState): void;
  /** Another admin decides the given application now (approve), for conflict testing. */
  decideAsOtherAdmin(applicationId: string): void;
  reset(): void;
}

export interface Services {
  auth: AuthService;
  queue: QueueStatusService;
  tickets: TicketService;
  applications: ApplicationService;
  codes: PriorityCodeService;
  connection: ConnectionService;
  staffAuth: StaffAuthService;
  counters: CounterService;
  staffQueue: StaffQueueService;
  serviceControl: ServiceControlService;
  devices: DeviceService;
  adminApplications: AdminApplicationService;
  adminCodes: AdminCodeService;
  adminAccounts: AdminAccountService;
  settings: SettingsService;
  checkIn: CheckInService;
  location: LocationService;
  /** Present only in development builds. */
  dev?: DevControls;
}
