/**
 * The typed service layer. Components talk only to these interfaces, via
 * `useServices()`. The mock implementation lives in src/mocks; an HTTP one
 * replaces it by implementing the same interfaces against docs/api-contract.md.
 */
import type { CodeCheck } from '@/domain/priorityCode';
import type {
  Application,
  ConnectionStatus,
  CurrentTicket,
  EvidenceFile,
  Me,
  PriorityCode,
  PublicService,
  QueueKind,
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
}

export interface DevSnapshot {
  personaId: string | null;
  serviceState: ServiceState;
  network: DevNetworkMode;
  dataSize: DevDataSize;
  clockSpeed: number;
  waiting: { general: number; priority: number };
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
  reset(): void;
}

export interface Services {
  auth: AuthService;
  queue: QueueStatusService;
  tickets: TicketService;
  applications: ApplicationService;
  codes: PriorityCodeService;
  connection: ConnectionService;
  /** Present only in development builds. */
  dev?: DevControls;
}
