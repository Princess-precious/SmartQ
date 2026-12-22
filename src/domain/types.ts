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
