import type {
  Announcement,
  Application,
  PriorityCode,
  ServiceState,
  SpeakerState,
  Ticket,
} from '@/domain/types';
import type { DevDataSize, DevNetworkMode } from '@/services/contracts';

export interface StudentRecord {
  id: string;
  name: string;
  matricNumber: string;
  email: string;
  /** Mock only. Never store passwords like this outside a mock. */
  password: string;
}

export interface TicketRecord extends Ticket {
  studentId: string;
  studentName: string;
  aheadAtJoin: number;
  /** Hidden from the student's view once they dismiss a finished ticket. */
  dismissed?: boolean;
}

export interface StaffRecord {
  id: string;
  name: string;
  email: string;
  role: 'attendant' | 'admin';
  /** Mock only. */
  password: string;
}

export interface CounterRecord {
  id: string;
  label: string;
  open: boolean;
  /** Served by the simulator whenever no attendant has claimed it. */
  simulated: boolean;
  /** Staff id of the attendant who claimed it. The simulator leaves claimed counters alone. */
  claimedBy?: string;
  /** Last "Served · call next", kept so it can be undone. */
  lastCall?: {
    calledTicketId: string;
    previousTicketId?: string;
    previousStreak: number;
    at: number;
  };
  currentTicketId?: string;
  /** Epoch ms when the simulated service of the current ticket ends. */
  busyUntil?: number;
  /** Epoch ms before which the counter won't call. */
  idleUntil?: number;
}

export interface MockDb {
  schema: 3;
  version: number;
  /** Last issued daily ticket number. */
  sequence: number;
  service: {
    state: ServiceState;
    opensAt: string;
    closesAt: string;
    priorityStreak: number;
    durations: number[];
  };
  counters: CounterRecord[];
  students: StudentRecord[];
  staff: StaffRecord[];
  speaker: { state: SpeakerState; lastSeenAt: string; history: Announcement[] };
  tickets: TicketRecord[];
  applications: Application[];
  codes: PriorityCode[];
  /** Evidence file ids whose content can't be read (dev: "evidence failed to load"). */
  brokenEvidence: string[];
  dev: {
    network: DevNetworkMode;
    dataSize: DevDataSize;
    clockSpeed: number;
  };
}
