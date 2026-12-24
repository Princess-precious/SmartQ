import { transitionTicket, type TicketEvent } from '@/domain/ticket';
import type { Application, ApplicationEvent } from '@/domain/types';
import type {
  DevApplicationState,
  DevControls,
  DevSnapshot,
  DevTicketState,
} from '@/services/contracts';
import type { CounterRecord, MockDb, TicketRecord } from './db';
import { approveApplication } from './admin';
import { clearFiles } from './files';
import { MESSAGES, PERSONAS, endOfSemester, newCodeFor, seedDb, syntheticWaiting } from './seed';
import { aheadForNewcomer, latestTicketFor, positionOf, waitingIn } from './selectors';
import { currentCheckInCode } from './checkin';
import { ageSessionPastLimit, sessionExpiresAt, onSessionChange, sessionUserId, setSession } from './session';
import { isPersona, issueTicket } from './simulate';
import type { MockStore } from './store';

/**
 * Forced calls go to a counter no attendant holds: an idle unsimulated one if
 * possible, else a simulated one held busy long enough to look at the screen.
 */
function forcedCounter(db: MockDb, now: Date): CounterRecord {
  const free = db.counters.filter((c) => !c.claimedBy);
  const counter = free.find((c) => !c.simulated) ?? free[0] ?? db.counters[0];
  if (!counter) throw new Error('Mock has no counters');
  if (counter.simulated && !counter.claimedBy) counter.busyUntil = now.getTime() + 10 * 60_000;
  return counter;
}

function step(ticket: TicketRecord, event: TicketEvent, at: Date): void {
  Object.assign(ticket, transitionTicket(ticket, event, at));
}

function releaseFromCounters(db: MockDb, ticketId: string): void {
  db.counters.forEach((c) => {
    if (c.currentTicketId === ticketId) c.currentTicketId = undefined;
  });
}

/** The persona's active ticket, or a fresh one at the back of the general queue. */
function ensureWaiting(db: MockDb, studentId: string, now: Date): TicketRecord {
  const latest = latestTicketFor(db, studentId);
  if (latest?.status === 'waiting') return latest;
  if (latest?.status === 'called') {
    releaseFromCounters(db, latest.id);
    Object.assign(latest, {
      status: 'waiting',
      callCount: 0,
      firstCalledAt: undefined,
      lastCalledAt: undefined,
      counterLabel: undefined,
      version: latest.version + 1,
    });
    return latest;
  }
  db.tickets.forEach((t) => {
    if (t.studentId === studentId) t.dismissed = true;
  });
  const student = db.students.find((s) => s.id === studentId);
  const hasCode = db.codes.some((c) => c.studentId === studentId && c.status === 'active');
  const queue = hasCode ? 'priority' : 'general';
  return issueTicket(
    db,
    { queue, studentId, studentName: student?.name ?? 'Student', aheadAtJoin: aheadForNewcomer(db, queue) },
    now,
  );
}

/** Move a waiting ticket so that `target` people are ahead of it in calling order. */
function placeAt(db: MockDb, ticket: TicketRecord, target: number, now: Date): void {
  const others = waitingIn(db, ticket.queue).filter((t) => t.id !== ticket.id);
  for (let i = 0; i <= others.length; i += 1) {
    const before = others[i - 1];
    ticket.joinedAt = before
      ? new Date(new Date(before.joinedAt).getTime() + 1).toISOString()
      : new Date(new Date(others[0]?.joinedAt ?? now).getTime() - 1000).toISOString();
    if ((positionOf(db, ticket, now)?.ahead ?? 0) >= target) return;
  }
}

function applyTicketState(db: MockDb, studentId: string, state: DevTicketState, now: Date): void {
  const earlier = (seconds: number) => new Date(now.getTime() - seconds * 1000);

  if (state === 'none') {
    db.tickets.forEach((t) => {
      if (t.studentId !== studentId) return;
      if (t.status === 'waiting' || t.status === 'called') {
        releaseFromCounters(db, t.id);
        step(t, { type: 'cancel', reason: 'staff' }, now);
      }
      t.dismissed = true;
    });
    return;
  }

  const ticket = ensureWaiting(db, studentId, now);
  ticket.aheadAtJoin = Math.max(ticket.aheadAtJoin, 12);
  // Forced calls are backdated; make sure the ticket joined before them.
  const joinBy = new Date(now.getTime() - 15 * 60_000).toISOString();
  if (ticket.joinedAt > joinBy) ticket.joinedAt = joinBy;

  switch (state) {
    case 'waiting':
      placeAt(db, ticket, Math.min(9, waitingIn(db, 'general').length), now);
      return;
    case 'almost':
      placeAt(db, ticket, 2, now);
      return;
    case 'cancelled_left':
      step(ticket, { type: 'cancel', reason: 'student_left' }, earlier(30));
      return;
    case 'cancelled_closed':
      step(ticket, { type: 'cancel', reason: 'queue_closed' }, now);
      return;
  }

  const counter = forcedCounter(db, now);
  const firstCall = state === 'called' ? now : earlier(150);
  step(ticket, { type: 'call', counterLabel: counter.label }, firstCall);
  counter.currentTicketId = ticket.id;
  if (state === 'called') return;

  step(ticket, { type: 'call_again' }, state === 'called_again' ? now : earlier(60));
  if (state === 'called_again') return;

  counter.currentTicketId = undefined;
  if (state === 'served') step(ticket, { type: 'serve' }, now);
  if (state === 'missed') step(ticket, { type: 'miss' }, now);
}

function applicationFor(
  db: MockDb,
  studentId: string,
  state: Exclude<DevApplicationState, 'none'>,
  now: Date,
): Application {
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();
  const admin = { actor: 'admin' as const, actorName: 'Mrs. Grace Udo' };
  const events: ApplicationEvent[] = [{ at: hoursAgo(50), type: 'created', actor: 'student' }];
  const complete = state !== 'draft';
  const app: Application = {
    id: `app_dev_${studentId}`,
    studentId,
    status: state,
    category: 'mobility',
    description: complete
      ? 'I had knee surgery on December 2 and I am on crutches for at least six weeks.'
      : 'I had knee surgery on December 2',
    impact: complete ? 'I cannot stand for long or carry a tray while using crutches.' : undefined,
    evidence: complete
      ? [
          {
            id: 'ev_dev_1',
            name: 'Surgery-discharge-summary.pdf',
            sizeBytes: 684_120,
            mime: 'application/pdf',
            uploadedAt: hoursAgo(49),
          },
        ]
      : [],
    events,
    version: 1,
  };
  if (!complete) return app;
  events.push({ at: hoursAgo(49), type: 'submitted', actor: 'student' });

  if (state === 'more_info') {
    events.push({ at: hoursAgo(20), type: 'info_requested', ...admin, message: MESSAGES.moreInfo });
    app.adminMessage = MESSAGES.moreInfo;
  }
  if (state === 'approved' || state === 'revoked') {
    events.push({ at: hoursAgo(26), type: 'approved', ...admin });
    app.validUntil = endOfSemester(now);
  }
  if (state === 'revoked') {
    events.push({ at: hoursAgo(2), type: 'revoked', ...admin, message: MESSAGES.revoked });
    app.adminMessage = MESSAGES.revoked;
  }
  if (state === 'rejected') {
    events.push({ at: hoursAgo(26), type: 'rejected', ...admin, message: MESSAGES.rejected });
    app.adminMessage = MESSAGES.rejected;
    app.nextStep = MESSAGES.rejectedNextStep;
  }
  return app;
}

function applyApplicationState(db: MockDb, studentId: string, state: DevApplicationState, now: Date): void {
  db.applications = db.applications.filter((a) => a.studentId !== studentId);
  db.codes = db.codes.filter((c) => c.studentId !== studentId);
  if (state === 'none') return;
  const app = applicationFor(db, studentId, state, now);
  db.applications.push(app);
  if (state === 'approved' || state === 'revoked') {
    const code = newCodeFor(studentId, app.id, now);
    if (state === 'revoked') {
      code.status = 'revoked';
      code.revokedReason = MESSAGES.revoked;
    }
    db.codes.push(code);
  }
}

export function createDevControls(store: MockStore): DevControls {
  const snapshot = (): DevSnapshot => {
    const db = store.get();
    return {
      personaId: sessionUserId(),
      serviceState: db.service.state,
      network: db.dev.network,
      dataSize: db.dev.dataSize,
      clockSpeed: db.dev.clockSpeed,
      waiting: { general: waitingIn(db, 'general').length, priority: waitingIn(db, 'priority').length },
      speaker: db.speaker.state,
      location: db.dev.location ?? 'cafeteria',
      sessionExpiresAt: (() => {
        const at = sessionExpiresAt();
        return at === null ? null : new Date(at).toISOString();
      })(),
    };
  };

  const withPersona = (change: (db: MockDb, studentId: string, now: Date) => void) => {
    const studentId = sessionUserId();
    if (!studentId || !store.get().students.some((s) => s.id === studentId)) return;
    store.update((db) => change(db, studentId, new Date()));
  };

  return {
    personas: PERSONAS,
    snapshot,
    watch(listener) {
      const emit = () => listener(snapshot());
      const stops = [store.subscribe(emit), onSessionChange(emit)];
      emit();
      return () => stops.forEach((stop) => stop());
    },
    signInAs: (personaId) => setSession(personaId, 'tab'),
    ageSession: ageSessionPastLimit,
    setTicketState: (state) => withPersona((db, id, now) => applyTicketState(db, id, state, now)),
    setApplicationState: (state) =>
      withPersona((db, id, now) => applyApplicationState(db, id, state, now)),
    setServiceState: (state) =>
      store.update((db) => {
        db.service.state = state;
      }),
    setNetwork: (mode) =>
      store.update((db) => {
        db.dev.network = mode;
      }),
    setLocation: (mode) =>
      store.update((db) => {
        db.dev.location = mode;
      }),
    currentCheckInCode: () => currentCheckInCode(store.get().settings.qrRotateSeconds),
    setDataSize: (size) =>
      store.update((db) => {
        const now = new Date();
        db.tickets = db.tickets.filter((t) => isPersona(t) || t.status !== 'waiting');
        const { tickets, sequence } = syntheticWaiting(size, new Date(now.getTime() - 60_000), db.sequence);
        db.tickets.push(...tickets);
        db.sequence = sequence;
        db.dev.dataSize = size;
      }),
    setClockSpeed: (speed) =>
      store.update((db) => {
        db.dev.clockSpeed = speed;
      }),
    setSpeaker: (state) =>
      store.update((db) => {
        db.speaker.state = state;
        if (state !== 'offline') db.speaker.lastSeenAt = new Date().toISOString();
      }),
    decideAsOtherAdmin: (applicationId) =>
      store.update((db) => {
        const app = db.applications.find((a) => a.id === applicationId);
        if (app?.status !== 'submitted') return;
        approveApplication(db, applicationId, 'adm_okafor', { version: app.version, validUntil: endOfSemester(new Date()) }, new Date());
      }),
    reset: () => {
      void clearFiles();
      store.replace(seedDb('normal'));
    },
  };
}
