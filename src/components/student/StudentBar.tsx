'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { buttonClasses } from '@/components/ui/Button';
import { ConnectionIndicator } from '@/components/ui/ConnectionIndicator';
import { Icon } from '@/components/ui/Icon';
import { useMe } from '@/services/react';
import { AccountMenu } from './AccountMenu';
import { Wordmark } from './Wordmark';

export interface BackLink {
  href: string;
  label: string;
}

/** 56 px, transparent on ink: wordmark or back, live status, and the account. */
export function StudentBar({ back }: { back?: BackLink }) {
  const me = useMe();
  const onAuthPage = ['/sign-in', '/register'].includes(usePathname());
  return (
    <header className="sticky top-0 z-(--z-sticky) bg-bg/90 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-(--student-column) items-center justify-between gap-3 px-4">
        {back ? (
          <Link
            href={back.href}
            className="-ml-2 inline-flex h-11 items-center gap-1.5 rounded-md pr-2 pl-1.5 text-caption font-medium text-fg hover:bg-surface-hover"
          >
            <Icon name="arrow-left" />
            {back.label}
          </Link>
        ) : (
          <Wordmark />
        )}
        <div className="flex items-center gap-3">
          <ConnectionIndicator />
          {me.status === 'loading' ? (
            <span className="size-11" aria-hidden="true" />
          ) : me.data ? (
            <AccountMenu me={me.data} />
          ) : onAuthPage ? null : (
            <Link href="/sign-in" className={buttonClasses({ variant: 'ghost', size: 'sm' })}>
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
