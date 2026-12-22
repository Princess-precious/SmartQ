import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type TimelineState = 'past' | 'current' | 'warning' | 'danger';

export interface TimelineItem {
  id: string;
  /** ISO time for the <time> element. */
  at: string;
  /** Display time, e.g. "10:31 am". */
  time: string;
  title: ReactNode;
  sub?: ReactNode;
  state?: TimelineState;
}

const DOT: Record<TimelineState, string> = {
  past: 'border border-fg-subtle bg-transparent',
  current: 'bg-fg',
  warning: 'border-[1.5px] border-warning bg-transparent',
  danger: 'bg-danger',
};

/** Reference image 1: times on the left, hollow dots for the past, a solid dot for now. */
export function Timeline({ items, className, label }: { items: TimelineItem[]; className?: string; label: string }) {
  return (
    <ol aria-label={label} className={cn('grid', className)}>
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <li key={item.id} className="grid grid-cols-[4.75rem_1rem_1fr] gap-x-3">
            <time dateTime={item.at} className="tabular pt-px text-micro text-fg-subtle">
              {item.time}
            </time>
            <span className="relative flex justify-center" aria-hidden="true">
              <span className={cn('relative z-raised mt-1 block size-2 rounded-full', DOT[item.state ?? 'past'])} />
              {!last ? <span className="absolute top-3 bottom-0 w-px bg-border-strong" /> : null}
            </span>
            <div className={cn(!last && 'pb-5')}>
              <p className="text-caption font-medium text-fg">{item.title}</p>
              {item.sub ? <p className="mt-0.5 text-micro text-fg-subtle">{item.sub}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
