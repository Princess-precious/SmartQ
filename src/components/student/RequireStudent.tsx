'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { homeFor, isStaff } from '@/lib/roles';
import { useMe } from '@/services/react';

/**
 * Client-side guard (the mock has no server session). Shows `fallback` while
 * checking, then sends signed-out visitors to sign in and back again,
 * and staff to their own start page.
 */
export function RequireStudent({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const signedOut = me.status === 'ready' && !me.data;
  // Staff have no student pages: send them to their own start page.
  const staffHome = me.status === 'ready' && me.data && isStaff(me.data.role) ? homeFor(me.data.role) : undefined;

  useEffect(() => {
    if (signedOut) router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
    else if (staffHome) router.replace(staffHome);
  }, [signedOut, staffHome, router, pathname]);

  if (me.status === 'ready' && me.data?.role === 'student') return children;
  return fallback;
}
