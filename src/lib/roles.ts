import type { Role } from '@/domain/types';

/** Where each role starts after signing in. */
export function homeFor(role: Role): string {
  if (role === 'attendant') return '/attendant';
  if (role === 'admin') return '/admin';
  return '/';
}

export function isStaff(role: Role | undefined): boolean {
  return role === 'attendant' || role === 'admin';
}

/** Whether a path belongs to a role's area, so `next` can't send someone to the wrong side. */
export function pathFitsRole(path: string, role: Role): boolean {
  const staffArea = path.startsWith('/attendant') || path.startsWith('/admin') || path.startsWith('/staff');
  if (role === 'student') return !staffArea;
  if (role === 'attendant') return path.startsWith('/attendant');
  return path.startsWith('/admin');
}
