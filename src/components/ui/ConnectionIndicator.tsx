'use client';

import { useEffect, useRef } from 'react';
import { formatTime } from '@/lib/format';
import { useConnection } from '@/services/react';
import { useAnnounce } from './Announcer';
import { StatusLabel } from './StatusLabel';

/** "Live", "Reconnecting…", or "Offline · updated 10:42 am". Announced once per change. */
export function ConnectionIndicator({ className }: { className?: string }) {
  const status = useConnection();
  const announce = useAnnounce();
  const previous = useRef(status?.state);
  const state = status?.state;

  useEffect(() => {
    if (!state || previous.current === state) return;
    if (!previous.current) {
      previous.current = state;
      return;
    }
    if (state === 'offline') announce('You are offline. Your ticket may be out of date.');
    if (state === 'live' && previous.current !== 'live') announce('Back online. Your ticket is up to date.');
    previous.current = state;
  }, [state, announce]);

  if (!status) return null;
  const updated = status.lastUpdatedAt ? `updated ${formatTime(status.lastUpdatedAt)}` : 'not updated yet';

  switch (status.state) {
    case 'live':
      return (
        <StatusLabel glyph="live" tone="success" className={className}>
          Live
        </StatusLabel>
      );
    case 'reconnecting':
      return (
        <StatusLabel glyph="pending" tone="warning" className={className}>
          Reconnecting…
        </StatusLabel>
      );
    case 'offline':
      return (
        <StatusLabel glyph="x" tone="danger" className={className}>
          Offline · {updated}
        </StatusLabel>
      );
    case 'error':
      return (
        <StatusLabel glyph="alert" tone="danger" className={className}>
          Updates stopped · {updated}
        </StatusLabel>
      );
  }
}
