'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { AccountMenu } from '@/components/student/AccountMenu';
import { OfflineBanner } from '@/components/student/OfflineBanner';
import { Wordmark } from '@/components/student/Wordmark';
import { ConnectionIndicator } from '@/components/ui/ConnectionIndicator';
import { cn } from '@/lib/cn';
import { useMe } from '@/services/react';

export interface StaffTab {
  href: string;
  label: string;
  /** Also current on pages below it, e.g. an application under Applications. */
  prefix?: boolean;
}

export const ATTENDANT_TABS: StaffTab[] = [
  { href: '/attendant', label: 'Console' },
  { href: '/attendant/queues', label: 'Queues' },
  { href: '/attendant/speaker', label: 'Speaker' },
];

export const ADMIN_TABS: StaffTab[] = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/applications', label: 'Applications', prefix: true },
  { href: '/admin/priority-students', label: 'Students and codes', prefix: true },
  // Read-only views of the attendant side; serving stays with attendants.
  { href: '/attendant/queues', label: 'Queues' },
  { href: '/attendant/speaker', label: 'Speaker' },
];

function Tabs({ tabs, className }: { tabs: StaffTab[]; className?: string }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Sections" className={className}>
      <ul className="flex gap-1">
        {tabs.map((tab) => {
          const current = pathname === tab.href || (!!tab.prefix && pathname.startsWith(`${tab.href}/`));
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'inline-flex h-9 items-center rounded-md px-3 text-caption font-medium whitespace-nowrap',
                  current ? 'bg-surface text-fg' : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

interface StaffShellProps {
  /** Shown after the wordmark, e.g. "Attendant". */
  area: string;
  home: string;
  tabs?: StaffTab[];
  /** Context on the right, e.g. "Counter 2 · Speaker online". */
  meta?: ReactNode;
  children: ReactNode;
}

/** T5: staff shell. 64 px top bar on the shell colour, then the page within 1600 px. */
export function StaffShell({ area, home, tabs, meta, children }: StaffShellProps) {
  const me = useMe();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-(--z-sticky) border-b border-border bg-bg-shell">
        <div className="mx-auto flex h-16 max-w-400 items-center gap-4 px-4 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Wordmark href={home} />
            <span aria-hidden="true" className="text-fg-subtle">/</span>
            <span className="truncate text-caption font-medium text-fg-muted">{area}</span>
          </div>
          {tabs ? <Tabs tabs={tabs} className="ml-4 hidden lg:block" /> : null}
          <div className="ml-auto flex items-center gap-4">
            {meta ? <div className="hidden text-caption text-fg-muted md:block">{meta}</div> : null}
            <ConnectionIndicator subject="This page" />
            {me.status === 'ready' && me.data ? (
              <AccountMenu me={me.data} />
            ) : (
              <span className="size-11" aria-hidden="true" />
            )}
          </div>
        </div>
        {tabs ? (
          <div className="mx-auto max-w-400 overflow-x-auto px-3 pb-2 md:px-5 lg:hidden">
            <Tabs tabs={tabs} />
          </div>
        ) : null}
      </header>
      <main id="main" className="mx-auto w-full max-w-400 flex-1 px-4 py-4 md:px-6 md:py-6">
        <OfflineBanner />
        {children}
      </main>
    </div>
  );
}
