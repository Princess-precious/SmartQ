'use client';

import type { ReactNode } from 'react';
import { RequireStaff } from '@/components/staff/RequireStaff';
import { ADMIN_TABS, ATTENDANT_TABS, StaffShell } from '@/components/staff/StaffShell';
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

/** Admins see these pages inside their own shell, marked read-only. */
function Shell({ children }: { children: ReactNode }) {
  const me = useMe();
  if (me.status === 'ready' && me.data?.role === 'admin') {
    return (
      <StaffShell area="Administrator" home="/admin" tabs={ADMIN_TABS} meta={<span>Read-only</span>}>
        {children}
      </StaffShell>
    );
  }
  return (
    <StaffShell area="Attendant" home="/attendant" tabs={ATTENDANT_TABS} meta={<Meta />}>
      {children}
    </StaffShell>
  );
}

/** True when an administrator is looking at an attendant page (they can watch, not act). */
export function useReadOnly(): boolean {
  const me = useMe();
  return me.status === 'ready' && me.data?.role === 'admin';
}

/** Guard and shell for the attendant's secondary pages (queues, speaker). Admins may open them read-only. */
export function AttendantFrame({ children }: { children: ReactNode }) {
  return (
    <RequireStaff
      role={['attendant', 'admin']}
      fallback={
        <StaffShell area="Attendant" home="/attendant" tabs={ATTENDANT_TABS}>
          <Skeleton className="h-96" />
        </StaffShell>
      }
    >
      <Shell>{children}</Shell>
    </RequireStaff>
  );
}
