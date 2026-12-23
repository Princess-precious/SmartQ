'use client';

import type { ReactNode } from 'react';
import { RequireStaff } from '@/components/staff/RequireStaff';
import { ADMIN_TABS, StaffShell } from '@/components/staff/StaffShell';
import { Skeleton } from '@/components/ui/Feedback';

/** Guard and shell for every administrator page. */
export function AdminFrame({ children }: { children: ReactNode }) {
  return (
    <RequireStaff
      role="admin"
      fallback={
        <StaffShell area="Administrator" home="/admin" tabs={ADMIN_TABS}>
          <Skeleton className="h-96" />
        </StaffShell>
      }
    >
      <StaffShell area="Administrator" home="/admin" tabs={ADMIN_TABS}>
        {children}
      </StaffShell>
    </RequireStaff>
  );
}
