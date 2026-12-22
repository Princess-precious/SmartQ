import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Label over value, as "Auth number / NS-26-1022-7731" in reference image 1. */
export function KeyValue({ label, value, className }: { label: string; value?: ReactNode; className?: string }) {
  const missing = value === undefined || value === null || value === '';
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-micro text-fg-subtle">{label}</dt>
      <dd className="mt-1 truncate text-body-lg font-medium text-fg">
        {missing ? (
          <>
            <span aria-hidden="true">—</span>
            <span className="sr-only">Not provided</span>
          </>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

/** A row of key values that wraps on narrow screens, with an optional trailing action. */
export function KeyValueRow({ children, action, className }: { children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-end gap-x-10 gap-y-4', className)}>
      <dl className="flex min-w-0 flex-wrap gap-x-10 gap-y-4">{children}</dl>
      {action ? <div className="ml-auto">{action}</div> : null}
    </div>
  );
}
