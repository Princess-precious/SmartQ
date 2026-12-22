'use client';

import { EmptyState, Skeleton } from '@/components/ui/Feedback';
import { RequireStaff } from './RequireStaff';
import { StaffShell } from './StaffShell';

/** The admin side isn't built yet; admins still land somewhere sensible after sign in. */
export function AdminPlaceholder() {
  return (
    <RequireStaff role="admin" fallback={<StaffShell area="Administrator" home="/admin"><Skeleton className="h-40" /></StaffShell>}>
      <StaffShell area="Administrator" home="/admin">
        <EmptyState title="Administrator tools are on the way">
          Reviewing priority applications and managing codes come in a later stage.
        </EmptyState>
      </StaffShell>
    </RequireStaff>
  );
}
