/**
 * Stable error codes shared by every service implementation.
 * The UI maps codes to copy (src/services/errorCopy.ts); it never shows raw messages.
 */
export type ServiceErrorCode =
  | 'network_offline'
  | 'timeout'
  | 'server_error'
  | 'unauthorized'
  | 'invalid_credentials'
  | 'matric_taken'
  | 'email_taken'
  | 'weak_password'
  | 'already_in_queue'
  | 'queue_closed'
  | 'code_malformed'
  | 'code_not_found'
  | 'code_not_yours'
  | 'code_revoked'
  | 'code_expired'
  | 'file_too_large'
  | 'file_type'
  | 'too_many_files'
  | 'upload_failed'
  | 'application_incomplete'
  | 'invalid_state'
  | 'not_found'
  | 'forbidden'
  | 'queue_paused'
  | 'queues_empty'
  | 'counter_not_open'
  | 'counter_taken'
  | 'counter_busy'
  | 'too_early'
  | 'undo_expired'
  | 'already_decided'
  | 'account_pending'
  | 'account_rejected'
  | 'account_suspended'
  | 'settings_changed'
  | 'student_at_counter'
  | 'checkin_code_expired'
  | 'checkin_code_invalid'
  | 'checkin_pass_expired'
  | 'location_required'
  | 'location_too_far'
  | 'location_inaccurate'
  | 'location_denied'
  | 'location_unavailable';

export class ServiceError extends Error {
  constructor(
    readonly code: ServiceErrorCode,
    /** Developer detail only; never rendered. */
    detail?: string,
  ) {
    super(detail ?? code);
    this.name = 'ServiceError';
  }
}

export function isServiceError(error: unknown): error is ServiceError {
  return error instanceof ServiceError;
}

/** Errors worth an automatic or one-tap retry. */
export function isRetryable(error: unknown): boolean {
  return (
    isServiceError(error) &&
    (error.code === 'network_offline' ||
      error.code === 'timeout' ||
      error.code === 'server_error' ||
      error.code === 'upload_failed')
  );
}
