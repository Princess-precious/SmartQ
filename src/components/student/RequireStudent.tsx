'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { useMe } from '@/services/react';

/**
 * Client-side guard (the mock has no server session). Shows `fallback` while
 * checking, then sends signed-out visitors to sign in and back again.
 */
export function RequireStudent({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const me = useMe();
  const router = useRouter();
  const pathname = usePathname();
  const signedOut = me.status === 'ready' && !me.data;

  useEffect(() => {
    if (signedOut) router.replace(`/sign-in?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, router, pathname]);

  if (me.status === 'ready' && me.data?.role === 'student') return children;
  return fallback;
}
