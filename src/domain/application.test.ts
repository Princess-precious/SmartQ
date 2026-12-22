import { describe, expect, it } from 'vitest';
import { canStartNewApplication, isEditableByStudent, validateForSubmit } from './application';
import type { Application } from './types';

const draft: Application = {
  id: 'a1',
  studentId: 's1',
  status: 'draft',
  evidence: [],
  events: [],
  version: 1,
};

describe('applications', () => {
  it('is editable only as a draft or when more information is needed', () => {
    expect(isEditableByStudent('draft')).toBe(true);
    expect(isEditableByStudent('more_info')).toBe(true);
    expect(isEditableByStudent('submitted')).toBe(false);
    expect(isEditableByStudent('approved')).toBe(false);
  });

  it('allows a new application after rejection or revocation only', () => {
    expect(canStartNewApplication(undefined)).toBe(true);
    expect(canStartNewApplication({ ...draft, status: 'rejected' })).toBe(true);
    expect(canStartNewApplication({ ...draft, status: 'revoked' })).toBe(true);
    expect(canStartNewApplication({ ...draft, status: 'submitted' })).toBe(false);
  });

  it('lists what is missing before submit', () => {
    expect(validateForSubmit(draft)).toEqual(['category', 'description', 'evidence']);
    expect(
      validateForSubmit({
        ...draft,
        category: 'mobility',
        description: 'I use crutches after knee surgery in November.',
        evidence: [
          { id: 'f1', name: 'letter.pdf', sizeBytes: 1000, mime: 'application/pdf', uploadedAt: '' },
        ],
      }),
    ).toEqual([]);
  });
});
