import { generatePriorityCode } from '@/domain/priorityCode';
import type { Application, PriorityCode, QueueKind } from '@/domain/types';
import { createId } from '@/lib/id';
import type { DevDataSize, DevPersona } from '@/services/contracts';
import type { MockDb, StaffRecord, StudentRecord, TicketRecord } from './db';

/** Test password for every seeded account. Mock data only. */
export const DEMO_PASSWORD = 'queue-demo-2026';

export const PERSONAS: readonly DevPersona[] = [
  { id: 'stu_ada', label: 'Ada Nwosu', description: 'General student, no application', role: 'student' },
  { id: 'stu_ibrahim', label: 'Ibrahim Bello', description: 'Approved priority code', role: 'student' },
  {
    id: 'stu_chidinma',
    label: 'Chidinma Oluwaseun-Adebayo Okonkwo-Eze',
    description: 'Long name, application needs more information',
    role: 'student',
  },
  { id: 'stf_okon', label: 'Emmanuel Okon', description: 'Attendant', role: 'attendant' },
  { id: 'stf_yusuf', label: 'Amina Yusuf', description: 'Attendant', role: 'attendant' },
  { id: 'adm_udo', label: 'Grace Udo', description: 'Administrator', role: 'admin' },
];

const STAFF: StaffRecord[] = [
  { id: 'stf_okon', name: 'Emmanuel Okon', email: 'e.okon@clifforduni.edu.ng', role: 'attendant', password: DEMO_PASSWORD },
  { id: 'stf_yusuf', name: 'Amina Yusuf', email: 'a.yusuf@clifforduni.edu.ng', role: 'attendant', password: DEMO_PASSWORD },
  { id: 'adm_udo', name: 'Grace Udo', email: 'g.udo@clifforduni.edu.ng', role: 'admin', password: DEMO_PASSWORD },
];

const STUDENTS: StudentRecord[] = [
  {
    id: 'stu_ada',
    name: 'Ada Nwosu',
    matricNumber: 'CU/22/CSC/0142',
    email: 'ada.nwosu@students.clifforduni.edu.ng',
    password: DEMO_PASSWORD,
  },
  {
    id: 'stu_ibrahim',
    name: 'Ibrahim Bello',
    matricNumber: 'CU/21/ACC/0388',
    email: 'ibrahim.bello@students.clifforduni.edu.ng',
    password: DEMO_PASSWORD,
  },
  {
    id: 'stu_chidinma',
    name: 'Chidinma Oluwaseun-Adebayo Okonkwo-Eze',
    matricNumber: 'CU/23/NUR/0019',
    email: 'chidinma.okonkwo-eze@students.clifforduni.edu.ng',
    password: DEMO_PASSWORD,
  },
];

const FIRST = [
  'Chinedu', 'Amaka', 'Tunde', 'Ngozi', 'Emeka', 'Fatima', 'Segun', 'Blessing', 'Uche', 'Halima',
  'Obinna', 'Funke', 'Kelechi', 'Zainab', 'Ifeanyi', 'Temitope', 'Nnamdi', 'Aisha', 'Chiamaka', 'Yusuf',
  'Ebuka', 'Folake', 'Somto', 'Hauwa', 'Kenechukwu', 'Bisola', 'Tobenna', 'Maryam', 'Ugochi', 'Daniel',
];
const LAST = [
  'Okafor', 'Adeyemi', 'Eze', 'Ibrahim', 'Okeke', 'Balogun', 'Nwankwo', 'Abubakar', 'Onyeka', 'Ogunleye',
  'Chukwu', 'Danjuma', 'Obi', 'Akinola', 'Nwosu', 'Lawal', 'Anyanwu', 'Bello', 'Iheanacho', 'Adebayo',
];

const SIZES: Record<DevDataSize, { general: number; priority: number }> = {
  empty: { general: 0, priority: 0 },
  normal: { general: 11, priority: 2 },
  busy: { general: 286, priority: 14 },
};

export function padNumber(n: number): string {
  return String(n % 1000).padStart(3, '0');
}

function todayAt(now: Date, hours: number, minutes: number): string {
  const d = new Date(now);
  d.setHours(hours, minutes, 0, 0);
  return d.toISOString();
}

function minutesAgo(now: Date, minutes: number): string {
  return new Date(now.getTime() - minutes * 60_000).toISOString();
}

function daysAgo(now: Date, days: number, hour = 10): string {
  const d = new Date(now.getTime() - days * 86_400_000);
  d.setHours(hour, 12, 0, 0);
  return d.toISOString();
}

/** End of the current semester: May 30 of the next spring. */
export function endOfSemester(now: Date): string {
  const year = now.getMonth() >= 5 ? now.getFullYear() + 1 : now.getFullYear();
  return new Date(year, 4, 30, 23, 59, 59).toISOString();
}

/** Synthetic waiting students, oldest first. */
export function syntheticWaiting(
  size: DevDataSize,
  now: Date,
  startSequence: number,
): { tickets: TicketRecord[]; sequence: number } {
  const { general, priority } = SIZES[size];
  const total = general + priority;
  const tickets: TicketRecord[] = [];
  let sequence = startSequence;
  // Spread joins over the last ~2 min per person (capped), so wait times look plausible.
  const spanMinutes = Math.min(90, Math.max(1, total * 0.6));
  const priorityEvery = priority > 0 ? Math.max(1, Math.floor(total / priority)) : Infinity;

  for (let i = 0; i < total; i += 1) {
    sequence += 1;
    const isPriority = i % priorityEvery === priorityEvery - 1 && tickets.filter((t) => t.queue === 'priority').length < priority;
    const queue: QueueKind = isPriority ? 'priority' : 'general';
    const name = `${FIRST[(i * 7) % FIRST.length]} ${LAST[(i * 11) % LAST.length]}`;
    tickets.push({
      id: createId('tkt'),
      number: padNumber(sequence),
      queue,
      status: 'waiting',
      joinedAt: minutesAgo(now, spanMinutes - (spanMinutes * i) / Math.max(1, total)),
      callCount: 0,
      version: 1,
      studentId: createId('syn'),
      studentName: name,
      aheadAtJoin: i,
    });
  }
  return { tickets, sequence };
}

function personaApplications(now: Date): { applications: Application[]; codes: PriorityCode[] } {
  const ibrahimApp: Application = {
    id: 'app_ibrahim',
    studentId: 'stu_ibrahim',
    status: 'approved',
    category: 'mobility',
    description:
      'I fractured my right ankle playing football in October and I am on crutches until at least March.',
    impact: 'Standing for more than ten minutes is painful, and the queue gets pushed around at lunch.',
    evidence: [
      {
        id: 'ev_ib1',
        name: 'Clifford-Health-Centre-letter.pdf',
        sizeBytes: 412_880,
        mime: 'application/pdf',
        uploadedAt: daysAgo(now, 40),
      },
    ],
    events: [
      { at: daysAgo(now, 40, 9), type: 'created', actor: 'student' },
      { at: daysAgo(now, 40, 10), type: 'submitted', actor: 'student' },
      { at: daysAgo(now, 39, 14), type: 'approved', actor: 'admin', actorName: 'Mrs. Grace Udo' },
    ],
    validUntil: endOfSemester(now),
    version: 3,
  };
  const ibrahimCode: PriorityCode = {
    code: '7K4M-29QX',
    studentId: 'stu_ibrahim',
    applicationId: 'app_ibrahim',
    issuedAt: daysAgo(now, 39, 14),
    validUntil: endOfSemester(now),
    status: 'active',
    lastUsedAt: daysAgo(now, 1, 13),
  };
  const chidinmaApp: Application = {
    id: 'app_chidinma',
    studentId: 'stu_chidinma',
    status: 'more_info',
    category: 'health',
    description:
      'I have sickle cell disease. Long periods of standing in the heat can bring on a crisis.',
    impact: 'At peak lunch I usually skip the meal rather than wait.',
    evidence: [
      {
        id: 'ev_ch1',
        name: 'IMG_20261214_093112.jpg',
        sizeBytes: 2_814_331,
        mime: 'image/jpeg',
        uploadedAt: daysAgo(now, 6),
      },
    ],
    events: [
      { at: daysAgo(now, 6, 9), type: 'created', actor: 'student' },
      { at: daysAgo(now, 6, 10), type: 'submitted', actor: 'student' },
      {
        at: daysAgo(now, 4, 15),
        type: 'info_requested',
        actor: 'admin',
        actorName: 'Mrs. Grace Udo',
        message: MESSAGES.moreInfo,
      },
    ],
    adminMessage: MESSAGES.moreInfo,
    version: 3,
  };
  return { applications: [ibrahimApp, chidinmaApp], codes: [ibrahimCode] };
}

/** Student-facing administrator messages used by seeds and dev controls. */
export const MESSAGES = {
  moreInfo:
    "Thank you for applying. The photo of your letter is cut off, so we can't see the date or the clinic's stamp. Please upload a clear photo or PDF that shows both, or a new letter from the University Health Centre.",
  rejected:
    'The letter you uploaded describes an injury from 2024 that has since healed, so it does not support priority access right now.',
  rejectedNextStep:
    'If your condition changes, you can apply again with a letter from a clinician dated within the last 3 months.',
  revoked:
    'Your priority access has ended because the recovery period in your letter has passed. Thank you for letting us know you are back on your feet.',
} as const;

export function seedDb(size: DevDataSize, now: Date = new Date()): MockDb {
  const servedToday = 30;
  const { tickets, sequence } = syntheticWaiting(size, now, servedToday);
  const { applications, codes } = personaApplications(now);
  return {
    schema: 2,
    version: 1,
    sequence,
    service: {
      state: 'open',
      opensAt: todayAt(now, 7, 30),
      closesAt: todayAt(now, 20, 0),
      priorityStreak: 0,
      durations: [52, 41, 38, 66, 45, 49, 37, 58, 44, 40, 61, 39, 47, 43, 55, 36, 50, 42, 46, 48],
    },
    counters: [
      { id: 'ctr_1', label: '1', open: true, simulated: true },
      { id: 'ctr_2', label: '2', open: true, simulated: true },
      { id: 'ctr_3', label: '3', open: false, simulated: false },
    ],
    students: STUDENTS.map((s) => ({ ...s })),
    staff: STAFF.map((s) => ({ ...s })),
    speaker: { state: 'online', lastSeenAt: now.toISOString(), history: [] },
    tickets,
    applications,
    codes,
    dev: { network: 'normal', dataSize: size, clockSpeed: 1 },
  };
}

/** Used when a dev control needs a fresh code for a persona. */
export function newCodeFor(studentId: string, applicationId: string, now: Date): PriorityCode {
  return {
    code: generatePriorityCode(),
    studentId,
    applicationId,
    issuedAt: now.toISOString(),
    validUntil: endOfSemester(now),
    status: 'active',
  };
}
