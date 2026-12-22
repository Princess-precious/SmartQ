import Link from 'next/link';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';

/** Typographic list: hairlines between rows, none after the last. */
export function List({ children, label, className }: { children: ReactNode; label?: string; className?: string }) {
  return (
    <ul aria-label={label} className={cn('divide-y divide-border', className)}>
      {children}
    </ul>
  );
}

interface ListRowProps {
  title: ReactNode;
  /** Up to two lines of meta. */
  sub?: ReactNode;
  sub2?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  href?: string;
  className?: string;
}

/** Reference image 1 checklist row: glyph, title, grey meta, right-aligned reference. */
export function ListRow({ title, sub, sub2, leading, trailing, href, className }: ListRowProps) {
  const body = (
    <>
      {leading ? <span className="mt-0.5 shrink-0 text-fg" aria-hidden="true">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block text-body font-medium text-fg">{title}</span>
        {sub ? <span className="mt-0.5 block text-micro text-fg-subtle">{sub}</span> : null}
        {sub2 ? <span className="block text-micro text-fg-subtle">{sub2}</span> : null}
      </span>
      {trailing ? <span className="shrink-0 text-micro text-fg-subtle">{trailing}</span> : null}
      {href ? <Icon name="chevron-right" size={18} className="mt-0.5 shrink-0 text-fg-subtle" /> : null}
    </>
  );
  return (
    <li className={className}>
      {href ? (
        <Link
          href={href}
          className="-mx-2 flex items-start gap-3 rounded-md px-2 py-3.5 transition-colors duration-(--dur-fast) hover:bg-surface-hover"
        >
          {body}
        </Link>
      ) : (
        <div className="flex items-start gap-3 py-3.5">{body}</div>
      )}
    </li>
  );
}
