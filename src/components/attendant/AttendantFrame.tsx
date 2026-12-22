'use client';

import type { ReactNode } from 'react';
import { RequireStaff } from '@/components/staff/RequireStaff';
import { ATTENDANT_TABS, StaffShell } from '@/components/staff/StaffShell';
import { Skeleton } from '@/components/ui/Feedback';
import type { Counter } from '@/domain/types';
import { useLive, useMe } from '@/services/react';

function Meta() {
  const me = useMe();
  const counters = useLive<Counter[]>((s, l) => s.counters.watchList(l));
  const id = me.status === 'ready' ? me.data?.id : undefined;
  const mine = counters.status === 'ready' ? counters.data.find((c) => c.attendant?.id === id) : undefined;
  return mine ? <span className="tabular">Counter {mine.label}</span> : <span>No counter</span>;
}

/** Guard and shell for the attendant's secondary pages (queues, speaker). */
export function AttendantFrame({ children }: { children: ReactNode }) {
  return (
    <RequireStaff
      role="attendant"
      fallback={
        <StaffShell area="Attendant" home="/attendant" tabs={ATTENDANT_TABS}>
          <Skeleton className="h-96" />
        </StaffShell>
      }
    >
      <StaffShell area="Attendant" home="/attendant" tabs={ATTENDANT_TABS} meta={<Meta />}>
        {children}
      </StaffShell>
    </RequireStaff>
  );
}
