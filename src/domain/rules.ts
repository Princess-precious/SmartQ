/**
 * Working rules from the brief, as constants. Listed in docs/plan.md §3;
 * candidates for the proposed queue-settings screen.
 */
export const RULES = {
  /** Ahead in calling order at or below which a ticket is "almost your turn". */
  almostThreshold: 3,
  /** Consecutive priority calls after which one general student is called. */
  priorityStreakLimit: 2,
  /** Rolling window of service durations used for the average. */
  serviceWindow: 20,
  /** Floor and default for average service time, in seconds. */
  minServiceSeconds: 30,
  defaultServiceSeconds: 45,
  /** Estimate spread: range is estimate × (1 ± spread). */
  waitSpread: 0.2,
  /** Wait ranges are rounded to this many minutes. */
  waitRoundMinutes: 5,
  /** General upper bound widens while this many priority students wait. */
  priorityPressureCount: 3,
  priorityPressureWiden: 0.25,
  /** "Missed" is allowed after one call-again or this long after the first call. */
  missedAfterSeconds: 120,
  /** Window in which leaving the queue can be undone. */
  leaveUndoMs: 5000,
  /** Extra time the server allows past the undo window, for the request in flight. */
  leaveUndoGraceMs: 3000,
  /** Window in which an attendant can undo "Served · call next". */
  callNextUndoMs: 8000,
  /** Announcements kept in the speaker history. */
  speakerHistory: 20,
  /** Evidence upload limits. */
  maxEvidenceFiles: 5,
  maxEvidenceBytes: 10 * 1024 * 1024,
  /** Default end of a priority code: the end of the semester (month is 1-based). The admin can change it. */
  semesterEnd: { month: 5, day: 30 },
  /** A code with this many days or fewer left is "expiring soon". */
  codeExpiringDays: 14,
  /** Shortest student-facing admin message (request info, reject reason, next step, revoke reason). */
  minAdminMessage: 20,
  /** Without "Remember me", a sign-in ends after this long without opening the app. */
  sessionIdleHours: 12,
  /** A scanned check-in code stays good this long, so signing in first doesn't make it stale. */
  scanPassMinutes: 10,
} as const;
