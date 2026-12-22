/**
 * The typed service layer. Components talk only to these interfaces, via
 * `useServices()`. The mock implementation lives in src/mocks; an HTTP one
 * replaces it by implementing the same interfaces against docs/api-contract.md.
 */
import type { CodeCheck } from '@/domain/priorityCode';
import type {
  Announcement,
  Application,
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
  signIn(input: { identifier: string; password: string }): Promise<Me>;
  register(input: {
    name: string;
    matricNumber: string;
    email: string;
    password: string;
  }): Promise<Me>;
  signOut(): Promise<void>;
  watchMe(listener: (me: Me | null) => void): Unsubscribe;
}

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
}

export interface DevControls {
  personas: readonly DevPersona[];
  snapshot(): DevSnapshot;
  watch(listener: (snapshot: DevSnapshot) => void): Unsubscribe;
  signInAs(personaId: string | null): void;
  setTicketState(state: DevTicketState): void;
  setApplicationState(state: DevApplicationState): void;
  setServiceState(state: ServiceState): void;
  setNetwork(mode: DevNetworkMode): void;
  setDataSize(size: DevDataSize): void;
  setClockSpeed(speed: number): void;
  setSpeaker(state: SpeakerState): void;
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
  /** Present only in development builds. */
  dev?: DevControls;
}
