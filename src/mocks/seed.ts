import { DEFAULT_SETTINGS } from '@/domain/settings';
import { endOfSemester, generatePriorityCode } from '@/domain/priorityCode';
import type { Application, ApplicationEvent, EvidenceFile, EvidenceMime, PriorityCode, QueueKind, SupportCategory } from '@/domain/types';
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
  { id: 'adm_okafor', label: 'Tolu Okafor', description: 'Second administrator', role: 'admin' },
];

const STAFF: StaffRecord[] = [
  { id: 'stf_okon', name: 'Emmanuel Okon', email: 'e.okon@clifforduni.edu.ng', role: 'attendant', password: DEMO_PASSWORD },
  { id: 'stf_yusuf', name: 'Amina Yusuf', email: 'a.yusuf@clifforduni.edu.ng', role: 'attendant', password: DEMO_PASSWORD },
  { id: 'adm_udo', name: 'Grace Udo', email: 'g.udo@clifforduni.edu.ng', role: 'admin', password: DEMO_PASSWORD },
  { id: 'adm_okafor', name: 'Tolu Okafor', email: 't.okafor@clifforduni.edu.ng', role: 'admin', password: DEMO_PASSWORD },
];

const STUDENTS: StudentRecord[] = [
  {
    id: 'stu_ada',
    name: 'Ada Nwosu',
    matricNumber: 'CU/22/CSC/0142',
    email: 'ada.nwosu@students.clifforduni.edu.ng',
    password: DEMO_PASSWORD,
    status: 'approved',
    createdAt: '2026-09-08T09:00:00.000Z',
  },
  {
    id: 'stu_ibrahim',
    name: 'Ibrahim Bello',
    matricNumber: 'CU/21/ACC/0388',
    email: 'ibrahim.bello@students.clifforduni.edu.ng',
    password: DEMO_PASSWORD,
    status: 'approved',
    createdAt: '2026-09-08T09:00:00.000Z',
  },
  {
    id: 'stu_chidinma',
    name: 'Chidinma Oluwaseun-Adebayo Okonkwo-Eze',
    matricNumber: 'CU/23/NUR/0019',
    email: 'chidinma.okonkwo-eze@students.clifforduni.edu.ng',
    password: DEMO_PASSWORD,
    status: 'approved',
    createdAt: '2026-09-08T09:00:00.000Z',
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

export { endOfSemester } from '@/domain/priorityCode';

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

/* ---------- applicants for the administrator screens ---------- */

const DEPTS = ['CSC', 'ACC', 'NUR', 'MCB', 'ECO', 'BCH', 'MAS', 'PHY'];

const STORIES: Record<SupportCategory, { description: string; impact: string }[]> = {
  health: [
    { description: 'I have sickle cell disease and long periods of standing in the heat can bring on a crisis.', impact: 'At peak lunch I often skip the meal rather than wait.' },
    { description: 'I have severe asthma that is triggered by crowded, warm spaces like the lunch queue.', impact: 'I have had two attacks in the queue this semester.' },
    { description: 'I am in my second trimester of pregnancy and get dizzy when standing for long.', impact: 'My doctor advised me not to stand for more than ten minutes.' },
    { description: 'I have type 1 diabetes and need to eat on time to avoid low blood sugar.', impact: 'Long waits after morning lectures have left me shaky and unwell.' },
  ],
  disability: [
    { description: 'I am visually impaired and find it hard to follow the queue and the counter screens.', impact: 'I rely on friends to tell me when it is my turn.' },
    { description: 'I am hard of hearing and cannot always hear numbers called over the speaker.', impact: 'I have missed my turn twice and had to rejoin.' },
  ],
  mobility: [
    { description: 'I fractured my left ankle and am on crutches for the next eight weeks.', impact: 'I cannot carry a tray and stand in line at the same time.' },
    { description: 'I had knee surgery in November and am still in physiotherapy.', impact: 'Standing for more than fifteen minutes causes swelling.' },
    { description: 'I use a wheelchair and the queue area is too narrow when it is busy.', impact: 'Other students have to move aside, which slows everyone down.' },
  ],
  other: [
    { description: 'I am recovering from a long illness and my energy is still very limited.', impact: 'By the time I reach the counter I am exhausted.' },
  ],
};

const FILE_NAMES: { name: string; mime: EvidenceMime; size: number }[] = [
  { name: 'Clifford-Health-Centre-letter.pdf', mime: 'application/pdf', size: 384_120 },
  { name: 'IMG_20261203_101544.jpg', mime: 'image/jpeg', size: 2_440_901 },
  { name: 'doctor-report.pdf', mime: 'application/pdf', size: 612_004 },
  { name: 'prescription.png', mime: 'image/png', size: 1_104_552 },
  { name: 'Hospital discharge summary.pdf', mime: 'application/pdf', size: 905_300 },
  { name: 'IMG_20261118_154210.jpg', mime: 'image/jpeg', size: 3_012_877 },
];

type Plan = { status: Exclude<Application['status'], 'draft'>; days: number; code?: 'active' | 'expiring' | 'expired' | 'open'; responded?: boolean };

/** 28 applications across every status, oldest submitted first, from synthetic students. */
const PLANS: Plan[] = [
  { status: 'submitted', days: 6 }, { status: 'submitted', days: 5 }, { status: 'submitted', days: 4, responded: true },
  { status: 'submitted', days: 3 }, { status: 'submitted', days: 3 }, { status: 'submitted', days: 2 },
  { status: 'submitted', days: 1, responded: true }, { status: 'submitted', days: 1 }, { status: 'submitted', days: 0 },
  { status: 'more_info', days: 9 }, { status: 'more_info', days: 7 }, { status: 'more_info', days: 4 }, { status: 'more_info', days: 2 },
  { status: 'approved', days: 80, code: 'active' }, { status: 'approved', days: 60, code: 'active' },
  { status: 'approved', days: 45, code: 'open' }, { status: 'approved', days: 30, code: 'active' },
  { status: 'approved', days: 20, code: 'active' }, { status: 'approved', days: 100, code: 'expiring' },
  { status: 'approved', days: 90, code: 'expiring' }, { status: 'approved', days: 140, code: 'expired' },
  { status: 'approved', days: 120, code: 'expired' },
  { status: 'rejected', days: 25 }, { status: 'rejected', days: 15 }, { status: 'rejected', days: 8 },
  { status: 'revoked', days: 70 }, { status: 'revoked', days: 50 }, { status: 'revoked', days: 35 },
];

const ADMIN = { actor: 'admin' as const, actorName: 'Grace Udo' };

export function applicantSeed(now: Date): {
  students: StudentRecord[];
  applications: Application[];
  codes: PriorityCode[];
  brokenEvidence: string[];
} {
  const students: StudentRecord[] = [];
  const applications: Application[] = [];
  const codes: PriorityCode[] = [];
  const categories: SupportCategory[] = ['health', 'mobility', 'health', 'disability', 'mobility', 'other'];
  PLANS.forEach((plan, i) => {
    const id = `stu_app${i}`;
    const first = FIRST[(i * 7 + 3) % FIRST.length];
    const last = LAST[(i * 5 + 2) % LAST.length];
    students.push({
      id,
      name: `${first} ${last}`,
      matricNumber: `CU/${21 + (i % 4)}/${DEPTS[i % DEPTS.length]}/${String(200 + i * 13).padStart(4, '0')}`,
      email: `${first?.toLowerCase()}.${last?.toLowerCase()}@students.clifforduni.edu.ng`,
      password: createId('nopass'),
      status: 'approved',
      createdAt: daysAgo(now, plan.days + 30, 10),
    });
    const category = categories[i % categories.length] ?? 'health';
    const stories = STORIES[category];
    const story = stories[i % stories.length] ?? STORIES.health[0]!;
    const submitted = daysAgo(now, plan.days, 9 + (i % 6));
    const evidence: EvidenceFile[] = Array.from({ length: 1 + (i % 3) }, (_, k) => {
      const f = FILE_NAMES[(i + k * 2) % FILE_NAMES.length]!;
      return { id: `ev_seed${i}_${k}`, name: f.name, sizeBytes: f.size, mime: f.mime, uploadedAt: submitted };
    });
    const events: ApplicationEvent[] = [
      { at: daysAgo(now, plan.days + 1, 20), type: 'created', actor: 'student' },
      { at: submitted, type: 'submitted', actor: 'student' },
    ];
    const app: Application = { id: `app_seed${i}`, studentId: id, status: plan.status, category, ...story, evidence, events, version: 2 };
    const decidedAt = daysAgo(now, Math.max(0, plan.days - 1), 15);
    if (plan.responded) {
      events.push({ at: daysAgo(now, plan.days + 2, 14), type: 'info_requested', ...ADMIN, message: MESSAGES.moreInfo });
      events.sort((a, b) => a.at.localeCompare(b.at));
      events.push({ at: daysAgo(now, Math.max(0, plan.days - 0), 18), type: 'responded', actor: 'student', message: 'I have uploaded a clearer photo that shows the stamp and the date.' });
      app.version = 4;
    }
    if (plan.status === 'more_info') {
      events.push({ at: decidedAt, type: 'info_requested', ...ADMIN, message: MESSAGES.moreInfo });
      app.adminMessage = MESSAGES.moreInfo;
      app.version = 3;
    }
    if (plan.status === 'rejected') {
      events.push({ at: decidedAt, type: 'rejected', ...ADMIN, message: MESSAGES.rejected });
      app.adminMessage = MESSAGES.rejected;
      app.nextStep = MESSAGES.rejectedNextStep;
      app.version = 3;
    }
    if (plan.status === 'approved' || plan.status === 'revoked') {
      events.push({ at: decidedAt, type: 'approved', ...ADMIN });
      const validUntil =
        plan.code === 'open' ? null
        : plan.code === 'expiring' ? new Date(now.getTime() + (3 + i % 8) * 86_400_000).toISOString()
        : plan.code === 'expired' ? new Date(now.getTime() - (5 + i) * 86_400_000).toISOString()
        : endOfSemester(now);
      app.validUntil = validUntil;
      app.version = 3;
      const code: PriorityCode = {
        code: generatePriorityCode(),
        studentId: id,
        applicationId: app.id,
        issuedAt: decidedAt,
        validUntil,
        status: 'active',
        ...(plan.code !== 'expired' ? { lastUsedAt: daysAgo(now, 1 + (i % 5), 13) } : {}),
      };
      if (plan.status === 'revoked') {
        const at = daysAgo(now, Math.max(0, plan.days - 20), 11);
        events.push({ at, type: 'revoked', ...ADMIN, message: MESSAGES.revoked });
        app.adminMessage = MESSAGES.revoked;
        app.version = 4;
        code.status = 'revoked';
        code.revokedReason = MESSAGES.revoked;
      }
      codes.push(code);
    }
    applications.push(app);
  });
  // One waiting application whose scan can't be opened, for the "failed to load" state.
  const broken = applications.find((a) => a.id === 'app_seed4');
  const brokenEvidence: string[] = [];
  if (broken) {
    const file: EvidenceFile = { id: 'ev_seed_broken', name: 'scan-0042.pdf', sizeBytes: 1_920_440, mime: 'application/pdf', uploadedAt: broken.events[1]!.at };
    broken.evidence.push(file);
    brokenEvidence.push(file.id);
  }
  return { students, applications, codes, brokenEvidence };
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

/** Sign-ups waiting for approval, plus one rejected and one suspended account. They can't sign in. */
export function accountSeed(now: Date): StudentRecord[] {
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();
  const base = (id: string, name: string, matricNumber: string, h: number): StudentRecord => ({
    id,
    name,
    matricNumber,
    email: `${name.toLowerCase().replace(/ /g, '.')}@students.clifforduni.edu.ng`,
    password: DEMO_PASSWORD,
    status: 'pending',
    createdAt: hoursAgo(h),
  });
  return [
    base('stu_new_kemi', 'Kemi Adeleke', 'CU/25/MCB/0031', 1),
    base('stu_new_musa', 'Musa Garba', 'CU/25/ECO/0117', 5),
    base('stu_new_nkem', 'Nkem Obiora', 'CU/24/LAW/0062', 26),
    base('stu_new_tari', 'Tari Ebiye', 'CU/25/CSC/0208', 50),
    {
      ...base('stu_rej_sam', 'Samuel Ade', 'CU/19/PHY/0004', 120),
      status: 'rejected',
      decidedAt: hoursAgo(96),
      decidedBy: 'adm_udo',
      note: 'This matric number belongs to a student who graduated in 2023. Visit Student Affairs if this is a mistake.',
    },
    {
      ...base('stu_sus_rita', 'Rita Okoro', 'CU/22/BCH/0150', 400),
      status: 'suspended',
      decidedAt: hoursAgo(30),
      decidedBy: 'adm_okafor',
      note: 'Suspended while we check reports of tickets being taken for other students. Visit the cafeteria office.',
    },
  ];
}

export function seedDb(size: DevDataSize, now: Date = new Date()): MockDb {
  const servedToday = 30;
  const { tickets, sequence } = syntheticWaiting(size, now, servedToday);
  const personas = personaApplications(now);
  const applicants = applicantSeed(now);
  return {
    schema: 4,
    version: 1,
    settings: { ...DEFAULT_SETTINGS, location: { ...DEFAULT_SETTINGS.location }, version: 1, updatedAt: now.toISOString() },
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
    students: [...STUDENTS.map((s) => ({ ...s })), ...applicants.students, ...accountSeed(now)],
    staff: STAFF.map((s) => ({ ...s })),
    speaker: { state: 'online', lastSeenAt: now.toISOString(), history: [] },
    tickets,
    applications: [...personas.applications, ...applicants.applications],
    codes: [...personas.codes, ...applicants.codes],
    brokenEvidence: applicants.brokenEvidence,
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
