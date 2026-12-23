'use client';

import type { ReactNode } from 'react';
import { RequireStaff } from '@/components/staff/RequireStaff';
import { Skeleton } from '@/components/ui/Feedback';
import { AdminShell } from './AdminShell';

/** Guard and shell for every administrator page. */
export function AdminFrame({ children }: { children: ReactNode }) {
  return (
    <RequireStaff
      role="admin"
      fallback={
        <AdminShell>
          <Skeleton className="h-96" />
        </AdminShell>
      }
    >
      <AdminShell>{children}</AdminShell>
    </RequireStaff>
  );
}
