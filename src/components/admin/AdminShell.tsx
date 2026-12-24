'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { AccountMenu } from '@/components/student/AccountMenu';
import { OfflineBanner } from '@/components/student/OfflineBanner';
import { Wordmark } from '@/components/student/Wordmark';
import { ConnectionIndicator } from '@/components/ui/ConnectionIndicator';
import { Icon, type IconName } from '@/components/ui/Icon';
import type { AccountPage, ApplicationPage } from '@/domain/types';
import { cn } from '@/lib/cn';
import { useLive, useMe } from '@/services/react';

interface NavItem {
  href: string;
  label: string;
  icon: IconName;
  /** Also current on pages below it, e.g. one application under Applications. */
  prefix?: boolean;
  badge?: 'to_review' | 'pending_accounts';
}

const GROUPS: { title: string; note?: string; items: NavItem[] }[] = [
  {
    title: 'Students',
    items: [
      { href: '/admin', label: 'Overview', icon: 'grid' },
      { href: '/admin/students', label: 'Student accounts', icon: 'users', prefix: true, badge: 'pending_accounts' },
    ],
  },
  {
    title: 'Priority access',
    items: [
      { href: '/admin/applications', label: 'Applications', icon: 'inbox', prefix: true, badge: 'to_review' },
      { href: '/admin/priority-students', label: 'Priority codes', icon: 'key', prefix: true },
    ],
  },
  {
    title: 'Cafeteria',
    note: 'Read-only',
    items: [
      { href: '/attendant/queues', label: 'Queues', icon: 'list' },
      { href: '/attendant/speaker', label: 'Speaker', icon: 'speaker' },
    ],
  },
  {
    title: 'Setup',
    items: [
      { href: '/attendant/check-in-qr', label: 'Check-in QR', icon: 'grid' },
      { href: '/admin/settings', label: 'Settings', icon: 'sliders' },
    ],
  },
];

function useToReview(): number | undefined {
  const page = useLive<ApplicationPage>((s, l) =>
    s.adminApplications.watchList({ status: 'to_review', q: '', offset: 0, limit: 1 }, l),
  );
  return page.status === 'ready' ? page.data.counts.to_review : undefined;
}

function usePendingAccounts(): number | undefined {
  const page = useLive<AccountPage>((s, l) => s.adminAccounts.watchList({ status: 'pending', q: '', offset: 0, limit: 1 }, l));
  return page.status === 'ready' ? page.data.counts.pending : undefined;
}

const BADGE_TEXT = { to_review: ' to review', pending_accounts: ' waiting for approval' } as const;

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const toReview = useToReview();
  const pendingAccounts = usePendingAccounts();
  return (
    <nav aria-label="Administrator" className="grid gap-6">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="flex items-baseline justify-between px-3 text-micro font-medium text-fg-subtle">
            <span>{group.title}</span>
            {group.note ? <span className="font-normal">{group.note}</span> : null}
          </p>
          <ul className="mt-2 grid gap-0.5">
            {group.items.map((item) => {
              const current = pathname === item.href || (!!item.prefix && pathname.startsWith(`${item.href}/`));
              const count = item.badge === 'to_review' ? toReview : item.badge === 'pending_accounts' ? pendingAccounts : undefined;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={current ? 'page' : undefined}
                    className={cn(
                      'flex h-10 items-center gap-3 rounded-md px-3 text-caption font-medium',
                      current ? 'bg-surface text-fg' : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
                    )}
                  >
                    <Icon name={item.icon} size={18} className={current ? 'text-fg' : 'text-fg-subtle'} />
                    <span className="flex-1 truncate">{item.label}</span>
                    {count ? (
                      <span className="tabular rounded-full bg-primary px-2 py-0.5 text-micro font-semibold text-fg-inverse">
                        {count}
                        {item.badge ? <span className="sr-only">{BADGE_TEXT[item.badge]}</span> : null}
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** On wide screens the top bar names the current section (the sidebar carries the brand). */
function PageName() {
  const pathname = usePathname();
  const item = GROUPS.flatMap((g) => g.items).find(
    (i) => pathname === i.href || (!!i.prefix && pathname.startsWith(`${i.href}/`)),
  );
  return item ? <p className="hidden text-body font-medium text-fg lg:block">{item.label}</p> : null;
}

function Account() {
  const me = useMe();
  return me.status === 'ready' && me.data ? <AccountMenu me={me.data} /> : <span className="size-11" aria-hidden="true" />;
}

/**
 * Administrator shell: a fixed 256 px sidebar from 1024 px; below that a top bar whose menu button
 * opens the same navigation as a panel under it.
 */
export function AdminShell({ meta, children }: { meta?: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  // The phone menu remembers the page it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string>();
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : undefined);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenOn(undefined);
        document.getElementById(`${menuId}-button`)?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, menuId]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-bg-shell px-3 pt-5 pb-14 lg:flex">
        <div className="flex items-center gap-3 px-3">
          <Wordmark href="/admin" />
        </div>
        <p className="mt-1 px-3 text-micro text-fg-subtle">Administrator</p>
        <div className="mt-8 flex-1 overflow-y-auto">
          <Nav />
        </div>
        <p className="border-t border-border px-3 pt-4 text-micro text-fg-subtle">Clifford University Cafeteria</p>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-(--z-sticky) border-b border-border bg-bg-shell">
          <div className="flex h-16 items-center gap-3 px-4 md:px-6">
            <button
              id={`${menuId}-button`}
              type="button"
              className="-ml-2 inline-flex size-11 items-center justify-center rounded-md text-fg hover:bg-surface-hover lg:hidden"
              aria-expanded={open}
              aria-controls={menuId}
              onClick={() => setOpen(!open)}
            >
              <Icon name={open ? 'x' : 'menu'} size={22} />
              <span className="sr-only">Menu</span>
            </button>
            <div className="flex min-w-0 items-center gap-3 lg:hidden">
              <Wordmark href="/admin" />
              <span aria-hidden="true" className="hidden text-fg-subtle sm:inline">/</span>
              <span className="hidden truncate text-caption font-medium text-fg-muted sm:inline">Administrator</span>
            </div>
            <PageName />
            <div className="ml-auto flex items-center gap-4">
              {meta ? <div className="hidden text-caption text-fg-muted md:block">{meta}</div> : null}
              <ConnectionIndicator subject="This page" />
              <Account />
            </div>
          </div>
          {open ? (
            <div id={menuId} className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border px-3 py-4 lg:hidden">
              <Nav onNavigate={() => setOpen(false)} />
            </div>
          ) : null}
        </header>
        <main id="main" className="mx-auto w-full max-w-360 flex-1 px-4 py-5 md:px-6 md:py-6 lg:px-8 lg:py-8">
          <OfflineBanner />
          {children}
        </main>
      </div>
    </div>
  );
}
