'use client';

import { useEffect, useState } from 'react';
import { Banner } from '@/components/ui/Banner';
import { formatTime } from '@/lib/format';
import { useConnection } from '@/services/react';

/** After this long offline, the small indicator escalates to a banner. */
const ESCALATE_MS = 15_000;

export function OfflineBanner() {
  const status = useConnection();
  const offline = status?.state === 'offline';
  const [escalated, setEscalated] = useState(false);

  useEffect(() => {
    if (!offline) return;
    const timer = setTimeout(() => setEscalated(true), ESCALATE_MS);
    return () => {
      clearTimeout(timer);
      setEscalated(false);
    };
  }, [offline]);

  if (!offline || !escalated) return null;
  return (
    <Banner tone="warning" icon="wifi-off" title="You're offline" className="animate-enter-up">
      Your place in the queue is kept. This screen shows what we knew at{' '}
      {status.lastUpdatedAt ? formatTime(status.lastUpdatedAt) : 'your last visit'} and updates when you&apos;re back
      online.
    </Banner>
  );
}
