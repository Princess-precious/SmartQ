'use client';

import { useId } from 'react';
import { cn } from '@/lib/cn';
import { Icon, type IconName } from './Icon';
import { Spinner } from './Spinner';

export interface ControlAction {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** Why it's disabled, read out and shown on hover. */
  disabledReason?: string;
  loading?: boolean;
}

interface ControlBarProps {
  label: string;
  start: ControlAction;
  primary: ControlAction;
  end: ControlAction;
  className?: string;
}

function Secondary({ action }: { action: ControlAction }) {
  const reasonId = useId();
  const inert = action.disabled || action.loading;
  return (
    <button
      type="button"
      onClick={inert ? undefined : action.onClick}
      aria-disabled={inert || undefined}
      aria-describedby={action.disabled && action.disabledReason ? reasonId : undefined}
      title={action.disabled ? action.disabledReason : undefined}
      className={cn(
        'flex h-14 min-w-16 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-fg',
        'transition-[background-color,opacity,transform] duration-(--dur-fast) ease-standard',
        'hover:bg-surface-glass active:scale-95 aria-disabled:opacity-40 aria-disabled:active:scale-100',
      )}
    >
      {action.loading ? <Spinner size={20} /> : <Icon name={action.icon} size={22} />}
      <span className="text-micro font-medium">{action.label}</span>
      {action.disabled && action.disabledReason ? (
        <span id={reasonId} className="sr-only">
          {action.disabledReason}
        </span>
      ) : null}
    </button>
  );
}

/**
 * The glass capsule from reference image 2: two secondary actions and one
 * solid circular primary. Inverts automatically on paper surfaces.
 */
export function ControlBar({ label, start, primary, end, className }: ControlBarProps) {
  const inert = primary.disabled || primary.loading;
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'mx-auto flex h-18 w-full max-w-[22rem] items-center justify-between rounded-full border border-border-strong bg-surface-glass px-2',
        className,
      )}
    >
      <Secondary action={start} />
      <button
        type="button"
        onClick={inert ? undefined : primary.onClick}
        aria-disabled={inert || undefined}
        aria-busy={primary.loading || undefined}
        aria-label={primary.label}
        title={primary.disabled ? primary.disabledReason : primary.label}
        className={cn(
          '-my-2 flex size-20 items-center justify-center rounded-full bg-primary text-fg-inverse',
          'transition-[background-color,transform] duration-(--dur-fast) ease-standard',
          'hover:bg-primary-hover active:scale-95 aria-disabled:opacity-40 aria-disabled:active:scale-100',
        )}
      >
        {primary.loading ? <Spinner size={24} /> : <Icon name={primary.icon} size={28} strokeWidth={1.75} />}
      </button>
      <Secondary action={end} />
    </div>
  );
}
