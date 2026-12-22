import { describe, expect, it } from 'vitest';
import { canMarkMissed, canRestore, InvalidTransitionError, transitionTicket } from './ticket';
import type { Ticket } from './types';

const t0 = new Date('2026-12-22T12:00:00Z');
const later = (s: number) => new Date(t0.getTime() + s * 1000);

const waiting: Ticket = {
  id: 't1',
  number: '042',
  queue: 'general',
  status: 'waiting',
  joinedAt: t0.toISOString(),
  callCount: 0,
  version: 1,
};

describe('transitionTicket', () => {
  it('walks the happy path: waiting → called → served', () => {
    const called = transitionTicket(waiting, { type: 'call', counterLabel: '2' }, t0);
    expect(called).toMatchObject({ status: 'called', callCount: 1, counterLabel: '2', version: 2 });
    const served = transitionTicket(called, { type: 'serve' }, later(40));
    expect(served.status).toBe('served');
  });

  it('only allows missed after a call-again or two minutes', () => {
    const called = transitionTicket(waiting, { type: 'call', counterLabel: '2' }, t0);
    expect(canMarkMissed(called, later(30))).toBe(false);
    expect(() => transitionTicket(called, { type: 'miss' }, later(30))).toThrow(InvalidTransitionError);

    const again = transitionTicket(called, { type: 'call_again' }, later(30));
    expect(again.callCount).toBe(2);
    expect(transitionTicket(again, { type: 'miss' }, later(31)).status).toBe('missed');

    expect(canMarkMissed(called, later(120))).toBe(true);
  });

  it('lets a student undo leaving within five seconds', () => {
    const left = transitionTicket(waiting, { type: 'cancel', reason: 'student_left' }, t0);
    expect(canRestore(left, later(4))).toBe(true);
    expect(transitionTicket(left, { type: 'restore' }, later(4)).status).toBe('waiting');
    expect(canRestore(left, later(7))).toBe(true); // network grace
    expect(canRestore(left, later(9))).toBe(false);
  });

  it('does not restore tickets cancelled by the queue closing', () => {
    const closed = transitionTicket(waiting, { type: 'cancel', reason: 'queue_closed' }, t0);
    expect(canRestore(closed, later(1))).toBe(false);
  });

  it('rejects illegal moves', () => {
    expect(() => transitionTicket(waiting, { type: 'serve' }, t0)).toThrow(InvalidTransitionError);
  });
});
