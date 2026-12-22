import { describe, expect, it } from 'vitest';
import { seedDb } from './seed';
import { simulateTick } from './simulate';
import { waitingOrder } from './selectors';

const now = new Date('2026-12-22T12:00:00Z');
const never = () => 0.99;

describe('simulateTick', () => {
  it('calls the first ticket in calling order at each idle counter', () => {
    const db = seedDb('normal', now);
    const [first, second] = waitingOrder(db);
    expect(simulateTick(db, now, never)).toBe(true);
    const called = db.tickets.filter((t) => t.status === 'called').map((t) => t.id);
    expect(called).toEqual(expect.arrayContaining([first?.id, second?.id]));
  });

  it('serves a called ticket once its service time has passed', () => {
    const db = seedDb('normal', now);
    simulateTick(db, now, never);
    simulateTick(db, new Date(now.getTime() + 120_000), never);
    expect(db.tickets.filter((t) => t.status === 'served')).toHaveLength(2);
  });

  it('does not call while the queue is paused', () => {
    const db = seedDb('normal', now);
    db.service.state = 'paused';
    simulateTick(db, now, never);
    expect(db.tickets.some((t) => t.status === 'called')).toBe(false);
  });

  it('leaves attendant-staffed counters alone', () => {
    const db = seedDb('normal', now);
    db.counters.forEach((c) => (c.staffedBy = 'attendant'));
    expect(simulateTick(db, now, never)).toBe(false);
  });
});
