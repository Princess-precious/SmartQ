import { cn } from '@/lib/cn';
import { Icon } from './Icon';

export type BadgeState = 'done' | 'pending' | 'alert' | 'blocked';

interface CheckBadgeProps {
  state?: BadgeState;
  size?: 40 | 56;
  className?: string;
}

/**
 * The "done" seal from reference image 1: a solid circle with a check.
 * Decorative: the heading beside it states the status in words.
 */
export function CheckBadge({ state = 'done', size = 40, className }: CheckBadgeProps) {
  const dimension = size === 40 ? 'size-10' : 'size-14';
  const iconSize = size === 40 ? 20 : 26;
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full',
        dimension,
        state === 'done' && 'animate-badge-pop bg-badge-done-bg text-badge-done-fg',
        state === 'pending' && 'border-[1.5px] border-border-strong text-fg-subtle',
        state === 'alert' && 'border-[1.5px] border-warning text-warning',
        state === 'blocked' && 'border-[1.5px] border-danger text-danger',
        className,
      )}
    >
      {state === 'done' ? <Icon name="check" size={iconSize} strokeWidth={2} /> : null}
      {state === 'alert' ? <Icon name="alert" size={iconSize - 2} /> : null}
      {state === 'blocked' ? <Icon name="x" size={iconSize - 2} /> : null}
    </span>
  );
}
