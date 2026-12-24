import { nextStreak } from '@/domain/queue';
import { transitionTicket } from '@/domain/ticket';
import type { QueueKind } from '@/domain/types';
import { createId } from '@/lib/id';
import type { CounterRecord, MockDb, TicketRecord } from './db';
import { autoEndServices } from './counters';
import { padNumber } from './seed';
import { waitingOrder } from './selectors';

/** Chance per second that a new student joins, by data size. */
const ARRIVAL_RATE = { empty: 0, normal: 0.035, busy: 0.045 } as const;
const PRIORITY_SHARE = 0.1;
/** Finished synthetic tickets kept for realism; older ones are pruned. */
const KEEP_FINISHED = 60;

const NAMES = [
  'Ikenna Obi', 'Bukola Ade', 'Musa Danladi', 'Onyinye Eze', 'Kunle Ajayi', 'Ruth Okon',
  'Victor Nnaji', 'Esther Bassey', 'Samuel Etim', 'Gift Akpan', 'Adaeze Nwachukwu', 'Ahmed Sani',
];

export function isPersona(ticket: TicketRecord): boolean {
  return ticket.studentId.startsWith('stu_');
}

function setTicket(db: MockDb, next: TicketRecord): void {
  const index = db.tickets.findIndex((t) => t.id === next.id);
  if (index >= 0) db.tickets[index] = next;
}

function apply(record: TicketRecord, next: ReturnType<typeof transitionTicket>): TicketRecord {
  return { ...record, ...next };
}

export function issueTicket(
  db: MockDb,
  input: { queue: QueueKind; studentId: string; studentName: string; aheadAtJoin: number },
  now: Date,
): TicketRecord {
  db.sequence += 1;
  const ticket: TicketRecord = {
    id: createId('tkt'),
    number: padNumber(db.sequence),
    queue: input.queue,
    status: 'waiting',
    joinedAt: now.toISOString(),
    callCount: 0,
    version: 1,
    studentId: input.studentId,
    studentName: input.studentName,
    aheadAtJoin: input.aheadAtJoin,
  };
  db.tickets.push(ticket);
  return ticket;
}

/** Call the next ticket in calling order at this counter. */
export function callNextAt(db: MockDb, counter: CounterRecord, now: Date, serviceMs: number): boolean {
  const next = waitingOrder(db)[0];
  if (!next) return false;
  setTicket(db, apply(next, transitionTicket(next, { type: 'call', counterLabel: counter.label }, now)));
  db.service.priorityStreak = nextStreak(db.service.priorityStreak, next.queue);
  counter.currentTicketId = next.id;
  counter.busyUntil = now.getTime() + serviceMs;
  return true;
}

function finishAt(db: MockDb, counter: CounterRecord, now: Date, speed: number): boolean {
  const current = db.tickets.find((t) => t.id === counter.currentTicketId);
  if (!current || current.status !== 'called') {
    counter.currentTicketId = undefined;
    return true;
  }
  if (now.getTime() < (counter.busyUntil ?? 0)) return false;
  setTicket(db, apply(current, transitionTicket(current, { type: 'serve' }, now)));
  const seconds = ((now.getTime() - new Date(current.firstCalledAt ?? now).getTime()) / 1000) * speed;
  db.service.durations = [...db.service.durations, Math.round(seconds)].slice(-40);
  counter.currentTicketId = undefined;
  counter.idleUntil = now.getTime() + 3000 / speed;
  return true;
}

function prune(db: MockDb): void {
  const finished = db.tickets.filter((t) => !isPersona(t) && (t.status === 'served' || t.status === 'missed' || t.status === 'cancelled'));
  if (finished.length <= KEEP_FINISHED) return;
  const drop = new Set(finished.slice(0, finished.length - KEEP_FINISHED).map((t) => t.id));
  db.tickets = db.tickets.filter((t) => !drop.has(t.id));
}

/**
 * One simulated second: students arrive and simulated counters serve.
 * Counters staffed by a real attendant are left alone. Returns whether anything changed.
 */
export function simulateTick(db: MockDb, now: Date, random: () => number = Math.random): boolean {
  const speed = db.dev.clockSpeed;
  let changed = false;

  if (db.service.state !== 'closed' && random() < Math.min(1, ARRIVAL_RATE[db.dev.dataSize] * speed)) {
    const queue: QueueKind = random() < PRIORITY_SHARE ? 'priority' : 'general';
    issueTicket(
      db,
      {
        queue,
        studentId: createId('syn'),
        studentName: NAMES[Math.floor(random() * NAMES.length)] ?? 'New student',
        aheadAtJoin: waitingOrder(db).length,
      },
      now,
    );
    changed = true;
  }

  for (const counter of db.counters) {
    if (!counter.open || !counter.simulated || counter.claimedBy) continue;
    if (counter.currentTicketId) {
      changed = finishAt(db, counter, now, speed) || changed;
    } else if (db.service.state === 'open' && now.getTime() >= (counter.idleUntil ?? 0)) {
      const base = 30_000 + random() * 35_000;
      const next = waitingOrder(db)[0];
      // Give a real student time to see "It's your turn" before the counter serves them.
      const serviceMs = (next && isPersona(next) ? base + 20_000 : base) / speed;
      changed = callNextAt(db, counter, now, serviceMs) || changed;
    }
  }

  changed = autoEndServices(db, now) || changed;

  // Speaker heartbeat every 30 s while it is reachable.
  if (db.speaker.state !== 'offline' && now.getTime() - new Date(db.speaker.lastSeenAt).getTime() >= 30_000) {
    db.speaker.lastSeenAt = now.toISOString();
    changed = true;
  }

  if (changed) prune(db);
  return changed;
}
