import { averageServiceSeconds, callingOrder, estimateWait } from '@/domain/queue';
import type { CurrentTicket, Position, PublicService, QueueKind, Ticket } from '@/domain/types';
import type { MockDb, TicketRecord } from './db';

const byJoined = (a: TicketRecord, b: TicketRecord) => a.joinedAt.localeCompare(b.joinedAt);

export function waitingIn(db: MockDb, queue: QueueKind): TicketRecord[] {
  return db.tickets.filter((t) => t.status === 'waiting' && t.queue === queue).sort(byJoined);
}

/** Everyone waiting, in the order they will be called. */
export function waitingOrder(db: MockDb): TicketRecord[] {
  return callingOrder(waitingIn(db, 'priority'), waitingIn(db, 'general'), db.service.priorityStreak);
}

function openCounters(db: MockDb): number {
  return db.counters.filter((c) => c.open).length;
}

function waitFor(db: MockDb, ahead: number, queue: QueueKind) {
  return estimateWait({
    ahead,
    avgServiceSeconds: averageServiceSeconds(db.service.durations),
    openCounters: openCounters(db),
    serviceState: db.service.state,
    queue,
    priorityWaiting: waitingIn(db, 'priority').length,
  });
}

export function positionOf(db: MockDb, ticket: TicketRecord, now: Date): Position | undefined {
  if (ticket.status !== 'waiting') return undefined;
  const ahead = Math.max(0, waitingOrder(db).findIndex((t) => t.id === ticket.id));
  return {
    ticketId: ticket.id,
    ahead,
    aheadAtJoin: Math.max(ahead, ticket.aheadAtJoin),
    wait: waitFor(db, ahead, ticket.queue),
    computedAt: now.toISOString(),
  };
}

/** How many would be ahead of someone joining `queue` now. */
export function aheadForNewcomer(db: MockDb, queue: QueueKind): number {
  const sentinel = { id: '__new__' } as TicketRecord;
  const priority = waitingIn(db, 'priority');
  const general = waitingIn(db, 'general');
  const order =
    queue === 'priority'
      ? callingOrder([...priority, sentinel], general, db.service.priorityStreak)
      : callingOrder(priority, [...general, sentinel], db.service.priorityStreak);
  return order.indexOf(sentinel);
}

export function publicService(db: MockDb, now: Date): PublicService {
  return {
    state: db.service.state,
    opensAt: db.service.opensAt,
    closesAt: db.service.closesAt,
    waitingTotal: db.tickets.filter((t) => t.status === 'waiting').length,
    generalWait: waitFor(db, aheadForNewcomer(db, 'general'), 'general'),
    updatedAt: now.toISOString(),
  };
}

function toTicket(record: TicketRecord): Ticket {
  // Strip internal fields so the student view matches the contract exactly.
  const { studentId: _s, studentName: _n, aheadAtJoin: _a, dismissed: _d, ...ticket } = record;
  return ticket;
}

/** The student's latest ticket that hasn't been dismissed. */
export function latestTicketFor(db: MockDb, studentId: string): TicketRecord | undefined {
  return db.tickets
    .filter((t) => t.studentId === studentId && !t.dismissed)
    .sort((a, b) => b.joinedAt.localeCompare(a.joinedAt))[0];
}

export function currentTicketFor(db: MockDb, studentId: string, now: Date): CurrentTicket | null {
  const record = latestTicketFor(db, studentId);
  if (!record) return null;
  return { ticket: toTicket(record), position: positionOf(db, record, now) };
}
