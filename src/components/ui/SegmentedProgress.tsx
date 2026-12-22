import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface SegmentedProgressProps {
  total: number;
  /** Segments completed. */
  done: number;
  /** Highlight the segment after the done ones, for steps. */
  showCurrent?: boolean;
  /** Visible text, e.g. <><b>3</b> of 5 met</>. */
  children: ReactNode;
  /** Spoken value, e.g. "Step 2 of 4". */
  valueText: string;
  label: string;
  className?: string;
}

/** The dash progress from reference image 1: "━ ━ ━ ━ ━  5 of 5 met". */
export function SegmentedProgress({ total, done, showCurrent, children, valueText, label, className }: SegmentedProgressProps) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
      aria-valuetext={valueText}
      className={cn('flex items-center gap-3', className)}
    >
      <span className="flex gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cn(
              'block h-[3px] w-4 rounded-xs transition-colors duration-(--dur-base) ease-standard',
              i < done ? 'bg-fg' : showCurrent && i === done ? 'bg-accent' : 'bg-border-strong',
            )}
          />
        ))}
      </span>
      <span className="tabular text-caption text-fg-subtle [&_b]:font-semibold [&_b]:text-fg">{children}</span>
    </div>
  );
}
