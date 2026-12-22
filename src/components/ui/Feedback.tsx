import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** One sentence title, one sentence explanation, optional action. No illustration. */
export function EmptyState({ title, children, action, className }: { title: string; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('py-10', className)}>
      <p className="text-title-sm font-medium text-fg">{title}</p>
      {children ? <p className="mt-1 max-w-[40ch] text-body text-fg-muted">{children}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/**
 * Placeholder at the final geometry, so nothing shifts when data arrives.
 * Invisible for the first 300 ms to avoid flashing on fast loads.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn('skeleton block rounded-md bg-surface-sunken', className)}
    />
  );
}
