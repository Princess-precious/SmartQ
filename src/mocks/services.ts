import { isEditableByStudent, canStartNewApplication, validateForSubmit } from '@/domain/application';
import { checkPriorityCode, normalizePriorityCode, type CodeCheck } from '@/domain/priorityCode';
import { canRejoin, isActive, transitionTicket } from '@/domain/ticket';
import { RULES } from '@/domain/rules';
import type {
  Application,
  CurrentTicket,
  QueueKind,
  EvidenceFile,
  EvidenceMime,
  Me,
  PriorityCode,
} from '@/domain/types';
import { createId } from '@/lib/id';
import { initials } from '@/lib/format';
import type {
  CheckInDisplay,
  CheckInService,
  GeoReading,
  LocationService,
  AdminAccountService,
  SettingsService,
  AdminApplicationService,
  AdminCodeService,
  ApplicationService,
  AuthService,
  CounterService,
  DeviceService,
  ServiceControlService,
  StaffAuthService,
  StaffQueueService,
  PriorityCodeService,
  QueueStatusService,
  Services,
  TicketService,
} from '@/services/contracts';
import { isServiceError, ServiceError, type ServiceErrorCode } from '@/services/errors';
import type { MockDb, StudentRecord, TicketRecord } from './db';
import { accountPage, accountRow, cleanInput, decideAccount, removeAccount } from './accounts';
import { validateSettings } from '@/domain/settings';
import { checkCheckInCode, checkInCode, checkInWindow, checkLocation, signature } from '@/domain/checkin';
import { CHECKIN_SECRET } from './checkin';
import {
  announce,
  callAgain,
  callNext,
  claimCounter,
  consoleView,
  counterView,
  markMissed,
  markServed,
  queuePage,
  releaseCounter,
  retryAnnouncement,
  undoCallNext,
} from './counters';
import { createDevControls } from './dev';
import { Feed } from './feed';
import {
  adminApplication,
  applicationPage,
  approveApplication,
  codePage,
  rejectApplication,
  requestInfo,
  revokeCode,
} from './admin';
import { deleteFile, loadFile, sampleFor, saveFile } from './files';
import { Connection, roundTrip, sleep, uploadRate } from './network';
import { aheadForNewcomer, currentTicketFor, latestTicketFor, publicService } from './selectors';
import { clearSession, onSessionChange, sessionUserId, setSession, signOutNotice, touchSession } from './session';
import { issueTicket } from './simulate';
import { startSimulator } from './simulator';
import { MockStore } from './store';

const ACCEPTED: readonly EvidenceMime[] = ['application/pdf', 'image/jpeg', 'image/png'];

const CODE_ERRORS: Record<Exclude<CodeCheck, { ok: true }>['reason'], ServiceErrorCode> = {
  malformed: 'code_malformed',
  not_found: 'code_not_found',
  not_yours: 'code_not_yours',
  revoked: 'code_revoked',
  expired: 'code_expired',
};

function meFrom(db: MockDb, id: string | null): Me | null {
  const staff = id ? db.staff.find((s) => s.id === id) : undefined;
  if (staff) {
    return { id: staff.id, role: staff.role, name: staff.name, initials: initials(staff.name), email: staff.email };
  }
  // Only approved accounts are signed in; rejecting, suspending or deleting signs the student out.
  const student = id ? db.students.find((s) => s.id === id && s.status === 'approved') : undefined;
  if (!student) return null;
  return {
    id: student.id,
    role: 'student',
    name: student.name,
    initials: initials(student.name),
    matricNumber: student.matricNumber,
    email: student.email,
  };
}

export function latestApplication(db: MockDb, studentId: string): Application | undefined {
  return db.applications.filter((a) => a.studentId === studentId).at(-1);
}

export function latestCode(db: MockDb, studentId: string): PriorityCode | undefined {
  return db.codes.filter((c) => c.studentId === studentId).at(-1);
}

function findCode(db: MockDb, input: string): PriorityCode | undefined {
  const code = normalizePriorityCode(input);
  return db.codes.find((c) => c.code === code);
}

export function createMockServices(options: { dev: boolean }): Services {
  const store = new MockStore();
  const connection = new Connection(store);
  const feed = new Feed(store, connection);
  if (typeof window !== 'undefined') startSimulator(store);

  const requireStudent = (): string => {
    const id = sessionUserId();
    if (!id || !store.get().students.some((s) => s.id === id && s.status === 'approved')) throw new ServiceError('unauthorized');
    return id;
  };

  const ownTicket = (db: MockDb, studentId: string, ticketId: string): TicketRecord => {
    const ticket = db.tickets.find((t) => t.id === ticketId && t.studentId === studentId);
    if (!ticket) throw new ServiceError('not_found');
    return ticket;
  };

  const assertCode = (db: MockDb, studentId: string, input: string, now: Date): PriorityCode => {
    const record = findCode(db, input);
    const check = checkPriorityCode(input, record, studentId, now);
    if (!check.ok) throw new ServiceError(CODE_ERRORS[check.reason]);
    return record as PriorityCode;
  };

  /**
   * A suspended, rejected or deleted student's sign-in ends for good (as a server would revoke the token),
   * so approving the account again doesn't sign that device back in.
   */
  const dropRevokedSession = () => {
    const id = sessionUserId();
    if (!id) return;
    const db = store.get();
    if (db.staff.some((x) => x.id === id)) {
      touchSession(db.settings.rememberDays);
      return;
    }
    if (!db.students.some((x) => x.id === id && x.status === 'approved')) clearSession('revoked');
    else touchSession(db.settings.rememberDays);
  };

  /** Issue a ticket for a student with no active one. Errors: `queue_closed`, `already_in_queue`. */
  const issueFor = (studentId: string, kind: QueueKind, code: PriorityCode | undefined, now: Date): CurrentTicket => {
    const db = store.get();
    if (db.service.state === 'closed') throw new ServiceError('queue_closed');
    const latest = latestTicketFor(db, studentId);
    if (latest && isActive(latest)) throw new ServiceError('already_in_queue');
    const student = db.students.find((s) => s.id === studentId);
    store.update((draft) => {
      draft.tickets.forEach((t) => {
        if (t.studentId === studentId) t.dismissed = true;
      });
      issueTicket(
        draft,
        { queue: kind, studentId, studentName: student?.name ?? 'Student', aheadAtJoin: aheadForNewcomer(draft, kind) },
        now,
      );
      const usedCode = code && draft.codes.find((c) => c.code === code.code);
      if (usedCode) usedCode.lastUsedAt = now.toISOString();
    });
    return currentTicketFor(store.get(), studentId, now) as CurrentTicket;
  };

  const auth: AuthService = {
    async me() {
      await roundTrip(store);
      dropRevokedSession();
      return meFrom(store.get(), sessionUserId());
    },
    async signIn({ identifier, password, remember }) {
      await roundTrip(store);
      const key = identifier.trim().toLowerCase();
      const student = store
        .get()
        .students.find((s) => s.matricNumber.toLowerCase() === key || s.email.toLowerCase() === key);
      if (!student || student.password !== password) throw new ServiceError('invalid_credentials');
      // Checked after the password, so the status of an account isn't revealed to someone guessing.
      if (student.status !== 'approved') throw new ServiceError(`account_${student.status}`);
      setSession(student.id, 'browser', { remember, days: store.get().settings.rememberDays });
      return meFrom(store.get(), student.id) as Me;
    },
    async register({ name, matricNumber, email, password }) {
      await roundTrip(store);
      if (password.length < 8) throw new ServiceError('weak_password');
      const db = store.get();
      if (db.students.some((s) => s.matricNumber.toLowerCase() === matricNumber.trim().toLowerCase())) {
        throw new ServiceError('matric_taken');
      }
      if (db.students.some((s) => s.email.toLowerCase() === email.trim().toLowerCase())) {
        throw new ServiceError('email_taken');
      }
      const id = createId('stu');
      const pending = db.settings.requireApproval;
      store.update((draft) => {
        draft.students.push({
          id,
          name: name.trim(),
          matricNumber: matricNumber.trim().toUpperCase(),
          email: email.trim().toLowerCase(),
          password,
          status: pending ? 'pending' : 'approved',
          createdAt: new Date().toISOString(),
        });
      });
      if (pending) return { status: 'pending' };
      setSession(id, 'browser', { remember: true, days: store.get().settings.rememberDays });
      return { status: 'approved', me: meFrom(store.get(), id) as Me };
    },
    async signOut() {
      await roundTrip(store);
      clearSession();
    },
    signOutNotice,
    watchMe(listener) {
      // Also follows the data, so suspending or deleting an account signs that student out in every tab.
      let last: string | undefined;
      const emit = () => {
        dropRevokedSession();
        const me = meFrom(store.get(), sessionUserId());
        const key = JSON.stringify(me);
        if (key === last) return;
        last = key;
        listener(me);
      };
      const stops = [onSessionChange(emit), store.subscribe(emit)];
      queueMicrotask(emit);
      return () => stops.forEach((stop) => stop());
    },
  };

  const queue: QueueStatusService = {
    async getPublic() {
      await roundTrip(store);
      return publicService(store.get(), new Date());
    },
    watchPublic(listener) {
      return feed.watch((db, now) => publicService(db, now), listener);
    },
  };

  const tickets: TicketService = {
    async getCurrent() {
      await roundTrip(store);
      const id = requireStudent();
      return currentTicketFor(store.get(), id, new Date());
    },
    watchCurrent(listener) {
      return feed.watch((db, now) => {
        const id = sessionUserId();
        return id ? currentTicketFor(db, id, now) : null;
      }, listener);
    },
    async join({ queue: kind, priorityCode }) {
      await roundTrip(store);
      const studentId = requireStudent();
      const now = new Date();
      const code = kind === 'priority' ? assertCode(store.get(), studentId, priorityCode ?? '', now) : undefined;
      return issueFor(studentId, kind, code, now);
    },
    async leave(ticketId) {
      await roundTrip(store);
      const studentId = requireStudent();
      const now = new Date();
      let result: TicketRecord | undefined;
      store.update((draft) => {
        const ticket = ownTicket(draft, studentId, ticketId);
        result = { ...ticket, ...transitionTicket(ticket, { type: 'cancel', reason: 'student_left' }, now) };
        Object.assign(ticket, result);
      });
      return currentTicketFor(store.get(), studentId, now)?.ticket ?? (result as TicketRecord);
    },
    async restore(ticketId) {
      await roundTrip(store);
      const studentId = requireStudent();
      const now = new Date();
      store.update((draft) => {
        const ticket = ownTicket(draft, studentId, ticketId);
        try {
          Object.assign(ticket, transitionTicket(ticket, { type: 'restore' }, now));
        } catch {
          throw new ServiceError('invalid_state');
        }
      });
      return currentTicketFor(store.get(), studentId, now) as NonNullable<ReturnType<typeof currentTicketFor>>;
    },
    async rejoin(ticketId) {
      await roundTrip(store);
      const studentId = requireStudent();
      const now = new Date();
      const db = store.get();
      const previous = ownTicket(db, studentId, ticketId);
      if (!canRejoin(previous)) throw new ServiceError('invalid_state');
      if (db.service.state === 'closed') throw new ServiceError('queue_closed');
      if (previous.queue === 'priority') {
        const code = latestCode(db, studentId);
        assertCode(db, studentId, code?.code ?? '', now);
      }
      store.update((draft) => {
        draft.tickets.forEach((t) => {
          if (t.studentId === studentId) t.dismissed = true;
        });
        issueTicket(
          draft,
          {
            queue: previous.queue,
            studentId,
            studentName: previous.studentName,
            aheadAtJoin: aheadForNewcomer(draft, previous.queue),
          },
          now,
        );
      });
      return currentTicketFor(store.get(), studentId, now) as NonNullable<ReturnType<typeof currentTicketFor>>;
    },
    async dismiss(ticketId) {
      await roundTrip(store);
      const studentId = requireStudent();
      store.update((draft) => {
        const ticket = ownTicket(draft, studentId, ticketId);
        if (isActive(ticket)) throw new ServiceError('invalid_state');
        ticket.dismissed = true;
      });
    },
  };

  const editable = (db: MockDb, studentId: string): Application => {
    const app = latestApplication(db, studentId);
    if (!app || !isEditableByStudent(app.status)) throw new ServiceError('invalid_state');
    return app;
  };

  const applications: ApplicationService = {
    async getMine() {
      await roundTrip(store);
      return latestApplication(store.get(), requireStudent()) ?? null;
    },
    watchMine(listener) {
      return feed.watch((db) => {
        const id = sessionUserId();
        return (id && latestApplication(db, id)) || null;
      }, listener);
    },
    async startDraft() {
      await roundTrip(store);
      const studentId = requireStudent();
      const current = latestApplication(store.get(), studentId);
      if (current && isEditableByStudent(current.status)) return current;
      if (!canStartNewApplication(current)) throw new ServiceError('invalid_state');
      const draftApp: Application = {
        id: createId('app'),
        studentId,
        status: 'draft',
        evidence: [],
        events: [{ at: new Date().toISOString(), type: 'created', actor: 'student' }],
        version: 1,
      };
      store.update((db) => {
        db.applications.push(draftApp);
      });
      return draftApp;
    },
    async saveDraft(patch) {
      await roundTrip(store);
      const studentId = requireStudent();
      store.update((db) => {
        const app = editable(db, studentId);
        Object.assign(app, patch, { version: app.version + 1 });
      });
      return latestApplication(store.get(), studentId) as Application;
    },
    async uploadEvidence(file, { onProgress, signal }) {
      const studentId = requireStudent();
      const app = editable(store.get(), studentId);
      if (!ACCEPTED.includes(file.type as EvidenceMime)) throw new ServiceError('file_type');
      if (file.size > RULES.maxEvidenceBytes) throw new ServiceError('file_too_large');
      if (app.evidence.length >= RULES.maxEvidenceFiles) throw new ServiceError('too_many_files');

      const totalMs = Math.min(8000, 400 + (file.size / uploadRate(store)) * 1000);
      const failAt = store.get().dev.network === 'flaky' && Math.random() < 0.3 ? 0.4 + Math.random() * 0.4 : 2;
      const started = Date.now();
      onProgress(0);
      for (;;) {
        if (signal?.aborted) throw new DOMException('Upload cancelled', 'AbortError');
        if (store.get().dev.network === 'offline') throw new ServiceError('network_offline');
        const fraction = Math.min(1, (Date.now() - started) / totalMs);
        if (fraction >= failAt) throw new ServiceError('upload_failed');
        onProgress(fraction);
        if (fraction >= 1) break;
        await sleep(120);
      }
      const evidence: EvidenceFile = {
        id: createId('ev'),
        name: file.name,
        sizeBytes: file.size,
        mime: file.type as EvidenceMime,
        uploadedAt: new Date().toISOString(),
      };
      store.update((db) => {
        const target = editable(db, studentId);
        target.evidence.push(evidence);
        target.version += 1;
      });
      await saveFile(evidence.id, file);
      return evidence;
    },
    async removeEvidence(fileId) {
      await roundTrip(store);
      const studentId = requireStudent();
      store.update((db) => {
        const app = editable(db, studentId);
        app.evidence = app.evidence.filter((f) => f.id !== fileId);
        app.version += 1;
      });
      void deleteFile(fileId);
    },
    async submit(input) {
      await roundTrip(store);
      const studentId = requireStudent();
      const app = editable(store.get(), studentId);
      if (validateForSubmit(app).length > 0) throw new ServiceError('application_incomplete');
      const now = new Date().toISOString();
      store.update((db) => {
        const target = editable(db, studentId);
        const responding = target.status === 'more_info';
        target.events.push(
          responding
            ? { at: now, type: 'responded', actor: 'student', message: input?.response?.trim() || undefined }
            : { at: now, type: 'submitted', actor: 'student' },
        );
        target.status = 'submitted';
        target.version += 1;
      });
      return latestApplication(store.get(), studentId) as Application;
    },
  };

  const codes: PriorityCodeService = {
    async getMine() {
      await roundTrip(store);
      return latestCode(store.get(), requireStudent()) ?? null;
    },
    async validate(input) {
      await roundTrip(store);
      const studentId = requireStudent();
      return checkPriorityCode(input, findCode(store.get(), input), studentId, new Date());
    },
  };

  const requireStaff = (roles: readonly ('attendant' | 'admin')[]): string => {
    const id = sessionUserId();
    if (!id) throw new ServiceError('unauthorized');
    const staff = store.get().staff.find((s) => s.id === id);
    if (!staff || !roles.includes(staff.role)) throw new ServiceError('forbidden');
    return id;
  };
  const attendantOnly = ['attendant'] as const;
  const anyStaff = ['attendant', 'admin'] as const;

  const staffAuth: StaffAuthService = {
    async signIn({ email, password }) {
      await roundTrip(store);
      const key = email.trim().toLowerCase();
      const staff = store.get().staff.find((s) => s.email.toLowerCase() === key);
      if (!staff || staff.password !== password) throw new ServiceError('invalid_credentials');
      // Staff devices stay signed in like a remembered student (counter tablets).
      setSession(staff.id, 'browser', { remember: true, days: store.get().settings.rememberDays });
      return meFrom(store.get(), staff.id) as Me;
    },
  };

  /** Run a counter action as the signed-in attendant and return the fresh console view. */
  const act = async (
    counterId: string,
    change: (db: MockDb, staffId: string, now: Date) => void,
  ) => {
    await roundTrip(store);
    const staffId = requireStaff(attendantOnly);
    const now = new Date();
    store.update((db) => change(db, staffId, now));
    return consoleView(store.get(), counterId, now);
  };

  const counters: CounterService = {
    async list() {
      await roundTrip(store);
      requireStaff(anyStaff);
      const db = store.get();
      return db.counters.map((c) => counterView(db, c));
    },
    watchList(listener) {
      return feed.watch((db) => db.counters.map((c) => counterView(db, c)), listener);
    },
    async claim(counterId) {
      await roundTrip(store);
      const staffId = requireStaff(attendantOnly);
      store.update((db) => claimCounter(db, counterId, staffId));
      const db = store.get();
      return counterView(db, db.counters.find((c) => c.id === counterId) as NonNullable<MockDb['counters'][number]>);
    },
    async release(counterId) {
      await roundTrip(store);
      const staffId = requireStaff(attendantOnly);
      store.update((db) => releaseCounter(db, counterId, staffId));
    },
    watchConsole(counterId, listener) {
      return feed.watch((db, now) => consoleView(db, counterId, now), listener);
    },
    callNext: (id, { completeCurrent, expectCurrent }) =>
      act(id, (db, staffId, now) => callNext(db, id, staffId, completeCurrent, now, expectCurrent)),
    undoCallNext: (id) => act(id, (db, staffId, now) => undoCallNext(db, id, staffId, now)),
    callAgain: (id) => act(id, (db, staffId, now) => callAgain(db, id, staffId, now)),
    served: (id, options) => act(id, (db, staffId, now) => markServed(db, id, staffId, now, options?.expectCurrent)),
    missed: (id, options) => act(id, (db, staffId, now) => markMissed(db, id, staffId, now, options?.expectCurrent)),
  };

  const staffQueue: StaffQueueService = {
    watchPage({ kind, offset, limit }, listener) {
      return feed.watch((db) => queuePage(db, kind, offset, limit), listener);
    },
  };

  const setServiceState = async (state: MockDb['service']['state'], allowedFrom: readonly MockDb['service']['state'][]) => {
    await roundTrip(store);
    requireStaff(anyStaff);
    store.update((db) => {
      if (!allowedFrom.includes(db.service.state)) throw new ServiceError('invalid_state');
      db.service.state = state;
    });
  };

  const serviceControl: ServiceControlService = {
    pause: () => setServiceState('paused', ['open']),
    resume: () => setServiceState('open', ['paused']),
    close: () => setServiceState('closed', ['open', 'paused']),
    open: () => setServiceState('open', ['closed']),
  };

  const devices: DeviceService = {
    watchSpeaker(listener) {
      return feed.watch((db) => ({ ...db.speaker }), listener);
    },
    async testAnnouncement(counterId) {
      await roundTrip(store);
      // Admins can watch the speaker but not use it.
      requireStaff(attendantOnly);
      const now = new Date();
      let result: ReturnType<typeof announce> | undefined;
      store.update((db) => {
        const counter = db.counters.find((c) => c.id === counterId);
        if (!counter) throw new ServiceError('not_found');
        result = announce(db, counter, '', 'test', now);
      });
      return result as ReturnType<typeof announce>;
    },
    async retryAnnouncement(id) {
      await roundTrip(store);
      requireStaff(attendantOnly);
      const now = new Date();
      let result: ReturnType<typeof announce> | undefined;
      store.update((db) => {
        result = retryAnnouncement(db, id, now);
      });
      return result as ReturnType<typeof announce>;
    },
  };

  const adminOnly = ['admin'] as const;
  const PAGE_MAX = 100;
  const isAdmin = () => store.get().staff.some((s) => s.id === sessionUserId() && s.role === 'admin');

  /** Run one admin change against the store; a throw leaves the data untouched. */
  async function decide<T>(change: (db: MockDb, staffId: string, now: Date) => T): Promise<T> {
    await roundTrip(store);
    const staffId = requireStaff(adminOnly);
    const now = new Date();
    let result: T | undefined;
    store.update((db) => {
      result = change(db, staffId, now);
    });
    return result as T;
  }

  const adminApplications: AdminApplicationService = {
    watchList({ status, q, offset, limit }, listener) {
      return feed.watch(
        (db) => applicationPage(isAdmin() ? db : { ...db, applications: [] }, { status, q, offset, limit: Math.min(limit, PAGE_MAX) }),
        listener,
      );
    },
    watch(id, listener, onError) {
      return feed.watch(
        (db) => {
          try {
            requireStaff(adminOnly);
            return { app: adminApplication(db, id), error: undefined };
          } catch (error) {
            return { app: undefined, error: isServiceError(error) ? error.code : ('server_error' as ServiceErrorCode) };
          }
        },
        (value) => {
          if (value.app) listener(value.app);
          else onError?.(new ServiceError(value.error ?? 'server_error'));
        },
      );
    },
    async evidenceUrl(applicationId, fileId) {
      await roundTrip(store);
      requireStaff(adminOnly);
      const db = store.get();
      const file = adminApplication(db, applicationId).evidence.find((f) => f.id === fileId);
      if (!file || db.brokenEvidence.includes(fileId)) throw new ServiceError('not_found');
      const blob = (await loadFile(fileId)) ?? (await sampleFor(file));
      return URL.createObjectURL(blob);
    },
    approve: (id, input) => decide((db, staffId, now) => approveApplication(db, id, staffId, input, now)),
    requestInfo: (id, input) => decide((db, staffId, now) => requestInfo(db, id, staffId, input, now)),
    reject: (id, input) => decide((db, staffId, now) => rejectApplication(db, id, staffId, input, now)),
  };

  const adminCodes: AdminCodeService = {
    watchList({ status, q, offset, limit }, listener) {
      return feed.watch(
        (db, now) => codePage(isAdmin() ? db : { ...db, codes: [] }, { status, q, offset, limit: Math.min(limit, PAGE_MAX) }, now),
        listener,
      );
    },
    revoke: (code, input) => decide((db, staffId, now) => revokeCode(db, code, staffId, input, now)),
  };

  const adminAccounts: AdminAccountService = {
    watchList({ status, q, offset, limit }, listener) {
      return feed.watch(
        (db) => accountPage(isAdmin() ? db : { ...db, students: [] }, { status, q, offset, limit: Math.min(limit, PAGE_MAX) }),
        listener,
      );
    },
    async create({ password, ...input }) {
      if (password.length < 8) {
        await roundTrip(store);
        throw new ServiceError('weak_password');
      }
      return decide((db, staffId, now) => {
        const clean = cleanInput(db, input);
        const record: StudentRecord = {
          id: createId('stu'),
          ...clean,
          password,
          status: 'approved',
          createdAt: now.toISOString(),
          decidedAt: now.toISOString(),
          decidedBy: staffId,
        };
        db.students.push(record);
        return accountRow(db, record);
      });
    },
    update: (id, input) =>
      decide((db) => {
        const target = db.students.find((s) => s.id === id);
        if (!target) throw new ServiceError('not_found');
        Object.assign(target, cleanInput(db, input, id));
        for (const t of db.tickets) if (t.studentId === id) t.studentName = target.name;
        return accountRow(db, target);
      }),
    approve: (id) => decide((db, staffId, now) => decideAccount(db, id, 'approve', staffId, now)),
    reject: (id, { note }) => decide((db, staffId, now) => decideAccount(db, id, 'reject', staffId, now, note)),
    suspend: (id, { note }) => decide((db, staffId, now) => decideAccount(db, id, 'suspend', staffId, now, note)),
    reinstate: (id) => decide((db, staffId, now) => decideAccount(db, id, 'reinstate', staffId, now)),
    async remove(id) {
      const files = await decide((db, _staffId, now) => removeAccount(db, id, now));
      await Promise.all(files.map((f) => deleteFile(f)));
    },
  };

  const settings: SettingsService = {
    watch(listener) {
      return feed.watch((db) => db.settings, listener);
    },
    update: ({ version, ...patch }) =>
      decide((db, staffId, now) => {
        if (db.settings.version !== version) throw new ServiceError('settings_changed');
        if (Object.keys(validateSettings(patch)).length > 0) throw new ServiceError('invalid_state', 'bad settings');
        db.settings = { ...patch, location: { ...patch.location }, version: version + 1, updatedAt: now.toISOString(), updatedBy: staffId };
        return db.settings;
      }),
  };

  const display = (db: MockDb, nowMs: number): CheckInDisplay => {
    const seconds = db.settings.qrRotateSeconds;
    const window = checkInWindow(nowMs, seconds);
    const code = checkInCode(CHECKIN_SECRET, window);
    return {
      code,
      path: `/check-in?code=${code}`,
      changesAt: new Date((window + 1) * seconds * 1000).toISOString(),
      rotateSeconds: seconds,
    };
  };

  const checkIn: CheckInService = {
    watchDisplay(listener, onError) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let last = '';
      const tick = () => {
        clearTimeout(timer);
        try {
          requireStaff(anyStaff);
        } catch (error) {
          onError?.(error);
          return;
        }
        const now = Date.now();
        const value = display(store.get(), now);
        if (value.code + value.changesAt !== last) {
          last = value.code + value.changesAt;
          listener(value);
        }
        timer = setTimeout(tick, Math.max(200, new Date(value.changesAt).getTime() - now + 50));
      };
      const stops = [store.subscribe(tick), onSessionChange(tick)];
      queueMicrotask(tick);
      return () => {
        clearTimeout(timer);
        stops.forEach((stop) => stop());
      };
    },
    async scan(input) {
      await roundTrip(store);
      const now = Date.now();
      const result = checkCheckInCode(input, CHECKIN_SECRET, now, store.get().settings.qrRotateSeconds);
      if (result === 'expired') throw new ServiceError('checkin_code_expired');
      if (result === 'invalid') throw new ServiceError('checkin_code_invalid');
      return {
        pass: `${now}.${signature(CHECKIN_SECRET, `pass:${now}`, 10)}`,
        expiresAt: new Date(now + RULES.scanPassMinutes * 60_000).toISOString(),
      };
    },
    async join({ pass, position }) {
      await roundTrip(store);
      const studentId = requireStudent();
      const now = new Date();
      const [issued, sig] = pass.split('.');
      const issuedAt = Number(issued);
      if (
        !Number.isFinite(issuedAt) ||
        sig !== signature(CHECKIN_SECRET, `pass:${issuedAt}`, 10) ||
        now.getTime() - issuedAt > RULES.scanPassMinutes * 60_000
      ) {
        throw new ServiceError('checkin_pass_expired');
      }
      const db = store.get();
      const current = currentTicketFor(db, studentId, now);
      if (current && isActive(current.ticket)) return current;
      const { settings } = db;
      if (settings.requireLocation) {
        if (!position) throw new ServiceError('location_required');
        const check = checkLocation(position, settings.location, settings.radiusMeters);
        if (!check.ok) throw new ServiceError(check.reason === 'too_far' ? 'location_too_far' : 'location_inaccurate');
      }
      // A working priority code puts the student in the priority queue.
      const mine = latestCode(db, studentId);
      const usable = mine && checkPriorityCode(mine.code, mine, studentId, now).ok ? mine : undefined;
      return issueFor(studentId, usable ? 'priority' : 'general', usable, now);
    },
  };

  const location: LocationService = {
    async current() {
      const mode = store.get().dev.location ?? 'cafeteria';
      const { location: point, radiusMeters } = store.get().settings;
      // Metres to degrees of latitude, near enough for a mock.
      const north = (m: number) => m / 111_320;
      if (mode !== 'real') {
        await sleep(600);
        if (mode === 'denied') throw new ServiceError('location_denied');
        if (mode === 'far') return { lat: point.lat + north(2400), lng: point.lng, accuracy: 18 };
        if (mode === 'vague') return { lat: point.lat + north(radiusMeters + 250), lng: point.lng, accuracy: 900 };
        return { lat: point.lat + north(radiusMeters / 4), lng: point.lng, accuracy: 24 };
      }
      if (typeof navigator === 'undefined' || !('geolocation' in navigator)) throw new ServiceError('location_unavailable');
      return new Promise<GeoReading>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
          (err) => reject(new ServiceError(err.code === err.PERMISSION_DENIED ? 'location_denied' : 'location_unavailable')),
          { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
        );
      });
    },
  };

  return {
    checkIn,
    location,
    adminAccounts,
    settings,
    adminApplications,
    adminCodes,
    auth,
    staffAuth,
    counters,
    staffQueue,
    serviceControl,
    devices,
    queue,
    tickets,
    applications,
    codes,
    connection: { watch: (listener) => connection.watch(listener) },
    dev: options.dev ? createDevControls(store) : undefined,
  };
}
