import { describe, expect, it } from 'vitest';
import { RULES } from '@/domain/rules';
import { ServiceError } from '@/services/errors';
import type { MockDb } from './db';
import {
  autoEndServices,
  callAgain,
  callNext,
  claimCounter,
  consoleView,
  markMissed,
  markServed,
  queuePage,
  releaseCounter,
  retryAnnouncement,
  undoCallNext,
} from './counters';
import { seedDb } from './seed';
import { waitingOrder } from './selectors';

const now = new Date('2026-12-22T12:00:00Z');
const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);
const OKON = 'stf_okon';
const YUSUF = 'stf_yusuf';

function codeOf(fn: () => void): string | undefined {
  try {
    fn();
  } catch (error) {
    if (error instanceof ServiceError) return error.code;
    throw error;
  }
  return undefined;
}

function claimed(): MockDb {
  const db = seedDb('normal', now);
  claimCounter(db, 'ctr_3', OKON);
  return db;
}

const current = (db: MockDb) => consoleView(db, 'ctr_3', now).counter.current;

describe('claiming counters', () => {
  it('lets one attendant hold a counter and refuses a second', () => {
    const db = claimed();
    expect(db.counters.find((c) => c.id === 'ctr_3')).toMatchObject({ claimedBy: OKON, open: true });
    expect(codeOf(() => claimCounter(db, 'ctr_3', YUSUF))).toBe('counter_taken');
  });

  it('takes a simulated counter off the simulator, and gives it back on release', () => {
    const db = seedDb('normal', now);
    claimCounter(db, 'ctr_1', OKON);
    expect(db.counters[0]).toMatchObject({ claimedBy: OKON, open: true, currentTicketId: undefined });
    releaseCounter(db, 'ctr_1', OKON);
    expect(db.counters[0]).toMatchObject({ claimedBy: undefined, open: true, simulated: true });
  });

  it('closes an unsimulated counter on release', () => {
    const db = claimed();
    releaseCounter(db, 'ctr_3', OKON);
    expect(db.counters[2]?.open).toBe(false);
  });

  it('moves an attendant who claims a second counter', () => {
    const db = claimed();
    claimCounter(db, 'ctr_1', OKON);
    expect(db.counters.filter((c) => c.claimedBy === OKON).map((c) => c.id)).toEqual(['ctr_1']);
  });

  it('refuses to release while a student is called', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    expect(codeOf(() => releaseCounter(db, 'ctr_3', OKON))).toBe('counter_busy');
  });

  it('only the holder can act on a counter', () => {
    const db = claimed();
    expect(codeOf(() => callNext(db, 'ctr_3', YUSUF, false, now))).toBe('counter_taken');
    expect(codeOf(() => callNext(db, 'ctr_2', OKON, false, now))).toBe('counter_not_open');
  });
});

describe('callNext', () => {
  it('calls the first student in calling order and announces them', () => {
    const db = claimed();
    const first = waitingOrder(db)[0];
    callNext(db, 'ctr_3', OKON, false, now);
    expect(current(db)).toMatchObject({ id: first?.id, status: 'called', callCount: 1, counterLabel: '3' });
    expect(db.speaker.history[0]).toMatchObject({ kind: 'call', delivered: true, counterLabel: '3' });
  });

  it('serves the current student and calls the next in one step', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    const firstId = current(db)?.id;
    callNext(db, 'ctr_3', OKON, true, later(50));
    expect(db.tickets.find((t) => t.id === firstId)?.status).toBe('served');
    expect(current(db)?.id).not.toBe(firstId);
    expect(db.service.durations.at(-1)).toBe(50);
  });

  it('refuses without completeCurrent while a student is called', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    expect(codeOf(() => callNext(db, 'ctr_3', OKON, false, now))).toBe('counter_busy');
  });

  it('applies the 2:1 rule: after two priority calls, a general student is called', () => {
    const db = claimed();
    const queues: string[] = [];
    callNext(db, 'ctr_3', OKON, false, now);
    queues.push(current(db)?.queue ?? '');
    for (let i = 1; i < 4; i += 1) {
      callNext(db, 'ctr_3', OKON, true, later(i * 60));
      queues.push(current(db)?.queue ?? '');
    }
    // Seed has 2 priority waiting and a fresh streak.
    expect(queues).toEqual(['priority', 'priority', 'general', 'general']);
  });

  it('is blocked while paused', () => {
    const db = claimed();
    db.service.state = 'paused';
    expect(codeOf(() => callNext(db, 'ctr_3', OKON, false, now))).toBe('queue_paused');
  });

  it('keeps calling after the queue closes, so those waiting are still served', () => {
    const db = claimed();
    db.service.state = 'closed';
    callNext(db, 'ctr_3', OKON, false, now);
    expect(current(db)?.status).toBe('called');
  });

  it('reports empty queues, but still serves the current student', () => {
    const db = claimed();
    db.tickets = db.tickets.filter((t) => t.status !== 'waiting');
    expect(codeOf(() => callNext(db, 'ctr_3', OKON, false, now))).toBe('queues_empty');

    const busy = claimed();
    callNext(busy, 'ctr_3', OKON, false, now);
    const id = current(busy)?.id;
    busy.tickets = busy.tickets.filter((t) => t.status !== 'waiting');
    callNext(busy, 'ctr_3', OKON, true, later(40));
    expect(busy.tickets.find((t) => t.id === id)?.status).toBe('served');
    expect(current(busy)).toBeUndefined();
  });

  it('records an undelivered announcement when the speaker is offline', () => {
    const db = claimed();
    db.speaker.state = 'offline';
    callNext(db, 'ctr_3', OKON, false, now);
    expect(db.speaker.history[0]?.delivered).toBe(false);
  });
});

describe('undoCallNext', () => {
  it('puts the called student back in place and the previous one back at the counter', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    const first = current(db);
    const orderBefore = waitingOrder(db).map((t) => t.id);
    const streakBefore = db.service.priorityStreak;
    const durationsBefore = db.service.durations.length;
    callNext(db, 'ctr_3', OKON, true, later(30));

    expect(consoleView(db, 'ctr_3', later(31)).undo).toMatchObject({ previousNumber: first?.number });
    undoCallNext(db, 'ctr_3', OKON, later(33));

    expect(current(db)).toMatchObject({ id: first?.id, status: 'called' });
    expect(waitingOrder(db).map((t) => t.id)).toEqual(orderBefore);
    expect(db.service.priorityStreak).toBe(streakBefore);
    expect(db.service.durations).toHaveLength(durationsBefore);
  });

  it('expires after the undo window or a call-again', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    const late = later(RULES.callNextUndoMs / 1000 + 1);
    expect(codeOf(() => undoCallNext(db, 'ctr_3', OKON, late))).toBe('undo_expired');

    const again = claimed();
    callNext(again, 'ctr_3', OKON, false, now);
    callAgain(again, 'ctr_3', OKON, later(2));
    expect(codeOf(() => undoCallNext(again, 'ctr_3', OKON, later(3)))).toBe('undo_expired');
  });
});

describe('call again, served and missed', () => {
  it('call again counts the call and re-announces', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    callAgain(db, 'ctr_3', OKON, later(20));
    expect(current(db)?.callCount).toBe(2);
    expect(db.speaker.history.map((a) => a.kind)).toEqual(['call_again', 'call']);
  });

  it('refuses missed too early, allows it after a second call or 2 minutes', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    expect(codeOf(() => markMissed(db, 'ctr_3', OKON, later(30)))).toBe('too_early');
    markMissed(db, 'ctr_3', OKON, later(RULES.missedAfterSeconds));
    expect(current(db)).toBeUndefined();

    const again = claimed();
    callNext(again, 'ctr_3', OKON, false, now);
    callAgain(again, 'ctr_3', OKON, later(20));
    markMissed(again, 'ctr_3', OKON, later(21));
    expect(again.tickets.filter((t) => t.status === 'missed')).toHaveLength(1);
  });

  it('served clears the counter and records the duration', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    markServed(db, 'ctr_3', OKON, later(45));
    expect(current(db)).toBeUndefined();
    expect(db.service.durations.at(-1)).toBe(45);
  });

  it('treats a student who left while called as no longer current', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    const ticket = db.tickets.find((t) => t.id === current(db)?.id);
    if (ticket) ticket.status = 'cancelled';
    expect(current(db)).toBeUndefined();
    expect(codeOf(() => callAgain(db, 'ctr_3', OKON, now))).toBe('invalid_state');
  });
});

describe('stale screens', () => {
  it('refuses a second "call next" from a screen that saw the previous student', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now, null);
    const first = current(db)?.id ?? '';
    callNext(db, 'ctr_3', OKON, true, later(1), first);
    const second = current(db)?.id;
    // The other tab still shows the first student.
    expect(codeOf(() => callNext(db, 'ctr_3', OKON, true, later(2), first))).toBe('invalid_state');
    expect(codeOf(() => markServed(db, 'ctr_3', OKON, later(2), first))).toBe('invalid_state');
    expect(current(db)?.id).toBe(second);
  });
});

describe('retryAnnouncement', () => {
  it('replays a failed call without counting a call', () => {
    const db = claimed();
    db.speaker.state = 'failing';
    callNext(db, 'ctr_3', OKON, false, now);
    const failed = db.speaker.history[0];
    db.speaker.state = 'online';
    retryAnnouncement(db, failed?.id ?? '', later(5));
    expect(db.speaker.history[0]).toMatchObject({ kind: 'retry', delivered: true, text: failed?.text });
    expect(current(db)?.callCount).toBe(1);
    expect(codeOf(() => retryAnnouncement(db, 'nope', now))).toBe('not_found');
  });
});

describe('staff views', () => {
  it('never carry application or medical fields', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    const keys = new Set([
      ...Object.keys(current(db) ?? {}),
      ...queuePage(db, 'order', 0, 50).items.flatMap((t) => Object.keys(t)),
    ]);
    for (const forbidden of ['category', 'description', 'impact', 'evidence', 'studentId', 'application']) {
      expect(keys.has(forbidden)).toBe(false);
    }
  });

  it('pages queues and clamps the offset', () => {
    const db = seedDb('busy', now);
    const page = queuePage(db, 'general', 50, 50);
    expect(page).toMatchObject({ offset: 50, total: 286 });
    expect(page.items).toHaveLength(50);
    expect(queuePage(db, 'priority', 999, 50).offset).toBe(13);
  });
});

describe('ending services', () => {
  it('records who ended each service and lists the latest first', () => {
    const db = claimed();
    callNext(db, 'ctr_3', OKON, false, now);
    const first = current(db);
    callNext(db, 'ctr_3', OKON, true, later(60));
    const view = consoleView(db, 'ctr_3', later(61));
    expect(view.recent[0]).toMatchObject({ number: first?.number, outcome: 'served', endedBy: { id: OKON, name: 'Emmanuel Okon' } });
    expect(view.counter.current?.number).not.toBe(first?.number);
  });

  it('auto-ends after the set minutes, then calls the next student', () => {
    const db = claimed();
    db.settings.autoEndMinutes = 5;
    callNext(db, 'ctr_3', OKON, false, now);
    const first = current(db);
    expect(consoleView(db, 'ctr_3', now).autoEndAt).toBe(later(300).toISOString());
    expect(autoEndServices(db, later(299))).toBe(false);
    expect(autoEndServices(db, later(300))).toBe(true);
    const view = consoleView(db, 'ctr_3', later(300));
    expect(view.recent[0]).toMatchObject({ number: first?.number, endedBy: 'auto' });
    expect(view.counter.current).toBeDefined();
    expect(view.counter.current?.number).not.toBe(first?.number);
    expect(view.undo).toBeUndefined();
  });

  it('never auto-ends when the setting is off', () => {
    const db = claimed();
    db.settings.autoEndMinutes = null;
    callNext(db, 'ctr_3', OKON, false, now);
    expect(autoEndServices(db, later(24 * 3600))).toBe(false);
    expect(consoleView(db, 'ctr_3', now).autoEndAt).toBeUndefined();
  });
});
