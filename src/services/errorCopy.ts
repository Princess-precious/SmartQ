import { RULES } from '@/domain/rules';
import { isServiceError, type ServiceErrorCode } from './errors';

/** What happened, and how to fix it. Calm and specific. */
const COPY: Record<ServiceErrorCode, string> = {
  network_offline: "You're offline. Check your data or Wi-Fi, then try again.",
  timeout: 'The connection is slow and the request timed out. Try again.',
  server_error: "Something went wrong on our side. Your details are still here. Try again.",
  unauthorized: 'Your session has ended. Sign in again to continue.',
  invalid_credentials: "That matric number or password doesn't match. Check both and try again.",
  matric_taken: 'An account already uses this matric number. Sign in instead.',
  email_taken: 'An account already uses this email. Sign in instead.',
  weak_password: 'Use at least 8 characters for your password.',
  already_in_queue: "You're already in the queue. We've opened your ticket.",
  queue_closed: 'The queue is closed right now, so you can’t join.',
  code_malformed: 'Priority codes have 8 letters and numbers, like 7K4M-29QX.',
  code_not_found: "We can't find that code. Check it on your priority code screen.",
  code_not_yours:
    'This code belongs to a different account. Sign in as the student it was issued to, or apply for your own.',
  code_revoked: 'This code has been revoked. Check your application for the reason.',
  code_expired: 'This code has expired. You can apply again for priority access.',
  file_too_large: `This file is over ${RULES.maxEvidenceBytes / 1024 / 1024} MB. Upload a smaller photo or PDF.`,
  file_type: 'Upload a PDF, JPG or PNG file.',
  too_many_files: `You can add up to ${RULES.maxEvidenceFiles} files. Remove one to add another.`,
  upload_failed: "The upload didn't finish. Try again.",
  application_incomplete: 'Some details are missing. Complete the highlighted steps.',
  invalid_state: 'This changed while you were looking at it. We’ve refreshed the page.',
  not_found: "We couldn't find that. It may have been removed.",
  forbidden: "This page is for a different role. Sign in with the right account.",
  queue_paused: 'The queue is paused. Resume it to call the next student.',
  queues_empty: 'No one is waiting in either queue.',
  counter_not_open: 'Open your counter before calling.',
  counter_taken: 'Another attendant is already running this counter. Choose a different one.',
  counter_busy: 'Finish the current student first: mark them served or missed.',
  too_early: `You can mark a student missed after calling again, or ${RULES.missedAfterSeconds / 60} minutes after the first call.`,
  undo_expired: 'Too late to undo. The next student has already been called.',
  already_decided: 'Another administrator decided this application first. Nothing you entered was sent.',
};

export function errorMessage(error: unknown): string {
  return isServiceError(error) ? COPY[error.code] : COPY.server_error;
}
