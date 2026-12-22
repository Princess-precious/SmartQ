import { describe, expect, it } from 'vitest';
import { homeFor, pathFitsRole } from './roles';

describe('roles', () => {
  it('sends each role home', () => {
    expect(homeFor('student')).toBe('/');
    expect(homeFor('attendant')).toBe('/attendant');
    expect(homeFor('admin')).toBe('/admin');
  });

  it('keeps next inside the role’s area', () => {
    expect(pathFitsRole('/ticket', 'student')).toBe(true);
    expect(pathFitsRole('/attendant', 'student')).toBe(false);
    expect(pathFitsRole('/attendant/queues', 'attendant')).toBe(true);
    expect(pathFitsRole('/ticket', 'attendant')).toBe(false);
    expect(pathFitsRole('/attendant', 'admin')).toBe(false);
  });
});
