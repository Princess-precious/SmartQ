/**
 * Counter actions over the mock database, as pure functions so they can be
 * tested without the store. Each one either changes `db` or throws a
 * ServiceError and leaves `db` as it was (callers run them inside
 * store.update, which discards the draft on a throw).
 */
import { nextStreak } from '@/domain/queue';
import { RULES } from '@/domain/rules';
import { canMarkMissed, transitionTicket, type TicketEvent } from '@/domain/ticket';
import type {
  ServiceRecord,
  Announcement,
  ConsoleView,
  Counter,
  QueueListKind,
  QueuePage,
  StaffTicketView,
} from '@/domain/types';
import { createId } from '@/lib/id';
import { ServiceError } from '@/services/errors';
import type { CounterRecord, MockDb, TicketRecord } from './db';
import { waitingIn, waitingOrder } from './selectors';

export function staffView(t: TicketRecord): StaffTicketView {
  return {
    id: t.id,
    number: t.number,
    queue: t.queue,
    status: t.status,
    studentName: t.studentName,
    joinedAt: t.joinedAt,
    callCount: t.callCount,
    firstCalledAt: t.firstCalledAt,
    lastCalledAt: t.lastCalledAt,
    counterLabel: t.counterLabel,
  };
}

/** The ticket called at this counter, if it is still called (a student may have left meanwhile). */
export function currentAt(db: MockDb, counter: CounterRecord): TicketRecord | undefined {
  const ticket = db.tickets.find((t) => t.id === counter.currentTicketId);
  return ticket?.status === 'called' ? ticket : undefined;
}

export function counterView(db: MockDb, counter: CounterRecord): Counter {
  const staff = counter.claimedBy ? db.staff.find((s) => s.id === counter.claimedBy) : undefined;
  const current = currentAt(db, counter);
  return {
    id: counter.id,
    label: counter.label,
    open: counter.open,
    attendant: staff ? { id: staff.id, name: staff.name } : undefined,
    current: current ? staffView(current) : undefined,
  };
}

function findCounter(db: MockDb, counterId: string): CounterRecord {
  const counter = db.counters.find((c) => c.id === counterId);
  if (!counter) throw new ServiceError('not_found');
  return counter;
}

/** The counter, if this attendant is the one running it. */
function ownCounter(db: MockDb, counterId: string, staffId: string): CounterRecord {
  const counter = findCounter(db, counterId);
  if (!counter.claimedBy || !counter.open) throw new ServiceError('counter_not_open');
  if (counter.claimedBy !== staffId) throw new ServiceError('counter_taken');
  return counter;
}

function step(db: MockDb, ticket: TicketRecord, event: TicketEvent, now: Date, extra?: Partial<TicketRecord>): void {
  const next = { ...ticket, ...transitionTicket(ticket, event, now), ...extra };
  db.tickets[db.tickets.indexOf(ticket)] = next;
}

function recordDuration(db: MockDb, ticket: TicketRecord, now: Date): void {
  const seconds = (now.getTime() - new Date(ticket.firstCalledAt ?? now).getTime()) / 1000;
  db.service.durations = [...db.service.durations, Math.round(seconds)].slice(-40);
}

export function announce(
  db: MockDb,
  counter: CounterRecord,
  number: string,
  kind: Announcement['kind'],
  now: Date,
): Announcement {
  const announcement: Announcement = {
    id: createId('ann'),
    at: now.toISOString(),
    text: kind === 'test' ? `Test announcement from counter ${counter.label}.` : `Number ${number}, please go to counter ${counter.label}.`,
    counterLabel: counter.label,
    kind,
    delivered: db.speaker.state === 'online',
  };
  db.speaker.history = [announcement, ...db.speaker.history].slice(0, RULES.speakerHistory);
  return announcement;
}

/** Replay a past announcement as a new entry; the ticket's call count is unchanged. */
export function retryAnnouncement(db: MockDb, announcementId: string, now: Date): Announcement {
  const original = db.speaker.history.find((a) => a.id === announcementId);
  if (!original) throw new ServiceError('not_found');
  const retry: Announcement = {
    ...original,
    id: createId('ann'),
    at: now.toISOString(),
    kind: 'retry',
    delivered: db.speaker.state === 'online',
  };
  db.speaker.history = [retry, ...db.speaker.history].slice(0, RULES.speakerHistory);
  return retry;
}

export function claimCounter(db: MockDb, counterId: string, staffId: string): void {
  const counter = findCounter(db, counterId);
  if (counter.claimedBy === staffId) return;
  if (counter.claimedBy) throw new ServiceError('counter_taken');
  // One counter per attendant: hand back any other they hold.
  db.counters.forEach((c) => {
    if (c.claimedBy === staffId && c.id !== counterId) {
      if (currentAt(db, c)) throw new ServiceError('counter_busy');
      release(c);
    }
  });
  // A simulated student being served here finishes first.
  const current = currentAt(db, counter);
  if (current) step(db, current, { type: 'serve' }, new Date());
  counter.currentTicketId = undefined;
  counter.busyUntil = undefined;
  counter.claimedBy = staffId;
  counter.open = true;
  counter.lastCall = undefined;
}

function release(counter: CounterRecord): void {
  counter.claimedBy = undefined;
  counter.open = counter.simulated;
  counter.currentTicketId = undefined;
  counter.lastCall = undefined;
}

export function releaseCounter(db: MockDb, counterId: string, staffId: string): void {
  const counter = ownCounter(db, counterId, staffId);
  if (currentAt(db, counter)) throw new ServiceError('counter_busy');
  release(counter);
}

/**
 * Serve the current student (if asked) and call the next in calling order.
 * If no one is waiting, the current student is still marked served.
 */
/**
 * Guard against acting on a stale screen (two tabs on one counter, a double press):
 * when the client says which ticket it saw as current, it must still be the one.
 * `null` means "I saw no one".
 */
function expectCurrent(current: { id: string } | undefined, expected: string | null | undefined) {
  if (expected === undefined) return;
  if ((current?.id ?? null) !== expected) throw new ServiceError('invalid_state');
}

export function callNext(
  db: MockDb,
  counterId: string,
  staffId: string,
  completeCurrent: boolean,
  now: Date,
  expected?: string | null,
): void {
  const counter = ownCounter(db, counterId, staffId);
  const current = currentAt(db, counter);
  if (current && !completeCurrent) throw new ServiceError('counter_busy');
  expectCurrent(current, expected);
  if (db.service.state === 'paused') throw new ServiceError('queue_paused');

  const next = waitingOrder(db)[0];
  if (!next && !current) throw new ServiceError('queues_empty');

  const previousStreak = db.service.priorityStreak;
  if (current) {
    step(db, current, { type: 'serve' }, now, { endedBy: staffId });
    recordDuration(db, current, now);
  }
  counter.currentTicketId = undefined;
  counter.lastCall = undefined;
  if (!next) return;
  callAt(db, counter, next, now, current?.id, previousStreak);
}

/** Call `next` to this counter and announce it. */
function callAt(db: MockDb, counter: CounterRecord, next: TicketRecord, now: Date, previousTicketId: string | undefined, previousStreak: number): void {
  step(db, next, { type: 'call', counterLabel: counter.label }, now);
  db.service.priorityStreak = nextStreak(db.service.priorityStreak, next.queue);
  counter.currentTicketId = next.id;
  counter.lastCall = { calledTicketId: next.id, previousTicketId, previousStreak, at: now.getTime() };
  announce(db, counter, next.number, 'call', now);
}

/** Put the called student back in their place and the previous one back at the counter. */
export function undoCallNext(db: MockDb, counterId: string, staffId: string, now: Date): void {
  const counter = ownCounter(db, counterId, staffId);
  const last = counter.lastCall;
  const called = last && currentAt(db, counter);
  if (!last || !called || called.id !== last.calledTicketId || called.callCount !== 1 || now.getTime() - last.at > RULES.callNextUndoMs) {
    throw new ServiceError('undo_expired');
  }
  // Back to waiting with joinedAt unchanged, so the student keeps their place.
  const index = db.tickets.indexOf(called);
  db.tickets[index] = {
    ...called,
    status: 'waiting',
    callCount: 0,
    firstCalledAt: undefined,
    lastCalledAt: undefined,
    counterLabel: undefined,
    version: called.version + 1,
  };
  db.service.priorityStreak = last.previousStreak;
  counter.currentTicketId = undefined;

  const previous = db.tickets.find((t) => t.id === last.previousTicketId);
  if (previous?.status === 'served') {
    db.tickets[db.tickets.indexOf(previous)] = {
      ...previous,
      status: 'called',
      servedAt: undefined,
      endedBy: undefined,
      version: previous.version + 1,
    };
    db.service.durations = db.service.durations.slice(0, -1);
    counter.currentTicketId = previous.id;
  }
  counter.lastCall = undefined;
}

function requireCurrent(db: MockDb, counter: CounterRecord): TicketRecord {
  const current = currentAt(db, counter);
  if (!current) throw new ServiceError('invalid_state');
  return current;
}

export function callAgain(db: MockDb, counterId: string, staffId: string, now: Date): void {
  const counter = ownCounter(db, counterId, staffId);
  const current = requireCurrent(db, counter);
  step(db, current, { type: 'call_again' }, now);
  counter.lastCall = undefined;
  announce(db, counter, current.number, 'call_again', now);
}

export function markServed(db: MockDb, counterId: string, staffId: string, now: Date, expected?: string | null): void {
  const counter = ownCounter(db, counterId, staffId);
  const current = requireCurrent(db, counter);
  expectCurrent(current, expected);
  step(db, current, { type: 'serve' }, now, { endedBy: staffId });
  recordDuration(db, current, now);
  counter.currentTicketId = undefined;
  counter.lastCall = undefined;
}

export function markMissed(db: MockDb, counterId: string, staffId: string, now: Date, expected?: string | null): void {
  const counter = ownCounter(db, counterId, staffId);
  const current = requireCurrent(db, counter);
  expectCurrent(current, expected);
  if (!canMarkMissed(current, now)) throw new ServiceError('too_early');
  step(db, current, { type: 'miss' }, now, { endedBy: staffId });
  counter.currentTicketId = undefined;
  counter.lastCall = undefined;
}

/** When the current service at this counter ends on its own, or undefined. */
function autoEndTime(db: MockDb, current: TicketRecord | undefined): number | undefined {
  const minutes = db.settings.autoEndMinutes;
  if (minutes === null || !current?.firstCalledAt) return undefined;
  return new Date(current.firstCalledAt).getTime() + minutes * 60_000;
}

/**
 * Settings → automatic end: at attendant-run counters, a service open longer than the limit is marked
 * served (recorded as `auto`) and, if the queue is open and someone is waiting, the next student is called.
 * Simulated counters end their own services. Returns whether anything changed.
 */
export function autoEndServices(db: MockDb, now: Date): boolean {
  let changed = false;
  for (const counter of db.counters) {
    if (!counter.open || !counter.claimedBy) continue;
    const current = currentAt(db, counter);
    const endAt = autoEndTime(db, current);
    if (!current || endAt === undefined || now.getTime() < endAt) continue;
    step(db, current, { type: 'serve' }, now, { endedBy: 'auto' });
    recordDuration(db, current, now);
    counter.currentTicketId = undefined;
    counter.lastCall = undefined;
    changed = true;
    const next = db.service.state === 'open' ? waitingOrder(db)[0] : undefined;
    if (next) {
      callAt(db, counter, next, now, undefined, db.service.priorityStreak);
      // Not undoable: no one pressed anything.
      counter.lastCall = undefined;
    }
  }
  return changed;
}

function serviceRecords(db: MockDb, counter: CounterRecord): ServiceRecord[] {
  return db.tickets
    .filter((t) => t.counterLabel === counter.label && (t.status === 'served' || t.status === 'missed'))
    .map((t): ServiceRecord => {
      const staff = t.endedBy && t.endedBy !== 'auto' ? db.staff.find((s) => s.id === t.endedBy) : undefined;
      return {
        ticketId: t.id,
        number: t.number,
        studentName: t.studentName,
        outcome: t.status === 'served' ? 'served' : 'missed',
        ...(t.firstCalledAt ? { calledAt: t.firstCalledAt } : {}),
        endedAt: (t.status === 'served' ? t.servedAt : t.missedAt) ?? t.lastCalledAt ?? t.joinedAt,
        endedBy: t.endedBy === 'auto' ? 'auto' : staff ? { id: staff.id, name: staff.name } : null,
      };
    })
    .sort((a, b) => b.endedAt.localeCompare(a.endedAt))
    .slice(0, 5);
}

export function consoleView(db: MockDb, counterId: string, now: Date): ConsoleView {
  const counter = findCounter(db, counterId);
  const called = counter.lastCall && currentAt(db, counter);
  const undoable =
    counter.lastCall && called?.id === counter.lastCall.calledTicketId && called.callCount === 1
      ? counter.lastCall
      : undefined;
  return {
    counter: counterView(db, counter),
    upNext: waitingOrder(db).slice(0, 3).map(staffView),
    waiting: { general: waitingIn(db, 'general').length, priority: waitingIn(db, 'priority').length },
    priorityStreak: db.service.priorityStreak,
    priorityStreakLimit: RULES.priorityStreakLimit,
    serviceState: db.service.state,
    openCounters: db.counters.filter((c) => c.open).length,
    speaker: { ...db.speaker },
    undo:
      undoable && called
        ? {
            calledTicketId: called.id,
            calledNumber: called.number,
            previousNumber: db.tickets.find((t) => t.id === undoable.previousTicketId)?.number,
            at: new Date(undoable.at).toISOString(),
          }
        : undefined,
    recent: serviceRecords(db, counter),
    ...(() => {
      const at = autoEndTime(db, currentAt(db, counter));
      return at === undefined ? {} : { autoEndAt: new Date(at).toISOString() };
    })(),
    updatedAt: now.toISOString(),
  };
}

export function queuePage(db: MockDb, kind: QueueListKind, offset: number, limit: number): QueuePage {
  const all = kind === 'order' ? waitingOrder(db) : waitingIn(db, kind);
  const start = Math.max(0, Math.min(offset, Math.max(0, all.length - 1)));
  return { kind, items: all.slice(start, start + limit).map(staffView), offset: start, total: all.length };
}
