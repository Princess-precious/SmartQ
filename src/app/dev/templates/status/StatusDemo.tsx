'use client';

import { RequireStudent } from '@/components/student/RequireStudent';
import { StatusPage } from '@/components/student/templates';
import { OfflineNoData } from '@/components/system/OfflineNoData';
import { ButtonLink } from '@/components/ui/Button';
import { CheckBadge } from '@/components/ui/CheckBadge';
import { Skeleton } from '@/components/ui/Feedback';
import { Figure } from '@/components/ui/Figure';
import { Timeline } from '@/components/ui/Timeline';

const at = '2026-12-22T12:00:00Z';

/** Development-only preview of template T4 behind the sign-in guard. */
export function StatusDemo() {
  return (
    <RequireStudent fallback={<Skeleton className="m-4 h-64" />}>
      <StatusPage
        back={{ href: '/dev/components', label: 'Gallery' }}
        actions={<ButtonLink href="/" size="lg" fullWidth>Done</ButtonLink>}
        detail={<OfflineNoData onRetry={() => {}} />}
      >
        <div className="flex items-start justify-between gap-4">
          <h1 className="text-title-sm font-medium">Served</h1>
          <CheckBadge />
        </div>
        <Figure className="mt-6" label="You waited" size="lg" parts={[{ value: '14', unit: 'min' }]} spoken="14 minutes" />
        <p className="mt-4 text-body-lg font-medium">Enjoy your meal.</p>
        <p className="text-body-lg text-fg-muted">3 min less than today&apos;s average.</p>
        <hr className="my-6 border-border" />
        <Timeline
          label="Ticket history"
          items={[
            { id: '1', at, time: '12:04 pm', title: 'Joined the general queue', sub: '12 ahead of you' },
            { id: '2', at, time: '12:16 pm', title: 'Called to counter 2' },
            { id: '3', at, time: '12:18 pm', title: 'Served', state: 'current' },
          ]}
        />
      </StatusPage>
    </RequireStudent>
  );
}
