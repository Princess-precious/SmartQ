import { RULES } from './rules';
import type { CancelReason, Ticket } from './types';

export type TicketEvent =
  | { type: 'call'; counterLabel: string }
  | { type: 'call_again' }
  | { type: 'serve' }
  | { type: 'miss' }
  | { type: 'cancel'; reason: CancelReason }
  | { type: 'restore' };

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: Ticket['status'],
    readonly event: TicketEvent['type'],
  ) {
    super(`Cannot ${event} a ${from} ticket`);
    this.name = 'InvalidTransitionError';
  }
}

/** Seconds since the first call, or Infinity if never called. */
function secondsSinceFirstCall(ticket: Ticket, now: Date): number {
  if (!ticket.firstCalledAt) return Number.POSITIVE_INFINITY;
  return (now.getTime() - new Date(ticket.firstCalledAt).getTime()) / 1000;
}

/** A called student can be marked missed after one call-again, or 2 minutes after the first call. */
export function canMarkMissed(ticket: Ticket, now: Date): boolean {
  if (ticket.status !== 'called') return false;
  return ticket.callCount >= 2 || secondsSinceFirstCall(ticket, now) >= RULES.missedAfterSeconds;
}

/** Leaving can be undone for a short window. */
export function canRestore(ticket: Ticket, now: Date): boolean {
  if (ticket.status !== 'cancelled' || ticket.cancelReason !== 'student_left' || !ticket.cancelledAt) {
    return false;
  }
  return now.getTime() - new Date(ticket.cancelledAt).getTime() <= RULES.leaveUndoMs + RULES.leaveUndoGraceMs;
}

export function canRejoin(ticket: Ticket): boolean {
  return ticket.status === 'missed' || ticket.status === 'cancelled';
}

export function isActive(ticket: Ticket): boolean {
  return ticket.status === 'waiting' || ticket.status === 'called';
}

/** Pure ticket state machine. Throws InvalidTransitionError on illegal moves. */
export function transitionTicket(ticket: Ticket, event: TicketEvent, now: Date): Ticket {
  const at = now.toISOString();
  const next = (patch: Partial<Ticket>): Ticket => ({
    ...ticket,
    ...patch,
    version: ticket.version + 1,
  });

  switch (event.type) {
    case 'call':
      if (ticket.status !== 'waiting') break;
      return next({
        status: 'called',
        callCount: 1,
        firstCalledAt: at,
        lastCalledAt: at,
        counterLabel: event.counterLabel,
      });
    case 'call_again':
      if (ticket.status !== 'called') break;
      return next({ callCount: ticket.callCount + 1, lastCalledAt: at });
    case 'serve':
      if (ticket.status !== 'called') break;
      return next({ status: 'served', servedAt: at });
    case 'miss':
      if (!canMarkMissed(ticket, now)) break;
      return next({ status: 'missed', missedAt: at });
    case 'cancel':
      if (!isActive(ticket)) break;
      return next({ status: 'cancelled', cancelledAt: at, cancelReason: event.reason });
    case 'restore':
      if (!canRestore(ticket, now)) break;
      return next({ status: 'waiting', cancelledAt: undefined, cancelReason: undefined });
  }
  throw new InvalidTransitionError(ticket.status, event.type);
}
