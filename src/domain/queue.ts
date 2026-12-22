import { RULES } from './rules';
import type { QueueKind, ServiceState, WaitEstimate } from './types';

/**
 * Merge the two queues into the order they will be called in.
 * Priority first, but after `priorityStreakLimit` priority calls in a row,
 * one general student is called if any are waiting.
 */
export function callingOrder<T>(
  priority: readonly T[],
  general: readonly T[],
  currentStreak: number,
): T[] {
  const order: T[] = [];
  let p = 0;
  let g = 0;
  let streak = currentStreak;

  while (p < priority.length || g < general.length) {
    const owedGeneral = streak >= RULES.priorityStreakLimit && g < general.length;
    const next = p < priority.length && !owedGeneral ? priority[p] : undefined;
    if (next !== undefined) {
      order.push(next);
      p += 1;
      streak += 1;
    } else {
      const fromGeneral = general[g];
      if (fromGeneral === undefined) break;
      order.push(fromGeneral);
      g += 1;
      streak = 0;
    }
  }
  return order;
}

/** Streak after a ticket from `queue` is called for the first time. */
export function nextStreak(streak: number, queue: QueueKind): number {
  return queue === 'priority' ? streak + 1 : 0;
}

/** Rolling mean of the latest service durations, with a floor. */
export function averageServiceSeconds(durations: readonly number[]): number {
  const recent = durations.slice(-RULES.serviceWindow);
  if (recent.length === 0) return RULES.defaultServiceSeconds;
  const mean = recent.reduce((sum, d) => sum + d, 0) / recent.length;
  return Math.max(RULES.minServiceSeconds, mean);
}

export interface WaitInput {
  ahead: number;
  avgServiceSeconds: number;
  openCounters: number;
  serviceState: ServiceState;
  queue: QueueKind;
  priorityWaiting: number;
}

/**
 * Estimated wait = ahead × average service time ÷ open counters,
 * shown as a range rounded to 5 minutes and never as an exact promise.
 */
export function estimateWait(input: WaitInput): WaitEstimate {
  if (input.serviceState === 'paused') return { kind: 'paused', reason: 'queue_paused' };
  if (input.openCounters <= 0) return { kind: 'paused', reason: 'no_counters' };
  if (input.ahead <= 0) return { kind: 'next' };

  const minutes = (input.ahead * input.avgServiceSeconds) / input.openCounters / 60;
  const widen =
    input.queue === 'general' && input.priorityWaiting >= RULES.priorityPressureCount
      ? 1 + RULES.priorityPressureWiden
      : 1;
  const step = RULES.waitRoundMinutes;
  const min = Math.floor((minutes * (1 - RULES.waitSpread)) / step) * step;
  const max = Math.max(step, Math.ceil((minutes * (1 + RULES.waitSpread) * widen) / step) * step);

  if (min <= 0) return { kind: 'under', maxMinutes: max };
  if (min >= max) return { kind: 'range', minMinutes: min, maxMinutes: min + step };
  return { kind: 'range', minMinutes: min, maxMinutes: max };
}

export function isAlmostTurn(ahead: number): boolean {
  return ahead <= RULES.almostThreshold;
}
