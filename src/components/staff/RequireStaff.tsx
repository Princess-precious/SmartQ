'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import type { Role } from '@/domain/types';
import { useMe } from '@/services/react';

/**
 * Client-side guard for staff pages (the mock has no server session).
 * Signed out: to staff sign in and back. Wrong role: to the denied page.
 */
export function RequireStaff({
  role,
  children,
  fallback,
}: {
  /** One role, or several that may all open the page. */
  role: Role | readonly Role[];
  children: ReactNode;
  fallback: ReactNode;
}) {
  const allowed: readonly Role[] = typeof role === 'string' ? [role] : role;
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const ready = me.status === 'ready';
  const signedOut = ready && !me.data;
  const wrongRole = ready && !!me.data && !allowed.includes(me.data.role);

  useEffect(() => {
    if (signedOut) router.replace(`/staff/sign-in?next=${encodeURIComponent(pathname)}`);
    else if (wrongRole) router.replace('/denied');
  }, [signedOut, wrongRole, router, pathname]);

  if (ready && me.data && allowed.includes(me.data.role)) return children;
  return fallback;
}
