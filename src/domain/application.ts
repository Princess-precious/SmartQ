import type { Application, ApplicationStatus } from './types';

/** Which application statuses a student may still edit. */
export function isEditableByStudent(status: ApplicationStatus): boolean {
  return status === 'draft' || status === 'more_info';
}

/** A student can start a fresh application when none is in progress or approved. */
export function canStartNewApplication(current: Application | undefined): boolean {
  if (!current) return true;
  return current.status === 'rejected' || current.status === 'revoked';
}

export type ApplicationValidationIssue = 'category' | 'description' | 'evidence';

/** Fields required before submitting. */
export function validateForSubmit(app: Application): ApplicationValidationIssue[] {
  const issues: ApplicationValidationIssue[] = [];
  if (!app.category) issues.push('category');
  if (!app.description || app.description.trim().length < 20) issues.push('description');
  if (app.evidence.length === 0) issues.push('evidence');
  return issues;
}
